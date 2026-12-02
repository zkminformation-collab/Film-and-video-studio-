import { readFile, stat, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const maxImageBytes = 5 * 1024 * 1024;
const maxVideoBytes = 12 * 1024 * 1024;
const workerError = 'The Wan GPU worker could not generate a clip. Check the Modal app logs and retry.';

function getWorker() {
  const url = process.env.WAN_MOTION_URL?.trim().replace(/\/+$/, '');
  const key = process.env.WAN_MOTION_MODAL_KEY?.trim();
  const secret = process.env.WAN_MOTION_MODAL_SECRET?.trim();
  if (!url || !key || !secret || !/^https:\/\/[a-z0-9-]+\.modal\.run$/i.test(url)) return null;
  return { url, headers: { 'Modal-Key': key, 'Modal-Secret': secret } };
}

export function wanMotionConfigured() {
  return getWorker() !== null;
}

export async function generateWanMotion(input: {
  image: string;
  output: string;
  prompt: string;
  portrait: boolean;
}): Promise<number> {
  const worker = getWorker();
  if (!worker) throw new Error('The Wan GPU worker has not been configured.');
  if ((await stat(input.image)).size > maxImageBytes) {
    throw new Error('The Wan reference image must be 5 MB or smaller.');
  }
  const image = await readFile(input.image);
  const deadline = AbortSignal.timeout(15 * 60_000);

  try {
    const submitted = await fetch(worker.url + '/jobs', {
      method: 'POST',
      headers: { ...worker.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_base64: image.toString('base64'),
        prompt: Array.from(input.prompt).slice(0, 4000).join(''),
        portrait: input.portrait,
      }),
      redirect: 'error',
      signal: AbortSignal.any([deadline, AbortSignal.timeout(45_000)]),
    });
    if (submitted.status !== 202) throw new Error(workerError);
    const { job_id: jobId } = await submitted.json();
    if (typeof jobId !== 'string' || !/^fc-[a-zA-Z0-9]+$/.test(jobId)) throw new Error(workerError);

    for (;;) {
      await delay(4_000, undefined, { signal: deadline });
      let result: Response;
      try {
        result = await fetch(worker.url + '/jobs/' + jobId, {
          headers: worker.headers,
          redirect: 'error',
          signal: AbortSignal.any([deadline, AbortSignal.timeout(30_000)]),
        });
      } catch (error) {
        if (deadline.aborted) throw error;
        continue;
      }
      if (result.status === 202 || result.status >= 502) {
        await result.body?.cancel();
        continue;
      }
      const seconds = Number(result.headers.get('x-wan-worker-seconds'));
      if (!result.ok || result.headers.get('content-type') !== 'video/mp4' ||
          !Number.isFinite(seconds) || seconds <= 0 || !result.body) throw new Error(workerError);

      const chunks: Uint8Array[] = [];
      let bytes = 0;
      const reader = result.body.getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > maxVideoBytes) throw new Error(workerError);
          chunks.push(value);
        }
      } finally {
        await reader.cancel();
      }
      const mp4 = Buffer.concat(chunks);
      if (mp4.toString('ascii', 4, 8) !== 'ftyp') throw new Error(workerError);
      await writeFile(input.output, mp4, { flag: 'wx' });
      return seconds;
    }
  } catch {
    throw new Error(deadline.aborted
      ? 'The Wan worker timed out. Check the status in Modal before retrying.'
      : workerError);
  }
}
