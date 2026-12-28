import {validateFX} from './effects.mjs'
export function validateBatch(film,rows){
 if(!rows.length||rows.length>120)throw Error('1 ರಿಂದ 120 ದೃಶ್ಯಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.')
 for(const r of rows){
  if(r.roles.some(n=>film.lockedRoles.includes(n)))throw Error(r.id+' • ಮುಖ ಲಾಕ್ ಇದೆ. ಸ್ಥಳೀಯ film-batch ಮೂಲಕ ಪರಿಶೀಲಿಸಿ.')
  if(r.lipSync&&r.povId&&r.povId===r.speakerId)throw Error(r.id+' • POV ಮಾತಿಗೆ ಲಿಪ್ ಸಿಂಕ್ ತೆಗೆದುಹಾಕಿ.')
  if(r.lipSync&&(!r.dialogue||r.speakerId!==r.lipSync.speakerId||!r.roles.includes(r.speakerId)||
    (r.roles.length>1&&[r.lipSync.x,r.lipSync.y].some(v=>!Number.isFinite(v)||v<0||v>1))))
    throw Error(r.id+' • ಮಾತನಾಡುವ ಪಾತ್ರದ ಮುಖದ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ.')
  if(!r.still?.url)throw Error(r.id+' • ಮೊದಲು ದೃಶ್ಯದ ಚಿತ್ರ ಸಿದ್ಧಪಡಿಸಿ.')
  if(!r.description.trim()||r.description.length>1000||r.dialogue.length>160||
    (r.dialogue!==''&&!/[\u0c80-\u0cff]/.test(r.dialogue)))throw Error(r.id+' • ವಿವರಣೆ ಅಥವಾ ಕನ್ನಡ ಸಂಭಾಷಣೆ ಪರಿಶೀಲಿಸಿ.')
 }
}
export async function prepareVideo(film,row,blob){
 if(blob.type!=='image/jpeg'||!blob.size||blob.size>2097152)throw Error('JPEG ಗಾತ್ರ ಪರಿಶೀಲಿಸಿ.')
 const description=row.description.trim(),dialogue=row.dialogue.trim().replace(/\s+/g,' ')
 const voice=dialogue&&row.voice?row.voice.id?{name:row.voice.name,id:row.voice.id}:{name:row.voice.name,rate:row.voice.rate,pitch:row.voice.pitch}:undefined
 const lipSync=row.lipSync?{speakerId:row.speakerId,x:row.lipSync.x,y:row.lipSync.y}:undefined
 const effects=validateFX(row.effects)
 const bytes=await new Blob([blob,JSON.stringify(effects?[description,dialogue,voice??null,lipSync??null,effects]:lipSync?[description,dialogue,voice??null,lipSync]:voice?[description,dialogue,voice]:[description,dialogue])]).arrayBuffer()
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 const fingerprint=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 const image=await new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('ಚಿತ್ರ ಓದಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ.'));reader.readAsDataURL(blob)
 })
 return {fingerprint,body:{title:film.title.slice(0,80)+' '+row.id,description,dialogue,voice,lipSync,
  effects,silent:dialogue==='',image,name:row.id+'.jpg',mime:blob.type}}
}
export async function queueScene(api,projects,prepared,active){
 const matches=projects.filter(p=>p.fingerprint===prepared.fingerprint)
 const prior=matches.find(p=>p.state==='Done')||matches.find(p=>p.state)||matches[0]
 if(prior?.state)return prior.id
 if(!active())return
 const id=prior?.id||(await api('',prepared.body)).id
 if(!/^[a-f0-9-]{36}$/i.test(id))throw Error('Invalid Studio ID')
 if(!active())return
 await api('/'+id+'/generate',{})
 projects.push({id,fingerprint:prepared.fingerprint,state:'Pending'})
 return id
}
