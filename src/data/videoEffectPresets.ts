export const videoEffectLooks = [
  'Cartoon Ink', 'Sepia', 'Negative', 'Soft Focus', 'Sharp Detail',
  'Pencil Edges', 'Film Grain', 'Vignette', 'Color Shift', 'Black and White',
] as const;

export const videoEffectLevels = 100;
export const videoEffectPresetCount = videoEffectLooks.length * videoEffectLevels ** 2;

export function videoEffectPresetNumber(look: number, strength: number, contrast: number) {
  return look * videoEffectLevels ** 2 + (strength - 1) * videoEffectLevels + contrast;
}
