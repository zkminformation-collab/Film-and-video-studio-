const styleDirections = {
  'Photoreal cinematic': 'natural textures, practical light and restrained film grain',
  Anime: 'clean linework, cel shading and expressive framing',
  'Manhwa / Webtoon': 'crisp ink, atmospheric gradients and readable silhouettes',
  '3D cartoon': 'stylized proportions, tactile materials and soft bounce light',
  '2D cartoon': 'flat color blocks, clear outlines and strong visual staging',
  'Comic book': 'bold ink, directional hatching and graphic contrast',
  Watercolor: 'visible paper grain, soft washes and layered pigments',
};

export type ProductionStoryboardStyle = keyof typeof styleDirections;
export const styles = Object.keys(styleDirections) as ProductionStoryboardStyle[];
export const ratios = ['16:9', '9:16', '1:1', '4:3', '21:9'] as const;
export const cutCounts = Array.from({ length: 9 }, (_, index) => index + 4);

export type ProductionStoryboardAspectRatio = typeof ratios[number];

export interface ProductionStoryboardSettings {
  idea: string;
  style: ProductionStoryboardStyle;
  cutCount: number;
  aspectRatio: ProductionStoryboardAspectRatio;
}

export interface ProductionStoryboardCut {
  id: number;
  lens: string;
  duration: number;
  shot: string;
  camera_move: string;
  action: string;
  image_prompt: string;
  video_prompt: string;
}

export interface ProductionStoryboardSheet {
  title: string;
  cut_count: number;
  style: string;
  aspect_ratio?: ProductionStoryboardAspectRatio;
  palette: string[];
  environment_fingerprint: string;
  character: {
    name: string;
    description: string;
    views: string[];
    details: string[];
    reference_prompt?: string;
  };
  hero_prop: string;
  location: {
    reference_prompt: string;
    floor_plan_prompt: string;
    elevation_prompt?: string;
  };
  cuts: ProductionStoryboardCut[];
  lighting: string[];
  mood_keywords: string[];
  cinematography_notes: string[];
}

function readObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function requiredText(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} needs text.`);
  return value.trim();
}

function optionalText(value: unknown, label: string): string | undefined {
  return value == null || value === '' ? undefined : requiredText(value, label);
}

function textList(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${label} must be a nonempty list.`);
  return value.map((item, index) => requiredText(item, `${label} item ${index + 1}`));
}

function numericId(value: unknown): unknown {
  return typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
}

function numberOfCuts(value: unknown): number {
  const count = numericId(value);
  if (typeof count !== 'number' || !cutCounts.includes(count)) throw new Error('Choose between 4 and 12 cuts.');
  return count;
}

function stylePreset(value: string): ProductionStoryboardStyle | undefined {
  const key = value.toLowerCase().replace(/\s*\/\s*/g, '/');
  return styles.find(style => style.toLowerCase().replace(/\s*\/\s*/g, '/') === key);
}

export function validateSettings(raw: unknown): ProductionStoryboardSettings {
  const input = readObject(raw, 'Storyboard settings');
  const idea = requiredText(input.idea, 'Story idea');
  if (idea.length > 3000) throw new Error('Keep the story idea to 3,000 characters or fewer.');

  const style = stylePreset(requiredText(input.style, 'Visual style'));
  if (!style) throw new Error('Choose a listed visual style.');

  const aspectRatio = ratios.find(ratio => ratio === input.aspectRatio);
  if (!aspectRatio) throw new Error('Choose a listed aspect ratio.');

  return { idea, style, cutCount: numberOfCuts(input.cutCount), aspectRatio };
}

export function buildMasterPrompt(settings: ProductionStoryboardSettings): string {
  const { idea, style, cutCount, aspectRatio } = validateSettings(settings);
  const shape: ProductionStoryboardSheet = {
    title: 'Production title',
    cut_count: cutCount,
    style,
    aspect_ratio: aspectRatio,
    palette: ['#RRGGBB'],
    environment_fingerprint: 'Place, time and weather',
    character: {
      name: 'Character or subject',
      description: 'Consistent appearance and outfit',
      views: ['front', 'side', 'back', 'face_closeup'],
      details: ['Distinctive visual detail'],
      reference_prompt: 'Turnaround sheet prompt',
    },
    hero_prop: 'Recurring prop or empty string',
    location: {
      reference_prompt: 'Location image prompt',
      floor_plan_prompt: 'Overhead plan with camera positions',
      elevation_prompt: 'Side elevation with scale and landmarks',
    },
    cuts: [{
      id: 1,
      lens: 'Focal length and type',
      duration: 3,
      shot: 'Shot size',
      camera_move: 'Camera move',
      action: 'One story beat',
      image_prompt: 'Opening keyframe prompt',
      video_prompt: 'Motion from the opening frame',
    }],
    lighting: ['Lighting detail'],
    mood_keywords: ['Mood'],
    cinematography_notes: ['Continuity or camera note'],
  };

  return [
    'Turn the story idea into a production storyboard. Return one compact, valid JSON object using the exact keys and types below. Omit Markdown, commentary and placeholders.',
    `Write exactly ${cutCount} cuts with consecutive IDs from 1 and numeric durations of 2–5 seconds. Use ${style} (${styleDirections[style]}) and ${aspectRatio} framing.`,
    'Keep every text value at 20 words or fewer, including image prompts, video prompts and list entries. Use 3–5 hex colors, the four reference views, and 1–3 entries in other lists.',
    'Keep the subject, costume, props and screen direction consistent throughout a clear story arc. Image prompts describe opening composition and light. Video prompts describe motion, timing and end pose.',
    'Write in the story idea’s language while preserving JSON keys, style and ratio. Use original fictional subjects and age-appropriate treatment. Keep text overlays and watermarks out of frames.',
    `Story idea\n${JSON.stringify(idea)}`,
    'JSON shape with one example cut for structure.',
    JSON.stringify(shape),
  ].join('\n\n');
}

function parseJson(input: unknown): unknown {
  if (typeof input !== 'string') return input;

  const fenced = input.match(/```(?:json)?[ \t]*\r?\n([\s\S]*?)```/i);
  try {
    return JSON.parse(input.trim());
  } catch {
    if (fenced) {
      try {
        return JSON.parse(fenced[1]);
      } catch {
        // Malformed plain and fenced JSON share the same import guidance.
      }
    }
    throw new Error('Paste a complete JSON object from your AI response.');
  }
}

function parseCut(raw: unknown, index: number): ProductionStoryboardCut {
  const label = `Cut ${index + 1}`;
  const cut = readObject(raw, label);
  const id = numericId(cut.id);
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) {
    throw new Error(`${label} needs a positive numeric ID.`);
  }

  const duration = typeof cut.duration === 'string' && /^\d+(?:\.\d+)?\s*s?$/i.test(cut.duration.trim())
    ? Number.parseFloat(cut.duration)
    : cut.duration;
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) {
    throw new Error(`${label} needs a positive duration in seconds.`);
  }

  return {
    id,
    lens: requiredText(cut.lens, `${label} lens`),
    duration,
    shot: requiredText(cut.shot, `${label} shot type`),
    camera_move: requiredText(cut.camera_move, `${label} camera move`),
    action: requiredText(cut.action, `${label} action`),
    image_prompt: requiredText(cut.image_prompt, `${label} image prompt`),
    video_prompt: requiredText(cut.video_prompt, `${label} video prompt`),
  };
}

export function parseSheet(
  input: unknown,
  expected: Partial<Omit<ProductionStoryboardSettings, 'idea'>> = {},
): ProductionStoryboardSheet {
  const raw = readObject(parseJson(input), 'Storyboard sheet');
  const title = requiredText(raw.title, 'Sheet title');
  if (!Array.isArray(raw.cuts)) throw new Error('The sheet needs a cuts array.');

  const cutCount = numberOfCuts(raw.cuts.length);
  if (numberOfCuts(raw.cut_count) !== cutCount) throw new Error('Cut count must match the cuts array.');
  if (expected.cutCount != null && cutCount !== expected.cutCount) {
    throw new Error(`The sheet needs exactly ${expected.cutCount} cuts.`);
  }

  const rawStyle = requiredText(raw.style, 'Visual style');
  const style = stylePreset(rawStyle) ?? rawStyle;
  if (expected.style && style !== expected.style) throw new Error(`The sheet needs the ${expected.style} visual style.`);

  const rawAspectRatio = raw.aspect_ratio ?? expected.aspectRatio;
  const aspectRatio = ratios.find(ratio => ratio === rawAspectRatio);
  if (rawAspectRatio != null && !aspectRatio) throw new Error('The sheet has an unsupported aspect ratio.');
  if (expected.aspectRatio && aspectRatio !== expected.aspectRatio) {
    throw new Error(`The sheet needs a ${expected.aspectRatio} aspect ratio.`);
  }

  const palette = textList(raw.palette, 'Color palette');
  if (palette.some(color => !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color))) {
    throw new Error('Use hex colors like #2F7FB5 in the palette.');
  }

  const character = readObject(raw.character, 'Character reference');
  const location = readObject(raw.location, 'Location');
  const referencePrompt = optionalText(character.reference_prompt, 'Character reference prompt');
  const elevationPrompt = optionalText(location.elevation_prompt ?? location.side_elevation_prompt, 'Side elevation prompt');
  const cuts = raw.cuts.map(parseCut);
  if (new Set(cuts.map(cut => cut.id)).size !== cutCount) throw new Error('Each cut needs a unique ID.');

  return {
    title,
    cut_count: cutCount,
    style,
    ...(aspectRatio && { aspect_ratio: aspectRatio }),
    palette,
    environment_fingerprint: requiredText(raw.environment_fingerprint, 'Environment fingerprint'),
    character: {
      name: requiredText(character.name, 'Character name'),
      description: requiredText(character.description, 'Character description'),
      views: textList(character.views, 'Character views'),
      details: textList(character.details, 'Character details'),
      ...(referencePrompt && { reference_prompt: referencePrompt }),
    },
    hero_prop: optionalText(raw.hero_prop, 'Hero prop') ?? '',
    location: {
      reference_prompt: requiredText(location.reference_prompt, 'Location reference prompt'),
      floor_plan_prompt: requiredText(location.floor_plan_prompt, 'Floor-plan prompt'),
      ...(elevationPrompt && { elevation_prompt: elevationPrompt }),
    },
    cuts,
    lighting: textList(raw.lighting, 'Lighting notes'),
    mood_keywords: textList(raw.mood_keywords, 'Mood keywords'),
    cinematography_notes: textList(raw.cinematography_notes, 'Cinematography notes'),
  };
}

export const sampleSettings: ProductionStoryboardSettings = {
  idea: 'A lighthouse keeper revives her lamp with glowing sea glass, guiding a fishing boat into harbor during a storm.',
  style: 'Photoreal cinematic',
  cutCount: 4,
  aspectRatio: '16:9',
};

export const sampleSheet: ProductionStoryboardSheet = {
  title: 'The Tide Lantern',
  cut_count: sampleSettings.cutCount,
  style: sampleSettings.style,
  aspect_ratio: sampleSettings.aspectRatio,
  palette: ['#263639', '#4C6768', '#8D9CA1', '#D69542', '#F0D289'],
  environment_fingerprint: 'A rain-swept slate lighthouse above a narrow, rocky harbor at blue hour.',
  character: {
    name: 'Mara',
    description: 'Lighthouse keeper in a yellow waxed coat and navy cap, with a dark braid tucked into her collar.',
    views: ['Front', 'Side', 'Back', 'Face close-up'],
    details: ['Yellow waxed coat', 'Navy wool cap', 'Dark braid'],
    reference_prompt: 'Keeper turnaround, front, side and back with face inset. Yellow waxed coat, navy cap, tucked braid, neutral slate backdrop.',
  },
  hero_prop: 'Triangular sea glass with frosted green edges and an amber glow.',
  location: {
    reference_prompt: 'Slate lighthouse above a rocky harbor at blue hour, rain-streaked lantern glass, fishing boat outside the breakwater.',
    floor_plan_prompt: 'Overhead lantern room. Stairs south, lens center, windows north. Mark camera positions at stairs, sill and lens.',
    elevation_prompt: 'Harbor-side elevation showing tide line, cliff, iron stairs and the lantern beam above the breakwater.',
  },
  cuts: [
    {
      id: 1,
      lens: '28mm spherical',
      duration: 3,
      shot: 'Wide',
      camera_move: 'Dolly in',
      action: 'Mara climbs into the unlit lantern room.',
      image_prompt: 'Photoreal 16:9, 28mm wide. Yellow-coated Mara in navy cap climbs wet iron stairs toward the dark lantern.',
      video_prompt: 'Dolly up behind Mara as she climbs. A lightning flash outlines the dark lamp.',
    },
    {
      id: 2,
      lens: '50mm spherical',
      duration: 3,
      shot: 'Medium close-up',
      camera_move: 'Tilt down',
      action: 'Mara notices glowing sea glass on the lookout sill.',
      image_prompt: 'Photoreal 16:9, 50mm. Yellow-coated Mara in navy cap faces a wet sill. Triangular sea glass glows amber.',
      video_prompt: 'Tilt from Mara’s face to her hand as she picks up the glass. End on her amber-lit palm.',
    },
    {
      id: 3,
      lens: '65mm spherical',
      duration: 3,
      shot: 'Close-up',
      camera_move: 'Arc left',
      action: 'Mara fits the sea glass into the prism and relights the lamp.',
      image_prompt: 'Photoreal 16:9, 65mm close-up. Yellow waxed sleeve holds triangular amber sea glass above an empty brass prism slot.',
      video_prompt: 'Arc left as Mara seats the glass. Amber light rises through the lens and holds steady.',
    },
    {
      id: 4,
      lens: '35mm spherical',
      duration: 4,
      shot: 'Extreme wide',
      camera_move: 'Crane up',
      action: 'The lighthouse beam guides the fishing boat into sheltered water.',
      image_prompt: 'Photoreal 16:9, 35mm wide. Stormy harbor, fishing boat at screen left, amber beam entering above the breakwater.',
      video_prompt: 'Crane above the breakwater as the beam sweeps right. The boat turns and enters sheltered water.',
    },
  ],
  lighting: ['Cold harbor skylight', 'Amber prism as a practical key', 'Wet slate reflections'],
  mood_keywords: ['Urgent', 'Resourceful', 'Relieved'],
  cinematography_notes: [
    'Hold a consistent left-to-right path for the boat through the harbor mouth.',
    'Carry the amber glow from Mara’s palm into the lamp and the beam.',
  ],
};
