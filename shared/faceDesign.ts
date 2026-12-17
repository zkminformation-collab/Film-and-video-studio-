export type Face = Record<string,string|number>;
type Control=[string,string,number|string|string[]];
export const groups:[string,Control[]][]=[
 ['ತಲೆ · Head',[['size','ಗಾತ್ರ',0],['width','ಅಗಲ',0],['length','ಉದ್ದ',0]]],
 ['ಮುಖದ ಆಕಾರ',[['outline','Shape',['Round','Oval','Square','Diamond']]]],
 ['ಹಣೆ',[['foreWidth','ಅಗಲ',0],['foreHeight','ಎತ್ತರ',0]]],
 ['ಕಣ್ಣುಗಳು',[['eye','ಗಾತ್ರ',0],['eyeShape','ಆಕಾರ',['Round','Almond','Upturned']],['iris','ಬಣ್ಣ','#68442c'],['gap','ಅಂತರ',0]]],
 ['ಹುಬ್ಬು',[['brow','ದಪ್ಪ',0],['span','ಉದ್ದ',0],['browColor','ಬಣ್ಣ','#38251e']]],
 ['ರೆಪ್ಪೆಗಳು',[['lashes','ಉದ್ದ',1]]],
 ['ಮೂಗು',[['nose','ಉದ್ದ',0],['nostril','ಅಗಲ',0],['bridge','ಆಕಾರ',['Straight','Button','Aquiline']]]],
 ['ತುಟಿ',[['lip','ದಪ್ಪ',0],['lipColor','ಬಣ್ಣ','#a84c51'],['curve','ಆಕಾರ',['Smile','Bow','Downturned']]]],
 ['ಹಲ್ಲು',[['teeth','ಆಕಾರ',['Rounded','Square','Pointed']],['enamel','ಬಣ್ಣ','#fff5df']]],
 ['ನಾಲಿಗೆ',[['tongue','ಮಾತಿನ ಚಲನೆ',1]]],
 ['ಕಿವಿ',[['ear','ಗಾತ್ರ',0],['earShape','ಆಕಾರ',['Round','Pointed','Attached']]]],
 ['ಕೆನ್ನೆ',[['cheek','ತುಂಬುತನ',0]]],
 ['ದವಡೆ',[['jaw','ಅಗಲ',0]]],
 ['ಗಲ್ಲ',[['chin','ಉದ್ದ',0],['tip','ಮುಂಚಾಚುವಿಕೆ',0]]],
 ['ಗಡ್ಡ',[['beard','ಶೈಲಿ',['Stubble','Goatee','Full']]]],
 ['ಮೀಸೆ',[['moustache','ಶೈಲಿ',['Pencil','Chevron','Handlebar']]]],
 ['ಸುಕ್ಕುಗಳು',[['wrinkles','ತೀವ್ರತೆ',1]]],
 ['ಚರ್ಮದ ಸೂಕ್ಷ್ಮ ರಂಧ್ರಗಳು',[['pores','ತೀವ್ರತೆ',1]]],
 ['ಗಾಯದ ಗುರುತು',[['scar','ಸ್ಥಳ',['Left cheek','Right cheek','Forehead']],['scarSize','ಉದ್ದ',0]]],
 ['ಮಚ್ಚೆ',[['mole','ಸ್ಥಳ',['Left cheek','Right cheek','Chin']],['moleSize','ಗಾತ್ರ',0]]]
];
export function readFace(raw:unknown):Face{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid face');
  const result:Face={};
  for(const [,controls] of groups)for(const [key,,kind] of controls){
    if(!Object.hasOwn(raw,key))continue;
    const v=(raw as Face)[key];
    if(typeof kind==='number'?typeof v!=='number'||!Number.isInteger(v)||v<(kind?0:-100)||v>100:
      typeof v!=='string'||(typeof kind==='string'?!/^#[0-9a-f]{6}$/i.test(v):!kind.includes(v)))throw Error('Invalid face setting '+key);
    if(v!==0)result[key]=v;
  }
  return result;
}