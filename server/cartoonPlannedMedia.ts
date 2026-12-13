import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CartoonStoryScene } from '../src/data/cartoonStoryPlan.ts';

const exec = promisify(execFile);
const inputArgs = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y'];

export async function cartoonizeSceneImage(source: string, output: string, preserveShading = false) {
  await exec('ffmpeg', [
    ...inputArgs, '-protocol_whitelist', 'file', '-threads', '1', '-max_pixels', '17000000', '-i', source,
    '-vf', preserveShading ? 'scale=1280:1280:force_original_aspect_ratio=decrease,format=rgb24' :
      "scale=1280:1280:force_original_aspect_ratio=decrease,format=rgb24," +
      "lutrgb=r='floor(val/32)*32+12':g='floor(val/32)*32+12':b='floor(val/32)*32+12'," +
      'eq=contrast=1.08:saturation=1.30,unsharp=5:5:0.65,format=rgb24',
    '-frames:v', '1', '-threads', '1', output,
  ], { timeout: 25_000 });
}

export async function encodePlannedCartoonScene(input: {
  source: string;
  motion?: boolean;
  signal?: AbortSignal;
  output: string;
  duration: number;
  aspect: string;
  effect: CartoonStoryScene['effect'];
}) {
  const [width, height] = input.aspect === '9:16' ? [720, 1280] : [1280, 720];
  const duration = input.duration;
  const fit = 'scale=' + width + ':' + height + ':force_original_aspect_ratio=decrease,' +
    'pad=' + width + ':' + height + ':(ow-iw)/2:(oh-ih)/2,setsar=1';
  const effectFilters = {
    none: 'null',
    fade: 'fade=t=in:d=0.4,fade=t=out:st=' + Math.max(0.5, duration - 0.4) + ':d=0.4',
    warm: 'colorbalance=rs=0.09:bs=-0.08,eq=saturation=1.12',
    monochrome: 'hue=s=0',
    zoom: "zoompan=z='min(max(zoom,pzoom)+0.0013,1.18)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=" + width + 'x' + height + ':fps=24',
  };
  const extend = input.motion ? 'tpad=stop_mode=clone:stop_duration=' + duration
    : 'trim=end_frame=1,loop=loop=-1:size=1:start=0,setpts=N/(24*TB)';

  await exec('ffmpeg', [
    ...inputArgs, '-protocol_whitelist', 'file', '-threads', '1', '-max_pixels', '17000000', '-i', input.source,
    '-map', '0:v:0', '-vf', [fit, extend, 'fps=24', effectFilters[input.effect] || 'null', 'setsar=1', 'format=yuv420p'].join(','),
    '-t', String(duration), '-an', '-c:v', 'libx264', '-threads', '2', '-preset', 'veryfast', '-crf', '23',
    '-movflags', '+faststart', input.output,
  ], { timeout: 75_000, signal: input.signal });
  const { stdout } = await exec('ffprobe', ['-v','error','-select_streams','v:0',
    '-show_entries','stream=codec_name,width,height,duration','-of','json',input.output],
    { timeout: 15000, signal: input.signal });
  const stream = JSON.parse(stdout).streams?.[0];
  if (stream?.codec_name !== 'h264' || stream.width !== width || stream.height !== height ||
      !(Math.abs(Number(stream.duration) - duration) < 0.1)) throw new Error('Scene video verification failed.');
  return Number(stream.duration);
}

// A four-bar original score. The renderer loops it under the dialogue.
export function cartoonScore(variation: number) {
  const rate = 48000;
  const samples = rate * 8;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  const notes = [0,4,7,12,9,7,4,2,5,9,12,9,7,2,4,7];
  for (let i = 0; i < samples; ++i) {
    const beat = Math.floor(i / (rate / 2));
    const t = i / rate - beat / 2;
    const phase = 2 * Math.PI * 261.626 * 2 ** (notes[(beat + variation * 4) % 16] / 12) * t;
    const envelope = Math.min(1, t * 85, (0.5 - t) * 40) * Math.exp(-5 * t);
    wav.writeInt16LE(Math.round(6300 * envelope * (Math.sin(phase) + 0.24 * Math.sin(2 * phase))), 44 + 2 * i);
  }
  return wav;
}

// Only receives Studio's normalized 48 kHz mono PCM files.
export function voiceSeconds(wav: Buffer) {
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') return 0;
  let pcm = false;
  for (let pos = 12; pos + 8 <= wav.length;) {
    const tag = wav.toString('ascii', pos, pos + 4);
    const size = wav.readUInt32LE(pos + 4);
    pos += 8;
    if (size > wav.length - pos) return 0;
    if (tag === 'fmt ' && size >= 16) pcm = wav.readUInt16LE(pos) === 1 &&
      wav.readUInt16LE(pos + 2) === 1 && wav.readUInt32LE(pos + 4) === 48000 && wav.readUInt16LE(pos + 14) === 16;
    if (tag === 'data' && pcm && size % 2 === 0) {
      for (let i = pos; i < pos + size; i += 2) if (Math.abs(wav.readInt16LE(i)) > 32) return size / 96000;
    }
    pos += size + (size % 2);
  }
  return 0;
}
