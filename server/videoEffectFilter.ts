import { videoEffectLevels, videoEffectLooks, videoEffectPresetCount } from '../src/data/videoEffectPresets.ts';

const normalize = "[0:v:0]scale='min(960,iw)':'min(540,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=24";
const ink = "gblur=sigma=0.8,split[color][edge];[color]format=gbrp,lutrgb=r='floor(val/32)*32+16':g='floor(val/32)*32+16':b='floor(val/32)*32+16'[flat];[edge]format=gbrp,sobel=scale=0.65,negate[ink];[flat][ink]blend=all_mode=multiply";
const effects = [
  ink,
  'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
  'negate',
  'gblur=sigma=4',
  'unsharp=5:5:1.3',
  'edgedetect=low=0.06:high=0.22,negate',
  'noise=alls=20:allf=t',
  'vignette=PI/3',
  'hue=h=75:s=1.35',
  'hue=s=0',
] satisfies readonly string[] & { length: typeof videoEffectLooks.length };

export function videoEffectFilter(rawPreset: unknown): string | undefined {
  if (rawPreset === undefined) return normalize + ',' + ink + ',format=yuv420p[out]';
  if (typeof rawPreset !== 'string' || !/^[1-9]\d{0,5}$/.test(rawPreset)) return undefined;
  const preset = Number(rawPreset);
  if (preset > videoEffectPresetCount) return undefined;

  const index = preset - 1;
  const look = effects[Math.floor(index / videoEffectLevels ** 2)];
  const opacity = (Math.floor(index / videoEffectLevels) % videoEffectLevels + 1) / videoEffectLevels;
  const contrast = (0.6 + (index % videoEffectLevels) * 0.008).toFixed(3);
  return normalize + ',format=yuv420p,split[original][effect];[effect]' + look +
    ',format=yuv420p[styled];[original][styled]blend=all_mode=normal:all_opacity=' +
    (1 - opacity).toFixed(2) + ',eq=contrast=' + contrast + '[out]';
}
