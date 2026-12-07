import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('Gemini TTS keeps delivery guidance outside the transcript', () => {
  const source = read('server.ts');
  assert.match(source, /text:\s*params\.cleanText/);
  assert.match(source, /speechMetadata:\s*\{\s*style:/);
  assert.doesNotMatch(source, /text:\s*`Speak the following dialogue/);
});

test('partial image batches return saved images and per-image failures', () => {
  const store = read('server/aiImageStudioStore.ts');
  const route = read('server.ts');
  const ui = read('src/components/ai/AiImageGenerator.tsx');

  assert.match(store, /failures\.push/);
  assert.match(store, /results\.failures = failures/);
  assert.match(store, /results\.length === 0 && failures\.length > 0/);
  assert.match(route, /partial:\s*true/);
  assert.match(route, /failures:\s*images\.failures/);
  assert.match(ui, /data\.failures/);
});

test('single-image errors keep their original message while batch errors retain indices', async (t) => {
  const previousCwd = process.cwd();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'image-batch-errors-'));
  const providerKeys = ['OPENAI_API_KEY', 'STABILITY_API_KEY', 'BFL_API_KEY'];
  const savedProviderKeys = providerKeys.map((key) => process.env[key]);
  process.chdir(tempDir);
  providerKeys.forEach((key) => delete process.env[key]);
  t.after(() => {
    process.chdir(previousCwd);
    providerKeys.forEach((key, index) => {
      if (savedProviderKeys[index] === undefined) delete process.env[key];
      else process.env[key] = savedProviderKeys[index];
    });
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const { generateStudioImages } = await import('../server/aiImageStudioStore.ts');
  await assert.rejects(
    generateStudioImages({ prompt: 'A story scene', provider: 'auto', count: 1, requireGeneratedImage: true }),
    { message: 'Scene image generation is unavailable. Upload an image for this scene to continue.' },
  );
  await assert.rejects(
    generateStudioImages({ prompt: 'A story scene', provider: 'openai', count: 2, requireGeneratedImage: true }),
    { message: /Image 1: OPENAI_API_KEY is not configured.*Image 2: OPENAI_API_KEY is not configured/ },
  );
});
