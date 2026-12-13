import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sceneWorkerConfig, sceneWorkerReadiness} from '../server/scenePipeline/workerRoles.ts';

test('two CPU workers divide all active stages without overlap', () => {
  const visual = sceneWorkerConfig('visual');
  const audio = sceneWorkerConfig('audio');
  assert.deepEqual(audio.stages, [2]);
  assert.equal(visual.stages.includes(2), false);
  assert.deepEqual([...visual.stages, ...audio.stages].sort(), sceneWorkerConfig('all').stages);
  assert.equal(sceneWorkerReadiness([visual.id, audio.id]).online, true);
  assert.deepEqual(sceneWorkerReadiness([visual.id]).missingStages, [2]);
});

test('image, audio and video workers can also run separately', () => {
  const roles = ['image', 'audio', 'video'].map(sceneWorkerConfig);
  assert.deepEqual(roles.map(r => r.stages), [[0, 1], [2], [3, 5, 6]]);
  assert.equal(sceneWorkerReadiness(roles.map(r => r.id)).online, true);
});

test('legacy all-stage workers remain compatible and a typo fails closed', () => {
  assert.equal(sceneWorkerConfig(undefined).id, 1);
  assert.equal(sceneWorkerReadiness([1]).online, true);
  assert.equal(sceneWorkerReadiness([99]).online, false);
  assert.throws(() => sceneWorkerConfig('auido'), /SCENE_WORKER_ROLE/);
  assert.throws(() => sceneWorkerConfig(''), /SCENE_WORKER_ROLE/);
});

test('SQL claims and expired-lease handling are scoped to the worker role', () => {
  const source = readFileSync(new URL('../server/scenePipeline/worker.ts', import.meta.url), 'utf8');
  assert.match(source, /AND stage=ANY\(\$1::int\[\]\)/);
  assert.match(source, /AND stage=ANY\(\$2::int\[\]\)/);
  assert.match(source, /FOR UPDATE SKIP LOCKED/);
  assert.match(source, /\[lease,worker.stages,freeOnly\]/);
});
