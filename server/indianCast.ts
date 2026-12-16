import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';

const run = promisify(execFile);
const roles = ['hero','heroine'] as const;
export type LeadCast = Partial<Record<typeof roles[number], number>>;

export function readLeadCast(input?: LeadCast): LeadCast | undefined {
  if (!input) return;
  const cast: LeadCast = {};
  for (const role of roles) {
    const id = input[role];
    if (id === undefined) continue;
    if (!Number.isInteger(id) || id < 1 || id > 50) throw new Error('Invalid lead portrait selection.');
    cast[role] = id;
  }
  return Object.keys(cast).length ? cast : undefined;
}

export async function castImage(cast: LeadCast, prompt: string, aspect: string) {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error('Portrait-based image generation needs OpenAI Images. Upload your scene image in Step 6 or configure the provider.');
  const selected = readLeadCast(cast);
  if (!selected) throw new Error('Select a portrait first.');
  const body = new FormData();
  const labels: string[] = [];
  for (const role of roles) {
    const id = selected[role];
    if (!id) continue;
    const cell = (id-1)%25;
    const source = path.resolve('public','cast',role+Math.ceil(id/25)+'.webp');
    const x = Math.round(cell%5 * 1254/5)+3;
    const y = Math.round(Math.floor(cell/5) * 1254/5)+3;
    const {stdout} = await run('ffmpeg',['-v','error','-nostdin','-i',source,'-vf',
      'format=rgb24,crop=244:244:'+x+':'+y,'-frames:v','1','-threads','1','-f','image2pipe','-vcodec','png','pipe:1'],
      {encoding:'buffer',timeout:15000});
    body.append('image[]',new Blob([new Uint8Array(stdout)],{type:'image/png'}),role+'.png');
    labels.push('Image '+(labels.length+1)+' is the '+role);
  }
  body.set('model','gpt-image-1');
  body.set('size',aspect==='9:16'?'1024x1536':'1536x1024');
  body.set('prompt',labels.join('. ')+'. Use these Indian adult faces for the corresponding leads whenever present. Keep individual features distinct. Render one scene, no portrait grid or labels. '+prompt);
  const response = await fetch('https://api.openai.com/v1/images/edits', {
    method:'POST',headers:{Authorization:'Bearer '+key},body,signal:AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error('Portrait generation failed (HTTP '+response.status+'). Retry or upload the scene image.');
  const data = await response.json();
  const image = data?.data?.[0]?.b64_json;
  if (!image) throw new Error('No portrait-based image returned. Retry Step 6.');
  return {buffer:Buffer.from(image,'base64'),mimeType:'image/png',ext:'png',actualProvider:'OpenAI · Indian cast references'};
}
