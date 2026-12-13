import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {timedFilm} from '../server/quickFilm.ts';
import {filmIdea} from '../src/data/quickFilm.ts';

test('title suggestions and requested runtime',()=>{
  assert.equal(filmIdea('ಕಾಡಿನ ಗೆಳೆಯರು','Kannada').genre,'ಪ್ರಾಣಿ ಸಾಹಸ');
  assert.equal(filmIdea('Secret door','English').genre,'Mystery');
  for (const value of [0,-1,1.5,181,null,'5']) assert.throws(()=>timedFilm('test','','English',value));
  for (const minutes of [1,5,20,180]){
    const film=timedFilm('Forest','','English',minutes);
    assert.equal(film.unit.scenes.reduce((sum,s)=>sum+s.seconds,0),minutes*60);
  }
});

test('one minute quick film returns only progress before a verified download',{timeout:120000},async t=>{
  const cwd=process.cwd();
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'quick-film-'));
  process.chdir(tmp);
  t.after(()=>{process.chdir(cwd);fs.rmSync(tmp,{recursive:true,force:true});});
  const studio=await import('../server/cartoonWorkflowStore.ts');
  const name='ಕಾಡಿನ ಗೆಳೆಯರು';
  const p=studio.createCartoonProject({name,storyPrompt:'',ownerUserId:'test',quickFilm:true,durationMinutes:1,
    language:'Kannada',animationStyle:'2D Cel-Shaded Cartoon'},timedFilm(name,'','Kannada',1));
  const speech=async text=>({mimeType:'audio/wav',audioBuffer:execFileSync(process.execPath,[
    fileURLToPath(new URL('../scripts/kannada-voice.mjs',import.meta.url)),'kn','155',text],{maxBuffer:4000000})});
  const state=studio.startQuickFilm(p.id,speech);
  assert.equal(studio.startQuickFilm(p.id,speech),state);
  assert.equal(studio.getVerifiedRenderMp4Path(p.id),null);
  while(studio.quickRunning(p.id)){
    assert.deepEqual(Object.keys(studio.quickStatus(p.id)).sort(),['phase','progress']);
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  const final=studio.quickStatus(p.id);
  assert.equal(final.phase,'ready',final.error);
  assert.equal(studio.getCartoonProject(p.id).watchedFinalPreview,false);
  const file=studio.getVerifiedRenderMp4Path(p.id).filePath;
  const duration=execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file]);
  assert.equal(Number(duration),60);
});
