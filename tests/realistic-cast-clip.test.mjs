import test from 'node:test';
import assert from 'node:assert/strict';
import {clipSettings,renderCastClip} from '../src/components/cartoon/renderCastClip.ts';

test('Portrait and landscape MP4 settings preserve selected leads and timing',()=>{
  const a=clipSettings(5,true,{hero:1,heroine:50});
  assert.deepEqual(a.ids,['hero','heroine']);
  assert.deepEqual([a.width,a.height,a.frames],[720,1280,120]);
  const b=clipSettings(30,false,{heroine:1});
  assert.deepEqual(b.ids,['heroine']);
  assert.deepEqual([b.width,b.height,b.frames],[1280,720,720]);
  assert.ok(b.bitrate*30/8<10*1024*1024);
});
test('Refuse missing leads and invalid scene settings',()=>{
  for(const cast of [{},{hero:0},{hero:51},{heroine:2.2}])assert.throws(()=>clipSettings(5,false,cast));
  for(const n of [NaN,0,31])assert.throws(()=>clipSettings(n,true,{hero:1}));
});
test('Cancelled clip never opens the renderer',async()=>{
  const ctrl=new AbortController();ctrl.abort();
  await assert.rejects(renderCastClip({signal:ctrl.signal,cast:{hero:1},seconds:3}),{name:'AbortError'});
});
