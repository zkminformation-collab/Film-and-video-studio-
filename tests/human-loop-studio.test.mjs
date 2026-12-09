import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createHumanLoopStudioRouter } from '../server/humanLoopStudioRouter.ts';

const accounts = {
  creator: { userId: 'creator-1', isAdmin: false },
  other: { userId: 'other-1', isAdmin: false },
};

test('Human-in-the-Loop pipeline enforces sequential approvals, QA checks, proxy preview, and export gating', async (t) => {
  const app = express();
  app.use(express.json());
  app.use(
    '/api/human-loop-studio',
    createHumanLoopStudioRouter(async (header) => accounts[header?.replace(/^Bearer /, '')] ?? null),
  );

  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/human-loop-studio`;

  const req = (suffix, token, method = 'GET', body) =>
    fetch(`${base}${suffix}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

  assert.equal((await req('', null)).status, 401);

  const created = await req('', 'creator', 'POST', {
    title: 'ಕಾಡಿನ ಕಥೆ',
    premise: 'A brave child finds a glowing lantern in the misty hills.',
    shotCount: 6,
  });
  assert.equal(created.status, 201);
  const { project } = await created.json();
  assert.equal(project.stageStatus.story_script, 'in_review');
  assert.equal(project.stageStatus.image_assets, 'locked');

  // Cannot skip directly to stage 2 before stage 1 approval
  assert.equal((await req(`/${project.id}/stages/image_assets/approve`, 'creator', 'POST')).status, 409);

  // Another user cannot access creator's project
  assert.equal((await req(`/${project.id}/qa`, 'other')).status, 404);

  // Approve stages 1 -> 4 sequentially
  for (const stage of ['story_script', 'image_assets', 'audio_voice', 'elements_vfx']) {
    const res = await req(`/${project.id}/stages/${stage}/approve`, 'creator', 'POST');
    assert.equal(res.status, 200);
  }

  // Export blocked before proxy preview & final approval
  assert.equal((await req(`/${project.id}/export-package`, 'creator')).status, 409);

  // Lower pause below 0.4s -> QA fails
  await req(`/${project.id}/shots/shot-1`, 'creator', 'PATCH', { pauseAfterSec: 0.1 });
  const qaFail = await (await req(`/${project.id}/qa`, 'creator')).json();
  assert.equal(qaFail.readyForFinalApproval, false);

  // Fix pause >= 0.4s and generate 480p proxy preview
  await req(`/${project.id}/shots/shot-1`, 'creator', 'PATCH', { pauseAfterSec: 0.5 });
  assert.equal((await req(`/${project.id}/proxy-preview`, 'creator', 'POST')).status, 200);

  // Final Stage 5 approval succeeds and unlocks YouTube/OTT export package
  assert.equal((await req(`/${project.id}/stages/qa_export/approve`, 'creator', 'POST')).status, 200);
  const pkgRes = await req(`/${project.id}/export-package`, 'creator');
  assert.equal(pkgRes.status, 200);
  const pkg = await pkgRes.json();
  assert.equal(pkg.exportPackage.youtubeFull.resolution, '1920x1080');
  assert.equal(pkg.exportPackage.youtubeShorts.resolution, '1080x1920');
  assert.match(pkg.exportPackage.ottWebsite.vttKannada, /^WEBVTT/);
});
