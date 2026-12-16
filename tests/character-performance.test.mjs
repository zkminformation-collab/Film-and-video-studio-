import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {motionRig} from '../src/components/cartoon/motionRig.ts';
import {resolveMotion} from '../src/data/characterMotions.ts';
import {timedVoice,analyseVoice} from '../src/components/cartoon/voiceTrack.ts';

test('Mouth cues close at exact end, allow gaps, reject overlaps',()=>{
  const voice=timedVoice({mouthCues:[{start:0,end:.3,value:'D'},{start:.4,end:.7,value:'F'}]});
  assert.equal(voice.sample(.29).open,1);
  assert.equal(voice.sample(.3).open,0);
  assert.equal(voice.sample(.4).round,1);
  assert.equal(voice.sample(.7).round,0);
  assert.throws(()=>timedVoice({mouthCues:[{start:0,end:.4,value:'D'},{start:.3,end:.5,value:'X'}]}));
  assert.throws(()=>timedVoice({mouthCues:[{start:0,end:1,value:'unknown'}]}));
});
test('Audio energy follows the recording and returns to silence',()=>{
  const samples=Float32Array.from({length:24000},(_,i)=>i>6000&&i<18000 ? .4*Math.sin(i*.05):0);
  const v=analyseVoice(samples,24000);
  assert.equal(v.duration,1);assert.equal(v.sample(.1).open,0);
  assert.ok(v.sample(.5).open>.5);assert.equal(v.sample(.9).open,0);
});
test('Weighted limbs, stable head mesh and animated GLB tracks',()=>{
  const bust=new T.Group();
  for(const name of ['Portrait','Neck','Shoulders']){
    const part=new T.Mesh(new T.BoxGeometry(.03,.05,.02),new T.MeshStandardMaterial());
    part.geometry.translate(0,-.01,.07);part.name=name;bust.add(part);
  }
  const face=bust.children[0],base=face.geometry.attributes.position.array.slice();
  const rig=motionRig(bust);
  let count=0;
  rig.root.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    count++;
    assert.equal(m.skeleton.bones.length,29);
    const weights=m.geometry.attributes.skinWeight;
    for(let i=0;i<weights.count;i++)assert.ok(Math.abs(weights.getX(i)+weights.getY(i)-1)<1e-5);
  });
  assert.ok(count>15);
  const m=resolveMotion(undefined,'walk');
  rig.pose(m,.15,{open:.75,round:0,wide:0});
  assert.equal(face.morphTargetInfluences[0],.75);
  assert.ok(rig.root.getObjectByName('LeftArm').position.y<.2);
  for(const target of face.geometry.morphAttributes.position){
    for(let i=0;i<target.count;i++)if(base[i*3+1]>.009)assert.equal(target.getY(i),0);
  }
  const clip=rig.clip(m,timedVoice({mouthCues:[{start:0,end:.5,value:'F'}]}));
  assert.equal(clip.duration,.5);
  assert.equal(clip.tracks.find(t=>t.name==='Portrait.morphTargetInfluences').values[1],1);
  assert.ok(clip.validate());assert.deepEqual(face.geometry.attributes.position.array,base);
});
