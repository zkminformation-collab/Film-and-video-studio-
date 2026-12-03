import type { RequestHandler } from 'express';

const apiUrl = 'https://baidu-ernie-5-5-flash-preview.hf.space/workflow/gradio_api/call';
const modes = new Set(['film', 'game', 'scene', 'report']);
const maxResponseBytes = 2 * 1024 * 1024;

async function readHtml(response: Response): Promise<string> {
  if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
    throw new Error('Invalid Gradio stream');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let pending = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) throw new Error('Gradio closed without an output');
      bytes += value.byteLength;
      if (bytes > maxResponseBytes) throw new Error('Gradio response exceeded the limit');
      pending += decoder.decode(value, { stream: true });
      let separator: RegExpExecArray | null;
      while ((separator = /\r?\n\r?\n/.exec(pending))) {
        const lines = pending.slice(0, separator.index).split(/\r?\n/);
        pending = pending.slice(separator.index + separator[0].length);
        const event = lines.find(line => line.startsWith('event:'))?.slice(6).trim();
        if (event === 'error') throw new Error('Gradio generation failed');
        if (event !== 'complete') continue;
        const payload = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
        const result: unknown = JSON.parse(payload);
        if (Array.isArray(result) && typeof result[0] === 'string' && result[0].trim()) return result[0];
        throw new Error('Gradio returned no HTML');
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

export function createErnieHtmlHandler(
  readIdentity: (authorization: string | undefined) => Promise<{ isAdmin: boolean } | null>,
): RequestHandler {
  let generating = false;
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    let identity;
    try {
      identity = await readIdentity(req.get('authorization'));
    } catch {
      return res.status(503).json({ error: 'Studio authentication is unavailable.' });
    }
    if (!identity) return res.status(401).json({ error: 'Sign in to Studio first.' });
    if (!identity.isAdmin) return res.status(403).json({ error: 'Studio administrator access is required.' });

    const token = process.env.HF_TOKEN?.trim();
    if (!token) return res.status(503).json({ error: 'ERNIE HTML generation requires HF_TOKEN on the server.' });

    const { brief, mode = 'film', seed = '0' } = req.body ?? {};
    if (typeof brief !== 'string' || !brief.trim() || brief.length > 4000 ||
        typeof mode !== 'string' || !modes.has(mode) ||
        typeof seed !== 'string' || !/^\d{1,10}$/.test(seed)) {
      return res.status(400).json({ error: 'Provide a brief (1–4000 characters), a valid mode, and a seed string of up to 10 digits.' });
    }
    if (generating) return res.status(429).json({ error: 'An ERNIE HTML generation is already running.' });

    const timeout = AbortSignal.timeout(90_000);
    const disconnected = new AbortController();
    const onClose = () => disconnected.abort();
    res.once('close', onClose);
    const signal = AbortSignal.any([timeout, disconnected.signal]);
    const headers = { Authorization: `Bearer ${token}` };
    generating = true;
    try {
      const queued = await fetch(`${apiUrl}/v2/build_html`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ in_0: brief.trim(), in_1: mode, in_2: seed }),
        signal,
        redirect: 'error',
      });
      if (!queued.ok) {
        void queued.body?.cancel().catch(() => {});
        return res.status(502).json({ error: `The ERNIE endpoint rejected the request (HTTP ${queued.status}).` });
      }
      const { event_id: id } = await queued.json();
      if (typeof id !== 'string' || !/^[a-f0-9]{32}$/i.test(id)) throw new Error('Invalid Gradio event ID');
      const stream = await fetch(`${apiUrl}/build_html/${id}`, { headers, signal, redirect: 'error' });
      const html = await readHtml(stream);
      return res.json({ html });
    } catch {
      if (disconnected.signal.aborted) return;
      return res.status(timeout.aborted ? 504 : 502).json({
        error: timeout.aborted ? 'The ERNIE endpoint timed out.' : 'The ERNIE endpoint did not return HTML.',
      });
    } finally {
      generating = false;
      res.off('close', onClose);
    }
  };
}
