import {directScenes} from './sceneDirections.ts';
import {randomUUID} from 'node:crypto';
import {filmIdea,filmMinutes} from '../src/data/quickFilm.ts';
import type {CartoonStoryProduction,CartoonStoryScene} from '../src/data/cartoonStoryPlan.ts';

export function timedFilm(title:string, premise:string, language:string, minutes:unknown, aspect="16:9"):CartoonStoryProduction {
  const count = filmMinutes(minutes)*6;
  const kn = language !== 'English';
  const {place,idea} = filmIdea(title,language);
  const story = premise.trim() || idea;
  const parts = story.split(/(?<=[.!?।])\s+|\n+/u).flatMap(sentence=>{
    const words = sentence.trim().split(/\s+/);
    const chunks:string[]=[];
    for(let i=0;i<words.length;i+=10) chunks.push(words.slice(i,i+10).join(' '));
    return chunks.filter(Boolean);
  });
  if (parts.length>count) throw new Error('ಕಥೆ ಉದ್ದವಾಗಿದೆ. ಕನಿಷ್ಠ '+Math.ceil(parts.length/6)+' ನಿಮಿಷ ಆಯ್ಕೆ ಮಾಡಿ.');
  const places = kn ? ['ಆಲದ ಮರ','ಕಲ್ಲಿನ ಸೇತುವೆ','ಅರಮನೆ','ಹಳೆಯ ಮನೆ','ಕೆರೆ','ಕಾಡು','ಬೆಟ್ಟ','ನದಿ'] :
    ['banyan tree','stone bridge','palace','old house','lake','forest','hill','river'];
  const objects = kn ? ['ಕೆಂಪು ಗಾಳಿಪಟ','ಚಿನ್ನದ ಗಂಟೆ','ಪುಟ್ಟ ದೀಪ','ನೀಲಿ ಗರಿ','ಬೆಳ್ಳಿಯ ಕೀಲಿ','ಮಣ್ಣಿನ ಗೊಂಬೆ','ಮರದ ಪೆಟ್ಟಿಗೆ'] :
    ['red kite','golden bell','little lamp','blue feather','silver key','clay doll','wooden box'];
  const script = new Map(parts.map((line,i)=>[Math.round(i*(count-1)/Math.max(1,parts.length-1)),line]));
  const scenes:CartoonStoryScene[] = Array.from({length:count},(_,i)=>{
    const n=Math.floor(i/6), point=places[n%places.length], object=objects[n%objects.length];
    const lines=kn ? [
      'ಮುಂದಿನ ಗುರುತು ಎಲ್ಲಿದೆ? ನಕ್ಷೆಯಲ್ಲಿ ಕಂಡದ್ದು '+point+'.',
      'ಅಲ್ಲಿ ಅವರಿಗೆ ಕಂಡದ್ದು '+object+'. ಅದರ ಮೇಲೆ ಒಂದು ಪುಟ್ಟ ಚಿತ್ರವಿತ್ತು.',
      'ಆ ಚಿತ್ರವನ್ನು ಬೆಳಕಿಗೆ ಹಿಡಿದಾಗ ಬಾಣದ ಗುರುತು ಕಾಣಿಸಿತು.',
      'ಗಾಳಿ ಬೀಸಿದಾಗ ಬಾಣದ ನೆರಳು ದಾರಿಯ ಕಡೆಗೆ ತಿರುಗಿತು.',
      'ಇಬ್ಬರೂ ಸೇರಿ ಆ ನೆರಳಿನ ತುದಿಯಲ್ಲಿ ಮಣ್ಣು ಸರಿಸಿದರು.',
      i===count-1 ? 'ಕೊನೆಗೂ ನಕ್ಷೆ ಪೂರ್ಣವಾಯಿತು. ಗೆಳೆಯರು ಎಲ್ಲರಿಗೂ ದಾರಿ ತೋರಿಸಿದರು.' : 'ಮಣ್ಣಿನ ಕೆಳಗೆ ಮುಂದಿನ ದಾರಿಯ ಸುಳಿವು ಸಿಕ್ಕಿತು.'
    ] : [
      'The next mark on their map showed a '+point+'.',
      'There they found a '+object+' with a tiny drawing.',
      'Held against the light, the drawing revealed an arrow.',
      'A breeze turned its shadow towards the path.',
      'Together they dug where the shadow ended.',
      i===count-1 ? 'The map was complete. The friends showed everyone the way home.' : 'Hidden in the soil was another clue.'
    ];
    const dialogue=premise.trim() ? script.get(i) || "" : parts[i] || lines[i%6];
    const location=premise.trim() ? place+' '+parts[Math.floor(i*parts.length/count)] : i<parts.length?place:point;
    return {title:title+' · '+(i+1),location,action:dialogue,framing:(['Establishing','Medium Shot','Close-up'] as const)[i%3],
      imagePrompt:[title,location,dialogue].join(' '),dialogue,subtitle:dialogue,seconds:10,
      audioDirection:'Quiet score',effectsDirection:'Gentle camera movement',effect:i%3===0?'fade':'zoom'};
  });
  return {parentProjectId:'quick-'+randomUUID(),planId:randomUUID(),storyTitle:title,format:'chapters',
    unit:{number:1,title,story,scenes:directScenes(scenes,language,aspect)}};
}
