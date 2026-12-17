import {readFace,type Face} from './faceDesign.ts';
export const fields = {
  name:'ಪಾತ್ರದ ಹೆಸರು', role:'ಪಾತ್ರ', gender:'ಲಿಂಗ', age:'ವಯಸ್ಸು (0–100)',
  height:'ಎತ್ತರ (cm)', weight:'ತೂಕ (kg)', bodyType:'ದೇಹದ ಆಕಾರ',
  skin:'ಚರ್ಮದ ಬಣ್ಣ', nationality:'ರಾಷ್ಟ್ರೀಯತೆ', profession:'ಉದ್ಯೋಗ',
  personality:'ವ್ಯಕ್ತಿತ್ವ', language:'ಭಾಷೆ', style:'ಚಿತ್ರ ಶೈಲಿ'
};
export type Profile = Record<keyof typeof fields,string> & {face?:Face};
export const choices:Partial<Record<keyof typeof fields,string[]>> = {
  role:['Hero','Heroine','Supporting'],gender:['Male','Female','Other'],
  bodyType:['Slim','Normal','Athletic','Heavy'],style:['Photorealistic','Cinematic']
};
export const keys=Object.keys(fields) as (keyof typeof fields)[];
export function readProfile(value:unknown):Profile{
  if(!value||typeof value!=='object')throw Error('Invalid profile');
  const profile={} as Profile;
  for(const key of keys){
    const raw=(value as Partial<Profile>)[key]??'';
    if(typeof raw!=='string'||raw.length>120)throw Error(fields[key]);
    const v=raw.trim();
    if((!v&&['name','role'].includes(key))||(v&&choices[key]&&!choices[key]!.includes(v)))throw Error(fields[key]);
    if(key==='age'&&v&&(!/^\d{1,3}$/.test(v)||Number(v)>100))throw Error(fields.age);
    if((key==='height'||key==='weight')&&v&&(!/^\d+(\.\d+)?$/.test(v)||Number(v)<=0))throw Error(fields[key]);
    profile[key]=v;
  }
  if(Object.hasOwn(value,'face'))profile.face=readFace((value as Profile).face);
  return profile;
}
export function describe(p:Profile){
  return keys.filter(k=>p[k]).map(k=>k+'='+p[k]+(k==='height'?' cm':k==='weight'?' kg':'')).join(', ');
}
