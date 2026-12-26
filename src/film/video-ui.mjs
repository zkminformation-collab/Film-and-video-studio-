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
 function controls(){
  start.disabled=running||!online||!owner;stop.disabled=!running
  login.disabled=running;el('logoutVideo').hidden=!owner
 }
 function clear(){
  version++;cancel=true;online=false;clearTimeout(timer)
  player.pause();player.removeAttribute('src');player.load();player.hidden=true
  list.replaceChildren();el('renderProgress').value=0;controls()
 }
 onAuthStateChanged(auth,user=>{
  if(owner===user)return
  owner=user;clear()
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
 function render({projects,workerOnline}){
  online=workerOnline;controls();list.replaceChildren()
  const jobs=projects.filter(p=>p.job_id)
  const pending=jobs.some(p=>['Running','Pending'].includes(p.state)&&!p.pause_requested)
  const bar=el('renderProgress');bar.max=jobs.length||1;bar.value=jobs.filter(p=>p.state==='Done').length
  if(!running)status.textContent=(online?'ರೆಂಡರ್ ಸೇವೆ ಸಕ್ರಿಯ':'ರೆಂಡರ್ ಸೇವೆ ಆಫ್‌ಲೈನ್')+' • ಖಾತೆಯಲ್ಲಿ ಪೂರ್ಣಗೊಂಡದ್ದು '+bar.value+' / '+jobs.length
  for(const p of jobs){
   const line=document.createElement('div')
   line.textContent=p.title+' • '+(p.pause_requested?'ವಿರಾಮ':p.state)+' '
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
     if(!confirm('ಮತ್ತೊಂದು ರೆಂಡರ್‌ಗೆ ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು. ಮುಂದುವರಿಸಬೇಕೇ?'))return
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
  catch(e){if(id===version){online=false;controls();throw e}}
 }
 login.onclick=async()=>{
  try{if(!auth.currentUser)await signInWithPopup(auth,new GoogleAuthProvider());else await refresh()}
  catch(e){tell(e)}
 }
 el('logoutVideo').onclick=()=>signOut(auth).catch(tell)
 stop.onclick=()=>{cancel=true;status.textContent='ಈಗಾಗಲೇ ಕಳುಹಿಸಿದ ಕೆಲಸಗಳು ಮುಂದುವರಿಯುತ್ತವೆ.'}
 window.addEventListener('frame-plan',()=>{cancel=true})
 start.onclick=async()=>{
  const rows=selection(),{film}=window.framePlan()
  if(!owner||running||!online)return
  try{validateBatch(film,rows)}catch(e){tell(e);return}
  if(!confirm(rows.length+' ದೃಶ್ಯಗಳವರೆಗೆ • ಚಿತ್ರ ಮತ್ತು ಪಠ್ಯವನ್ನು ರೆಂಡರ್ ಸೇವೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು. ಮುಂದುವರಿಸಬೇಕೇ?'))return
  const who=owner,active=()=>!cancel&&who===owner&&film===window.framePlan().film
  running=true;cancel=false;clearTimeout(timer);controls()
  let error
  try{
   const {projects,workerOnline}=await api()
   if(!workerOnline)throw Error('ರೆಂಡರ್ ಸೇವೆ ಆಫ್‌ಲೈನ್')
   for(const row of rows){
    if(!active())break
    status.textContent=row.id+' • ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ'
    const prepared=await prepareVideo(film,row,await jpeg(row))
    const id=await queueScene(api,projects,prepared,active)
    if(id&&active())row.videoProjectId=id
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
