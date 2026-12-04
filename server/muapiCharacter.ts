const api = 'https://api.muapi.ai/api/v1';

export async function generateMuapiCharacter(prompt: string, model: string) {
  const key = process.env.MUAPIAPP_API_KEY;
  if (!key) throw new Error('Set MUAPIAPP_API_KEY in the Studio server environment.');
  if (typeof model !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,199}$/i.test(model)) throw new Error('Enter a valid MuAPI LoRA model ID.');
  const headers = { 'Content-Type': 'application/json', 'x-api-key': key };
  const signal = AbortSignal.timeout(180_000);
  const submission = await fetch(api + '/sdxl-lora-image', {
    method: 'POST', headers, signal, redirect: 'error',
    body: JSON.stringify({ prompt, lora_model: model, lora_strength: 1, width: 1024, height: 1024, num_images: 1 }),
  });
  if (!submission.ok) throw new Error('MuAPI rejected the character request (HTTP ' + submission.status + ').');
  const { request_id } = await submission.json();
  if (typeof request_id !== 'string' || !request_id) throw new Error('MuAPI returned no request ID.');
  const resultUrl = api + '/predictions/' + encodeURIComponent(request_id) + '/result';
  while (!signal.aborted) {
    const response = await fetch(resultUrl, { headers, signal, redirect: 'error' });
    if (!response.ok) throw new Error('MuAPI result lookup failed (HTTP ' + response.status + ').');
    const result = await response.json();
    if (result.status === 'completed') {
      const output = result.outputs?.[0];
      if (typeof output !== 'string' || !output.startsWith('https://')) throw new Error('MuAPI returned no image URL.');
      const image = await fetch(output, { signal });
      const mimeType = image.headers.get('content-type')?.split(';')[0];
      if (!image.ok || !mimeType || !['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) throw new Error('MuAPI image download failed.');
      return { buffer: Buffer.from(await image.arrayBuffer()), mimeType, ext: mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice(6), actualProvider: 'MuAPI SDXL LoRA' };
    }
    if (['failed', 'cancelled', 'canceled'].includes(result.status)) throw new Error('MuAPI could not generate this character.');
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
  throw new Error('MuAPI character generation timed out.');
}
