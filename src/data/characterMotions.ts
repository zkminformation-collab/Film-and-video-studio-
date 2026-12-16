// Stable IDs: append categories or add new numbered variants without renumbering old scenes.
export const groups = [
  ['walk','ನಡಿಗೆ','Walk naturally|Tiptoe|March|Walk cautiously|Take long strides|Stroll|Walk uphill|Walk with a bounce|Walk with purpose|Walk quietly'],
  ['run','ಓಟ','Jog|Sprint|Run uphill|Run with long strides|Run in place|Run lightly|Run with high knees|Run in short steps|Run with a forward lean|Run with arms pumping'],
  ['talk','ಸಂಭಾಷಣೆ','Explain|Ask a question|Whisper|Tell a story|Reassure|Give directions|Discuss|Announce|Greet|Thank someone'],
  ['face','ಮುಖಭಾವ','Smile|Frown|Look surprised|Look concerned|Show relief|Laugh|Look puzzled|Show curiosity|Look sad|Look hopeful'],
  ['hands','ಕೈ ಸನ್ನೆ','Wave|Point ahead|Greet with palms together|Raise both hands|Beckon|Present an object|Clap|Offer a handshake|Signal a pause|Wave with both hands'],
  ['body','ದೇಹ','Nod|Turn left|Turn right|Stretch|Bend forward|Look up|Lean left|Lean right|Shrug|Breathe deeply'],
  ['sit','ಕುಳಿತುಕೊಳ್ಳುವುದು','Sit down|Stand up|Sit upright|Lean forward seated|Rise slowly from seat|Sit and turn left|Sit and turn right|Sit and nod|Stand and stretch|Sit then rise'],
  ['dance','ನೃತ್ಯ','Sway|Side step|Folk dance|Dance with claps|Bounce rhythmically|Dance with raised arms|Turn to the beat|Tap feet|Dance with flowing arms|Step and sway'],
  ['daily','ದೈನಂದಿನ ಕೆಲಸ','Read|Write|Drink water|Eat|Sweep|Carry a basket|Check a watch|Water plants|Fold clothes|Stir a pot'],
  ['lips','ತುಟಿ ಚಲನೆ','Articulate open vowels|Round the lips|Close lips on consonants|Shape a short phrase|Shape a long phrase|Enunciate clearly|Mouth soft words|Form a question|Sing a phrase|Articulate syllables']
] as const;
export type Motion = {id:string; label:string; group:string; variant:number; speed:number; strength:number};
const accents = ['very gentle','gentle','light','relaxed','measured','natural','lively','brisk','energetic','very energetic'];
export const motions: Motion[] = groups.flatMap(([group,,actions])=>
  actions.split('|').flatMap((action,variant)=>accents.map((accent,i)=>({
    id:group+'-'+variant+'-'+i,group,variant,label:action+' · '+accent,
    speed:(65+i*8)/100,strength:(64+i*7)/100
  }))));
const lookup=new Map(motions.map(m=>[m.id,m]));
export type MotionChoice={id:string; custom?:string};
export function validateMotion(input:unknown): MotionChoice {
  const v=input as MotionChoice;
  if (!v || typeof v.id!=='string' || (v.id!=='auto'&&!lookup.has(v.id))) throw Error('Choose a valid motion.');
  if (v.custom!==undefined && (typeof v.custom!=='string'||v.custom.length>400)) throw Error('Use up to 400 characters per motion.');
  const custom=v.custom?.trim().replace(/\s+/g,' ');
  return custom?{id:v.id,custom}:{id:v.id};
}
const cues:[RegExp,string][]=[
  [/ಓಡ|\b(run|runs|running|sprint|jog)/i,'run-0-5'],
  [/ನೃತ್ಯ|ಕುಣಿಯ|\bdanc/i,'dance-0-5'],
  [/ಕೂರ|ಕುಳಿತ|\bsit/i,'sit-0-5'],
  [/ಎದ್ದು|ಏಳ|stand up/i,'sit-1-5'],
  [/ನಡೆ|ನಡಿಗ|walk/i,'walk-0-5'],
  [/ನಮಸ್ಕಾರ|namaste/i,'hands-2-5'],
  [/ಕೈ ಬೀಸ|wav(e|ing)/i,'hands-0-5'],
  [/ನಗು|smil/i,'face-0-5'],
  [/ಅಳು|ದುಃಖ|sad|cry/i,'face-8-5'],
  [/ಓದು|ಓದಿ|read/i,'daily-0-5'],
  [/ನೀರು ಕುಡಿ|drink/i,'daily-2-5'],
  [/ಹಾಡ|sing\b/i,'lips-8-5'],
  [/ಮಾತ|speak|talk/i,'talk-6-5']
];
export function resolveMotion(choice:MotionChoice|undefined,action:string,dialogue='') {
  const explicit=choice && lookup.get(choice.id);
  const inferred=cues.find(([re])=>re.test(action))?.[1];
  return explicit || lookup.get(inferred || (dialogue.trim()?'talk-6-5':'body-9-3'))!;
}
export function motionDirection(choice:MotionChoice|undefined,action:string,dialogue:string,cast?:{hero?:number;heroine?:number}){
  const m=resolveMotion(choice,action,dialogue);
  const lock=[cast?.hero && 'Hero #'+cast.hero,cast?.heroine && 'Heroine #'+cast.heroine].filter(Boolean).join(', ');
  return [
    'Preserve the opening frame faces, hair, proportions and wardrobe throughout. Never swap identities.'+(lock?' Cast references: '+lock+'.':''),
    choice?.id && choice.id!=='auto'?'Primary motion: ':'When consistent with the scene and visible characters: ',
    m.label+' at '+m.speed+'x tempo. '+(choice?.custom||''),
    (m.group==='talk'||m.group==='lips') && dialogue ? 'Silently match mouth movements to: '+dialogue.slice(0,300):''
  ].filter(Boolean).join(' ');
}
