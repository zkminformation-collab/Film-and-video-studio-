import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runProduction } from '../server/cartoonAuto.ts';

function fixture() {
  const p = { storyProduction: {}, scenes: [{ production: {}, imageStatus: 'ready', videoClipStatus: 'ready', dialogueAudioStatus: 'ready' }] };
  const calls = [];
  return { p, calls, read: () => p, media: async n => { calls.push(n); return p; },
    advance(n) {
      calls.push(n);
      if (n === 12) p.previewGenerated = true;
      if (n === 13) p.timelineAdded = true;
      if (n === 14) p.editingCompleted = true;
      return p;
    },
    render: async () => { calls.push('render'); p.renderJob = { verified: true, status: 'completed' }; return p; },
    verifiedFile: () => true, sync() {} };
}

test('review gate, approved render and repeat without duplicate work', async () => {
  const f = fixture();
  assert.equal((await runProduction('a', f)).status, 'awaiting_approval');
  assert.deepEqual(f.calls, [6,7,8,9,10,11,12,13,14]);
  f.p.finalApprovalConfirmed = true;
  for (let i = 0; i < 2; i++) assert.equal((await runProduction('a', f)).status, 'complete');
  assert.equal(f.calls.filter(x => x === 'render').length, 1);
  f.verifiedFile = () => false;
  assert.equal((await runProduction('a', f)).status, 'render_unverified');
});

test('stop at failed clip and reject concurrent production', async () => {
  const f = fixture();
  f.p.scenes[0].videoClipStatus = 'failed';
  const pending = runProduction('b', f);
  assert.equal((await runProduction('b', f)).status, 'busy');
  assert.equal((await pending).step, 7);
  assert.deepEqual(f.calls, [6,7]);
});

test('release lock on provider exception and refuse empty plan', async () => {
  const f = fixture();
  f.media = async () => { throw Error('offline'); };
  await assert.rejects(runProduction('c', f), /offline/);
  f.p.scenes = [];
  assert.equal((await runProduction('c', f)).status, 'open_story_production_first');
});
