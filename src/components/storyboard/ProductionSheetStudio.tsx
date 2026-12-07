import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Copy, Download, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  buildMasterPrompt,
  cutCounts,
  parseSheet,
  ratios,
  sampleSettings,
  sampleSheet,
  styles,
  validateSettings,
  type ProductionStoryboardSheet,
} from '../../utils/productionStoryboard';

const API = '/api/ai/production-storyboard';
const AIs = [
  { name: 'ChatGPT', url: 'https://chatgpt.com/', prefill: true },
  { name: 'Claude', url: 'https://claude.ai/new', prefill: true },
  { name: 'Gemini', url: 'https://gemini.google.com/app' },
  { name: 'Copilot', url: 'https://copilot.microsoft.com/' },
  { name: 'DeepSeek', url: 'https://chat.deepseek.com/' },
  { name: 'Le Chat', url: 'https://chat.mistral.ai/chat' },
  { name: 'Grok', url: 'https://grok.com/' },
];
const mediaTools = [
  {
    title: 'Generate keyframes',
    links: [
      ['Bing Image Creator', 'https://www.bing.com/images/create'],
      ['Leonardo', 'https://app.leonardo.ai/'],
      ['Ideogram', 'https://ideogram.ai/'],
      ['Hugging Face', 'https://huggingface.co/spaces?category=image-generation'],
    ],
  },
  {
    title: 'Animate keyframes',
    links: [
      ['Kling', 'https://app.klingai.com/'],
      ['Hailuo', 'https://hailuoai.video/'],
      ['Luma', 'https://dream-machine.lumalabs.ai/'],
      ['Pika', 'https://pika.art/'],
      ['CapCut', 'https://www.capcut.com/tools/image-to-video-ai'],
    ],
  },
];

type Provider = { id: string; name: string };

function aiLink(ai: (typeof AIs)[number], prompt: string) {
  if (!ai.prefill) return ai.url;
  const url = new URL(ai.url);
  url.searchParams.set('q', prompt);
  return url.href.length <= 6000 ? url.href : ai.url;
}

function downloadSheet(sheet: ProductionStoryboardSheet) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(sheet, null, 2) + '\n'], { type: 'application/json' }));
  const link = document.createElement('a');
  const filename = sheet.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 90);
  link.href = url;
  link.download = `${filename || 'storyboard'}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PromptDetail({ title, text }: { title: string; text: string }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer font-medium">{title}</summary>
      <p className="mt-1 whitespace-pre-wrap break-words">{text}</p>
    </details>
  );
}

export function ProductionSheetStudio({ isLight }: { isLight: boolean }) {
  const { firebaseUser } = useAuth();
  const [idea, setIdea] = useState('');
  const [style, setStyle] = useState<string>(sampleSettings.style);
  const [cutCount, setCutCount] = useState(4);
  const [aspectRatio, setAspectRatio] = useState<string>(sampleSettings.aspectRatio);
  const [masterPrompt, setMasterPrompt] = useState('');
  const [importText, setImportText] = useState('');
  const [result, setResult] = useState<{ sheet: ProductionStoryboardSheet; source: string }>();
  const [providers, setProviders] = useState<Provider[]>();
  const [providerError, setProviderError] = useState(false);
  const [pending, setPending] = useState(false);
  const [briefError, setBriefError] = useState('');
  const [importError, setImportError] = useState('');
  const [feedback, setFeedback] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const ready = Boolean(providers?.length && firebaseUser?.emailVerified);
  const activeProvider = providers?.[0];

  useEffect(() => {
    const status = new AbortController();
    void fetch(`${API}/status`, { signal: status.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Provider status unavailable.');
        const data = await response.json();
        setProviders(data.providers);
      })
      .catch(() => {
        if (!status.signal.aborted) setProviderError(true);
      });

    return () => {
      status.abort();
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 4200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const outline = isLight ? 'border-neutral-200' : 'border-slate-800';
  const surface = `min-w-0 rounded-xl border p-4 sm:p-5 ${outline} ${isLight ? 'bg-white' : 'bg-[#111625]'}`;
  const input = `w-full rounded-lg border px-3 py-2 text-base ${outline} ${isLight ? 'bg-neutral-50 text-neutral-900' : 'bg-slate-950 text-white'}`;
  const muted = isLight ? 'text-neutral-600' : 'text-slate-400';
  const primary = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-50';
  const secondary = `inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold ${outline} ${isLight ? 'hover:bg-neutral-100' : 'hover:bg-slate-800'}`;
  const errorText = `mt-2 text-sm ${isLight ? 'text-red-700' : 'text-red-300'}`;
  const sheet = result?.sheet;

  function clearPrompt() {
    setMasterPrompt('');
    setBriefError('');
  }

  function cancelGeneration() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setPending(false);
  }

  function useExample() {
    cancelGeneration();
    setIdea(sampleSettings.idea);
    setStyle(sampleSettings.style);
    setCutCount(sampleSettings.cutCount);
    setAspectRatio(sampleSettings.aspectRatio);
    clearPrompt();
    setResult({ sheet: sampleSheet, source: 'Example sheet' });
  }

  function makePrompt() {
    if (!form.current?.reportValidity()) return;
    setBriefError('');
    try {
      const settings = validateSettings({ idea, style, cutCount, aspectRatio });
      setMasterPrompt(buildMasterPrompt(settings));
    } catch (error) {
      setBriefError(error instanceof Error ? error.message : 'Check your scene brief.');
    }
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || activeRequest.current || !firebaseUser) return;
    const request = new AbortController();
    activeRequest.current = request;
    setBriefError('');
    setPending(true);
    try {
      const settings = validateSettings({ idea, style, cutCount, aspectRatio });
      const token = await firebaseUser.getIdToken();
      const response = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(settings),
        signal: request.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Try again or make a master prompt.');
      if (request.signal.aborted) return;
      setResult({
        sheet: parseSheet(data.sheet, settings),
        source: `Generated with ${data.provider.name}`,
      });
    } catch (error) {
      if (!request.signal.aborted) {
        setBriefError(error instanceof Error ? error.message : 'Couldn’t build a sheet. Try the master prompt.');
      }
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }

  function importSheet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImportError('');
    try {
      const imported = parseSheet(importText);
      cancelGeneration();
      setResult({ sheet: imported, source: 'Imported JSON' });
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Paste your AI’s full JSON response.');
    }
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(`${label} copied.`);
    } catch {
      setFeedback('Clipboard access is unavailable. Select the prompt text to copy it manually.');
    }
  }

  const providerStatus = providerError
    ? 'Couldn’t check connected AI providers.'
    : providers === undefined
      ? 'Checking AI providers…'
      : providers.length === 0
        ? 'Automatic generation needs a connected AI provider.'
        : !firebaseUser?.emailVerified
          ? 'Sign in with a verified account to auto-generate.'
          : `Available providers: ${providers.map(provider => provider.name).join(', ')}.`;

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-extrabold tracking-tight">Production sheet</h2>
        <p className={`mt-1 text-sm ${muted}`}>Turn one story idea into a production sheet with prompts for each cut.</p>
      </header>

      <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="min-w-0 space-y-4">
          <section className={surface} aria-labelledby="sheet-brief-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold" id="sheet-brief-heading">Scene brief</h3>
              <button type="button" className={secondary} onClick={useExample}>Use example</button>
            </div>
            <form ref={form} onSubmit={generate} className="space-y-3">
              <fieldset disabled={pending} className="space-y-3 disabled:opacity-70">
                <label className="block text-sm font-semibold">
                  Story idea
                  <textarea
                    className={`mt-1 min-h-24 resize-y ${input}`}
                    required
                    maxLength={3000}
                    value={idea}
                    onChange={event => { setIdea(event.target.value); clearPrompt(); }}
                    placeholder="A lighthouse keeper sees a small light moving against the tide…"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1.7fr)_minmax(0,.65fr)_minmax(0,1fr)]">
                  <label className="block text-sm font-semibold">
                    Visual style
                    <select className={`mt-1 ${input}`} value={style} onChange={event => { setStyle(event.target.value); clearPrompt(); }}>
                      {styles.map(preset => <option key={preset}>{preset}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold">
                    Cuts
                    <select className={`mt-1 ${input}`} value={cutCount} onChange={event => { setCutCount(Number(event.target.value)); clearPrompt(); }}>
                      {cutCounts.map(count => <option key={count}>{count}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold">
                    Aspect ratio
                    <select className={`mt-1 ${input}`} value={aspectRatio} onChange={event => { setAspectRatio(event.target.value); clearPrompt(); }}>
                      {ratios.map(ratio => <option key={ratio}>{ratio}</option>)}
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className={primary} disabled={!ready || pending} aria-describedby="sheet-generation-estimate sheet-provider-status">
                    <Sparkles className="size-4" aria-hidden />
                    {pending ? 'Generating storyboard…' : activeProvider?.id === 'claude' || !activeProvider
                      ? 'Auto-generate with Claude'
                      : 'Auto-generate storyboard'}
                  </button>
                  <button type="button" className={secondary} onClick={makePrompt}>Make master prompt</button>
                </div>
              </fieldset>
              <p id="sheet-generation-estimate" className={`text-sm ${muted}`}>
                Estimated time for 4 cuts is 10–20 seconds. Longer sheets or a provider fallback may take more time.
              </p>
              <p id="sheet-provider-status" role="status" className={`text-sm ${muted}`}>{providerStatus}</p>
              {briefError && <p className={errorText} role="alert">{briefError}</p>}
            </form>
          </section>

          <section className={surface} aria-labelledby="sheet-manual-heading">
            <h3 className="text-lg font-bold" id="sheet-manual-heading">Use another AI</h3>
            <p className={`mt-1 text-sm ${muted}`}>Make a master prompt, open an AI, and paste its JSON response below.</p>
            {masterPrompt && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold" htmlFor="production-master-prompt">Master prompt</label>
                  <button type="button" className={secondary} onClick={() => void copy(masterPrompt, 'Master prompt')}>Copy prompt</button>
                </div>
                <textarea id="production-master-prompt" className={`resize-y font-mono ${input}`} rows={5} readOnly value={masterPrompt} />
                <div className="flex flex-wrap gap-2">
                  {AIs.map(ai => (
                    <a key={ai.name} className={secondary} href={aiLink(ai, masterPrompt)} target="_blank" rel="noopener noreferrer"
                      aria-label={`Open ${ai.name}`} onClick={() => void copy(masterPrompt, 'Master prompt')}>
                      {ai.name}
                    </a>
                  ))}
                </div>
              </div>
            )}
            <form className="mt-4 space-y-2" onSubmit={importSheet}>
              <label className="block text-sm font-semibold">
                Storyboard JSON
                <textarea className={`mt-1 resize-y font-mono ${input}`} rows={5} required spellCheck={false}
                  value={importText} onChange={event => { setImportText(event.target.value); setImportError(''); }}
                  placeholder="Paste the JSON from your AI" />
              </label>
              <button type="submit" className={secondary}>Build sheet</button>
              {importError && <p className={errorText} role="alert">{importError}</p>}
            </form>
          </section>
        </div>

        <section className={surface} aria-labelledby="sheet-output-heading" aria-busy={pending}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold" id="sheet-output-heading">Your storyboard</h3>
            {result && <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${outline}`}>{result.source}</span>}
          </div>
          {sheet && (
            <div className="mt-3 space-y-4 text-sm">
              <div className={`border-t pt-3 ${outline}`}>
                <h4 className="break-words text-xl font-extrabold">{sheet.title}</h4>
                <p className={muted}>{[sheet.cut_count + ' cuts', sheet.style, sheet.aspect_ratio].filter(Boolean).join(' · ')}</p>
                <p className="mt-2 break-words">{sheet.environment_fingerprint}</p>
                <ul className={`mt-2 flex flex-wrap gap-2 ${muted}`} aria-label="Color palette">
                  {sheet.palette.map((color, index) => (
                    <li key={`${color}-${index}`} className="flex items-center gap-1.5">
                      <span className={`size-4 rounded border ${outline}`} style={{ backgroundColor: color }} aria-hidden /> {color}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['image', 'video'] as const).map(kind => (
                  <button key={kind} type="button" className={secondary} onClick={() => void copy(
                    sheet.cuts.map(cut => `Cut ${cut.id}\n${cut[`${kind}_prompt`]}`).join('\n\n'),
                    `All ${kind} prompts`,
                  )}><Copy className="size-4" aria-hidden /> Copy all {kind} prompts</button>
                ))}
                <button type="button" className={secondary} onClick={() => downloadSheet(sheet)}>
                  <Download className="size-4" aria-hidden /> Download JSON
                </button>
              </div>

              <div className="grid gap-3 lg:grid-cols-2">
                <div className={`min-w-0 break-words rounded-lg border p-3 ${outline}`}>
                  <h4 className="font-bold">Character reference</h4>
                  <p className="mt-1 font-semibold">{sheet.character.name}</p>
                  <p className="mt-1">{sheet.character.description}</p>
                  <p className="mt-1"><strong>Views</strong> {sheet.character.views.join(', ')}</p>
                  <p className="mt-1"><strong>Details</strong> {sheet.character.details.join(', ')}</p>
                  {sheet.hero_prop && <p className="mt-1"><strong>Hero prop</strong> {sheet.hero_prop}</p>}
                  {sheet.character.reference_prompt && <PromptDetail title="Character sheet prompt" text={sheet.character.reference_prompt} />}
                </div>
                <div className={`min-w-0 rounded-lg border p-3 ${outline}`}>
                  <h4 className="font-bold">Environment and floor plan</h4>
                  <PromptDetail title="Location reference prompt" text={sheet.location.reference_prompt} />
                  <PromptDetail title="Floor-plan prompt" text={sheet.location.floor_plan_prompt} />
                  {sheet.location.elevation_prompt && <PromptDetail title="Side elevation prompt" text={sheet.location.elevation_prompt} />}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-base font-bold">Cuts</h4>
                {sheet.cuts.map(cut => (
                  <article key={cut.id} className={`space-y-2 rounded-lg border p-3 ${outline}`}>
                    <h5 className="font-bold">Cut {cut.id}</h5>
                    <p className={`break-words ${muted}`}>{[cut.shot, cut.lens, cut.duration + 's', cut.camera_move].join(' · ')}</p>
                    <p className="break-words">{cut.action}</p>
                    <div className="flex flex-wrap gap-2">
                      {(['image', 'video'] as const).map(kind => (
                        <button key={kind} type="button" className={secondary} aria-label={`Copy ${kind} prompt for cut ${cut.id}`}
                          onClick={() => void copy(cut[`${kind}_prompt`], `Cut ${cut.id} ${kind} prompt`)}>
                          Copy {kind} prompt
                        </button>
                      ))}
                    </div>
                    <PromptDetail title="Image prompt" text={cut.image_prompt} />
                    <PromptDetail title="Video prompt" text={cut.video_prompt} />
                  </article>
                ))}
              </div>

              <div className={`space-y-2 break-words rounded-lg border p-3 ${outline}`}>
                <h4 className="font-bold">Lighting, mood and cinematography</h4>
                <p><strong>Lighting</strong> {sheet.lighting.join(' · ')}</p>
                <p><strong>Mood</strong> {sheet.mood_keywords.join(' · ')}</p>
                <p><strong>Cinematography</strong> {sheet.cinematography_notes.join(' · ')}</p>
              </div>
            </div>
          )}
          {!sheet && <p className={`mt-2 text-sm ${muted}`}>Generate a sheet, load the example, or import JSON to preview it here.</p>}
        </section>
      </div>

      <section className={surface} aria-labelledby="sheet-media-heading">
        <h3 className="text-lg font-bold" id="sheet-media-heading">Image and video tools</h3>
        <p className={`mt-1 text-sm ${muted}`}>Create a keyframe with a cut’s image prompt, then give the keyframe and video prompt to an image-to-video tool.</p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {mediaTools.map(({ title, links }) => (
            <div key={title}>
              <h4 className="text-sm font-semibold">{title}</h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {links.map(([name, url]) => (
                  <a className={secondary} key={name} href={url} target="_blank" rel="noopener noreferrer">{name}</a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <div role="status" aria-live="polite" className={feedback
        ? `fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border px-4 py-3 text-sm shadow-xl ${outline} ${isLight ? 'bg-white text-neutral-900' : 'bg-slate-900 text-white'}`
        : 'sr-only'}
      >{feedback}</div>
    </div>
  );
}
