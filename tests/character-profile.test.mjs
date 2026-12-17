import assert from 'node:assert/strict';
import test from 'node:test';
import {readProfile,describe,keys} from '../shared/characterProfile.ts';
const sample={name:'ಮೀರಾ',role:'Heroine',gender:'Female',age:'0',height:'155.5',weight:'52',bodyType:'Normal',skin:'Brown',nationality:'Indian',profession:'Artist',personality:'Kind',language:'ಕನ್ನಡ',style:'Cinematic'};
test('All profile fields and custom language survive validation',()=>{
  assert.equal(keys.length,13);
  assert.deepEqual(readProfile(sample),sample);
  assert.match(describe(sample),/155.5 cm/);
  assert.equal(readProfile({...sample,age:'100'}).age,'100');
});
test('Reject invalid age, dimensions, options and empty names',()=>{
  for(const patch of [{age:'101'},{age:'-1'},{age:'1.2'},{weight:'0'},{height:'NaN'},{name:' '},{role:'invalid'},{style:'bad'},{gender:'bad'},{bodyType:'bad'}])
    assert.throws(()=>readProfile({...sample,...patch}));
});
test('Minimal supporting character works without inventing an age',()=>{
  assert.equal(readProfile({role:'Supporting',name:'Ravi'}).age,'');
});