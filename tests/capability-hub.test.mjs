import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('Capability Hub persists all eight production capability records', async (t) => {
  const cwd = process.cwd();
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'zkmap-capability-hub-'));
  process.chdir(directory);
  t.after(() => process.chdir(cwd));

  const {
    getCapabilityHub,
    savePerformanceCapture,
    saveKannadaTranscript,
    sync3dAsset,
    checkFaceConsistency,
    switchAIProvider,
    createWorkerJob,
    updateRetention,
    runEndToEndTest,
  } = await import('../server/capabilityHubStore.ts');
  const owner = 'test-owner';

  assert.throws(() => savePerformanceCapture(owner, { consent: false }), /consent/i);
  let state = savePerformanceCapture(owner, { consent: true, characterId: 'anime-original-aoi-vale', name: 'Aoi test' });
  assert.equal(state.performanceCaptures.length, 1);

  state = saveKannadaTranscript(owner, {
    text: 'ಆಕಾಶದ ಮಾಯೆ ಆರಂಭವಾಯಿತು। ಪಾತ್ರವು ಹಳ್ಳಿಯಿಂದ ಹೊರಟಿತು.',
    removals: [{ start: 0, end: 8 }],
  });
  assert.equal(state.transcriptEdits[0].segments.length, 2);
  assert.equal(state.transcriptEdits[0].language, 'Kannada');

  state = sync3dAsset(owner, { name: 'Airship', checksum: 'a'.repeat(64), dependencies: ['body.glb', 'rig.glb'] });
  state = sync3dAsset(owner, { name: 'Airship', checksum: 'b'.repeat(64), dependencies: ['body.glb', 'rig.glb'] });
  assert.equal(state.assetVersions[0].version, 2);

  state = checkFaceConsistency(owner, { characterId: 'aoi', referenceChecksum: 'ref', candidateChecksum: 'ref' });
  assert.equal(state.faceChecks[0].status, 'consistent');
  state = checkFaceConsistency(owner, { characterId: 'aoi', referenceChecksum: 'ref', candidateChecksum: 'different' });
  assert.equal(state.faceChecks[0].status, 'needs_review');

  state = switchAIProvider(owner, { primary: 'Gemini', secondary: 'OpenRouter', primaryFailed: true, paidFallbackApproved: false });
  assert.equal(state.providerSwitches[0].status, 'fallback_blocked_paid_approval_required');
  state = switchAIProvider(owner, { primary: 'Gemini', secondary: 'OpenRouter', primaryFailed: true, paidFallbackApproved: true });
  assert.equal(state.providerSwitches[0].status, 'fallback_ready');

  state = createWorkerJob(owner, { type: 'CPU', task: 'Transcript edit' });
  state = createWorkerJob(owner, { type: 'GPU', task: 'Motion generation' });
  assert.equal(state.workers.length, 2);
  assert.ok(state.workers.every(job => job.status === 'completed'));

  state = updateRetention(owner, { action: 'add', name: 'Permanent MP4 candidate' });
  const itemId = state.retentionItems[0].id;
  state = updateRetention(owner, { action: 'permanent', id: itemId });
  assert.equal(state.retentionItems[0].permanentSave, true);

  fs.mkdirSync(path.join(directory, '.data'), { recursive: true });
  fs.writeFileSync(path.join(directory, '.data/cartoon-projects.json'), JSON.stringify([{
    id: 'project-1',
    ownerUserId: owner,
    fullStory: 'A complete story',
    characters: [{ id: 'character-1' }],
    storyProduction: { unit: { title: 'One' } },
    scenes: [{
      storyImageUrl: '/image.png',
      imageStatus: 'ready',
      dialogueAudioStatus: 'ready',
      subtitleStatus: 'ready',
    }],
    previewGenerated: true,
    finalApprovalConfirmed: true,
    renderJob: { verified: true, status: 'completed' },
  }]), 'utf8');
  state = runEndToEndTest(owner, { projectId: 'project-1' });
  assert.equal(state.endToEndTests[0].passed, true);
  assert.equal(state.endToEndTests[0].checks.length, 6);

  assert.equal(getCapabilityHub(owner).ownerUserId, owner);
  const other = getCapabilityHub('another-owner');
  assert.equal(other.ownerUserId, 'another-owner');
  assert.equal(other.performanceCaptures.length, 0);
  assert.equal(getCapabilityHub(owner).performanceCaptures.length, 1);
});
