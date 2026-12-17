import test from 'node:test';
import assert from 'node:assert/strict';
import {verdict,passed} from '../src/components/cartoon/facePolicy.ts';
test('Missing, uncertain and ambiguous detections require review',()=>{
  for(const d of [[],[NaN],[-1],[.51],[.41,.42]])assert.equal(verdict(d),'unknown');
});
test('Separate clear matches and differences',()=>{
  assert.equal(verdict([.6]),'different');
  assert.equal(verdict([.75,.32]),'match');
});
test('Never approve partial or inconsistent scans',()=>{
  const five=Array(5).fill('match');
  assert.ok(passed(five));
  for(const rows of [five.slice(1),[...five,'different'],[...five,'unknown']])assert.ok(!passed(rows));
});
