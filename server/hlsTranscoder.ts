import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface HlsRenditionSpec {
  name: '480p' | '720p' | '1080p';
  width: number;
  height: number;
  videoBitrate: string;
  audioBitrate: string;
  bandwidth: number;
}

export const DEFAULT_HLS_RENDITIONS: HlsRenditionSpec[] = [
  { name: '480p', width: 854, height: 480, videoBitrate: '1000k', audioBitrate: '96k', bandwidth: 1150000 },
  { name: '720p', width: 1280, height: 720, videoBitrate: '2500k', audioBitrate: '128k', bandwidth: 2700000 },
  { name: '1080p', width: 1920, height: 1080, videoBitrate: '4500k', audioBitrate: '192k', bandwidth: 4800000 },
];

export function buildHlsMasterPlaylist(renditions: HlsRenditionSpec[] = DEFAULT_HLS_RENDITIONS): string {
  const lines = ['#EXTM3U', '#EXT-X-VERSION:3'];
  for (const r of renditions) {
    lines.push(`#EXT-X-STREAM-INF:BANDWIDTH=${r.bandwidth},RESOLUTION=${r.width}x${r.height}`);
    lines.push(`${r.name}/index.m3u8`);
  }
  return `${lines.join('\n')}\n`;
}

export function buildHlsRenditionArgs(
  inputPath: string,
  renditionDir: string,
  spec: HlsRenditionSpec,
): string[] {
  return [
    '-y',
    '-i',
    inputPath,
    '-vf',
    `scale=w=${spec.width}:h=${spec.height}:force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2`,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-profile:v',
    'main',
    '-crf',
    '21',
    '-b:v',
    spec.videoBitrate,
    '-c:a',
    'aac',
    '-b:a',
    spec.audioBitrate,
    '-ar',
    '48000',
    '-hls_time',
    '4',
    '-hls_playlist_type',
    'vod',
    '-hls_segment_filename',
    path.join(renditionDir, 'seg_%03d.ts'),
    path.join(renditionDir, 'index.m3u8'),
  ];
}

export async function transcodeVideoToHls(options: {
  inputPath: string;
  outputDir: string;
  renditions?: HlsRenditionSpec[];
  ffmpegBin?: string;
}): Promise<{
  masterPlaylistPath: string;
  thumbnailPath: string;
  renditions: Array<{ name: string; playlistPath: string }>;
}> {
  const ffmpeg = options.ffmpegBin || 'ffmpeg';
  const renditions = options.renditions && options.renditions.length > 0 ? options.renditions : DEFAULT_HLS_RENDITIONS;

  await mkdir(options.outputDir, { recursive: true });

  const thumbnailPath = path.join(options.outputDir, 'thumbnail.jpg');
  await execFileAsync(ffmpeg, ['-y', '-ss', '00:00:01', '-i', options.inputPath, '-frames:v', '1', '-q:v', '2', thumbnailPath]);

  const built: Array<{ name: string; playlistPath: string }> = [];
  for (const spec of renditions) {
    const dir = path.join(options.outputDir, spec.name);
    await mkdir(dir, { recursive: true });
    await execFileAsync(ffmpeg, buildHlsRenditionArgs(options.inputPath, dir, spec));
    built.push({ name: spec.name, playlistPath: path.join(dir, 'index.m3u8') });
  }

  const masterPlaylistPath = path.join(options.outputDir, 'master.m3u8');
  await writeFile(masterPlaylistPath, buildHlsMasterPlaylist(renditions), 'utf8');

  return { masterPlaylistPath, thumbnailPath, renditions: built };
}
