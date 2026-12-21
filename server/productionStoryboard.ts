import express, { type ErrorRequestHandler } from 'express';
import { freeTextCredential, FreeProviderQuotaError } from './freeProviderPolicy.ts';
import { buildMasterPrompt, parseSheet, validateSettings } from '../src/utils/productionStoryboard.ts';

type Generation = {
  prompt: string;
  maxOutputTokens: number;
  signal: AbortSignal;
};
type ProviderCredentials = { apiKey: string; model: string };
type Provider = {
  id: 'claude' | 'gemini' | 'groq' | 'openrouter';
  name: string;
  envPrefix: string;
  defaultModel: string;
  generate: (fetcher: typeof fetch, credentials: ProviderCredentials, generation: Generation) => Promise<string | undefined>;
};

const quickClaudeModel = 'claude-haiku-5-5';
const thinkingTokenAllowance = 1_024;
const providerTimeoutMs = 45_000;
const generationTimeoutMs = 90_000;

async function requestJson<T>(
  fetcher: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: object,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetcher(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
    redirect: 'error',
  });
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    if (response.status === 429 || response.status === 402) throw new FreeProviderQuotaError(response.headers.get('retry-after'));
    throw new Error('Storyboard provider request failed.');
  }
  return (await response.json()) as T;
}

const generateWithClaude: Provider['generate'] = async (fetcher, { apiKey, model }, { prompt, maxOutputTokens, signal }) => {
  const quick = model === quickClaudeModel;
  const result = await requestJson<{ content?: Array<{ type: string; text?: string }> }>(
    fetcher,
    'https://api.anthropic.com/v1/messages',
    { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    {
      model,
      max_tokens: quick ? maxOutputTokens : maxOutputTokens + thinkingTokenAllowance,
      messages: [{ role: 'user', content: prompt }],
      ...(quick && { thinking: { type: 'disabled' } }),
    },
    signal,
  );
  return result.content?.filter(part => part.type === 'text').map(part => part.text).join('');
};

const generateWithGemini: Provider['generate'] = async (fetcher, { apiKey, model }, { prompt, maxOutputTokens, signal }) => {
  const modelName = encodeURIComponent(model.replace(/^models\//, ''));
  const result = await requestJson<{ candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> }>(
    fetcher,
    `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
    { 'x-goog-api-key': apiKey },
    {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: maxOutputTokens + thinkingTokenAllowance,
      },
    },
    signal,
  );
  return result.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text).join('');
};

function chatCompletion(url: string, options?: object): Provider['generate'] {
  return async (fetcher, { apiKey, model }, { prompt, maxOutputTokens, signal }) => {
    const result = await requestJson<{ choices?: Array<{ message?: { content?: string } }> }>(
      fetcher,
      url,
      { Authorization: `Bearer ${apiKey}` },
      {
        model,
        messages: [{ role: 'user', content: prompt }],
        max_completion_tokens: maxOutputTokens + thinkingTokenAllowance,
        ...options,
      },
      signal,
    );
    return result.choices?.[0]?.message?.content;
  };
}

const providers: Provider[] = [
  {
    id: 'claude',
    name: 'Claude',
    envPrefix: 'ANTHROPIC',
    defaultModel: quickClaudeModel,
    generate: generateWithClaude,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    envPrefix: 'GEMINI',
    defaultModel: 'gemini-3.5-flash-lite',
    generate: generateWithGemini,
  },
  {
    id: 'groq',
    name: 'Groq',
    envPrefix: 'GROQ',
    defaultModel: 'openai/gpt-oss-20b',
    generate: chatCompletion('https://api.groq.com/openai/v1/chat/completions', {
      response_format: { type: 'json_object' },
    }),
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    envPrefix: 'OPENROUTER',
    defaultModel: 'openrouter/free',
    generate: chatCompletion('https://openrouter.ai/api/v1/chat/completions'),
  },
];

function providerInfo({ id, name }: Provider) {
  return { id, name };
}

function configuredProviders(env: NodeJS.ProcessEnv) {
  const freeOnly = env.STUDIO_STORYBOARD_FREE_ONLY === '1';
  const ordered = freeOnly ? [...providers].reverse() : providers;
  return ordered.flatMap(provider => {
    if (freeOnly) {
      const item = freeTextCredential(provider.id, env);
      return item?.key && item.model ? [{ ...provider, apiKey: item.key, model: item.model }] : [];
    }
    const apiKey = env[`${provider.envPrefix}_API_KEY`]?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return [];
    const model = env[`${provider.envPrefix}_MODEL`]?.trim() || provider.defaultModel;
    return [{ ...provider, apiKey, model }];
  });
}

const parseJsonError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The storyboard settings are too large.' });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The storyboard settings could not be read.' });
  }
  next(error);
};

export function createProductionStoryboardRouter(
  readIdentity: (authorization: string | undefined) => Promise<unknown>,
  { env = process.env, fetcher = fetch }: { env?: NodeJS.ProcessEnv; fetcher?: typeof fetch } = {},
) {
  const router = express.Router();
  const cooldown = new Map<Provider['id'], number>();
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/status', (_req, res) => {
    res.json({ providers: configuredProviders(env).map(providerInfo), freeOnly: env.STUDIO_STORYBOARD_FREE_ONLY === '1' });
  });

  router.post('/', express.json({ limit: '32kb' }), async (req, res) => {
    if (!req.is('application/json')) {
      return res.status(415).json({ error: 'Send the storyboard settings as JSON.' });
    }
    const requested = req.body?.provider ?? 'auto';
    if (requested !== 'auto' && requested !== 'claude') {
      return res.status(400).json({ error: 'Choose automatic generation or Claude.' });
    }

    let settings: ReturnType<typeof validateSettings>;
    try {
      settings = validateSettings(req.body);
    } catch (error) {
      return res.status(400).json({
        error: error instanceof Error ? error.message : 'Check the storyboard settings.',
      });
    }

    const configured = configuredProviders(env);
    const eligible = requested === 'auto' ? configured : configured.filter(provider => provider.id === requested);
    if (!eligible.length) {
      const error = requested === 'claude'
        ? 'Claude is unavailable. Use the master prompt or choose automatic generation.'
        : 'Automatic generation is unavailable. Use the master prompt to generate a storyboard.';
      return res.status(503).json({ error });
    }

    try {
      if (!(await readIdentity(req.get('authorization')))) {
        return res.status(401).json({ error: 'Sign in with a verified Studio account to generate a storyboard, or use the master prompt.' });
      }
    } catch {
      return res.status(503).json({ error: 'Studio sign-in verification is unavailable. Try again or use the master prompt.' });
    }
    if (res.destroyed) return;

    const cancellation = new AbortController();
    const onClose = () => cancellation.abort();
    res.once('close', onClose);
    const deadline = Date.now() + generationTimeoutMs;

    try {
      const prompt = buildMasterPrompt(settings);
      const maxOutputTokens = 1_600 + settings.cutCount * 200;
      let nextRetryAt = Infinity;
      for (const provider of eligible) {
        const blockedUntil = cooldown.get(provider.id) ?? 0;
        if (env.STUDIO_STORYBOARD_FREE_ONLY === '1' && blockedUntil > Date.now()) {
          nextRetryAt = Math.min(nextRetryAt, blockedUntil);
          continue;
        }
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 0 || cancellation.signal.aborted) break;
        try {
          const timeout = AbortSignal.timeout(Math.min(providerTimeoutMs, remainingMs));
          const signal = AbortSignal.any([timeout, cancellation.signal]);
          const output = await provider.generate(fetcher, provider, { prompt, maxOutputTokens, signal });
          const sheet = parseSheet(output, settings);
          if (cancellation.signal.aborted) return;
          return res.json({ sheet, provider: providerInfo(provider) });
        } catch (error) {
          if (env.STUDIO_STORYBOARD_FREE_ONLY === '1' && error instanceof FreeProviderQuotaError) {
            cooldown.set(provider.id, error.retryAt);
            nextRetryAt = Math.min(nextRetryAt, error.retryAt);
          }
          // Keep the same validated prompt; only the provider changes.
        }
      }
      if (cancellation.signal.aborted) return;
      if (env.STUDIO_STORYBOARD_FREE_ONLY === '1' && Number.isFinite(nextRetryAt)) {
        res.set('Retry-After', String(Math.max(1, Math.ceil((nextRetryAt - Date.now()) / 1000))));
        return res.status(429).json({ error: 'No configured free storyboard provider can complete this request now. Keep your story and retry after the free quota resets.', code: 'FREE_PROVIDER_UNAVAILABLE' });
      }
      return res.status(502).json({ error: 'Generation could not produce a complete storyboard. Try again or use the master prompt.' });
    } finally {
      res.off('close', onClose);
    }
  });
  router.use(parseJsonError);
  return router;
}
