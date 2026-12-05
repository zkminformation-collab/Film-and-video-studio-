import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import path from 'node:path';
import { catalogCharacter, characterCount, type CharacterMotion } from '../src/utils/animatedCharacterCatalog.ts';
import type { StoryboardProject } from './storyboardStore.ts';

const run = promisify(execFile);
const fps = 12;
const sampleRate = 16000;

export function resolveMotion(setting: string | undefined, action: string, dialogue: string): CharacterMotion {
  if (setting === 'idle' || setting === 'walk' || setting === 'wave' || setting === 'talk') return setting;
  if (/wav(e|es|ing)|ಬೀಸ/u.test(action)) return 'wave';
  if (/walk|stroll|ನಡೆ|ನಡಿಗ/u.test(action)) return 'walk';
  return dialogue || /speak|talk|ಮಾತ/u.test(action) ? 'talk' : 'idle';
}

export async function renderStoryboardMotion(
  board: StoryboardProject, dir: string,
  voice: (text: string) => Promise<{ audioBuffer: Buffer } | null>,
  background: (url: string) => string | undefined,
) {
  const shots = board.scenes.flatMap(scene => scene.shots.map(shot => ({ scene, shot })));
  if (!shots.length) throw new Error('Add a storyboard shot before exporting.');
  const plan = shots.map(({scene, shot}) => {
    const id = Number(/^catalog-(\d+)$/.exec(shot.characterId || '')?.[1]);
    if (!Number.isInteger(id) || id < 1 || id > characterCount) throw new Error('Choose a catalog character for shot ' + shot.shotNumber + ' in ' + scene.title);
    const seconds = Number(shot.durationSec);
    if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('Enter a positive shot duration.');
    return {scene, shot, id, seconds};
  });
  const clips = [];
  for (const [index, {scene, shot, id, seconds}] of plan.entries()) {
    const work = path.join(dir, 'frames');
    await mkdir(work);
    const dialogue = shot.dialogue?.trim() || '';
    const motion = resolveMotion(shot.catalogMotion, shot.action || '', dialogue);
    let pcm = Buffer.alloc(0);
    if (dialogue) {
      const speech = await voice(dialogue);
      if (!speech?.audioBuffer.length) throw new Error('Dialogue audio unavailable for shot ' + shot.shotNumber);
      await writeFile(path.join(work,'voice'), speech.audioBuffer);
      await run('ffmpeg',['-v','error','-i','voice','-f','s16le','-ac','1','-ar',String(sampleRate),'audio.pcm'],{cwd:work});
      pcm = await readFile(path.join(work,'audio.pcm'));
    }
    const frames = Math.ceil(Math.max(seconds, pcm.length / (2 * sampleRate)) * fps);
    const bg = scene.backgroundImageUrl ? background(scene.backgroundImageUrl) : undefined;
    if (scene.backgroundImageUrl && !bg) throw new Error('Use a saved Studio background for ' + scene.title);
    for (let frame = 0; frame < frames; frame++) {
      const time = frame / fps;
      let peak = 0;
      for (let sample = Math.floor(time * sampleRate); sample < Math.min(pcm.length / 2, (frame+1)*sampleRate/fps); sample += 8)
        peak = Math.max(peak, Math.abs(pcm.readInt16LE(sample * 2)));
      const mouth = dialogue ? Math.min(1,peak/12000) : motion === 'talk' ? Math.abs(Math.sin(time*11)) : 0;
      const {svg} = catalogCharacter(id,{ motion, time, mouth });
      const x = motion === 'walk' ? 35 + 300 * frame / Math.max(1,frames-1) : 208;
      const stage = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360">${bg ? '' : '<rect width="640" height="360" fill="#cee7f4"/><path d="M0 265 Q180 205 340 254 T640 232 V360 H0Z" fill="#94be98"/>'}<g transform="translate(${x} 56) scale(1.4)">${svg}</g></svg>`;
      await writeFile(path.join(work,frame+'.svg'),stage);
    }
    if (!pcm.length) await writeFile(path.join(work,'audio.pcm'), Buffer.alloc(2));
    const clip = 'shot-'+index+'.mp4';
    const args = ['-v','error','-framerate',String(fps),'-i','%d.svg','-f','s16le','-ar',String(sampleRate),'-ac','1','-i','audio.pcm'];
    if (bg) args.push('-loop','1','-framerate',String(fps),'-i',bg,'-filter_complex','[2:v]scale=640:360:force_original_aspect_ratio=increase,crop=640:360[base];[base][0:v]overlay=format=auto[v]','-map','[v]');
    else args.push('-map','0:v');
    args.push('-map','1:a','-af','apad','-t',String(frames/fps),'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-ar','48000',path.join(dir,clip));
    await run('ffmpeg',args,{cwd:work});
    clips.push("file '" + clip + "'");
    await rm(work,{recursive:true});
  }
  await writeFile(path.join(dir,'shots.txt'),clips.join('\n'));
  await run('ffmpeg',['-v','error','-f','concat','-safe','1','-i','shots.txt','-c','copy','-movflags','+faststart','storyboard.mp4'],{cwd:dir});
  return path.join(dir,'storyboard.mp4');
}
