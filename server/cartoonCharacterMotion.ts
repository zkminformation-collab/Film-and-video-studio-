import { readFile, writeFile } from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';

export async function generateCartoonCharacterMotion(input: {
  image: string;
  output: string;
  prompt: string;
  duration: number;
  aspect?: '16:9' | '9:16';
}) {
  const apiKey = process.env.CARTOON_MOTION_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('AI character motion is not configured. Upload a moving MP4 for this shot or have the Studio administrator configure the video provider.');
  }

  const image = await readFile(input.image);
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 110_000 } });
  const request = {
    model: 'gemini-omni-1.2-flash',
    input: [
      { type: 'image' as const, data: image.toString('base64'), mime_type: 'image/png' },
      { type: 'text' as const, text: input.prompt },
    ],
    response_format: {
      type: 'video' as const, aspect_ratio: input.aspect ?? '9:16' as const,
      duration: `${Math.min(15, Math.max(3, Math.round(input.duration)))}s`,
    },
    generation_config: { video_config: { task: 'image_to_video' as const } },
  };
  let result;
  try {
    result = await ai.interactions.create(request);
  } catch {
    throw new Error('The AI video provider could not create motion. Check provider access and quota, or upload a moving MP4 for this shot.');
  }
  const data = result.output_video?.data;
  if (!data || data.length > 32 * 1024 * 1024) {
    throw new Error('The video provider did not return a usable MP4. Retry this shot or upload a moving clip.');
  }
  await writeFile(input.output, Buffer.from(data, 'base64'), { flag: 'wx' });
}
