export function applyGreenScreenKey(pixels: Uint8ClampedArray, tolerance: number): void {
  const clampedTolerance = Math.max(0, Math.min(100, Number.isFinite(tolerance) ? tolerance : 0));
  const minimumGreen = 220 - clampedTolerance * 1.4;
  const minimumDominance = 60 - clampedTolerance * 0.4;

  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    if (green >= minimumGreen && green - Math.max(red, blue) >= minimumDominance) {
      pixels[index + 3] = 0;
    }
  }
}
