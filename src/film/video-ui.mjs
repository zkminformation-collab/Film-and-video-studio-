import {attachMyVoice} from './my-voice.mjs'
import {getApp,getApps,initializeApp} from 'firebase/app'
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'firebase/auth'
import config from '../../firebase-applet-config.json'
import {validateBatch,prepareVideo,queueScene} from './video-api.mjs'

export function attachVideo(selection,jpeg){
 const el=id=>document.getElementById(id)
 const auth=getAuth(getApps().length?getApp():initializeApp(config))
 const status=el('renderStatus'),list=el('renderList'),player=el('cloudPlayer')
 const start=el('submitVideo'),stop=el('stopVideo'),login=el('connectVideo')
 const tell=err=>{status.textContent=err.message}
 let owner,online=false,running=false,cancel=false,timer,version=0
 const audio=el('voiceAudio'),message=el('voiceMessage'),listen=el('listenVoice')
 const personal=attachMyVoice(()=>owner)
 let sampleUrl,revision=0
 function resetSample(){
  revision++;audio.pause();audio.removeAttribute('src');audio.load();audio.hidden=true
  if(sampleUrl)URL.revokeObjectURL(sampleUrl)
  sampleUrl=null;message.textContent=''
 }
 window.addEventListener('voice-change',resetSample)
 el('voiceLine').oninput=resetSample
 listen.onclick=async()=>{
  resetSample()
  const sample=window.voiceSample(),current=revision,who=owner
  if(!/[\u0c80-\u0cff]/.test(sample.text)){message.textContent='ಕನ್ನಡದಲ್ಲಿ ಮಾತು ನಮೂದಿಸಿ.';return}
  if(!who){message.textContent='ಕೆಳಗಿನ Google ಲಾಗಿನ್ ಆಯ್ಕೆ ಬಳಸಿ.';return}
  if(!confirm((sample.voice.name==='Clone'?'ElevenLabs':'Azure')+' ಧ್ವನಿ ಸೇವೆಗೆ ಮಾದರಿ ಮಾತನ್ನು ಕಳುಹಿಸಬೇಕೇ? ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು.'))return
  listen.disabled=true;message.textContent='ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…'
  try{
   const token=await who.getIdToken()
   if(current!==revision||owner!==who)return
   const res=await fetch('/api/scene-pipeline/voice-preview',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(sample),signal:AbortSignal.timeout(30000),redirect:'error'})
   if(!res.ok||!res.headers.get('content-type')?.startsWith('audio/wav'))throw Error()
   const blob=await res.blob()
   if(current!==revision||owner!==who)return
   sampleUrl=URL.createObjectURL(blob)
   audio.onloadedmetadata=()=>{message.textContent=audio.duration>5?'5 ಸೆಕೆಂಡು ಮೀರಿದೆ. ಮಾತು ಚಿಕ್ಕದಾಗಿಸಿ.':audio.duration.toFixed(1)+' ಸೆಕೆಂಡು'}
   audio.onerror=()=>{if(sampleUrl)message.textContent='ಆಡಿಯೋ ತೆರೆಯಲಿಲ್ಲ.'}
   audio.src=sampleUrl;audio.hidden=false
   await audio.play().catch(()=>{})
  }catch{if(current===revision)message.textContent='ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ. ಲಾಗಿನ್ ಮತ್ತು Azure ಸೇವೆ ಪರಿಶೀಲಿಸಿ.'}
  finally{listen.disabled=false}
 }
 let merging,download
 function resetFilm(){
  window.dispatchEvent(new CustomEvent('final-film'))
  merging?.abort()
  if(download)URL.revokeObjectURL(download)
  download=null;el('filmDownload').hidden=true;el('mergeInfo').textContent=''
 }
 window.addEventListener('frame-plan',resetFilm)
 async function joinFilm(ids,who,sceneIds){
  const ctrl=new AbortController()
  merging=ctrl
  const info=el('mergeInfo')
  try{
   while(!ctrl.signal.aborted&&owner===who){
    const token=await who.getIdToken()
    if(owner!==who||ctrl.signal.aborted)return
    const response=await fetch('/api/scene-pipeline/projects/assemble',{method:'POST',redirect:'error',
     headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ids}),signal:ctrl.signal})
    if(response.status===202){
     const {done}=await response.json()
     info.textContent='ಸಿದ್ಧವಾದ ದೃಶ್ಯಗಳು '+done+' / '+ids.length+' • ಪುಟ ತೆರೆದಿಡಿ'
     await new Promise(resolve=>setTimeout(resolve,10000));continue
    }
    if(response.status===422){
     const {index,reason}=await response.json()
     const label={video:'ಚಿತ್ರ ಇಲ್ಲ',audio:'ಧ್ವನಿ ಟ್ರ್ಯಾಕ್ ಇಲ್ಲ',duration:'ಅವಧಿ ಹೊಂದಿಲ್ಲ',sync:'ಚಿತ್ರ ಮತ್ತು ಧ್ವನಿಯ ಆರಂಭ ಹೊಂದಿಲ್ಲ',unreadable:'ಫೈಲ್ ತೆರೆಯಲಿಲ್ಲ',decode:'ಫ್ರೇಮ್ ಪರಿಶೀಲನೆ ವಿಫಲ'}
     throw Error('ದೃಶ್ಯ '+sceneIds[index-1]+' • '+(label[reason]||'ದೋಷ')+' • ಮೂಲ ಕ್ಲಿಪ್ ಪರಿಶೀಲಿಸಿ.')
    }
    if(response.status!==200||!response.headers.get('content-type')?.startsWith('video/mp4'))throw Error(response.status===409?'ವಿಫಲ ದೃಶ್ಯವನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ.':'MP4 ಜೋಡಣೆ ಆಗಲಿಲ್ಲ • '+response.status)
    const repaired=(response.headers.get('X-ZKMAP-Repairs')||'').split(',').filter(Boolean).map(i=>sceneIds[Number(i)-1])
    const blob=await response.blob()
    if(ctrl.signal.aborted||owner!==who)return
    window.dispatchEvent(new CustomEvent('final-film',{detail:{blob,seconds:ids.length*5}}))
    download=URL.createObjectURL(blob)
    const link=el('filmDownload');link.href=download;link.hidden=false
    info.textContent=ids.length+' ದೃಶ್ಯಗಳು • '+ids.length*5+' ಸೆಕೆಂಡು • '+(repaired.length?'ಸರಿಪಡಿಸಿದ ದೃಶ್ಯಗಳು '+repaired.join(', '):'ಎಲ್ಲ ದೃಶ್ಯಗಳ ಪರಿಶೀಲನೆ ಯಶಸ್ವಿ')
    return
   }
  }catch(e){if(!ctrl.signal.aborted)info.textContent=e.message}
  finally{if(merging===ctrl){merging=null;controls()}}
 }
 function controls(){
  start.disabled=!!merging||running||!online||!owner;stop.disabled=!running&&!merging
  login.disabled=running;el('logoutVideo').hidden=!owner
 }
 function clear(){
  resetFilm()
  el('gpuHealth').textContent='ಸ್ಥಿತಿ ತಿಳಿಯಲು ಲಾಗಿನ್ ಮಾಡಿ.';resetSample();version++;cancel=true;online=false;clearTimeout(timer)
  player.pause();player.removeAttribute('src');player.load();player.hidden=true
  list.replaceChildren();el('renderProgress').value=0;controls()
 }
 onAuthStateChanged(auth,user=>{
  if(owner===user)return
  owner=user;clear();personal.account(user)
  window.dispatchEvent(new CustomEvent('studio-account',{detail:user}))
  status.textContent=user?'ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ':'Google ಲಾಗಿನ್ ಅಗತ್ಯ'
  if(user)refresh().catch(tell)
 })
 async function api(path='',body){
  const who=owner
  if(!who||auth.currentUser!==who)throw Error('Google ಲಾಗಿನ್ ಅಗತ್ಯ')
  const token=await who.getIdToken()
  if(owner!==who)throw Error('ಖಾತೆ ಬದಲಾಗಿದೆ')
  const res=await fetch('/api/scene-pipeline/projects'+path,{
   method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,cache:'no-store',
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   signal:AbortSignal.timeout(30000),redirect:'error'})
  if(res.status===503){
   const detail=await res.json().catch(()=>null)
   if(!path&&!body&&detail?.web&&owner===who) return {database:detail.database,web:detail.web,projects:[],workerOnline:false}
   if(detail?.error==='DATABASE_URL is missing.')throw Error('ಕ್ಲೌಡ್ ಡೇಟಾಬೇಸ್ ಸಂಪರ್ಕ ಬಾಕಿ. ಸಾಧನದ ಬ್ಯಾಕಪ್ ಮತ್ತು ಸ್ಥಳೀಯ ವಿಡಿಯೋ ವೀಕ್ಷಣೆ ಬಳಸಬಹುದು.')
  }
  if(!res.ok)throw Error('Studio HTTP '+res.status+' • ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ.')
  const data=await res.json()
  if(who!==owner)throw Error('ಖಾತೆ ಬದಲಾಗಿದೆ')
  return data
 }
 function button(label,handler){
  const b=document.createElement('button');b.textContent=label
  b.onclick=async()=>{b.disabled=true;try{await handler(b)}catch(e){tell(e)}finally{b.disabled=false}}
  return b
 }
 function render({projects,workerOnline,syncReady,stages,gpu,database,web}){
  const dbOK=database==='connected'
  const report=workerOnline?gpu:web
  const labels={authenticated:'ಖಾತೆ ದೃಢಪಟ್ಟಿದೆ',denied:'ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ',missing:'API ಟೋಕನ್ ಇಲ್ಲ',limited:'ವಿನಂತಿ ಮಿತಿ',unreachable:'ಸಂಪರ್ಕ ವಿಫಲ',unexpected:'ಅನಿರೀಕ್ಷಿತ ಉತ್ತರ'}
  const storageLabels={missing:'ಅಗತ್ಯ ಸೆಟ್ಟಿಂಗ್ ಇಲ್ಲ ಅಥವಾ ತಪ್ಪಾಗಿದೆ',empty:'ಪಟ್ಟಿ ಲಭ್ಯ • ಪರೀಕ್ಷೆಗೆ ಫೈಲ್ ಸಿಗಲಿಲ್ಲ',read:'ಫೈಲ್ ಓದುವ ಪರೀಕ್ಷೆ ಯಶಸ್ವಿ',listDenied:'ಪಟ್ಟಿ ನೋಡಲು ಅನುಮತಿ ಇಲ್ಲ • ಓದುವ ಪರೀಕ್ಷೆ ಬಾಕಿ',readDenied:'ಫೈಲ್ ಓದಲು ಅನುಮತಿ ಇಲ್ಲ',bucketMissing:'ಬಕೆಟ್ ಸಿಗಲಿಲ್ಲ',notFound:'ಆಯ್ದ ಫೈಲ್ ಈಗ ಲಭ್ಯವಿಲ್ಲ',invalid:'ಅಮಾನ್ಯ ಉತ್ತರ',unreachable:'ಸಂಪರ್ಕ ವಿಫಲ'}
  const flag=value=>value===true?'ಹೌದು':value===false?'ಇಲ್ಲ':'ಪರಿಶೀಲನೆ ಬಾಕಿ'
  el('gpuHealth').textContent=['PostgreSQL • '+(dbOK?'ಸಂಪರ್ಕ ಯಶಸ್ವಿ':database==='missing'?'ಸಂಪರ್ಕ ವಿಳಾಸ ನೀಡಿಲ್ಲ':'ಸಂಪರ್ಕ ವಿಫಲ'),
    'ಪರಿಶೀಲನೆ • '+(workerOnline?'ರೆಂಡರ್ ವರ್ಕರ್':'ವೆಬ್ ಸರ್ವರ್ ಮಾತ್ರ'),'ರೆಂಡರ್ ವರ್ಕರ್ • '+flag(workerOnline),'Replicate • '+(labels[report?.account]||'ಪರಿಶೀಲನೆ ಬಾಕಿ'),
    'FFmpeg ಮತ್ತು FFprobe • '+flag(report?.media),'ಸಂಗ್ರಹಣೆ ಕಾನ್ಫಿಗರ್ ಆಗಿದೆಯೇ • '+flag(report?.storageConfigured),
    'Cloud Storage • '+({'r2':'Cloudflare R2','studio-s3':'Studio S3'}[report?.storageProvider]||'—')+' • '+(storageLabels[report?.storageStatus]||'ಪರಿಶೀಲನೆ ಬಾಕಿ'),
    'ಫೈಲ್ ಬರೆಯುವ ಅನುಮತಿಯನ್ನು ಇಲ್ಲಿ ಪರೀಕ್ಷಿಸುವುದಿಲ್ಲ.',
    report?.checkedAt?'ಕೊನೆಯ ಪರಿಶೀಲನೆ • '+new Date(report.checkedAt).toLocaleString('kn-IN'):''].join('\n')
  online=dbOK&&workerOnline&&gpu?.ready===true;controls();list.replaceChildren()
  if(!dbOK){
   el('renderProgress').value=0
   status.textContent='ಕ್ಲೌಡ್ ಡೇಟಾಬೇಸ್ ಸಂಪರ್ಕ ಬಾಕಿ. ಸ್ಥಳೀಯ ಬ್ಯಾಕಪ್ ಮತ್ತು ವಿಡಿಯೋ ವೀಕ್ಷಣೆ ಲಭ್ಯ.'
   return
  }
  const jobs=projects.filter(p=>p.job_id)
  const pending=jobs.some(p=>['Running','Pending'].includes(p.state)&&!p.pause_requested)
  const bar=el('renderProgress');bar.max=jobs.length||1;bar.value=jobs.filter(p=>p.state==='Done').length
  if(!running)status.textContent=(online?'ಪ್ರಾಥಮಿಕ ಪರಿಶೀಲನೆ ಯಶಸ್ವಿ':'ರೆಂಡರ್ ಸೇವೆ ಸಿದ್ಧವಾಗಿಲ್ಲ')+' • ಖಾತೆಯಲ್ಲಿ ಪೂರ್ಣಗೊಂಡದ್ದು '+bar.value+' / '+jobs.length+' • Lip Sync '+(syncReady?'ಸಿದ್ಧ':'ಲಭ್ಯವಿಲ್ಲ')
  for(const p of jobs){
   const line=document.createElement('div')
   line.textContent=p.title+' • '+(p.pause_requested?'ವಿರಾಮ':p.state+' '+(p.state==='Done'?'':stages?.[p.stage]||''))+' '
   if(p.state==='Done'){
    line.append(button('ವೀಕ್ಷಿಸಿ',async()=>{
     const {url}=await api('/'+p.id+'/output/preview')
     if(new URL(url).protocol!=='https:')throw Error('Invalid preview')
     player.src=url;player.hidden=false;await player.play()
    }),button('MP4',async()=>{
     const {url}=await api('/'+p.id+'/output/video')
     if(new URL(url).protocol!=='https:')throw Error('Invalid download')
     const a=document.createElement('a');a.href=url;a.rel='noreferrer';a.target='_blank';a.click()
    }))
   }else if(['Pending','Running'].includes(p.state)){
    line.append(button(p.pause_requested?'ಮುಂದುವರಿಸಿ':'ವಿರಾಮ',async()=>{
     await api('/'+p.id+(p.pause_requested?'/resume':'/pause'),{});await refresh()
    }))
   }else if(p.state==='Failed'){
    line.append(document.createTextNode(p.errors?.[0]?.message||''),button('ಮರುಪ್ರಯತ್ನ',async()=>{
     if(!confirm((p.lip_sync?'Sync ಸೇವೆಗೆ ವಿಡಿಯೋ ಮತ್ತು ಧ್ವನಿ ಮತ್ತೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ':'')+'ಮತ್ತೊಂದು ರೆಂಡರ್‌ಗೆ ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು. ಮುಂದುವರಿಸಬೇಕೇ?'))return
     await api('/'+p.id+'/regenerate',{});await refresh()
    }))
   }
   list.append(line)
  }
  clearTimeout(timer)
  if(pending&&!running)timer=setTimeout(()=>refresh().catch(tell),10000)
 }
 async function refresh(){
  const id=++version
  try{const data=await api();if(id===version)render(data)}
  catch(e){if(id===version){online=false;el('gpuHealth').textContent='ಸರ್ವರ್ ಸ್ಥಿತಿ ಲಭ್ಯವಿಲ್ಲ.';controls();throw e}}
 }
 login.onclick=async()=>{
  try{if(!auth.currentUser)await signInWithPopup(auth,new GoogleAuthProvider());else await refresh()}
  catch(e){tell(e)}
 }
 el('logoutVideo').onclick=()=>signOut(auth).catch(tell)
 stop.onclick=()=>{cancel=true;resetFilm();status.textContent='ಈಗಾಗಲೇ ಕಳುಹಿಸಿದ ಕೆಲಸಗಳು ಮುಂದುವರಿಯುತ್ತವೆ.'}
 window.addEventListener('frame-plan',()=>{cancel=true})
 start.onclick=async()=>{
  const rows=selection(),{film}=window.framePlan()
  if(!owner||running||!online)return
  try{validateBatch(film,rows)}catch(e){tell(e);return}
  const syncCount=rows.filter(r=>r.lipSync).length
  if(!confirm((rows.some(r=>r.voice?.name==='Clone')?'AI ಧ್ವನಿಗೆ ಮಾತನ್ನು ElevenLabsಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ':'')+(syncCount?syncCount+' Lip Sync • ವಿಡಿಯೋ ಮತ್ತು ಧ್ವನಿಯನ್ನು Sync ಸೇವೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಹೆಚ್ಚುವರಿ ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು. ':'')+rows.length+' ದೃಶ್ಯಗಳವರೆಗೆ • ಚಿತ್ರ ಮತ್ತು ಪಠ್ಯವನ್ನು ರೆಂಡರ್ ಸೇವೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು. ಮುಂದುವರಿಸಬೇಕೇ?'))return
  const who=owner,active=()=>!cancel&&who===owner&&film===window.framePlan().film
  resetFilm()
  const join=el('autoJoin').checked,ids=[]
  running=true;cancel=false;clearTimeout(timer);controls()
  let error
  try{
   const {projects,workerOnline,syncReady,gpu}=await api()
   if(!gpu?.ready)throw Error('GPU ಸಂಪರ್ಕ ಪರಿಶೀಲನೆ ಬಾಕಿ')
   if(syncCount&&!syncReady)throw Error('Lip Sync ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ. ಸರ್ವರ್ ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ.')
   if(!workerOnline)throw Error('ರೆಂಡರ್ ಸೇವೆ ಆಫ್‌ಲೈನ್')
   for(const row of rows){
    if(!active())break
    status.textContent=row.id+' • ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ'
    const prepared=await prepareVideo(film,row,await jpeg(row))
    const id=await queueScene(api,projects,prepared,active)
    if(id&&active()){row.videoProjectId=id;ids.push(id)}
   }
   if(join&&active()&&ids.length===rows.length){
    el('mergeInfo').textContent='ಅಂತಿಮ MP4 ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ…'
    void joinFilm(ids,who,rows.map(r=>r.id))
   }
  }catch(e){error=e}
  finally{
   running=false;controls()
   if(owner===who){
    try{await refresh()}catch(e){error??=e}
    if(error)tell(error)
   }
  }
 }
 controls()
}
