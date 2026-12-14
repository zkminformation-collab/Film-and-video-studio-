import type { CharacterProfile } from '../types';

type AnimeCharacterPreset = Omit<CharacterProfile, 'avatarUrl'> & {
  palette: { background: string; hair: string; outfit: string; skin: string; eyes: string };
};

const animeStyleLock =
  'Original anime cel-shaded character, clean expressive linework, consistent face proportions, distinctive eye design, repeat the same hair, outfit and color palette in every scene.';

function createAnimeAvatar(palette: AnimeCharacterPreset['palette']) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    <defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="${palette.background}"/><stop offset="1" stop-color="#101a34"/></linearGradient></defs>
    <rect width="160" height="160" rx="24" fill="url(#bg)"/>
    <path d="M22 160c4-35 25-53 58-53s54 18 58 53" fill="${palette.outfit}"/>
    <path d="M44 76c-8-30 4-55 36-57 33 0 47 23 37 58l-8 22H51z" fill="${palette.hair}"/>
    <ellipse cx="80" cy="72" rx="31" ry="38" fill="${palette.skin}"/>
    <path d="M47 64c1-32 19-46 39-46 23 0 37 16 39 40-12-5-21-13-27-23-11 13-27 21-51 25z" fill="${palette.hair}"/>
    <path d="M58 70c6-7 14-7 20 0M83 70c6-7 14-7 20 0" fill="none" stroke="#24304b" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="68" cy="77" rx="6" ry="9" fill="${palette.eyes}"/><ellipse cx="94" cy="77" rx="6" ry="9" fill="${palette.eyes}"/>
    <circle cx="70" cy="74" r="2" fill="#fff"/><circle cx="96" cy="74" r="2" fill="#fff"/>
    <path d="M73 94q7 6 14 0" fill="none" stroke="#9e4e63" stroke-width="2" stroke-linecap="round"/>
    <path d="M50 111q30 18 60 0" fill="none" stroke="${palette.background}" stroke-width="5"/>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const presets: AnimeCharacterPreset[] = [
  {
    id: 'anime-original-aoi-vale',
    name: 'AOI VALE',
    role: 'Lead Heroine / Sky Cartographer',
    archetype: 'Curious Explorer',
    actor: 'Original Anime Character Preset',
    age: '18',
    voiceModel: 'Kannada Anime Heroine · warm, clear, determined',
    physicalDescription: `${animeStyleLock} Short midnight-blue hair with a teal streak, gold eyes, navy flight jacket with brass compass badge, fingerless gloves, and a folded star map.`,
    psychologicalProfile: 'Observant and optimistic; learns to ask for help instead of carrying every risk alone.',
    dialogueSample: 'ಆಕಾಶದ ಪ್ರತಿಯೊಂದು ದಾರಿಗೂ ಒಂದು ಕಥೆಯಿದೆ. / Every route in the sky has a story.',
    palette: { background: '#315f91', hair: '#192a50', outfit: '#315f91', skin: '#e8b99a', eyes: '#e7b94f' },
  },
  {
    id: 'anime-original-ren-kestrel',
    name: 'REN KESTREL',
    role: 'Hero / Apprentice Mechanic',
    archetype: 'Inventive Loyalist',
    actor: 'Original Anime Character Preset',
    age: '19',
    voiceModel: 'Kannada Anime Hero · energetic, thoughtful',
    physicalDescription: `${animeStyleLock} Tousled copper hair, dark green eyes, charcoal mechanic coat with orange stitching, tool satchel, and a small brass gear pin.`,
    psychologicalProfile: 'Inventive and dependable; sometimes rushes into repairs before hearing the full plan.',
    dialogueSample: 'ಒಂದು ಸಣ್ಣ ಸ್ಪಾರ್ಕ್ ಸಾಕು—ಯಂತ್ರ ಮತ್ತೆ ಹಾಡುತ್ತದೆ. / One spark is enough to make the machine sing again.',
    palette: { background: '#a3573c', hair: '#813c2e', outfit: '#283548', skin: '#dca987', eyes: '#47876b' },
  },
  {
    id: 'anime-original-mei-lark',
    name: 'MEI LARK',
    role: 'Supporting Heroine / Field Medic',
    archetype: 'Calm Caregiver',
    actor: 'Original Anime Character Preset',
    age: '20',
    voiceModel: 'Kannada Anime Voice · gentle, confident',
    physicalDescription: `${animeStyleLock} Long plum-black braid, violet eyes, cream-and-lilac field jacket, compact medical pouch, and a crescent hair clip.`,
    psychologicalProfile: 'Patient and practical; protects the team while learning to set healthy boundaries.',
    dialogueSample: 'ಮೊದಲು ಉಸಿರೆಳೆ. ನಂತರ ಮುಂದಿನ ಹೆಜ್ಜೆ ಇಡೋಣ. / Breathe first. Then we take the next step.',
    palette: { background: '#785394', hair: '#392846', outfit: '#72578d', skin: '#edc5a5', eyes: '#8b6bc3' },
  },
  {
    id: 'anime-original-jun-sato',
    name: 'JUN SATO',
    role: 'Supporting Character / Strategist',
    archetype: 'Quiet Problem Solver',
    actor: 'Original Anime Character Preset',
    age: '18',
    voiceModel: 'Kannada Anime Voice · measured, analytical',
    physicalDescription: `${animeStyleLock} Straight black hair with a silver forelock, blue-grey eyes, teal scarf over a fitted travel coat, and a pocket notebook.`,
    psychologicalProfile: 'Analytical and kind; learns that not every problem can be solved from a map.',
    dialogueSample: 'ಎಲ್ಲ ಸುಳಿವುಗಳೂ ಒಂದೇ ಚಿತ್ರವನ್ನು ತೋರಿಸುತ್ತಿವೆ. / Every clue points to the same picture.',
    palette: { background: '#287b7c', hair: '#202738', outfit: '#236e73', skin: '#dbad8c', eyes: '#68a9d2' },
  },
  {
    id: 'anime-original-yuna-sol',
    name: 'YUNA SOL',
    role: 'Mentor / Airship Pilot',
    archetype: 'Seasoned Guide',
    actor: 'Original Anime Character Preset',
    age: '32',
    voiceModel: 'Kannada Anime Voice · poised, reassuring',
    physicalDescription: `${animeStyleLock} Wavy silver hair tied back, amber eyes, burgundy pilot coat with a sun-shaped clasp, leather gloves, and a weathered flight log.`,
    psychologicalProfile: 'Patient and courageous; encourages young crew members to make informed choices.',
    dialogueSample: 'ದಿಕ್ಕು ತಪ್ಪಿದರೂ, ಒಟ್ಟಿಗೆ ದಾರಿ ಹುಡುಕಬಹುದು. / Even when we lose direction, we can find the way together.',
    palette: { background: '#9b4d57', hair: '#bcc7d5', outfit: '#713d54', skin: '#e6b99b', eyes: '#d5973d' },
  },
  {
    id: 'anime-original-kai-morrow',
    name: 'KAI MORROW',
    role: 'Rival / Rescue Scout',
    archetype: 'Competitive Ally',
    actor: 'Original Anime Character Preset',
    age: '21',
    voiceModel: 'Kannada Anime Voice · brisk, playful',
    physicalDescription: `${animeStyleLock} Asymmetric ash-brown hair, bright cyan eyes, cobalt scout uniform with a yellow shoulder stripe, compact binoculars, and sturdy boots.`,
    psychologicalProfile: 'Competitive but fair; turns rivalry into cooperation when the crew needs both of their strengths.',
    dialogueSample: 'ನಿನ್ನಿಗಿಂತ ಒಂದು ಹೆಜ್ಜೆ ಮುಂದೆ—ಆದರೆ ತಂಡದ ಜೊತೆ. / One step ahead of you—and still with the team.',
    palette: { background: '#367bb4', hair: '#765a4c', outfit: '#285e9a', skin: '#d9aa89', eyes: '#53c3dd' },
  },
  {
    id: 'anime-original-tomo-pip',
    name: 'TOMO PIP',
    role: 'Comic Relief / Inventor',
    archetype: 'Big-Hearted Tinkerer',
    actor: 'Original Anime Character Preset',
    age: '18',
    voiceModel: 'Kannada Anime Voice · bright, humorous',
    physicalDescription: `${animeStyleLock} Fluffy dark-green hair, round hazel eyes, oversized mustard sweater under a tool apron, mismatched gloves, and a tiny wind-up bird.`,
    psychologicalProfile: 'Playful and generous; uses humor to calm others, then surprises the crew with clever ideas.',
    dialogueSample: 'ಯೋಜನೆ ಸಿದ್ಧ! ಸಣ್ಣ ಸ್ಪ್ಯಾನರ್ ಮಾತ್ರ ಕಾಣೆಯಾಗಿದೆ. / Plan ready! We are only missing the tiny wrench.',
    palette: { background: '#6f8b42', hair: '#36543b', outfit: '#a87832', skin: '#e6b894', eyes: '#7c9252' },
  },
  {
    id: 'anime-original-nari-ember',
    name: 'NARI EMBER',
    role: 'Antagonist / Archive Keeper',
    archetype: 'Misguided Protector',
    actor: 'Original Anime Character Preset',
    age: '27',
    voiceModel: 'Kannada Anime Voice · composed, guarded',
    physicalDescription: `${animeStyleLock} Long dark-red hair, amber eyes, midnight archive uniform with red piping, a brass key ring, and a half-cape marked with a geometric crest.`,
    psychologicalProfile: 'Protective and disciplined; believes secrecy prevents harm, then must face the cost of withholding the truth.',
    dialogueSample: 'ಈ ದಾಖಲೆಗಳು ಅಪಾಯಕರ. ಅವುಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವವರೆಗೆ ಕಾಯಿರಿ. / These records are dangerous. Wait until you understand them.',
    palette: { background: '#9a3e48', hair: '#542936', outfit: '#303044', skin: '#d6a181', eyes: '#d89a40' },
  },
];

export const ANIME_CHARACTER_PRESETS: CharacterProfile[] = presets.map(({ palette, ...character }) => ({
  ...character,
  avatarUrl: createAnimeAvatar(palette),
}));
