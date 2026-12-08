import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('Gemini TTS sends dialogue and delivery style as separate request fields', async () => {
  const requests = [];
  const response = { candidates: [{ content: { parts: [{ inlineData: { data: 'audio' } }] } }] };
  const client = {
    models: {
      generateContent: async request => {
        requests.push(request);
        return response;
      },
    },
  };
  const { generateGeminiTtsContent } = await import('../server/geminiTts.ts');
  const result = await generateGeminiTtsContent(client, {
    text: 'Keep the gate closed until sunrise.',
    style: 'Quiet urgent delivery',
    voiceName: 'Kore',
  });

  assert.equal(result, response);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'gemini-3.8-flash-lite-tts');
  assert.deepEqual(requests[0].contents[0].parts[0], {
    text: 'Keep the gate closed until sunrise.',
    speechMetadata: { style: 'Quiet urgent delivery' },
  });
  assert.deepEqual(requests[0].config, {
    responseModalities: ['AUDIO'],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
  });
});

test('image batches preserve successes, identify failures, and clean failed saves', async (t) => {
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

  const [{ generateStudioImages, ImageBatchAbortError }, { listLibraryUploadedAssets }] = await Promise.all([
    import('../server/aiImageStudioStore.ts'),
    import('../server/mediaLibraryStore.ts'),
  ]);
  const synthesize = async ({ variantIndex }) => ({
    buffer: Buffer.from(`image-${variantIndex}`),
    mimeType: 'image/png',
    ext: 'png',
    actualProvider: 'Test provider',
  });
  const save = ({ title }) => ({ id: title, title, url: `/test/${title}` });

  const complete = await generateStudioImages(
    { prompt: 'A story scene', count: 2 },
    { synthesize, save },
  );
  assert.deepEqual(complete.map(image => image.id), ['A story scene (#1)', 'A story scene (#2)']);
  assert.equal(complete.failures, undefined);

  const partial = await generateStudioImages(
    { prompt: 'A story scene', count: 3 },
    {
      synthesize: async params => {
        if (params.variantIndex === 1) throw new Error('isolated provider failure');
        return synthesize(params);
      },
      save,
    },
  );
  assert.deepEqual(partial.map(image => image.id), ['A story scene (#1)', 'A story scene (#3)']);
  assert.deepEqual(partial.failures, [{ index: 2, error: 'isolated provider failure' }]);

  let failedAttempts = 0;
  await assert.rejects(
    generateStudioImages(
      { prompt: 'A story scene', count: 2 },
      {
        synthesize: async ({ variantIndex }) => {
          failedAttempts += 1;
          throw new Error(`variant ${variantIndex + 1} failed`);
        },
        save,
      },
    ),
    { message: 'Image 1: variant 1 failed; Image 2: variant 2 failed' },
  );
  assert.equal(failedAttempts, 2);

  let batchWideAttempts = 0;
  await assert.rejects(
    generateStudioImages(
      { prompt: 'A story scene', count: 4 },
      {
        synthesize: async () => {
          batchWideAttempts += 1;
          throw new ImageBatchAbortError('Provider returned HTTP 429.');
        },
        save,
      },
    ),
    { message: 'Image 1: Provider returned HTTP 429.' },
  );
  assert.equal(batchWideAttempts, 1);

  let successfulThenBatchWideAttempts = 0;
  const savedBeforeBatchFailure = await generateStudioImages(
    { prompt: 'A story scene', count: 4 },
    {
      synthesize: async params => {
        successfulThenBatchWideAttempts += 1;
        if (params.variantIndex === 1) throw new ImageBatchAbortError('Provider returned HTTP 429.');
        return synthesize(params);
      },
      save,
    },
  );
  assert.deepEqual(savedBeforeBatchFailure.map(image => image.id), ['A story scene (#1)']);
  assert.deepEqual(savedBeforeBatchFailure.failures, [{ index: 2, error: 'Provider returned HTTP 429.' }]);
  assert.equal(successfulThenBatchWideAttempts, 2);

  await assert.rejects(
    generateStudioImages(
      { prompt: 'A story scene', count: 1 },
      { synthesize: async () => { throw new Error('one image unavailable'); }, save },
    ),
    { message: 'one image unavailable' },
  );
  await assert.rejects(
    generateStudioImages({ prompt: 'A story scene', provider: 'auto', count: 1, requireGeneratedImage: true }),
    { message: 'Scene image generation is unavailable. Upload an image for this scene to continue.' },
  );
  await assert.rejects(
    generateStudioImages({ prompt: 'A story scene', provider: 'openai', count: 2, requireGeneratedImage: true }),
    { message: /^Image 1: OPENAI_API_KEY is not configured/ },
  );

  fs.mkdirSync(path.join(tempDir, '.data', 'ai-image-studio.json'), { recursive: true });
  let storageFailureAttempts = 0;
  await assert.rejects(
    generateStudioImages(
      { prompt: 'A story scene', count: 3 },
      {
        synthesize: async params => {
          storageFailureAttempts += 1;
          return synthesize(params);
        },
      },
    ),
    { message: /Image 1: .*Partial image artifacts were removed\./ },
  );
  assert.equal(storageFailureAttempts, 1);
  assert.deepEqual(listLibraryUploadedAssets(), []);
  assert.deepEqual(fs.readdirSync(path.join(tempDir, '.data', 'library-uploads')), []);
});
