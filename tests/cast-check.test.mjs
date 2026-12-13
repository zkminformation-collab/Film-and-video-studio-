import test from 'node:test';
import assert from 'node:assert/strict';
import {faces,compareFaces} from '../src/utils/castCheck.ts';

function draw(items,raw=false){
  const width=320,height=160,data=new Uint8ClampedArray(width*height*4).fill(255);
  for(const [cx,kind] of items){
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const dx=x-cx,dy=y-70;
      if(dx*dx+dy*dy>48*48)continue;
      const eye=(Math.abs(dx)-16)**2+dy**2<25;
      const mouth=Math.abs(dx)<13&&Math.abs(dy-19)<2;
      const hair=dy< (kind?-10:-23);
      const rgb=eye||mouth||hair?[30,25,20]:kind?[110,170,245]:[245,176,100];
      data.set(rgb,(y*width+x)*4);
    }
  }
  return raw?Buffer.from(data):faces({width,height,data});
}
test('roles track movement and ambiguous or missing faces never pass',()=>{
  const hero=draw([[90,0]]),heroine=draw([[90,1]]);
  assert.equal(hero.length,1);
  assert.equal(heroine.length,1);
  assert.deepEqual(compareFaces([hero,heroine],draw([[80,1],[235,0]])),['similar','similar']);
  assert.deepEqual(compareFaces([hero],heroine),['review']);
  assert.deepEqual(compareFaces([hero],draw([])),['absent']);
  assert.deepEqual(compareFaces([[]],hero),['reference']);
  assert.deepEqual(compareFaces([hero,hero],hero),['uncertain','uncertain']);
  assert.deepEqual(compareFaces([hero],draw([[80,0],[230,0]])),['uncertain']);
});

import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('encoded moving cartoon flags a changed face and a missing face',t=>{
  const dir=mkdtempSync(join(tmpdir(),'cast-motion-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const out=join(dir,'motion.mp4');
  const frames=Array.from({length:30},(_,i)=>draw(i<20?[[80+3*i,i<10?0:1]]:[],true));
  execFileSync('ffmpeg',['-v','error','-f','rawvideo','-s','320x160','-pix_fmt','rgba','-r','10','-i','-',
    '-c:v','libx264','-pix_fmt','yuv420p',out],{input:Buffer.concat(frames)});
  const results=[0.36,1.5,2.64].map(time=>{
    const bytes=execFileSync('ffmpeg',['-v','error','-ss',String(time),'-i',out,'-frames:v','1','-f','rawvideo','-pix_fmt','rgba','-']);
    const frame=faces({width:320,height:160,data:new Uint8ClampedArray(bytes)});
    return compareFaces([draw([[90,0]])],frame)[0];
  });
  assert.deepEqual(results,['similar','review','absent']);
});