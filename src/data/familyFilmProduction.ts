export interface FamilyFilmCharacter {
  id: string;
  name: string;
  nameKn: string;
  role: string;
  roleKn: string;
  age: string;
  appearancePrompt: string;
  consistencySeed: string;
  voiceProfile: string;
  expressionDefaults: string[];
  signatureProp: string;
  primaryColor: string;
}

export const FAMILY_FILM_CHARACTERS: FamilyFilmCharacter[] = [
  {
    id: 'mira',
    name: 'Mira',
    nameKn: 'ಮೀರಾ',
    role: 'Curious 10-year-old hero',
    roleKn: 'ಕುತೂಹಲಿ 10 ವರ್ಷದ ಕಥಾನಾಯಕಿ',
    age: '10',
    appearancePrompt: 'Slim 10-year-old Indian girl with warm brown skin, black shoulder-length wavy hair, amber round spectacles, teal jacket, yellow scarf, purple boots, and a star-map satchel',
    consistencySeed: 'FAMILY-MIRA-SEED-01',
    voiceProfile: 'Kannada & English young female, bright and empathetic',
    expressionDefaults: ['curious', 'brave', 'surprised', 'happy'],
    signatureProp: 'Folded brass star map',
    primaryColor: '#14b8a6',
  },
  {
    id: 'arun',
    name: 'Arun',
    nameKn: 'ಅರುಣ',
    role: 'Father and village engineer',
    roleKn: 'ತಂದೆ ಮತ್ತು ಹಳ್ಳಿ ಯಂತ್ರಗಾರ',
    age: '38',
    appearancePrompt: 'Kind Indian father with short black hair, light beard, green work shirt, brown tool vest, rolled sleeves, and round silver watch',
    consistencySeed: 'FAMILY-ARUN-SEED-02',
    voiceProfile: 'Kannada & English adult male, warm and steady',
    expressionDefaults: ['patient', 'proud', 'concerned', 'joyful'],
    signatureProp: 'Copper multitool',
    primaryColor: '#22c55e',
  },
  {
    id: 'nila',
    name: 'Nila',
    nameKn: 'ನೀಲಾ',
    role: 'Mother and astronomer',
    roleKn: 'ತಾಯಿ ಮತ್ತು ಖಗೋಳ ವಿಜ್ಞಾನಿ',
    age: '36',
    appearancePrompt: 'Calm Indian mother with dark braided hair, blue cardigan, ivory saree-inspired field coat, star-pin earrings, and a digital observation journal',
    consistencySeed: 'FAMILY-NILA-SEED-03',
    voiceProfile: 'Kannada & English adult female, reassuring narrator',
    expressionDefaults: ['observant', 'loving', 'determined', 'relieved'],
    signatureProp: 'Observation journal',
    primaryColor: '#3b82f6',
  },
  {
    id: 'ravi',
    name: 'Grandfather Ravi',
    nameKn: 'ತಾತ ರವಿ',
    role: 'Village storykeeper',
    roleKn: 'ಹಳ್ಳಿ ಕಥೆಗಾರ',
    age: '68',
    appearancePrompt: 'Elderly Indian grandfather with silver moustache and neat white hair, ochre shawl, handwoven cream vest, wooden cane, and brass telescope',
    consistencySeed: 'FAMILY-RAVI-SEED-04',
    voiceProfile: 'Kannada & English elderly male, gentle storyteller',
    expressionDefaults: ['wise', 'playful', 'nostalgic', 'proud'],
    signatureProp: 'Brass telescope',
    primaryColor: '#f59e0b',
  },
  {
    id: 'pip',
    name: 'Pip',
    nameKn: 'ಪಿಪ್',
    role: 'Mechanical starbird companion',
    roleKn: 'ಯಾಂತ್ರಿಕ ನಕ್ಷತ್ರ ಹಕ್ಕಿ',
    age: 'Ageless',
    appearancePrompt: 'Small palm-sized mechanical starbird made of brushed gold and teal metal, amber glass eyes, rotating brass wing-feathers, and tiny star antenna',
    consistencySeed: 'FAMILY-PIP-SEED-05',
    voiceProfile: 'Kannada & English synthetic chirps with text subtitles',
    expressionDefaults: ['curious', 'excited', 'protective', 'mischievous'],
    signatureProp: 'Glowing star core',
    primaryColor: '#fbbf24',
  },
];

export interface FamilyFilmChapter {
  number: number;
  title: string;
  titleKn: string;
  story: string;
  musicMood: string;
  sfxFamily: string[];
  primaryLocation: string;
}

export const FAMILY_FILM_CHAPTERS: FamilyFilmChapter[] = [
  { number: 1, title: 'The Last Star Map', titleKn: 'ಕೊನೆಯ ನಕ್ಷತ್ರ ನಕ್ಷೆ', story: 'Mira arrives in the village and notices that one constellation is missing.', musicMood: 'Wondering village theme', sfxFamily: ['Village ambience', 'Bird chirps', 'Soft chimes'], primaryLocation: 'Nila family courtyard' },
  { number: 2, title: 'A Light in the Hills', titleKn: 'ಬೆಟ್ಟದ ಬಣ್ಣದ ಬೆಳಕು', story: 'The family follows a strange light toward the forgotten observatory.', musicMood: 'Gentle discovery', sfxFamily: ['Walking gravel', 'Wind gust', 'Distant owl'], primaryLocation: 'Hill path' },
  { number: 3, title: 'The Locked Observatory', titleKn: 'ಮುಚ್ಚಿದ ವೀಕ್ಷಣಾಲಯ', story: 'Mira finds the locked door and a mark matching Pip’s star core.', musicMood: 'Mystery puzzle', sfxFamily: ['Door creak', 'Metal lock', 'Mechanical beep'], primaryLocation: 'Observatory entrance' },
  { number: 4, title: 'Pip Wakes Up', titleKn: 'ಪಿಪ್ ಎಚ್ಚರಗೊಂಡ', story: 'Pip wakes, projects a broken constellation, and asks for help.', musicMood: 'Playful wonder', sfxFamily: ['Magic chime', 'Sparkles', 'Servo whirr'], primaryLocation: 'Observatory hall' },
  { number: 5, title: 'The Missing Lens', titleKn: 'ಕಳೆದುಹೋದ ಕನ್ನಡಿ', story: 'Arun discovers that the main star lens is damaged and missing.', musicMood: 'Concerned problem-solving', sfxFamily: ['Tool handling', 'Glass rattle', 'Low tension pulse'], primaryLocation: 'Observatory dome' },
  { number: 6, title: 'Grandfather’s Tale', titleKn: 'ತಾತನ ಕಥೆ', story: 'Ravi explains the observatory’s final night and the inventor who left.', musicMood: 'Warm nostalgic strings', sfxFamily: ['Cane tap', 'Fireplace crackle', 'Story cue'], primaryLocation: 'Home living room' },
  { number: 7, title: 'The Hidden Workshop', titleKn: 'ಅಡಗಿದ ಕೆಲಸಮನೆ', story: 'The family finds tools, sketches and a route to the inventor’s workshop.', musicMood: 'Adventurous curiosity', sfxFamily: ['Cupboard slide', 'Paper rustle', 'Discovery chime'], primaryLocation: 'Workshop wall' },
  { number: 8, title: 'A Friend Behind the Door', titleKn: 'ಬಾಗಿಲ ಹಿಂದೆ ಗೆಳೆಯ', story: 'Mira meets the lonely inventor and learns why the machine stopped.', musicMood: 'Empathy and reveal', sfxFamily: ['Footsteps', 'Gate mechanism', 'Soft sigh'], primaryLocation: 'Inventor workshop' },
  { number: 9, title: 'One Broken Circuit', titleKn: 'ಒಂದು ಮುರಿದ ಸರ್ಕ್ಯೂಟ್', story: 'The team attempts a repair but must find a safer way to combine the parts.', musicMood: 'Building rhythm', sfxFamily: ['Circuit buzz', 'Riser', 'Tool impact'], primaryLocation: 'Workshop workbench' },
  { number: 10, title: 'Everyone’s Part', titleKn: 'ಪ್ರತಿಯೊಬ್ಬರ ಪಾತ್ರ', story: 'Mira maps, Arun rebuilds, Nila calibrates and Ravi steadies the family.', musicMood: 'Teamwork orchestral pulse', sfxFamily: ['Hands working', 'Power surge', 'Celebration tick'], primaryLocation: 'Observatory dome' },
  { number: 11, title: 'The Sky Opens', titleKn: 'ಆಕಾಶ ತೆರೆದು ಬಂದ', story: 'The repaired machine restores the constellation and the inventor is welcomed.', musicMood: 'Triumphant celestial score', sfxFamily: ['Machine startup', 'Lens rotation', 'Star sparkle'], primaryLocation: 'Observatory and village sky' },
  { number: 12, title: 'The Family Constellation', titleKn: 'ಕುಟುಂಬ ನಕ್ಷತ್ರರಾಶಿ', story: 'The village celebrates, and the family creates a constellation of their own.', musicMood: 'Warm family finale', sfxFamily: ['Clapping', 'Lantern bells', 'Final whoosh'], primaryLocation: 'Village courtyard' },
];

export const FAMILY_FILM_SFX_TARGET = 100000;

