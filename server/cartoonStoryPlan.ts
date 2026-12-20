import { randomUUID } from 'node:crypto';
import {
  MAX_STORY_UNITS, STORY_EFFECTS, STORY_FRAMINGS, STORY_SCENES_PER_UNIT,
  type CartoonStoryPlan, type CartoonStoryScene, type CartoonStoryUnit,
} from '../src/data/cartoonStoryPlan.ts';

const text = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';

const englishBeats = [
  ['First clue', 'The lead follows an unexpected sign and must decide whether to share it.'],
  ['An unlikely ally', 'An ally offers an incomplete explanation and asks the lead to earn their trust.'],
  ['The wrong turn', 'The obvious route fails, revealing a smaller clue that everyone overlooked.'],
  ['The hidden cost', 'A discovery forces the team to choose between a quick win and helping someone.'],
  ['A second chance', 'The team repairs a mistake and tests a new plan with what they have learned.'],
  ['The truth comes out', 'Conflicting clues fit together and expose who has misunderstood the central problem.'],
  ['The final choice', 'The lead puts the discoveries together, takes responsibility and resolves the central conflict.'],
];
const kannadaBeats = [
  ['ಮೊದಲ ಸುಳಿವು', 'ಮುಖ್ಯ ಪಾತ್ರಕ್ಕೆ ಅನಿರೀಕ್ಷಿತ ಗುರುತು ಕಾಣುತ್ತದೆ. ಕಂಡದ್ದನ್ನು ಯಾರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳಬೇಕೆಂದು ಆ ಪಾತ್ರ ನಿರ್ಧರಿಸುತ್ತದೆ.'],
  ['ಅನಿರೀಕ್ಷಿತ ಗೆಳೆಯ', 'ಹೊಸ ಗೆಳೆಯನಿಗೆ ವಿಷಯದ ಒಂದು ಭಾಗ ಗೊತ್ತಿದೆ. ಅವನ ನಂಬಿಕೆ ಗಳಿಸಿದಾಗ ಮುಂದಿನ ದಾರಿ ಕಾಣುತ್ತದೆ.'],
  ['ತಪ್ಪಿದ ದಾರಿ', 'ಸುಲಭವೆನಿಸಿದ ದಾರಿ ಮುಚ್ಚುತ್ತದೆ. ಎಲ್ಲರೂ ಗಮನಿಸದೆ ಬಿಟ್ಟಿದ್ದ ಚಿಕ್ಕ ಸುಳಿವು ಈಗ ಸಹಾಯಕ್ಕೆ ಬರುತ್ತದೆ.'],
  ['ನಿರ್ಧಾರದ ಬೆಲೆ', 'ತಕ್ಷಣ ಗೆಲ್ಲುವ ಅವಕಾಶ ಸಿಗುತ್ತದೆ. ಆದರೆ ಸಂಕಟದಲ್ಲಿರುವ ಮತ್ತೊಬ್ಬರಿಗೆ ನೆರವಾಗಬೇಕೆಂಬ ಆಯ್ಕೆಯೂ ಎದುರಾಗುತ್ತದೆ.'],
  ['ಮತ್ತೊಂದು ಅವಕಾಶ', 'ತಂಡ ತನ್ನ ತಪ್ಪನ್ನು ಸರಿಪಡಿಸಿ, ಈಗಾಗಲೇ ತಿಳಿದ ವಿಷಯಗಳನ್ನು ಬಳಸಿ ಹೊಸ ಪ್ರಯತ್ನ ಮಾಡುತ್ತದೆ.'],
  ['ಬಯಲಾದ ಸತ್ಯ', 'ಹಿಂದಿನ ಸುಳಿವುಗಳು ಒಂದಕ್ಕೊಂದು ಹೊಂದುತ್ತವೆ. ಸಮಸ್ಯೆಯನ್ನು ತಪ್ಪಾಗಿ ಅರ್ಥಮಾಡಿಕೊಂಡದ್ದು ಯಾರೆಂಬುದು ತಿಳಿಯುತ್ತದೆ.'],
  ['ಕೊನೆಯ ಆಯ್ಕೆ', 'ಮುಖ್ಯ ಪಾತ್ರ ಎಲ್ಲ ಸುಳಿವುಗಳನ್ನು ಜೋಡಿಸಿ ಹೊಣೆ ಹೊರುತ್ತದೆ. ಕಥೆಯ ಮುಖ್ಯ ಸಂಘರ್ಷಕ್ಕೆ ಪರಿಹಾರ ಸಿಗುತ್ತದೆ.'],
];

const bilingualBeats = [
  ['Arrival / ಆಗಮನ', 'Mira and her family arrive in the village and discover the missing constellation. / ಮೀರಾ ಕುಟುಂಬದೊಂದಿಗೆ ಹಳ್ಳಿಗೆ ಬಂದಾಗ ಒಂದು ನಕ್ಷತ್ರರಾಶಿ ಕಾಣೆಯಾಗಿದೆ.'],
  ['Light on the Hill / ಬೆಟ್ಟದ ಬೆಳಕು', 'A moving light leads Mira and Arun toward the forgotten observatory. / ಚಲಿಸುವ ಬೆಳಕು ಮೀರಾ ಮತ್ತು ಅರುಣ ಅವರನ್ನು ಮರೆತುಹೋದ ವೀಕ್ಷಣಾಲಯದೆಡೆ ಕರೆದೊಯ್ಯುತ್ತದೆ.'],
  ['The Locked Door / ಮುಚ್ಚಿದ ಬಾಗಿಲು', 'Pip’s star core fits an unknown mark beside the observatory door. / ಪಿಪ್‌ನ ನಕ್ಷತ್ರ ಕೋರ್ ವೀಕ್ಷಣಾಲಯದ ಬಾಗಿಲಿನ ಗುರುತಿಗೆ ಹೊಂದುತ್ತದೆ.'],
  ['Pip’s Wake / ಪಿಪ್ ಎಚ್ಚರ', 'The mechanical starbird wakes and reveals a broken constellation. / ಯಾಂತ್ರಿಕ ನಕ್ಷತ್ರಹಕ್ಕಿ ಎಚ್ಚರಗೊಂಡು ಮುರಿದ ನಕ್ಷತ್ರರಾಶಿ ತೋರಿಸುತ್ತದೆ.'],
  ['Missing Lens / ಕಳೆದುಹೋದ ಕನ್ನಡಿ', 'Arun finds the telescope frame but the main lens is missing. / ಅರುಣ ದೂರದರ್ಶಕದ ಚೌಕಟ್ಟು ಸಿಗುತ್ತದೆ ಆದರೆ ಮುಖ್ಯ ಕನ್ನಡಿ ಕಾಣೆಯಾಗಿದೆ.'],
  ['Grandfather’s Memory / ತಾತನ ನೆನಪು', 'Ravi recalls the observatory’s final night and the lonely inventor. / ವೀಕ್ಷಣಾಲಯದ ಕೊನೆಯ ರಾತ್ರಿ ಮತ್ತು ಏಕಾಂತ ಸಂಶೋಧಕನ ಕಥೆಯನ್ನು ರವಿ ಹೇಳುತ್ತಾನೆ.'],
  ['Hidden Workshop / ಅಡಗಿದ ಕೆಲಸಮನೆ', 'The family follows a route to the inventor’s forgotten workshop. / ಸಂಶೋಧಕನ ಮರೆತ ಕೆಲಸಮನೆಗೆ ಕುಟುಂಬ ಹೊಸ ದಾರಿ ಹುಡುಕುತ್ತದೆ.'],
  ['A Friend Appears / ಗೆಳೆಯನ ಆಗಮನ', 'Mira meets the inventor and understands why the machine stopped. / ಮೀರಾ ಸಂಶೋಧಕನನ್ನು ಭೇಟಿಯಾಗಿ ಯಂತ್ರ ಏಕೆ ನಿಂತಿತು ಎಂಬುದನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತಾಳೆ.'],
  ['The Broken Circuit / ಮುರಿದ ಸರ್ಕ್ಯೂಟ್', 'The team attempts one repair, but Mira notices a safer missing part. / ತಂಡ ಸರಿಪಡಿಸಲು ಪ್ರಯತ್ನಿಸುತ್ತದೆ; ಮೀರಾ ಸುರಕ್ಷಿತವಾಗಿ ಬೇಕಾದ ಭಾಗ ಕಂಡುಕೊಳ್ಳುತ್ತಾಳೆ.'],
  ['Everyone Helps / ಎಲ್ಲರೂ ಸಹಾಯ', 'Mira maps the stars while Arun rebuilds, Nila calibrates and Ravi steadies the team. / ಮೀರಾ ನಕ್ಷತ್ರ ನಕ್ಷೆ ಮಾಡುತ್ತಾಳೆ; ಅರುಣ ತಯಾರಿಸುತ್ತಾನೆ, ನೀಲಾ ಅಳತೆ ಮಾಡುತ್ತಾಳೆ ಮತ್ತು ರವಿ ತಂಡದ ನೆಮ್ಮದಿ ನೋಡುತ್ತಾನೆ.'],
  ['The Sky Opens / ಆಕಾಶ ತೆರೆದು ಬಂದ', 'The repaired machine restores the constellation and welcomes the inventor. / ಸರಿಪಡಿಸಿದ ಯಂತ್ರ ನಕ್ಷತ್ರರಾಶಿ ಮರುಸ್ಥಾಪಿಸಿ ಸಂಶೋಧಕನಿಗೆ ಸ್ವಾಗತ ಹೇಳುತ್ತದೆ.'],
  ['Family Constellation / ಕುಟುಂಬ ನಕ್ಷತ್ರರಾಶಿ', 'The village celebrates and Mira creates a constellation for the family. / ಹಳ್ಳಿ ಸಂಭ್ರಮಿಸುತ್ತದೆ ಮತ್ತು ಮೀರಾ ಕುಟುಂಬಕ್ಕೆ ನಕ್ಷತ್ರರಾಶಿ ರಚಿಸುತ್ತಾಳೆ.'],
];

export function readCartoonStoryRequest(input: Record<string, unknown>) {
  const title = text(input.title, 120);
  const premise = text(input.premise, 3800);
  const format = input.format === 'chapters' ? 'chapters' : 'episodes';
  const count = Number(input.count);
  const titles = typeof input.unitTitles === 'string'
    ? input.unitTitles.split(/\r?\n/).map(title => title.trim()).filter(Boolean)
    : [];
  if (!title) throw new Error('Enter the main story title.');
  if (!Number.isInteger(count) || count < 1 || count > MAX_STORY_UNITS) {
    throw new Error('Choose between 1 and ' + MAX_STORY_UNITS + ' episodes or chapters.');
  }
  if (titles.length > count || titles.some(value => value.length > 120)) {
    throw new Error('Use one title per line, up to the selected count and 120 characters per title.');
  }
  return { title, premise, format, count, titles } as const;
}

type StoryRequest = ReturnType<typeof readCartoonStoryRequest>;
type StorySettings = { language: string; style: string; aspect: string; durationMinutes?: number };

const settingContinuity = 'Use the location described for this moment in the story. In a village establishing shot, show the houses specified for that village, matching any stated count, roof material and layout. Keep those buildings consistent on return visits. A closer shot can show part of the village. Follow changes of location and keep details of different villages separate.';

function makeDraftUnits(request: StoryRequest, settings: StorySettings): CartoonStoryUnit[] {
  const isBilingual = /kannada.*english|english.*kannada/i.test(settings.language);
  const isKannada = isBilingual || /kannada|^kn(?:-|$)|ಕನ್ನಡ/i.test(settings.language);
  const visualStyle = /realistic[ -]*3d|photorealistic|live.action|cinematic film/i.test(settings.style)
    ? 'Photorealistic live-action cinema, natural anatomy and real-world materials, lifelike skin and fabric texture, physically plausible lighting, consistent lens and color grade; no cartoon, anime, illustration or CGI-render appearance.'
    : settings.style;
  const beats = isBilingual ? bilingualBeats : (isKannada ? kannadaBeats : englishBeats);
  const premise = request.premise || request.title;
  const names = isKannada ? ['ಆರಂಭ', 'ಪ್ರಯತ್ನ', 'ಪರಿಣಾಮ'] : ['Opening', 'Attempt', 'Payoff'];
  const locations = isKannada ? ['ಕಥೆಯ ಮುಖ್ಯ ಸ್ಥಳ: ಮುಂಭಾಗದಲ್ಲಿ ಪಾತ್ರದ ಪ್ರವೇಶ ದಾರಿ, ಮಧ್ಯದಲ್ಲಿ ಮೊದಲ ಗುರುತು, ಹಿನ್ನಲೆಯಲ್ಲಿ ಸ್ಥಳ ಗುರುತಿಸಲು ಮುಖ್ಯ ಲಕ್ಷಣ.', 'ಘರ್ಷಣೆಯ ಸ್ಥಳ: ಮುಂಭಾಗದಲ್ಲಿ ಅಡ್ಡಿ, ಮಧ್ಯದಲ್ಲಿ ಪಾತ್ರ ಮತ್ತು ಸುಳಿವು, ಹಿನ್ನಲೆಯಲ್ಲಿ ಮುಂದುವರಿಯುವ ದಾರಿ.', 'ನಿರ್ಧಾರದ ಸ್ಥಳ: ಮುಂಭಾಗದಲ್ಲಿ ಪರಿಹಾರಕ್ಕೆ ಬೇಕಾದ ವಸ್ತು, ಮಧ್ಯದಲ್ಲಿ ಪಾತ್ರದ ಪ್ರತಿಕ್ರಿಯೆ, ಹಿನ್ನಲೆಯಲ್ಲಿ ಮುಂದಿನ ದೃಶ್ಯದ ದಿಕ್ಕು.'] : ['Main setting: frame the entry path in the foreground, the first clue in the middle, and a recognizable landmark behind it.', 'Conflict setting: place the obstacle in front, the lead and clue in the middle, and the onward route behind them.', 'Decision setting: frame the object used to resolve the scene, the lead’s reaction, and the direction of the next shot.'];
  const sfx = isKannada
    ? ['ಸ್ಥಳದ ಸಹಜ ಶಬ್ದ, ನಂತರ ಮೃದುವಾದ ಹಿನ್ನೆಲೆ ಸಂಗೀತ', 'ಕ್ರಿಯೆಗೆ ತಕ್ಕ ಸದ್ದು, ಮಾತಿನ ಸಮಯದಲ್ಲಿ ಸಂಗೀತ ನಿಧಾನವಾಗಿರಲಿ', 'ಕ್ರಿಯೆಯ ಕೊನೆಯ ಸದ್ದು, ನಂತರ ಧ್ವನಿ ನಿಧಾನವಾಗಿ ಇಳಿಯಲಿ']
    : ['Establish ambient sound and introduce a quiet score.', 'Add an action cue and keep the music under the dialogue.', 'Resolve the sound cue and taper the music.'];
  const vfx = isKannada
    ? ['0–1 ಸೆ.: ವಿಶಾಲ ದೃಶ್ಯ ನಿಧಾನವಾಗಿ ಕಾಣಿಸಲಿ. 1–5 ಸೆ.: ಮೊದಲ ಬದಲಾವಣೆಯ ಮೇಲೆ ದೃಶ್ಯ ಸ್ಥಿರವಾಗಿರಲಿ.', '0–2 ಸೆ.: ಆರಂಭದ ದೃಶ್ಯ ಸ್ಥಿರವಾಗಿರಲಿ. 2–6 ಸೆ.: ಸುಳಿವಿನತ್ತ ಕ್ಯಾಮೆರಾ ನಿಧಾನವಾಗಿ ಚಲಿಸಲಿ. 6–7 ಸೆ.: ಕಟ್‌ಗಾಗಿ ದೃಶ್ಯ ಸ್ಥಿರವಾಗಿರಲಿ.', '0–3 ಸೆ.: ಪಾತ್ರದ ಪ್ರತಿಕ್ರಿಯೆ ತೋರಿಸಿ. 3–5 ಸೆ.: ಬೆಚ್ಚಗಿನ ಬಣ್ಣ ಬಳಸಿ ಕೊನೆಯ ದೃಶ್ಯ ಸ್ಥಿರವಾಗಿರಲಿ.']
    : ['0–1s: Fade in on the wide shot. 1–5s: Hold on the first visible change.', '0–2s: Hold the starting composition. 2–6s: Push toward the clue. 6–7s: Hold for the cut.', '0–3s: Let the reaction play. 3–5s: Warm the image and hold the closing frame.'];
  return Array.from({ length: request.count }, (_, index) => {
    const final = index === request.count - 1;
    const [beatTitle, beat] = beats[final ? beats.length - 1 : index % (beats.length - 1)];
    const unitTitle = request.titles[index] || (index < beats.length - 1 || final ? beatTitle : (index + 1) + '. ' + beatTitle);
    const story = isKannada
      ? premise + '\n“' + unitTitle + '” ಅಧ್ಯಾಯದ ಮುಖ್ಯ ಘಟನೆ. ' + beat
      : premise + '\nIn “' + unitTitle + '”, ' + beat;
    const actions = isKannada
      ? [premise + '\n“' + unitTitle + '”ಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಬದಲಾವಣೆ ಮೊದಲು ಕಾಣುತ್ತದೆ. ಮುಖ್ಯ ಪಾತ್ರ ಪರಿಸ್ಥಿತಿಯನ್ನು ಗಮನಿಸುತ್ತದೆ.', beat, final ? 'ಮುಖ್ಯ ಪಾತ್ರದ ಆಯ್ಕೆಯ ಪರಿಣಾಮ ಕಾಣುತ್ತದೆ. ಆರಂಭದ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರ ಸಿಗುತ್ತದೆ.' : 'ಅವರ ನಿರ್ಧಾರದಿಂದ ಹೊಸ ಸುಳಿವು ಸಿಗುತ್ತದೆ. ಅದು ಮುಂದಿನ ಭಾಗಕ್ಕೆ ದಾರಿ ಮಾಡಿಕೊಡುತ್ತದೆ.']
      : [premise + '\nBegin with a visible change tied to “' + unitTitle + '”. The lead pauses to observe it.', beat, final ? 'Show the result of the decision and answer the question posed at the start.' : 'Reveal the consequence as a concrete clue that leads into the next part.'];
    const dialogue = isBilingual
        ? ['Mira: ಈ ಬದಲಾವಣೆಯನ್ನು ಗಮನಿಸಿ. / Mira: Look closely. Something has changed.', 'Family: ನಾವು ಗುರುತುಗಳನ್ನು ಒಟ್ಟಿಗೆ ನೋಡೋಣ. / Family: Let us put the clues together.', final ? 'Mira: ನಾವು ಒಟ್ಟಿಗೆ ಉತ್ತರ ಕಂಡುಕೊಂಡೆವು. / Mira: We found the answer together.' : 'Pip: ಈ ಸುಳಿವು ಮುಂದೆ ಕರೆದೊಯ್ಯುತ್ತದೆ. / Pip: This clue leads onward.']
        : (isKannada
        ? ['ಈ ಬದಲಾವಣೆಯನ್ನು ಮೊದಲು ಗಮನಿಸಿ. ಏನೋ ಹೊಸದು ಕಾಣುತ್ತಿದೆ.', 'ನಾವು ಕಂಡ ಗುರುತುಗಳನ್ನು ಒಟ್ಟಿಗೆ ನೋಡೋಣ. ಉತ್ತರ ಇಲ್ಲಿಯೇ ಇರಬಹುದು.', final ? 'ಈಗ ನಮಗೆ ಉತ್ತರ ಗೊತ್ತಾಯಿತು. ನಾವು ಇದನ್ನು ಒಟ್ಟಿಗೆ ಸಾಧಿಸಿದೆವು.' : 'ಈ ಸುಳಿವು ನಮ್ಮನ್ನು ಮುಂದೆ ಕರೆದೊಯ್ಯುತ್ತದೆ. ಬನ್ನಿ, ನೋಡೋಣ.']
        : ['Look closely. Something has changed.', 'Let’s put the clues together. The answer might be here.', final ? 'We found the answer because we worked together.' : 'This clue gives us somewhere to go. Let’s find out.']);
    const scenes: CartoonStoryScene[] = names.map((name, sceneIndex) => ({
      title: name,
      location: locations[sceneIndex],
      action: actions[sceneIndex],
      framing: (['Establishing', 'Medium Shot', 'Close-up'] as const)[sceneIndex],
      imagePrompt: [visualStyle, request.title, unitTitle, ...(sceneIndex === 0 ? [] : [premise]), locations[sceneIndex], actions[sceneIndex], ...(/ಹಳ್ಳಿ|ಹಳ್ಳಿಯ|ಗ್ರಾಮ|village/i.test(premise + ' ' + unitTitle) ? [settingContinuity] : []), 'Keep every returning character, location, lighting style and color grade visually consistent. No text. ' + settings.aspect].join('. '),
      dialogue: dialogue[sceneIndex],
      audioDirection: sfx[sceneIndex],
      effectsDirection: vfx[sceneIndex],
      effect: (['fade', 'zoom', 'warm'] as const)[sceneIndex],
      subtitle: dialogue[sceneIndex],
      seconds: [5, 7, 5][sceneIndex],
    }));
    return { number: index + 1, title: unitTitle, story, scenes };
  });
}

function readProviderUnits(raw: string, request: StoryRequest, expected: number): CartoonStoryUnit[] {
  const data = JSON.parse(raw.replace(/^\s*```(?:json)?\s*|\s*```\s*$/gi, ''));
  if (!Array.isArray(data.units) || data.units.length !== request.count) throw new Error('Invalid story unit count.');
  return data.units.map((unit: any, index: number) => {
    const title = request.titles[index] || text(unit.title, 120);
    const story = text(unit.story, 5000);
    if (!title || !story || !Array.isArray(unit.scenes) || unit.scenes.length !== expected) {
      throw new Error('A story unit is missing its title, story or scenes.');
    }
    const scenes = unit.scenes.map((scene: any): CartoonStoryScene => {
      const fields = {
        title: text(scene.title, 120),
        location: text(scene.location, 350),
        action: text(scene.action, 1100),
        imagePrompt: text(scene.imagePrompt, 2000),
        dialogue: text(scene.dialogue, 800),
        audioDirection: text(scene.audioDirection, 550),
        effectsDirection: text(scene.effectsDirection, 550),
      };
      if (!Object.values(fields).every(Boolean)) throw new Error('A production scene is incomplete.');
      return {
        ...fields,
        framing: STORY_FRAMINGS.includes(scene.framing) ? scene.framing : 'Medium Shot',
        effect: Object.hasOwn(STORY_EFFECTS, scene.effect) ? scene.effect : 'none',
        seconds: expected === 12 ? 5 : Math.max(3, Math.min(20, Math.round(Number(scene.seconds) || 5))),
        subtitle: text(scene.subtitle, 800) || fields.dialogue,
      };
    });
    return { number: index + 1, title, story, scenes };
  });
}

export async function createCartoonStoryPlan(
  request: StoryRequest,
  settings: StorySettings,
  generateText?: (prompt: string) => Promise<string>,
): Promise<CartoonStoryPlan> {
  const realistic = /realistic[ -]*3d|3d[ -]*realistic|photorealistic|live.action|cinematic film/i.test(settings.style);
  const minute = settings.durationMinutes === 1 && request.count === 1 && realistic;
  const expected = minute ? 12 : STORY_SCENES_PER_UNIT;
  const base = { id: randomUUID(), title: request.title, premise: request.premise, format: request.format };
  if (generateText && request.count <= 8) {
    try {
      const prompt = [
        realistic ? 'Write a continuous realistic film with natural actors and no cartoon substitutes. Return JSON only.' : 'Write a coherent animated story series. Return JSON only.',
        JSON.stringify({ ...request, ...settings }),
        'Return {"units":[{"title":"...","story":"...","scenes":[{"title":"...","location":"...","action":"...","framing":"...","imagePrompt":"...","dialogue":"...","subtitle":"...","audioDirection":"...","effectsDirection":"...","effect":"...","seconds":5}]}]}.',
        'Use exactly the requested count and ' + expected + ' scenes per unit. Preserve any supplied unit titles. Give each unit a distinct plot and a bridge to the next one. Resolve the main conflict in the last unit.',
        'Plan each scene as a shot that can be generated and edited. In action, describe the opening frame, one visible change, and the frame to cut on. Use the previous ending to motivate the next opening.',
        'Use the selected visual style consistently in every scene and preserve the same look in all generated images and motion clips. Do not switch between live-action, 2D, anime or 3D styles.',
        'In location name the story-specific setting and describe the set layout within 350 characters. Identify a foreground landmark, the background, where the subject starts, and the route or movement direction. Keep landmarks and screen direction consistent across cuts within the same setting.',
        settingContinuity,
        'Put each relevant setting detail directly in that scene’s location and imagePrompt. For example, when the story moves from a village of ten tiled houses to another village of twenty mud houses, use only the current village in its establishing shot. Preserve quantities written in Kannada words or digits.',
        'In imagePrompt describe the opening frame only. Include foreground, midground, background, the light source and time of day, a short color palette, and the placement of key props. Repeat the recurring characters’ distinctive appearance, clothing and props in every image prompt where they appear. Include framing, lighting and the requested aspect ratio.',
        'In effectsDirection provide timestamped camera movement and visual effects within seconds. In audioDirection give ambience, the timing of key sound effects, and music level under dialogue.',
        minute ? 'Each shot lasts exactly five seconds. Fit speech and effects within those five seconds. Use the requested language.' : 'Write the story, dialogue and subtitles in the requested language. Use short dialogue that fits 3 to 20 seconds.',
        'Effect choices: ' + Object.keys(STORY_EFFECTS).join(', ') + '. Framing choices: ' + STORY_FRAMINGS.join(', ') + '.',
      ].join('\n');
      const units = readProviderUnits(await generateText(prompt), request, expected);
      return { ...base, units, source: 'gemini' };
    } catch {
      // A complete local production draft remains available if the provider is unavailable.
    }
  }
  const units = makeDraftUnits(request, settings);
  if (minute) {
    const lines = /kannada|ಕನ್ನಡ/i.test(settings.language)
      ? ['ಇಲ್ಲಿ ಏನೋ ಬದಲಾಗಿದೆ.', 'ಅದನ್ನು ನೋಡಿದೆಯಾ?', 'ಒಂದು ಕ್ಷಣ ನಿಲ್ಲು.', 'ಅಲ್ಲಿ ನೋಡು!',
         'ಹತ್ತಿರ ಹೋಗೋಣ.', 'ಇದು ಹೇಗಾಯಿತು?', 'ನನಗೆ ಈಗ ಅರ್ಥವಾಯಿತು.', 'ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸೋಣ.',
         'ದಾರಿ ಕಾಣುತ್ತಿದೆ.', 'ನನ್ನ ಜೊತೆ ಬಾ.', 'ನಾವು ಸಾಧಿಸಿದೆವು.', 'ಇಲ್ಲಿಂದ ನಮ್ಮ ಹೊಸ ಆರಂಭ.']
      : ['Something has changed.', 'Did you see that?', 'Wait a moment.', 'Look over there!',
         'Let us get closer.', 'How did this happen?', 'Now I understand.', 'Let us try again.',
         'There is a way through.', 'Come with me.', 'We did it.', 'This is our new beginning.'];
    const cuts = ['Establishing','Medium Shot','Close-up','Over-the-shoulder'] as const;
    const directions = ['Reveal the setting before the action', 'Follow the lead through the action',
      'Show the reaction in the eyes', 'Hold the result and lead into the next beat'];
    units[0].scenes = units[0].scenes.flatMap((scene, beat) => cuts.map((framing, i) => ({
      ...scene, framing, seconds:5, title:scene.title + ' · ' + (i+1),
      action:directions[i] + '. ' + scene.action,
      imagePrompt:[settings.style, 'Natural live-action lighting and anatomy, no cartoon', request.premise, framing, directions[i], scene.location, scene.action, settings.aspect].join('. '),
      dialogue:lines[beat*4+i], subtitle:lines[beat*4+i],
      audioDirection:scene.audioDirection,
      effectsDirection:'Subtle continuous camera movement from 0 to 5 seconds'
    })));
  }
  return { ...base, units, source: 'studio_draft' };
}
