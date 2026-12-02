export const videoVersion = 'b609b267d986d762a6d8679ac036d29e6d4454218df558db3aa4d0396ba55c59';

export async function videoPrediction(id: string | null, image: string, prompt: string) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) throw new Error('REPLICATE_API_TOKEN is missing.');
  if (id && !/^[a-z0-9]{10,60}$/.test(id)) throw new Error('Invalid video prediction ID.');
  const response = await fetch('https://api.replicate.com/v1/predictions' + (id ? '/' + id : ''), {
    method: id ? 'GET' : 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: id ? undefined : JSON.stringify({version: videoVersion, input: {
      image, prompt, num_frames: 81, frames_per_second: 16, aspect_ratio: '16:9', resolution: '480p',
    }}),
  });
  if (!response.ok) throw new Error('Replicate HTTP ' + response.status + (id ? '' : ' (submission)'));
  const result = await response.json() as {id: string; status: string; output?: string};
  if (!/^[a-z0-9]{10,60}$/.test(result.id)) throw new Error('Replicate did not return a valid prediction ID.');
  return result;
}

export async function downloadPrediction(output?: string) {
  const url = new URL(output || '');
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.replicate.delivery')) {
    if (url.protocol !== 'https:' || url.hostname !== 'replicate.delivery') throw new Error('Unexpected video output host.');
  }
  const response = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(45000)});
  if (!response.ok || !response.body) throw new Error('Video download HTTP ' + response.status);
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    length += chunk.length;
    if (length > 35 * 1024 * 1024) throw new Error('Video output exceeds 35 MB.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
