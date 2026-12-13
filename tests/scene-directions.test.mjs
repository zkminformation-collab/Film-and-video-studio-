import test from 'node:test';
import assert from 'node:assert/strict';
import {timedFilm} from '../server/quickFilm.ts';
import {createCartoonStoryPlan,readCartoonStoryRequest} from '../server/cartoonStoryPlan.ts';

test('planned cues follow scene time, mood, framing and narration',async()=>{
  const {unit}=timedFilm('River adventure','The river made her smile. They went home.','English',1,'9:16');
  const [first,second]=unit.scenes;
  assert.match(first.imagePrompt,/9:16/);
  assert.equal(first.cues.ambience,'water');
  assert.match(first.cues.expression,/smile/);
  assert.equal(first.cues.voice,'narration');
  assert.equal(second.cues.voice,'instrumental');
  assert(second.cues.musicGain>first.cues.musicGain);
  assert.equal(second.cues.startSec,first.cues.endSec);
  assert.deepEqual(second.cues.faceCheckSec,[11.2,15,18.8]);
  assert.equal(unit.scenes.at(-1).cues.endSec,60);
  const plan=await createCartoonStoryPlan(readCartoonStoryRequest({title:'ಕಾಡಿನ ಕಥೆ',format:'chapters',count:2}),
    {language:'Kannada',style:'Cartoon',aspect:'16:9'});
  for(const chapter of plan.units){
    assert.equal(chapter.scenes[0].cues.startSec,0);
    assert.equal(chapter.scenes.at(-1).cues.endSec,17);
    for(const scene of chapter.scenes){
      assert.match(scene.audioDirection,/Kannada/);
      assert.match(scene.effectsDirection,/No face swaps/);
      assert.match(scene.imagePrompt,/facial proportions/);
    }
  }
});