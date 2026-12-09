import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createOttCatalogRouter } from '../server/ottCatalogRouter.ts';

const accounts = {
  user: { userId: 'viewer-1', isAdmin: false },
  admin: { userId: 'admin-1', isAdmin: true },
};

test('OTT catalog routes support public browse, kids filter, watch history, reports, and admin access', async (t) => {
  const app = express();
  app.use(express.json());
  app.use(
    '/api/ott',
    createOttCatalogRouter(async (header) => accounts[header?.replace(/^Bearer /, '')] ?? null),
  );

  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/ott`;

  const catRes = await fetch(`${base}/categories`);
  assert.equal(catRes.status, 200);
  const catData = await catRes.json();
  assert.equal(catData.categories.some((c) => c.slug === 'kannada-cartoons'), true);

  const kidsRes = await fetch(`${base}/titles?kidsOnly=true`);
  assert.equal(kidsRes.status, 200);
  const kidsData = await kidsRes.json();
  assert.equal(kidsData.titles.length >= 2, true);
  assert.equal(kidsData.titles.every((item) => item.isKids === true), true);

  const slugRes = await fetch(`${base}/titles/forest-fireflies`);
  assert.equal(slugRes.status, 200);
  const slugData = await slugRes.json();
  assert.equal(slugData.title.slug, 'forest-fireflies');

  assert.equal((await fetch(`${base}/titles/missing-slug`)).status, 404);
  assert.equal((await fetch(`${base}/watch-history`)).status, 401);

  const saveHistory = await fetch(`${base}/watch-history`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user' },
    body: JSON.stringify({ episodeId: 'ep-fireflies-1', progressSec: 9 }),
  });
  assert.equal(saveHistory.status, 200);

  const getHistory = await fetch(`${base}/watch-history`, {
    headers: { Authorization: 'Bearer user' },
  });
  assert.equal(getHistory.status, 200);
  const historyBody = await getHistory.json();
  assert.equal(historyBody.history[0].progressSec, 9);

  const reportRes = await fetch(`${base}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ titleId: 'title-forest-fireflies', reason: 'playback_error', details: 'Buffer test' }),
  });
  assert.equal(reportRes.status, 201);

  const nonAdminCreate = await fetch(`${base}/admin/titles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user' },
    body: JSON.stringify({ title: 'Blocked', slug: 'blocked' }),
  });
  assert.equal(nonAdminCreate.status, 403);

  const adminCreate = await fetch(`${base}/admin/titles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin' },
    body: JSON.stringify({
      title: 'Kaveri Tales',
      slug: 'kaveri-tales',
      type: 'series',
      categorySlug: 'kannada-cartoons',
      language: 'Kannada',
      isKids: true,
      description: 'Animated Kannada stories.',
    }),
  });
  assert.equal(adminCreate.status, 201);
  const createdBody = await adminCreate.json();

  const addEp = await fetch(`${base}/admin/titles/${createdBody.title.id}/episodes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin' },
    body: JSON.stringify({
      seasonNo: 1,
      epNo: 1,
      name: 'Episode 1',
      fallbackMp4Url: '/assets/cartoon-samples/ocean-buoy.mp4',
      durationSec: 12,
    }),
  });
  assert.equal(addEp.status, 201);
});
