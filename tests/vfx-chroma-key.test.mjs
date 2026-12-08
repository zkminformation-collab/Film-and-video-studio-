import test from 'node:test';
import assert from 'node:assert/strict';
import { applyGreenScreenKey } from '../src/utils/chromaKey.ts';

test('green-screen pixels become transparent while neutral pixels remain opaque', () => {
  const pixels = new Uint8ClampedArray([
    0, 255, 0, 255,
    128, 128, 128, 255,
  ]);

  applyGreenScreenKey(pixels, 45);

  assert.equal(pixels[3], 0);
  assert.equal(pixels[7], 255);
});

test('higher chroma tolerance keys less saturated green shades', () => {
  const pixels = new Uint8ClampedArray([100, 180, 90, 255]);

  applyGreenScreenKey(pixels, 10);
  assert.equal(pixels[3], 255);

  applyGreenScreenKey(pixels, 80);
  assert.equal(pixels[3], 0);
});
