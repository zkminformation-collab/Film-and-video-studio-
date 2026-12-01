import express from 'express';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { readBillingIdentity } from './razorpayStore.ts';

const run = promisify(execFile);
const filter = "[0:v:0]scale='min(960,iw)':'min(540,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=24,gblur=sigma=0.8,split[color][edge];[color]format=gbrp,lutrgb=r='floor(val/32)*32+16':g='floor(val/32)*32+16':b='floor(val/32)*32+16'[flat];[edge]format=gbrp,sobel=scale=0.65,negate[ink];[flat][ink]blend=all_mode=multiply,format=yuv420p[out]";
const parseVideo = express.raw({ type: 'video/mp4', limit: '12mb', inflate: false });
let busy = false;

export const cartoonEffectRouter = express.Router();

cartoonEffectRouter.post('/', async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (!await readBillingIdentity(req.get('authorization'))) {
      return res.status(401).json({ error: 'Sign in to convert a video.' });
    }
  } catch {
    return res.status(503).json({ error: 'Sign-in verification is temporarily unavailable.' });
  }
  if (!req.is('video/mp4')) {
    return res.status(415).json({ error: 'Choose an MP4 video.' });
  }
  if (busy) {
    return res.status(429).json({ error: 'A video is being converted. Try again shortly.' });
  }
  busy = true;
  parseVideo(req, res, async (error?: { status?: number }) => {
    try {
      if (error?.status === 413) {
        return res.status(413).json({ error: 'Choose a video up to 12 MB.' });
      }
      if (error || !Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'The MP4 upload could not be read.' });
      }

      const workDir = await mkdtemp(join(tmpdir(), 'zkmap-cartoon-'));
      let video: Buffer;
      try {
        const input = join(workDir, 'input.mp4');
        const output = join(workDir, 'cartoon.mp4');
        await writeFile(input, req.body);
        await run('ffmpeg', [
          '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
          '-threads', '1', '-protocol_whitelist', 'file', '-f', 'mov', '-enable_drefs', '0', '-i', input,
          '-filter_complex_threads', '1', '-filter_complex', filter,
          '-map', '[out]', '-map', '0:a:0?', '-t', '15',
          '-c:v', 'libx264', '-threads', '1', '-preset', 'ultrafast', '-crf', '25',
          '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', output,
        ], { timeout: 30_000, maxBuffer: 64 * 1024, killSignal: 'SIGKILL' });
        video = await readFile(output);
      } finally {
        await rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
      return res.type('video/mp4').attachment('cartoon-effect.mp4').send(video);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT' || (err as { killed?: boolean }).killed) {
        return res.status(503).json({ error: 'Conversion is unavailable or took too long. Try a shorter video.' });
      }
      return res.status(422).json({ error: 'This MP4 could not be converted. Try another MP4.' });
    } finally {
      busy = false;
    }
  });
});
