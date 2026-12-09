import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { applySecurityHeaders, createApiRateLimiter } from '../server/securityMiddleware.ts';

test('security middleware sets headers and enforces API rate limits while keeping /health open', async (t) => {
  const app = express();
  app.use(applySecurityHeaders('https://studio.example.com'));
  app.use('/api', createApiRateLimiter({ windowMs: 10_000, maxRequests: 2 }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/ping', (_req, res) => res.json({ ok: true }));

  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;

  const r1 = await fetch(`${base}/ping`, { headers: { Origin: 'https://studio.example.com' } });
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r1.headers.get('access-control-allow-origin'), 'https://studio.example.com');

  const r2 = await fetch(`${base}/ping`);
  assert.equal(r2.status, 200);

  const r3 = await fetch(`${base}/ping`);
  assert.equal(r3.status, 429);
  assert.ok(Number(r3.headers.get('retry-after')) >= 1);

  const health = await fetch(`${base}/health`);
  assert.equal(health.status, 200);
});
