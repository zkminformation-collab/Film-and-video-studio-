import pg from 'pg';
import { createHash } from 'node:crypto';

export const BLENDSHAPES_52: string[] = [
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight',
  'eyeBlinkLeft', 'eyeBlinkRight', 'eyeLookDownLeft', 'eyeLookDownRight',
  'eyeLookInLeft', 'eyeLookInRight', 'eyeLookOutLeft', 'eyeLookOutRight',
  'eyeLookUpLeft', 'eyeLookUpRight', 'eyeSquintLeft', 'eyeSquintRight',
  'eyeWideLeft', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawOpen', 'jawRight',
  'mouthClose', 'mouthDimpleLeft', 'mouthDimpleRight', 'mouthFrownLeft', 'mouthFrownRight',
  'mouthFunnel', 'mouthLeft', 'mouthLowerDownLeft', 'mouthLowerDownRight',
  'mouthPressLeft', 'mouthPressRight', 'mouthPucker', 'mouthRight',
  'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper',
  'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight',
  'noseSneerLeft', 'noseSneerRight', 'tongueOut',
];

export const EXPRESSIONS_25: Array<{ key: string; en: string; kn: string }> = [
  { key: 'happy', en: 'Happy', kn: 'ಸಂತೋಷ' },
  { key: 'sad', en: 'Sad', kn: 'ದುಃಖ' },
  { key: 'angry', en: 'Angry', kn: 'ಕೋಪ' },
  { key: 'fear', en: 'Fear', kn: 'ಭಯ' },
  { key: 'surprise', en: 'Surprise', kn: 'ಆಶ್ಚರ್ಯ' },
  { key: 'smile', en: 'Smile', kn: 'ಮುಗುಳ್ನಗೆ' },
  { key: 'laughing', en: 'Laughing', kn: 'ನಗುವುದು' },
  { key: 'crying', en: 'Crying', kn: 'ಅಳುವುದು' },
  { key: 'love', en: 'Love', kn: 'ಪ್ರೀತಿ' },
  { key: 'shy', en: 'Shy', kn: 'ನಾಚಿಕೆ' },
  { key: 'confused', en: 'Confused', kn: 'ಗೊಂದಲ' },
  { key: 'thinking', en: 'Thinking', kn: 'ಯೋಚನೆ' },
  { key: 'shocked', en: 'Shocked', kn: 'ಆಘಾತ' },
  { key: 'pain', en: 'Pain', kn: 'ನೋವು' },
  { key: 'tired', en: 'Tired', kn: 'ಆಯಾಸ' },
  { key: 'sleepy', en: 'Sleepy', kn: 'ನಿದ್ರೆ' },
  { key: 'proud', en: 'Proud', kn: 'ಹೆಮ್ಮೆ' },
  { key: 'jealous', en: 'Jealous', kn: 'ಅಸೂಯೆ' },
  { key: 'disappointed', en: 'Disappointed', kn: 'ನಿರಾಶೆ' },
  { key: 'nervous', en: 'Nervous', kn: 'ಆತಂಕ' },
  { key: 'suspicious', en: 'Suspicious', kn: 'ಅನುಮಾನ' },
  { key: 'excited', en: 'Excited', kn: 'ಉತ್ಸಾಹ' },
  { key: 'serious', en: 'Serious', kn: 'ಗಂಭೀರ' },
  { key: 'disgust', en: 'Disgust', kn: 'ಅಸಹ್ಯ' },
  { key: 'neutral', en: 'Neutral', kn: 'ಸಾಮಾನ್ಯ' },
];

export const BODY_REGIONS_19: string[] = [
  'Head', 'Neck', 'Shoulders', 'Chest', 'Back', 'Stomach', 'Waist',
  'Arms', 'Elbows', 'Wrists', 'Fingers', 'Nails', 'Thighs', 'Knees',
  'Legs', 'Feet', 'Toes', 'Muscles', 'Body Proportions',
];

export const RIG_SYSTEMS_15: string[] = [
  'Full Body Rig', 'Spine Rig', 'Neck Rig', 'Head Rig', 'Facial Rig',
  'Eye Rig', 'Jaw Rig', 'Lip Rig', 'Hand Rig', 'Finger Rig',
  'Leg Rig', 'Foot Rig', 'Muscle Rig', 'IK/FK System', 'Weight Painting',
];

export const PHYSICS_SYSTEMS_15: string[] = [
  'Hair Physics', 'Cloth Physics', 'Muscle Simulation', 'Gravity',
  'Body Collision', 'Foot Contact', 'Wind Effect', 'Rain Effect',
  'Water Interaction', 'Sweat Effect', 'Tears Simulation', 'Dust Effect',
  'Object Holding', 'Natural Body Movement', 'Shadow Interaction',
];

export const COSTUME_CATEGORIES_12 = [
  { name: "Men's Dresses", targetCount: 15000 },
  { name: "Women's Dresses", targetCount: 15000 },
  { name: "Children's Dresses", targetCount: 10000 },
  { name: 'Indian Traditional', targetCount: 10000 },
  { name: 'Village Costumes', targetCount: 5000 },
  { name: 'Office Dresses', targetCount: 5000 },
  { name: 'School Uniforms', targetCount: 5000 },
  { name: 'Professional Uniforms', targetCount: 5000 },
  { name: 'Historical Costumes', targetCount: 5000 },
  { name: 'Fantasy Costumes', targetCount: 5000 },
  { name: 'Footwear', targetCount: 10000 },
  { name: 'Accessories', targetCount: 10000 },
];

export const MOTION_CATEGORIES_18 = [
  { name: 'Walking', targetCount: 5000 },
  { name: 'Running', targetCount: 5000 },
  { name: 'Sitting', targetCount: 3000 },
  { name: 'Standing', targetCount: 3000 },
  { name: 'Talking', targetCount: 10000 },
  { name: 'Dancing', targetCount: 10000 },
  { name: 'Eating', targetCount: 3000 },
  { name: 'Drinking', targetCount: 2000 },
  { name: 'Sleeping', targetCount: 2000 },
  { name: 'Working', targetCount: 10000 },
  { name: 'Hand Gestures', targetCount: 10000 },
  { name: 'Facial Movements', targetCount: 10000 },
  { name: 'Sports', targetCount: 5000 },
  { name: 'Jumping', targetCount: 3000 },
  { name: 'Driving', targetCount: 3000 },
  { name: 'Family Activities', targetCount: 5000 },
  { name: 'Daily Life Activities', targetCount: 8000 },
  { name: 'Other Movements', targetCount: 3000 },
];

export const CHARACTER_MENU_25: string[] = [
  'Create New Character', 'AI Realistic Character Generator', 'Text to 3D Character',
  'Image to 3D Character', 'Upload Reference Photo', 'Upload 3D Model',
  'Face Editor', 'Body Editor', 'Skin Editor', 'Hair Editor',
  'Costume Editor', 'Accessories', 'Auto Rigging', 'Facial Expressions',
  'Motion Library', 'Voice Generator', 'Lip Sync', 'Character Physics',
  '360° Preview', 'Character Consistency Lock', 'Save Character',
  'Download Character', 'My Character Library', 'Add to Story', 'Add to Animation',
];

export interface Realistic3DCharacterDna {
  schemaVersion: '1.0.0';
  ownerUserId: string;
  shardPath: string;
  basicDetails: {
    characterId: string;
    characterName: string;
    gender: 'Male' | 'Female' | 'Other';
    age: number;
    heightCm: number;
    weightKg: number;
    bodyType: 'Slim' | 'Normal' | 'Athletic' | 'Heavy';
    skinColour: string;
    nationality: string;
    profession: string;
    personality: string;
    characterRole: 'Hero' | 'Heroine' | 'Supporting' | 'Antagonist' | 'Narrator';
    language: string;
    referenceImageUrl: string;
    characterStyle: 'Photorealistic' | 'Cinematic';
  };
  face: {
    headScale: number;
    faceShape: 'Round' | 'Oval' | 'Square' | 'Diamond';
    foreheadHeight: number;
    eyeColor: string;
    eyebrows: string;
    eyelashes: string;
    nose: string;
    lips: string;
    teeth: string;
    tongueRig: boolean;
    ears: string;
    cheeks: string;
    jawline: string;
    chin: string;
    beard: string;
    moustache: string;
    wrinkles: number;
    skinPores: number;
    scars: string;
    moles: string;
  };
  body: {
    baseMeshId: string;
    regions: string[];
    muscleDefinition: number;
    bodyProportions: Record<string, number>;
  };
  hair: {
    hairStyle: string;
    hairColour: string;
    hairLength: string;
    hairDensity: number;
    hairPhysics: boolean;
    groomingAssetId: string;
    beardSystem: string;
    moustacheSystem: string;
    eyebrowSystem: string;
    greyHairRatio: number;
    wetHair: boolean;
  };
  skin: {
    textureQuality: '1K' | '2K' | '4K' | '8K';
    format: 'ktx2';
    maps: Record<
      | 'baseColor'
      | 'normal'
      | 'roughness'
      | 'displacement'
      | 'ambientOcclusion'
      | 'subsurfaceScattering'
      | 'specular'
      | 'microDetail'
      | 'opacity'
      | 'wrinkle',
      string
    >;
  };
  costume: {
    category: string;
    assetId: string;
    colourHex: string;
    fabricTexture: string;
    clothPhysics: boolean;
    automaticBodyFitting: boolean;
    windMovement: boolean;
    wetClothesEffect: boolean;
    dustAndDirtEffect: boolean;
    costumeConsistencyLock: boolean;
  };
  rigging: {
    rigSystems: string[];
    ikFkEnabled: boolean;
    weightPaintingVerified: boolean;
  };
  expressions: {
    activeExpression: string;
    supportedExpressions: string[];
    blendshapes: Record<string, number>;
  };
  motion: {
    defaultClipBvh: string;
    category: string;
    capabilities: string[];
  };
  voice: {
    voiceType: 'Male Voice' | 'Female Voice' | 'Child Voice' | 'Old Age Voice';
    kannadaTtsCode: string;
    customAudioUrl: string;
    voiceLock: boolean;
    emotionControl: string;
    pitch: number;
    speed: number;
    lipSyncEnabled: boolean;
    breathingSound: boolean;
    noiseControl: boolean;
    multiCharacterDialogue: boolean;
  };
  physics: {
    enabledSystems: string[];
  };
  consistencyLock: {
    faceLock: boolean;
    bodyLock: boolean;
    skinLock: boolean;
    heightLock: boolean;
    hairLock: boolean;
    eyeLock: boolean;
    costumeLock: boolean;
    voiceLock: boolean;
    characterIdLock: boolean;
    personalityLock: boolean;
    ageLock: boolean;
    sceneContinuity: boolean;
    masterSeed: number;
  };
  rendering: {
    hdriLighting: boolean;
    globalIllumination: boolean;
    rayTracing: boolean;
    softShadows: boolean;
    depthOfField: boolean;
    motionBlur: boolean;
    cinematicCamera: boolean;
    colourGrading: string;
    skinShading: boolean;
    reflection: boolean;
    videoQuality: '720p HD' | '1080p Full HD' | '2K' | '4K Ultra HD' | '8K';
    fps: 24 | 25 | 30 | 60;
  };
}

export function computeShardPath(characterId: string): string {
  const num = Number(characterId.replace(/^ZKM/i, '')) || 1;
  const shard = String(Math.floor((num - 1) / 1000)).padStart(3, '0');
  return `characters/${shard}/${characterId.toUpperCase()}.json`;
}

function defaultBlendshapes(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const name of BLENDSHAPES_52) map[name] = 0;
  return map;
}

function makeMasterSeed(characterId: string): number {
  const digest = createHash('sha256').update(characterId).digest();
  return (digest.readUInt32BE(0) % 900000) + 100000;
}

function buildCharacterDna(seed: {
  id: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  profession: string;
  role: 'Hero' | 'Heroine' | 'Supporting' | 'Antagonist' | 'Narrator';
  costumeCategory: string;
  personality: string;
  ownerUserId?: string;
}): Realistic3DCharacterDna {
  const isChild = seed.age < 15;
  const isElder = seed.age >= 65;
  const baseMeshId = isChild
    ? 'shared/meshes/base_child_draco_v1.glb'
    : isElder
    ? 'shared/meshes/base_elderly_draco_v1.glb'
    : seed.gender === 'Female'
    ? 'shared/meshes/base_female_draco_v1.glb'
    : 'shared/meshes/base_male_draco_v1.glb';

  return {
    schemaVersion: '1.0.0',
    ownerUserId: seed.ownerUserId || 'system',
    shardPath: computeShardPath(seed.id),
    basicDetails: {
      characterId: seed.id,
      characterName: seed.name,
      gender: seed.gender,
      age: seed.age,
      heightCm: isChild ? 132 : seed.gender === 'Female' ? 162 : 174,
      weightKg: isChild ? 30 : seed.gender === 'Female' ? 56 : 70,
      bodyType: seed.role === 'Hero' ? 'Athletic' : 'Normal',
      skinColour: '#C88D68',
      nationality: 'Indian',
      profession: seed.profession,
      personality: seed.personality,
      characterRole: seed.role,
      language: 'Kannada',
      referenceImageUrl: '/assets/images/avatar_director_1794406569000.jpg',
      characterStyle: 'Photorealistic',
    },
    face: {
      headScale: 1,
      faceShape: seed.gender === 'Female' ? 'Oval' : 'Square',
      foreheadHeight: 0.5,
      eyeColor: 'Dark Brown',
      eyebrows: 'Natural Thick',
      eyelashes: 'Natural',
      nose: 'Medium Bridge',
      lips: 'Natural',
      teeth: 'Natural White',
      tongueRig: true,
      ears: 'Standard',
      cheeks: 'Balanced',
      jawline: seed.gender === 'Male' ? 'Defined' : 'Soft Oval',
      chin: 'Balanced',
      beard: seed.gender === 'Male' && seed.age >= 24 ? 'Light Stubble' : 'None',
      moustache: seed.gender === 'Male' && seed.age >= 40 ? 'Classic' : 'None',
      wrinkles: isElder ? 0.72 : seed.age >= 45 ? 0.35 : 0.06,
      skinPores: 0.45,
      scars: 'None',
      moles: 'Subtle left cheek',
    },
    body: {
      baseMeshId,
      regions: [...BODY_REGIONS_19],
      muscleDefinition: seed.role === 'Hero' ? 0.65 : 0.35,
      bodyProportions: { torsoRatio: 1.0, shoulderWidth: 1.0, limbRatio: 1.0 },
    },
    hair: {
      hairStyle: seed.gender === 'Female' ? 'Braided Long' : 'Short Tapered',
      hairColour: isElder ? '#9CA3AF' : '#18181B',
      hairLength: seed.gender === 'Female' ? 'Long' : 'Short',
      hairDensity: isElder ? 0.65 : 0.9,
      hairPhysics: true,
      groomingAssetId: `shared/hair/${seed.gender.toLowerCase()}_default_v1.glb`,
      beardSystem: seed.gender === 'Male' && seed.age >= 24 ? 'stubble_v1' : 'none',
      moustacheSystem: seed.gender === 'Male' && seed.age >= 40 ? 'classic_v1' : 'none',
      eyebrowSystem: 'natural_v1',
      greyHairRatio: isElder ? 0.85 : seed.age >= 48 ? 0.25 : 0,
      wetHair: false,
    },
    skin: {
      textureQuality: '4K',
      format: 'ktx2',
      maps: {
        baseColor: 'shared/textures/skin/south_indian_albedo.ktx2',
        normal: 'shared/textures/skin/pores_normal.ktx2',
        roughness: 'shared/textures/skin/skin_roughness.ktx2',
        displacement: 'shared/textures/skin/skin_disp.ktx2',
        ambientOcclusion: 'shared/textures/skin/skin_ao.ktx2',
        subsurfaceScattering: 'shared/textures/skin/skin_sss.ktx2',
        specular: 'shared/textures/skin/skin_spec.ktx2',
        microDetail: 'shared/textures/skin/micro_detail.ktx2',
        opacity: 'shared/textures/skin/eyelash_opacity.ktx2',
        wrinkle: 'shared/textures/skin/dynamic_wrinkle.ktx2',
      },
    },
    costume: {
      category: seed.costumeCategory,
      assetId: `shared/costumes/${seed.id.toLowerCase()}_outfit.glb`,
      colourHex: '#2563EB',
      fabricTexture: 'Cotton Linen',
      clothPhysics: true,
      automaticBodyFitting: true,
      windMovement: true,
      wetClothesEffect: false,
      dustAndDirtEffect: seed.costumeCategory === 'Village Costumes',
      costumeConsistencyLock: true,
    },
    rigging: {
      rigSystems: [...RIG_SYSTEMS_15],
      ikFkEnabled: true,
      weightPaintingVerified: true,
    },
    expressions: {
      activeExpression: 'neutral',
      supportedExpressions: EXPRESSIONS_25.map((e) => e.key),
      blendshapes: defaultBlendshapes(),
    },
    motion: {
      defaultClipBvh: 'shared/motions/idle_breathing_v1.bvh',
      category: 'Standing',
      capabilities: [
        'Motion Capture', 'AI Motion Generation', 'Video to Motion', 'Text to Motion',
        'Motion Retargeting', 'Automatic Foot Placement', 'Object Interaction',
        'Collision Detection', 'Breathing Animation', 'Automatic Eye Blinking',
        'Body Balance', 'Motion Blending',
      ],
    },
    voice: {
      voiceType: isChild
        ? 'Child Voice'
        : isElder
        ? 'Old Age Voice'
        : seed.gender === 'Female'
        ? 'Female Voice'
        : 'Male Voice',
      kannadaTtsCode: seed.gender === 'Female' ? 'kn-IN-Wavenet-A' : 'kn-IN-Wavenet-B',
      customAudioUrl: '',
      voiceLock: true,
      emotionControl: 'natural',
      pitch: 1.0,
      speed: 1.0,
      lipSyncEnabled: true,
      breathingSound: true,
      noiseControl: true,
      multiCharacterDialogue: true,
    },
    physics: {
      enabledSystems: [...PHYSICS_SYSTEMS_15],
    },
    consistencyLock: {
      faceLock: true,
      bodyLock: true,
      skinLock: true,
      heightLock: true,
      hairLock: true,
      eyeLock: true,
      costumeLock: true,
      voiceLock: true,
      characterIdLock: true,
      personalityLock: true,
      ageLock: true,
      sceneContinuity: true,
      masterSeed: makeMasterSeed(seed.id),
    },
    rendering: {
      hdriLighting: true,
      globalIllumination: true,
      rayTracing: true,
      softShadows: true,
      depthOfField: true,
      motionBlur: true,
      cinematicCamera: true,
      colourGrading: 'Kodak Film Natural',
      skinShading: true,
      reflection: true,
      videoQuality: '4K Ultra HD',
      fps: 24,
    },
  };
}

const STARTER_SEEDS: Array<Parameters<typeof buildCharacterDna>[0]> = [
  { id: 'ZKM001', name: 'ಆರ್ಯ – ನಾಯಕ', age: 28, gender: 'Male', profession: 'Hero / Filmmaker', role: 'Hero', costumeCategory: "Men's Dresses", personality: 'Brave, calm' },
  { id: 'ZKM002', name: 'ಅನನ್ಯಾ – ನಾಯಕಿ', age: 25, gender: 'Female', profession: 'Architect', role: 'Heroine', costumeCategory: "Women's Dresses", personality: 'Intelligent, warm' },
  { id: 'ZKM003', name: 'ತಂದೆ', age: 55, gender: 'Male', profession: 'Head of Family', role: 'Supporting', costumeCategory: 'Indian Traditional', personality: 'Wise, protective' },
  { id: 'ZKM004', name: 'ತಾಯಿ', age: 48, gender: 'Female', profession: 'Homemaker', role: 'Supporting', costumeCategory: 'Indian Traditional', personality: 'Caring, resilient' },
  { id: 'ZKM005', name: 'ಅಜ್ಜ', age: 75, gender: 'Male', profession: 'Village Elder', role: 'Supporting', costumeCategory: 'Village Costumes', personality: 'Storyteller, gentle' },
  { id: 'ZKM006', name: 'ಅಜ್ಜಿ', age: 68, gender: 'Female', profession: 'Elder Matriarch', role: 'Supporting', costumeCategory: 'Village Costumes', personality: 'Kind, traditional' },
  { id: 'ZKM007', name: 'ಬಾಲಕ', age: 10, gender: 'Male', profession: 'Student', role: 'Supporting', costumeCategory: "Children's Dresses", personality: 'Curious, energetic' },
  { id: 'ZKM008', name: 'ಬಾಲಕಿ', age: 9, gender: 'Female', profession: 'Student', role: 'Supporting', costumeCategory: "Children's Dresses", personality: 'Playful, bright' },
  { id: 'ZKM009', name: 'ರೈತ', age: 45, gender: 'Male', profession: 'Farmer', role: 'Supporting', costumeCategory: 'Village Costumes', personality: 'Hardworking, grounded' },
  { id: 'ZKM010', name: 'ಕೂಲಿ ಕಾರ್ಮಿಕ', age: 35, gender: 'Male', profession: 'Worker', role: 'Supporting', costumeCategory: 'Village Costumes', personality: 'Strong, honest' },
  { id: 'ZKM011', name: 'ಶಿಕ್ಷಕ', age: 40, gender: 'Male', profession: 'Teacher', role: 'Supporting', costumeCategory: 'Office Dresses', personality: 'Disciplined, inspiring' },
  { id: 'ZKM012', name: 'ಶಿಕ್ಷಕಿ', age: 32, gender: 'Female', profession: 'Teacher', role: 'Supporting', costumeCategory: 'Indian Traditional', personality: 'Patient, articulate' },
  { id: 'ZKM013', name: 'ವೈದ್ಯರು', age: 38, gender: 'Male', profession: 'Doctor', role: 'Supporting', costumeCategory: 'Professional Uniforms', personality: 'Composed, empathetic' },
  { id: 'ZKM014', name: 'ಪೊಲೀಸ್ ಅಧಿಕಾರಿ', age: 42, gender: 'Male', profession: 'Police Officer', role: 'Supporting', costumeCategory: 'Professional Uniforms', personality: 'Alert, dutiful' },
  { id: 'ZKM015', name: 'ಹಾಸ್ಯ ಪಾತ್ರ', age: 30, gender: 'Male', profession: 'Comedian / Friend', role: 'Supporting', costumeCategory: "Men's Dresses", personality: 'Witty, expressive' },
  { id: 'ZKM016', name: 'ಖಳನಾಯಕ', age: 45, gender: 'Male', profession: 'Rival Businessman', role: 'Antagonist', costumeCategory: 'Office Dresses', personality: 'Cunning, intense' },
  { id: 'ZKM017', name: 'ವ್ಯಾಪಾರಿ', age: 50, gender: 'Male', profession: 'Merchant', role: 'Supporting', costumeCategory: 'Indian Traditional', personality: 'Shrewd, talkative' },
  { id: 'ZKM018', name: 'ಕಾಲೇಜು ವಿದ್ಯಾರ್ಥಿ', age: 21, gender: 'Male', profession: 'College Student', role: 'Supporting', costumeCategory: "Men's Dresses", personality: 'Ambitious, cheerful' },
  { id: 'ZKM019', name: 'ಕಾಲೇಜು ವಿದ್ಯಾರ್ಥಿನಿ', age: 20, gender: 'Female', profession: 'College Student', role: 'Supporting', costumeCategory: "Women's Dresses", personality: 'Creative, confident' },
  { id: 'ZKM020', name: 'ಗ್ರಾಮೀಣ ಮಹಿಳೆ', age: 35, gender: 'Female', profession: 'Artisan / Farmer', role: 'Supporting', costumeCategory: 'Village Costumes', personality: 'Determined, warm' },
];

const dnaRegistry = new Map<string, Realistic3DCharacterDna>(
  STARTER_SEEDS.map((seed) => {
    const dna = buildCharacterDna(seed);
    return [dna.basicDetails.characterId, dna];
  }),
);

let charPool: pg.Pool | undefined;
let charSetup: Promise<void> | undefined;

async function initRealisticCharacterDb(): Promise<pg.Pool | null> {
  if (!process.env.DATABASE_URL) return null;
  const db = (charPool ??= new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 5000,
    query_timeout: 10000,
  }));
  await (charSetup ??= (async () => {
    const client = await db.connect();
    try {
      await client.query(`
        CREATE SCHEMA IF NOT EXISTS studio_characters;
        CREATE TABLE IF NOT EXISTS studio_characters.characters (
          id text PRIMARY KEY,
          owner_user_id text NOT NULL,
          shard_path text NOT NULL,
          dna jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        );
      `);
    } finally {
      client.release();
    }
  })().catch((err) => {
    charSetup = undefined;
    throw err;
  }));
  return db;
}

export async function persistCharacterDna(dna: Realistic3DCharacterDna): Promise<void> {
  const db = await initRealisticCharacterDb().catch(() => null);
  if (!db) return;
  await db.query(
    `INSERT INTO studio_characters.characters (id, owner_user_id, shard_path, dna, updated_at)
     VALUES ($1, $2, $3, $4::jsonb, now())
     ON CONFLICT (id) DO UPDATE SET dna = EXCLUDED.dna, updated_at = now()`,
    [dna.basicDetails.characterId, dna.ownerUserId, dna.shardPath, JSON.stringify(dna)],
  );
}

export function calculateStorageBudget(characterCount = 100_000) {
  const sampleJsonBytes = Buffer.byteLength(JSON.stringify(dnaRegistry.get('ZKM001')), 'utf8');
  const dnaTotalGb = (sampleJsonBytes * characterCount) / (1024 ** 3);
  const sharedBaseMeshesGb = 0.06;
  const sharedTexturesKtx2Gb = 8.5;
  const sharedCostumesPropsGb = 16.5;
  const sharedMotionVoiceGb = 11.2;
  const sharedPoolGb = sharedBaseMeshesGb + sharedTexturesKtx2Gb + sharedCostumesPropsGb + sharedMotionVoiceGb;
  const totalProjectedGb = Number((dnaTotalGb + sharedPoolGb).toFixed(2));
  return {
    naive500MbPerCharacterTb: Number(((500 * 1024 * 1024 * characterCount) / (1024 ** 4)).toFixed(2)),
    perCharacterJsonBytes: sampleJsonBytes,
    characterCount,
    dnaTotalGb: Number(dnaTotalGb.toFixed(3)),
    sharedPoolGb: Number(sharedPoolGb.toFixed(2)),
    totalProjectedGb,
    budgetLimitGb: 50,
    within50GbLimit: totalProjectedGb < 50,
  };
}

export function listRealisticCharacters(filter: { q?: string; gender?: string; role?: string } = {}) {
  const q = (filter.q || '').trim().toLowerCase();
  return Array.from(dnaRegistry.values()).filter((c) => {
    if (filter.gender && c.basicDetails.gender.toLowerCase() !== filter.gender.toLowerCase()) return false;
    if (filter.role && c.basicDetails.characterRole.toLowerCase() !== filter.role.toLowerCase()) return false;
    if (
      q &&
      !c.basicDetails.characterId.toLowerCase().includes(q) &&
      !c.basicDetails.characterName.toLowerCase().includes(q) &&
      !c.basicDetails.profession.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
}

export function getRealisticCharacter(id: string): Realistic3DCharacterDna | null {
  return dnaRegistry.get(id.toUpperCase()) || null;
}

export function createRealisticCharacter(input: {
  ownerUserId: string;
  characterName: string;
  gender: 'Male' | 'Female' | 'Other';
  age: number;
  profession?: string;
  role?: 'Hero' | 'Heroine' | 'Supporting' | 'Antagonist' | 'Narrator';
  costumeCategory?: string;
  personality?: string;
}): Realistic3DCharacterDna {
  const nextNumber = dnaRegistry.size + 1;
  const id = `ZKM${String(nextNumber).padStart(nextNumber <= 999 ? 3 : 6, '0')}`;
  const dna = buildCharacterDna({
    id,
    name: input.characterName.trim(),
    age: Math.max(0, Math.min(100, Math.round(input.age))),
    gender: input.gender,
    profession: input.profession?.trim() || 'Actor',
    role: input.role || 'Supporting',
    costumeCategory: input.costumeCategory || "Men's Dresses",
    personality: input.personality?.trim() || 'Expressive, consistent',
    ownerUserId: input.ownerUserId,
  });
  dnaRegistry.set(id, dna);
  void persistCharacterDna(dna);
  return dna;
}

export function updateRealisticCharacter(
  id: string,
  patch: {
    activeExpression?: string;
    textureQuality?: '1K' | '2K' | '4K' | '8K';
    videoQuality?: '720p HD' | '1080p Full HD' | '2K' | '4K Ultra HD' | '8K';
    fps?: 24 | 25 | 30 | 60;
    consistencyLock?: Partial<Realistic3DCharacterDna['consistencyLock']>;
    costumeColourHex?: string;
    characterName?: string;
    face?: Partial<Realistic3DCharacterDna['face']>;
    body?: { muscleDefinition?: number; heightCm?: number; weightKg?: number };
    hair?: Partial<Realistic3DCharacterDna['hair']>;
    blendshapes?: Record<string, number>;
  },
): { ok: true; character: Realistic3DCharacterDna } | { ok: false; error: string } {
  const existing = getRealisticCharacter(id);
  if (!existing) return { ok: false, error: 'Character not found.' };

  if (patch.consistencyLock) {
    Object.assign(existing.consistencyLock, patch.consistencyLock);
  }
  if (patch.characterName) {
    if (existing.consistencyLock.characterIdLock && existing.consistencyLock.faceLock) {
      // Allowed label refinement only when faceLock is unlocked
      return { ok: false, error: 'Unlock faceLock / characterIdLock before renaming a locked character.' };
    }
    existing.basicDetails.characterName = patch.characterName.trim();
  }
  if (patch.costumeColourHex) {
    if (existing.consistencyLock.costumeLock) {
      return { ok: false, error: 'costumeLock is active. Unlock costumeLock to change outfit colour.' };
    }
    existing.costume.colourHex = patch.costumeColourHex;
  }
  if (patch.activeExpression) {
    if (EXPRESSIONS_25.some((e) => e.key === patch.activeExpression)) {
      existing.expressions.activeExpression = patch.activeExpression;
    }
  }
  if (patch.face) {
    if (existing.consistencyLock.faceLock) {
      return { ok: false, error: 'faceLock is active. Unlock faceLock to edit facial geometry.' };
    }
    const f = patch.face;
    if (typeof f.headScale === 'number' && Number.isFinite(f.headScale)) {
      existing.face.headScale = Math.max(0.5, Math.min(1.5, f.headScale));
    }
    if (f.faceShape && ['Round', 'Oval', 'Square', 'Diamond'].includes(f.faceShape)) {
      existing.face.faceShape = f.faceShape;
    }
    if (typeof f.foreheadHeight === 'number' && Number.isFinite(f.foreheadHeight)) {
      existing.face.foreheadHeight = Math.max(0, Math.min(1, f.foreheadHeight));
    }
    if (typeof f.wrinkles === 'number' && Number.isFinite(f.wrinkles)) {
      existing.face.wrinkles = Math.max(0, Math.min(1, f.wrinkles));
    }
    if (typeof f.skinPores === 'number' && Number.isFinite(f.skinPores)) {
      existing.face.skinPores = Math.max(0, Math.min(1, f.skinPores));
    }
    if (typeof f.tongueRig === 'boolean') {
      existing.face.tongueRig = f.tongueRig;
    }
    const faceStringFields = [
      'eyeColor', 'eyebrows', 'eyelashes', 'nose', 'lips', 'teeth',
      'ears', 'cheeks', 'jawline', 'chin', 'beard', 'moustache', 'scars', 'moles',
    ] as const;
    for (const key of faceStringFields) {
      const val = f[key];
      if (typeof val === 'string' && val.trim()) {
        existing.face[key] = val.trim();
      }
    }
  }
  if (patch.body) {
    if (existing.consistencyLock.bodyLock) {
      return { ok: false, error: 'bodyLock is active. Unlock bodyLock to edit body proportions.' };
    }
    if (typeof patch.body.muscleDefinition === 'number' && Number.isFinite(patch.body.muscleDefinition)) {
      existing.body.muscleDefinition = Math.max(0, Math.min(1, patch.body.muscleDefinition));
    }
    if (typeof patch.body.heightCm === 'number' && Number.isFinite(patch.body.heightCm)) {
      existing.basicDetails.heightCm = Math.max(40, Math.min(250, Math.round(patch.body.heightCm)));
    }
    if (typeof patch.body.weightKg === 'number' && Number.isFinite(patch.body.weightKg)) {
      existing.basicDetails.weightKg = Math.max(3, Math.min(300, Math.round(patch.body.weightKg)));
    }
  }
  if (patch.hair) {
    if (existing.consistencyLock.hairLock) {
      return { ok: false, error: 'hairLock is active. Unlock hairLock to edit hair settings.' };
    }
    const h = patch.hair;
    if (typeof h.hairDensity === 'number' && Number.isFinite(h.hairDensity)) {
      existing.hair.hairDensity = Math.max(0, Math.min(1, h.hairDensity));
    }
    if (typeof h.greyHairRatio === 'number' && Number.isFinite(h.greyHairRatio)) {
      existing.hair.greyHairRatio = Math.max(0, Math.min(1, h.greyHairRatio));
    }
    if (typeof h.hairPhysics === 'boolean') existing.hair.hairPhysics = h.hairPhysics;
    if (typeof h.wetHair === 'boolean') existing.hair.wetHair = h.wetHair;
    const hairStringFields = [
      'hairStyle', 'hairColour', 'hairLength', 'groomingAssetId',
      'beardSystem', 'moustacheSystem', 'eyebrowSystem',
    ] as const;
    for (const key of hairStringFields) {
      const val = h[key];
      if (typeof val === 'string' && val.trim()) {
        existing.hair[key] = val.trim();
      }
    }
  }
  if (patch.blendshapes && typeof patch.blendshapes === 'object') {
    for (const [key, value] of Object.entries(patch.blendshapes)) {
      if (BLENDSHAPES_52.includes(key) && typeof value === 'number' && Number.isFinite(value)) {
        existing.expressions.blendshapes[key] = Math.max(0, Math.min(1, value));
      }
    }
  }
  if (patch.textureQuality) existing.skin.textureQuality = patch.textureQuality;
  if (patch.videoQuality) existing.rendering.videoQuality = patch.videoQuality;
  if (patch.fps) existing.rendering.fps = patch.fps;

  void persistCharacterDna(existing);
  return { ok: true, character: existing };
}

export function validateCharacterDna(dna: Realistic3DCharacterDna): {
  valid: boolean;
  errors: string[];
  jsonBytes: number;
} {
  const errors: string[] = [];
  if (!/^ZKM[0-9]{3,6}$/.test(dna.basicDetails.characterId)) errors.push('Invalid characterId format.');
  if (dna.body.regions.length < 19) errors.push('Must include all 19 anatomical body regions.');
  if (dna.rigging.rigSystems.length < 15) errors.push('Must include all 15 rigging subsystems.');
  if (Object.keys(dna.expressions.blendshapes).length < 52) errors.push('Must include all 52 facial blendshapes.');
  if (dna.expressions.supportedExpressions.length < 25) errors.push('Must include all 25 facial expressions.');
  if (dna.skin.format !== 'ktx2') errors.push('Shared skin maps must use .ktx2 compression.');
  const jsonBytes = Buffer.byteLength(JSON.stringify(dna), 'utf8');
  if (jsonBytes > 16 * 1024) errors.push('Per-character DNA JSON exceeds 16 KB lightweight threshold.');
  return { valid: errors.length === 0, errors, jsonBytes };
                                   }
