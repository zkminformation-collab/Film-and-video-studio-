import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {placeCast} from '../server/cartoonCast.ts';
import {renderStoryboardDraft} from '../server/cartoonStoryboardDraft.ts';

test('hero on left, heroine on right in chapter and short opening frames',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cast-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{maxBuffer:5000000});
  const hero=path.join(dir,'hero.png'), heroine=path.join(dir,'heroine.png');
  for(const [name,color] of [[hero,'red'],[heroine,'blue']]) {
    ff('-f','lavfi','-i','color='+color+':s=96x140','-frames:v','1','-threads','1',name);
  }
  for(const [aspect,w,h] of [['16:9',1280,720],['9:16',720,1280]]) {
    const output=path.join(dir,'frame.png');
    await renderStoryboardDraft({setting:'forest',action:'walking',framing:'wide',aspect,sceneNumber:1,backgroundOnly:true,output});
    await placeCast(output,{hero,heroine},aspect,1);
    const rgb=ff('-i',output,'-pix_fmt','rgb24','-f','rawvideo','-');
    assert.equal(rgb.length,w*h*3);
    const pixel=x=>3*(Math.floor(h*0.74)*w+Math.floor(w*x));
    assert(rgb[pixel(0.27)]>230 && rgb[pixel(0.27)+2]<20);
    assert(rgb[pixel(0.73)+2]>230 && rgb[pixel(0.73)]<20);
  }
});

test('cast selection is scoped to the project and inherited by new chapters',async t=>{
  const cwd=process.cwd();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cast-db-'));
  process.chdir(dir);
  t.after(()=>{process.chdir(cwd);fs.rmSync(dir,{recursive:true,force:true});});
  const studio=await import('../server/cartoonWorkflowStore.ts');
  const {createCartoonStoryPlan,readCartoonStoryRequest}=await import('../server/cartoonStoryPlan.ts');
  const project=studio.createCartoonProject({name:'Forest',storyPrompt:'Two friends in a forest',ownerUserId:'cast-test'});
  const upload=color=>({name:color+'.png',mimeType:'image/png',dataUrl:'data:image/png;base64,'+
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color='+color+':s=96x140','-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','-']).toString('base64')});
  const hero=studio.setCartoonCast(project.id,'hero',null,upload('red'));
  const both=studio.setCartoonCast(project.id,'heroine',null,upload('blue'));
  assert.throws(()=>studio.setCartoonCast(project.id,'hero','not-in-this-project'));
  assert.throws(()=>studio.setCartoonCast(project.id,'other',null));
  assert.throws(()=>studio.removeReferenceAssetFromProject(project.id,hero.castIds.hero));
  const plan=await createCartoonStoryPlan(readCartoonStoryRequest({title:'Forest',premise:project.storyPrompt,format:'chapters',count:1}),
    {language:'Kannada',style:'2D Cartoon',aspect:'16:9'});
  studio.saveCartoonStoryPlan(project.id,plan);
  const child=studio.openCartoonStoryProduction(project.id,1);
  assert.deepEqual(child.castIds,both.castIds);
  const clear=studio.setCartoonCast(child.id,'hero',null);
  assert.equal(clear.castIds.hero,undefined);
  assert.equal(studio.setCartoonCast(child.id,'hero',hero.castIds.hero).castIds.hero,hero.castIds.hero);
  assert.equal(studio.getCartoonProject(project.id).castIds.hero,hero.castIds.hero);
});
