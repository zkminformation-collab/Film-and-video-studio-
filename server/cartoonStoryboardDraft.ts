import { execFile } from 'node:child_process';
import { writeFile, rm } from 'node:fs/promises';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';

const exec = promisify(execFile);

export async function renderStoryboardDraft(input: {
  backgroundOnly?: boolean;
  setting: string;
  action: string;
  framing: string;
  aspect: string;
  sceneNumber: number;
  output: string;
}) {
  const vertical = input.aspect === '9:16';
  const [w, h] = vertical ? [720, 1280] : [1280, 720];
  const seed = createHash('sha256').update(input.setting + input.action + input.sceneNumber).digest();
  const setting = input.setting + ' ' + input.action;
  const indoors = /ಮನೆ|ಕೊಠಡಿ|ಅರಮನೆ|indoor|room|palace/i.test(setting);
  const forest = /ಕಾಡು|ಅರಣ್ಯ|forest|woods/i.test(setting);
  const water = /ನದಿ|ಕೆರೆ|ಸಮುದ್ರ|river|lake|sea|coast/i.test(setting);
  const night = /ರಾತ್ರಿ|ಕತ್ತಲೆ|night|moon/i.test(setting);
  const sky = night ? '#27376e' : '#87cfee';
  const floor = night ? '#3d5472' : forest ? '#78a47a' : '#a8be77';
  const x = Math.round(w * (0.33 + seed[0] / 255 * 0.34));
  const y = Math.round(h * 0.68);
  const scale = input.framing === 'Close-up' ? 2.85 : input.framing === 'Medium Shot' ? 1.9 : 1.25;
  const background = indoors
    ? `<rect width="${w}" height="${h * 0.76}" fill="#e7bd8f"/><rect x="${w * 0.18}" y="${h * 0.16}" width="${w * 0.24}" height="${h * 0.29}" rx="18" fill="${sky}" stroke="#7c574b" stroke-width="14"/><path d="M${w * 0.30} ${h * 0.16}v${h * 0.29}" stroke="#7c574b" stroke-width="7"/>`
    : `<rect width="${w}" height="${h}" fill="${sky}"/><circle cx="${w * 0.79}" cy="${h * 0.19}" r="55" fill="#ffe8a2"/><path d="M0 ${h * 0.53}L${w * 0.22} ${h * 0.29} ${w * 0.41} ${h * 0.5} ${w * 0.66} ${h * 0.32} ${w} ${h * 0.53}V${h}H0Z" fill="${night ? '#465987' : '#8ab995'}"/><path d="M0 ${h * 0.57}Q${w * 0.44} ${h * 0.49} ${w} ${h * 0.6}V${h}H0Z" fill="${floor}"/>`;
  const feature = indoors ? `<path d="M0 ${h * 0.76}H${w}V${h}H0Z" fill="#ad795a"/>`
    : water ? `<path d="M${w * 0.12} ${h * 0.59}Q${w * 0.61} ${h * 0.58} ${w * 0.43} ${h}H${w * 0.21}Q${w * 0.47} ${h * 0.68} ${w * 0.12} ${h * 0.59}" fill="#59aec6"/>`
    : forest ? [0.11, 0.24, 0.76, 0.89].map((position, index) =>
      `<g transform="translate(${w * position} ${h * (0.52 + (index % 2) * 0.07)})"><rect x="-10" y="-40" width="20" height="100" fill="#715442"/><circle cy="-62" r="${45 + seed[index + 1] % 20}" fill="#376c59"/></g>`).join('')
    : `<g transform="translate(${w * 0.16} ${h * 0.48})"><rect x="-65" y="-4" width="130" height="96" fill="#f4cca0"/><path d="M-79 3L0 -52 79 3Z" fill="#b9635e"/><rect x="-14" y="41" width="30" height="51" fill="#715348"/></g><path d="M${w * 0.42} ${h * 0.57}L${w * 0.58} ${h * 0.57} ${w * 0.88} ${h}H${w * 0.16}Z" fill="#e8cda0"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${background}${feature}
    <g transform="translate(${x} ${y}) scale(${scale})">
      <ellipse cy="58" rx="44" ry="10" fill="#273443" opacity=".24"/>
      <path d="M-15 26L-18 50 -28 56M15 26L18 50 28 56" fill="none" stroke="#333f5a" stroke-width="10" stroke-linecap="round"/>
      <path d="M-19 -2L-37 20M19 -2L37 20" fill="none" stroke="#d4946a" stroke-width="9" stroke-linecap="round"/>
      <rect x="-23" y="-11" width="46" height="43" rx="13" fill="#d7a54c"/>
      <circle cy="-30" r="24" fill="#e6ae83"/>
      <path d="M-24 -33Q-26 -61 5 -55Q25 -53 24 -31L13 -43 -1 -36 -12 -41Z" fill="#302538"/>
      <circle cx="-8" cy="-29" r="2.7" fill="#302538"/><circle cx="8" cy="-29" r="2.7" fill="#302538"/>
      <path d="M-5 -20Q0 -17 5 -20" fill="none" stroke="#8f544c" stroke-width="2" stroke-linecap="round"/>
    </g></svg>`;
  const source = input.output + '.svg';
  await writeFile(source, input.backgroundOnly ? svg.slice(0, svg.lastIndexOf('<g transform="translate(')) + '</svg>' : svg, { flag: 'wx' });
  try {
    await exec('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
      '-f', 'image2', '-c:v', 'librsvg', '-protocol_whitelist', 'file', '-i', source,
      '-frames:v', '1', '-threads', '1', input.output], { timeout: 15_000 });
  } finally {
    await rm(source, { force: true });
  }
}
