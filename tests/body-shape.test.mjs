import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildBody} from '../src/components/cartoon/skinnedBody.ts';
import {leadShapes,proportions} from '../src/components/cartoon/bodyShape.ts';

function model(profile){
  const bust=new T.Group();
  for(const name of ['Shoulders','Neck']){
    const part=new T.Mesh();part.name=name;bust.add(part);
  }
  return buildBody(bust,profile);
}
function width(rig,name){
  const geometry=rig.root.getObjectByName(name).geometry;
  geometry.computeBoundingBox();
  return geometry.boundingBox.getSize(new T.Vector3()).x;
}
test('Height scales the rig, including the 1.5m head joint and 156mm crown',()=>{
  for(const height of ['150','195']){
    const rig=model({height});
    const top=rig.root.getObjectByName('Head').localToWorld(new T.Vector3(0,.156,0));
    assert.ok(Math.abs(top.y-Number(height)/100)<1e-5);
    assert.equal(rig.joints.length,29);
  }
  assert.equal(proportions().scale,1);
});
test('Weight and build change the skinned torso and arm joints',()=>{
  const slim=model({bodyType:'Slim'}),athlete=model({bodyType:'Athletic'});
  assert.ok(width(athlete,'Shirt')>width(slim,'Shirt'));
  assert.ok(Math.abs(athlete.limbs[0].arm.position.x)>Math.abs(slim.limbs[0].arm.position.x));
  assert.ok(width(model({weight:'85'}),'Waist')>width(model({weight:'50'}),'Waist'));
  assert.ok(width(model({bodyType:'Heavy'}),'Waist')>width(model(),'Waist'));
});
test('Keep leads separate and do not apply a supporting profile to a lead',()=>{
  const cast=leadShapes([{role:'Supporting',profile:{height:'181'}},{role:'Heroine',profile:{height:'159'}},{role:'Heroine',profile:{height:'165'}}]);
  assert.equal(cast.hero,undefined);
  assert.equal(cast.heroine.height,'159');
});