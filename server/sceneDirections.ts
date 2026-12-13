import type {CartoonStoryScene, CartoonStoryUnit} from '../src/data/cartoonStoryPlan.ts';

export function directScenes(scenes:CartoonStoryScene[], language:string, aspect:string) {
  let startSec=0;
  return scenes.map((scene,index):CartoonStoryScene=>{
    const endSec=startSec+scene.seconds;
    const spoken=!!scene.dialogue.trim();
    const context=[scene.location,scene.action,scene.dialogue].join(' ');
    const ambience=/ನದಿ|ಕೆರೆ|ಸಮುದ್ರ|ಮಳೆ|river|pond|rain|lake|sea\b/i.test(context)?'water':
      /ರಾತ್ರಿ|ಕತ್ತಲೆ|night|moon/i.test(context)?'night':
      /ಕಾಡ|ಅರಣ್ಯ|forest|woods/i.test(context)?'forest':
      /ಮನೆ|ಅರಮನೆ|room|house|palace/i.test(context)?'room':'outdoors';
    const expression=/ಭಯ|ಗಾಬರಿ|scared|fear|afraid/i.test(context)?'alert eyes, cautious breathing':
      /ನಗು|ಸಂತೋಷ|smil|laugh|happy/i.test(context)?'gentle smile, relaxed eyes':
      /ದುಃಖ|ಅಳು|sad|cry/i.test(context)?'lowered gaze, subdued expression':
      /\?|ಆಶ್ಚರ್ಯ|surpris/i.test(context)?'raised brows, curious glance':'calm gaze, natural blink';
    const camera=scene.effect==='zoom'?'Slow push in, keep faces in frame':'Steady '+scene.framing+', preserve screen direction';
    const motion='Follow the action with natural head and body movement. '+expression+
      '. Match the reference face, hair, skin tone and costume throughout. No face swaps or morphing. '+
      (spoken?'Voice-over only. Do not invent mouth dialogue.':'No talking.');
    const musicVariant=({forest:0,water:1,night:2,room:3,outdoors:index%4})[ambience];
    const musicGain=spoken?0.18:0.34;
    const action=scene.action.trim() || 'Continue the preceding action silently in the same setting.';
    const cues:NonNullable<CartoonStoryScene['cues']>={startSec,endSec,voice:spoken?'narration':'instrumental',
      language,ambience,musicVariant,musicGain,expression,camera,motion,
      faceCheckSec:[0.12,0.5,0.88].map(f=>Number((startSec+scene.seconds*f).toFixed(2)))};
    startSec=endSec;
    return {...scene,action,cues,
      imagePrompt:[scene.imagePrompt,scene.framing,aspect,expression,'Match recurring characters to the selected references. Preserve facial proportions, clothing and props. No text.'].join('. '),
      audioDirection:[scene.audioDirection,ambience+' ambience',spoken?language+' voice-over: '+scene.dialogue:'Instrumental only',
        'Music gain '+musicGain+' for '+scene.seconds+'s'].join(' · '),
      effectsDirection:[scene.effectsDirection,camera,motion].join(' ')};
  });
}

export function directUnits(units:CartoonStoryUnit[],language:string,aspect:string) {
  return units.map(unit=>({...unit,scenes:directScenes(unit.scenes,language,aspect)}));
}
