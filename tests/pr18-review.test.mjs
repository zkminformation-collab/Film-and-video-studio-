import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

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
