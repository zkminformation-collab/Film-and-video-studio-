// Offline load test. No API keys, project database or paid model calls.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

const count = Number(process.argv[2] || 240);
assert(Number.isInteger(count) && count >= 3 && count <= 240);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-load-'));
const cwd = process.cwd();
process.chdir(tmp);
try {
  const studio = await import('../server/cartoonWorkflowStore.ts');
  const { createCartoonStoryPlan, readCartoonStoryRequest } = await import('../server/cartoonStoryPlan.ts');
  const title = 'ಹಕ್ಕಿಯ ಪಯಣ';
  const plan = await createCartoonStoryPlan(readCartoonStoryRequest({
    title, premise: 'ಹಕ್ಕಿ ಗೂಡನ್ನು ಹುಡುಕಿತು', format: 'chapters', count: 1,
  }), { language: 'Kannada', style: '2D Cartoon', aspect: '16:9' });
  const unit = plan.units[0];
  const lines = ['ಹಕ್ಕಿ ಎಲ್ಲಿ ಹೋಯಿತು?', 'ನೋಡಿ, ಅಲ್ಲಿ ಮರ ಇದೆ.', 'ಹಕ್ಕಿ ಮನೆಗೆ ಹಾರಿತು.'];
  unit.scenes = Array.from({length: count}, (_, i) => ({
    ...unit.scenes[i % 3], title: 'Scene ' + (i + 1), dialogue: lines[i % 3],
    subtitle: lines[i % 3], seconds: 5, effect: ['fade','monochrome','zoom'][i % 3],
  }));
  const project = studio.createCartoonProject({name: title, storyPrompt: title, ownerUserId: 'offline-test'},
    {parentProjectId: 'fixture', planId: plan.id, storyTitle: title, format: 'chapters', unit});
  const {id} = project;
  const ff = (...args) => execFileSync('ffmpeg', ['-v','error','-y',...args]);
  const dir = '.data/cartoon-assets/';
  ff('-f','lavfi','-i','testsrc=size=320x180:rate=10','-frames:v',String(count),dir+'shot%d.png');
  const db = '.data/cartoon-projects.json';
  const data = JSON.parse(fs.readFileSync(db));
  for (const sc of data.find(p => p.id === id).scenes) {
    sc.storyImageUrl = '/api/cartoon-assets/shot' + sc.sceneNumber + '.png';
    sc.imageStatus = 'ready';
  }
  fs.writeFileSync(db, JSON.stringify(data));
  const voices = new Map();
  const speech = async line => {
    if (!voices.has(line)) voices.set(line, execFileSync(process.execPath, [
      fileURLToPath(new URL('./kannada-voice.mjs', import.meta.url)), 'kn','150',line]));
    return {audioBuffer: voices.get(line), mimeType:'audio/wav'};
  };
  for (const step of [7,8]) {
    console.log('Starting',step, count);
    const result = await studio.preparePlannedCartoonMedia(id,step,speech);
    for (const sc of result.scenes) assert.equal(step === 7 ? sc.videoClipStatus : sc.dialogueAudioStatus,'ready',sc.lastError);
  }
  for (const step of [9,10,11,12,13,14]) {
    const state = studio.runCartoonWorkflowStep(id,step);
    if (step === 11) assert(state.scenes.every(sc => sc.syncStatus === 'synced' && sc.musicSfxStatus === 'ready' && sc.vfxStatus === 'ready'));
  }
  studio.confirmFinalProjectApproval(id,true);
  console.log('Rendering');
  const result = await studio.renderAndVerifyCartoonMp4(id,speech);
  assert(result.renderJob.verified,result.renderJob.errorMessage);
  const {filePath} = studio.getVerifiedRenderMp4Path(id);
  const info = JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,duration:format=duration','-of','json',filePath]));
  assert(Math.abs(Number(info.format.duration)-count*5)<0.12);
  for (const time of [1, count*2.5, count*5-1]) {
    assert(ff('-ss',String(time),'-i',filePath,'-frames:v','1','-f','image2pipe','-c:v','png','-').length > 100);
  }
  const server = createServer((req,res)=>fs.createReadStream(filePath).pipe(res));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const response = await fetch('http://127.0.0.1:'+server.address().port+'/film.mp4');
    const digest = createHash('sha256');
    for await (const chunk of response.body) digest.update(chunk);
    assert.equal(digest.digest('hex'),createHash('sha256').update(fs.readFileSync(filePath)).digest('hex'));
    console.log('Offline download matched', info);
  } finally { server.close(); }
} finally {
  process.chdir(cwd);
  fs.rmSync(tmp,{recursive:true,force:true});
}
