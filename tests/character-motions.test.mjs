import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {groups,motions,resolveMotion,validateMotion,motionDirection} from '../src/data/characterMotions.ts';
import {motionRig} from '../src/components/cartoon/motionRig.ts';

test('At least 100 unique presets in each of ten groups',()=>{
  assert.ok(groups.length>=10);
  for(const [k] of groups)assert.ok(motions.filter(m=>m.group===k).length>=100);
  for(const field of ['id','label'])assert.equal(new Set(motions.map(m=>m[field])).size,motions.length);
});
test('Automatic motion, explicit overrides and stable cast direction',()=>{
  assert.equal(resolveMotion(undefined,'ಆರ್ಯ ಓಡುತ್ತಾನೆ').group,'run');
  assert.equal(resolveMotion(undefined,'walk home').group,'walk');
  const v=validateMotion({id:'hands-2-5',custom:'  ನಮಸ್ಕಾರ  '});
  assert.equal(resolveMotion(v,'walk').group,'hands');
  const prompt=motionDirection(v,'walk','',{hero:23,heroine:45});
  assert.match(prompt,/Hero #23, Heroine #45/);assert.match(prompt,/ನಮಸ್ಕಾರ/);
  assert.throws(()=>validateMotion({id:'bad'}));
  assert.throws(()=>validateMotion({id:'auto',custom:'x'.repeat(401)}));
});
test('Every motion produces a finite, changing joint or facial pose',()=>{
  const bust=new T.Group();
  for(const name of ['Portrait','Neck','Shoulders']){
    const geo=new T.BoxGeometry(.02,.012,.02);geo.translate(0,-.01,.075);
    const part=new T.Mesh(geo,new T.MeshStandardMaterial());part.name=name;bust.add(part);
  }
  const rig=motionRig(bust);
  function pose(m,t){
    rig.pose(m,t);rig.root.updateMatrixWorld(true);
    const values=[...bust.children[0].geometry.attributes.position.array];
    rig.root.traverse(o=>values.push(...o.matrixWorld.elements));
    assert.ok(values.every(Number.isFinite),m.id);
    return values;
  }
  for(const m of motions)assert.notDeepEqual(pose(m,0),pose(m,.317),m.id);
});
