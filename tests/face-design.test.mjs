import test from 'node:test';
import assert from 'node:assert/strict';
import {groups,readFace} from '../shared/faceDesign.ts';
import {readProfile} from '../shared/characterProfile.ts';
import {leadShapes} from '../src/components/cartoon/bodyShape.ts';

test('Each face control survives profile save and lead mapping',()=>{
  assert.equal(groups.length,20);
  const face={};
  for(const [,controls] of groups)for(const [key,,kind] of controls){
    assert.ok(!Object.hasOwn(face,key));
    face[key]=typeof kind==='number'?42:Array.isArray(kind)?kind[0]:kind;
  }
  const profile=readProfile({name:'A',role:'Hero',face});
  const shapes=leadShapes([{profile,role:profile.role}]);
  assert.deepEqual(shapes.hero.face,face);
  assert.equal(shapes.heroine,undefined);
});
test('Reject invalid controls and omit neutral values',()=>{
  for(const bad of [{eye:101},{tongue:-1},{lipColor:'red'},{teeth:'unknown'},[],{size:Infinity}])
    assert.throws(()=>readFace(bad));
  assert.deepEqual(readFace({width:0,unrelated:1}),{});
  assert.equal(readProfile({name:'A',role:'Hero'}).face,undefined);
});