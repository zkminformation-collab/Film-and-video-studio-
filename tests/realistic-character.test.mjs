import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import express from 'express';
import { createRealisticCharacterRouter } from '../server/realisticCharacterRouter.ts';
import {
  BLENDSHAPES_52,
  calculateStorageBudget,
  EXPRESSIONS_25,
  listRealisticCharacters,
  validateCharacterDna,
} from '../server/realisticCharacterStore.ts';

const accounts = {
  creator: { userId: 'creator-1', isAdmin: false },
  other: { userId: 'other-1', isAdmin: false },
  admin: { userId: 'admin-1', isAdmin: true },
};

test('1,00,000 Parametric Character DNA + Shared Assets stay strictly under 50 GB and schema is valid', async () => {
  const schemaRaw = await readFile(new URL('../schemas/character.schema.json', import.meta.url), 'utf8');
  const schema = JSON.parse(schemaRaw);
  assert.equal(schema.title, 'ZKMAP Studio Parametric 3D Character DNA');

  const budget = calculateStorageBudget(100_000);
  assert.equal(budget.within50GbLimit, true);
  assert.equal(budget.totalProjectedGb < 50, true);
  assert.equal(budget.naive500MbPerCharacterTb > 45, true);

  assert.equal(BLENDSHAPES_52.length, 52);
  assert.equal(EXPRESSIONS_25.length, 25);

  const starters = listRealisticCharacters();
  assert.equal(starters.length >= 20, true);
  for (const ch of starters) {
    const res = validateCharacterDna(ch);
    assert.equal(res.valid, true, `Expected ${ch.basicDetails.characterId} to validate: ${res.errors.join(', ')}`);
  }
});

test('/api/3d-characters supports catalog lookup, DNA creation, ownership, and Consistency Lock', async (t) => {
  const app = express();
  app.use(express.json());
  app.use(
    '/api/3d-characters',
    createRealisticCharacterRouter(async (header) => accounts[header?.replace(/^Bearer /, '')] ?? null),
  );

  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/3d-characters`;

  const metaRes = await fetch(`${base}/meta`);
  assert.equal(metaRes.status, 200);
  const meta = await metaRes.json();
  assert.equal(meta.blendshapesCount, 52);
  assert.equal(meta.storageBudget.within50GbLimit, true);

  assert.equal((await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401);

  const createdRes = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer creator' },
    body: JSON.stringify({
      characterName: 'ಶೇರು ಸಿಂಹ (Sheru)',
      gender: 'Male',
      age: 30,
      profession: 'Entrepreneur',
      role: 'Hero',
    }),
  });
  assert.equal(createdRes.status, 201);
  const { character } = await createdRes.json();
  assert.match(character.basicDetails.characterId, /^ZKM0/);

  // Non-owner cannot modify creator's character DNA
  const forbiddenPatch = await fetch(`${base}/${character.basicDetails.characterId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer other' },
    body: JSON.stringify({ activeExpression: 'happy' }),
  });
  assert.equal(forbiddenPatch.status, 403);

  // Costume Lock prevents outfit change until explicitly unlocked
  const lockedPatch = await fetch(`${base}/${character.basicDetails.characterId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer creator' },
    body: JSON.stringify({ costumeColourHex: '#FF0000' }),
  });
  assert.equal(lockedPatch.status, 409);

  // Expression and texture quality update succeeds while locks hold
  const okPatch = await fetch(`${base}/${character.basicDetails.characterId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer creator' },
    body: JSON.stringify({ activeExpression: 'happy', textureQuality: '8K' }),
  });
  assert.equal(okPatch.status, 200);
  const updated = await okPatch.json();
  assert.equal(updated.character.expressions.activeExpression, 'happy');
  assert.equal(updated.character.skin.textureQuality, '8K');
});
