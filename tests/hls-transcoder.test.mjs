import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildHlsMasterPlaylist,
  buildHlsRenditionArgs,
  DEFAULT_HLS_RENDITIONS,
  transcodeVideoToHls,
} from '../server/hlsTranscoder.ts';

test('buildHlsMasterPlaylist emits adaptive 480p, 720p, and 1080p stream entries', () => {
  const manifest = buildHlsMasterPlaylist();
  assert.match(manifest, /#EXTM3U/);
  assert.match(manifest, /RESOLUTION=854x480/);
  assert.match(manifest, /480p\/index\.m3u8/);
  assert.match(manifest, /720p\/index\.m3u8/);
  assert.match(manifest, /1080p\/index\.m3u8/);
});

test('buildHlsRenditionArgs builds safe FFmpeg args for VOD HLS output', () => {
  const args = buildHlsRenditionArgs('/tmp/in.mp4', '/tmp/out/480p', DEFAULT_HLS_RENDITIONS[0]);
  assert.equal(args.includes('-hls_playlist_type'), true);
  assert.equal(args.includes('vod'), true);
  assert.equal(args.at(-1)?.endsWith('index.m3u8'), true);
});

test('transcodeVideoToHls generates master.m3u8, rendition playlist, and thumbnail when ffmpeg is installed', async (t) => {
  let hasFfmpeg = true;
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  } catch {
    hasFfmpeg = false;
  }
  if (!hasFfmpeg) return;

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'zkmap-hls-test-'));
  t.after(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  const sampleInput = path.join(tmpDir, 'sample.mp4');
  execFileSync('ffmpeg', [
    '-y',
    '-f', 'lavfi', '-i', 'color=c=blue:s=640x360:d=2',
    '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
    '-t', '2',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac',
    sampleInput,
  ], { stdio: 'ignore' });

  const outDir = path.join(tmpDir, 'hls');
  const result = await transcodeVideoToHls({
    inputPath: sampleInput,
    outputDir: outDir,
    renditions: [DEFAULT_HLS_RENDITIONS[0]],
  });

  const master = await readFile(result.masterPlaylistPath, 'utf8');
  assert.match(master, /480p\/index\.m3u8/);
  const playlist = await readFile(result.renditions[0].playlistPath, 'utf8');
  assert.match(playlist, /#EXTM3U/);
  const thumbStat = await stat(result.thumbnailPath);
  assert.equal(thumbStat.size > 0, true);
});
