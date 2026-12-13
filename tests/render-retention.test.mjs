import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {expireRenders,renderReport} from '../server/renderRetention.ts';

test('80 days, ownership scope, busy files, restored renders and symlinks', t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'studio-retention-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const now = Date.UTC(2026,11,13);
  const day = 86400000;
  const put = (name,age)=>{
    const file = path.join(dir,name);
    fs.writeFileSync(file,'test');
    fs.utimesSync(file,new Date(now-age*day),new Date(now-age*day));
  };
  const uuid = 'proj-9ad269fa-3888-43aa-9875-51732b84f045';
  put(uuid+'.mp4',80);
  put('proj-002.mp4',79);
  put('proj-003.mp4',81);
  put('proj-004.mp4',90);
  put('scene-1.mp4',90);
  put('proj-001.backup.mp4',90);
  fs.symlinkSync(path.join(dir,'scene-1.mp4'),path.join(dir,'proj-005.mp4'));
  const mine = [{id:uuid,name:'Test'},{id:'proj-002',name:'New'}];
  const report = renderReport(dir,mine,now);
  assert.deepEqual(report.videos.map(v=>[v.days,v.bytes]),[[0,4],[1,4]]);
  const projects = [...mine,{id:'proj-004',name:'Restored',renderJob:{renderedAt:new Date(now-day).toISOString()}}];
  assert.equal(expireRenders(dir,projects,id=>id==='proj-003',now-1).size,0);
  assert.deepEqual([...expireRenders(dir,projects,id=>id==='proj-003',now)],[uuid]);
  assert.equal(fs.readdirSync(dir).length,6);
  assert.equal(renderReport(dir,mine,now).videos.length,1);
  assert.deepEqual([...expireRenders(dir,projects,()=>false,now)],['proj-003']);
  assert.equal(expireRenders(dir,projects,()=>false,now).size,0);
});
