import {effectControls} from './effect-controls.mjs'
import JSZip from 'jszip'
import {requestFor,parseFrame,range,plateRequest} from './frame-api.mjs'
const $=id=>document.getElementById(id)
const note=$('imageNote'),pick=$('frameId'),engine=$('frameEngine'),count=$('frameCount')
const state=()=>window.framePlan()
const selection=()=>range(state().rows,pick.value,Number(count.value))
let running=false,cancel=false
const syncEffects=effectControls(selection,window.assignEffect)
// Retain successful frames across edits in this tab, only for an identical shot.
const completed=new Map()
function signature(film,row){
 return JSON.stringify(requestFor(film,row,'openai'))
}
const chosen=()=>state().rows.find(row=>row.id===pick.value)
function lipControls(){
 const row=chosen(),offscreen=!!row?.povId&&row.povId===row.speakerId,enabled=!!(row?.dialogue&&row?.still&&!offscreen)
 const toggle=$('lipToggle'),marker=$('lipMark')
 toggle.disabled=running||!enabled
 toggle.checked=!!row?.lipSync
 marker.hidden=true
 const who=row?.speakerId?state().film.cast[row.speakerId-1]:''
 $('lipInfo').textContent=!row?.dialogue?'ಮೌನ ದೃಶ್ಯ':offscreen?'ಈ ಪಾತ್ರದ ಕಣ್ಣಿನಿಂದ ದೃಶ್ಯ ಕಾಣುತ್ತದೆ. ಧ್ವನಿ ಮಾತ್ರ, ಮುಖಕ್ಕೆ ಲಿಪ್ ಸಿಂಕ್ ಅಗತ್ಯವಿಲ್ಲ.':!enabled?'ಮೊದಲು ಚಿತ್ರ ರಚಿಸಿ.':
  who+' • '+(!toggle.checked?'Lip Sync ಆಫ್':row.lipSync.x!=null?'ಮುಖ ಗುರುತಿಸಲಾಗಿದೆ':row.roles.length===1?'ಸ್ವಯಂಚಾಲಿತ ಮುಖ ಆಯ್ಕೆ':'ಚಿತ್ರದಲ್ಲಿ ಮುಖವನ್ನು ಗುರುತಿಸಿ')
 if(toggle.checked&&row.lipSync.x!=null){
  marker.style.left=row.lipSync.x*100+'%';marker.style.top=row.lipSync.y*100+'%';marker.hidden=false
 }
}
$('lipToggle').onchange=()=>{
 const row=chosen()
 if(!row?.dialogue||!row.still||row.povId===row.speakerId)return
 if($('lipToggle').checked)row.lipSync={speakerId:row.speakerId,x:null,y:null}
 else delete row.lipSync
 delete row.videoProjectId
 lipControls()
}
$('still').onclick=e=>{
 const row=chosen()
 if(!row?.lipSync||running)return
 const box=e.currentTarget.getBoundingClientRect()
 const fraction=n=>Math.max(0,Math.min(1,Math.round(n*10000)/10000))
 row.lipSync={speakerId:row.speakerId,x:fraction((e.clientX-box.left)/box.width),y:fraction((e.clientY-box.top)/box.height)}
 delete row.videoProjectId
 lipControls()
}
function refresh(){
 syncEffects();lipControls()
 const row=state().rows.find(r=>r.id===pick.value)
 const list=selection(),ready=list.filter(r=>r.still)
 const total=state().rows.length
 $('all21').disabled=running||!total||total>120
 $('all21').textContent='ಎಲ್ಲ '+total+' ದೃಶ್ಯಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ'
 $('batch21').textContent=total>120?'ಒಮ್ಮೆ ಗರಿಷ್ಠ 120 ದೃಶ್ಯಗಳು. ಮೊದಲ ದೃಶ್ಯ ಮತ್ತು ಸಂಖ್ಯೆ ಆಯ್ಕೆ ಮಾಡಿ.':list.length+' / '+total+' ದೃಶ್ಯಗಳು • '+list.length*5+' ಸೆಕೆಂಡು'
 $('frameText').textContent=row?.description||'ಮೊದಲು ದೃಶ್ಯಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಿ.'
 $('still').hidden=!row?.still
 if(row?.still)$('still').src=row.still.url
 else $('still').removeAttribute('src')
 $('jpg').disabled=running||!row?.still
 $('archive').disabled=running||!ready.length
 $('paint').disabled=running||list.length===ready.length
 $('paint').textContent='ಚಿತ್ರ ತಯಾರಿಸಿ ('+(list.length-ready.length)+')'
 note.textContent=list.length?ready.length+' / '+list.length+' ಚಿತ್ರಗಳು ಲಭ್ಯ. '+(row?.still?.provider||''):'ಲಭ್ಯವಿರುವ ದೃಶ್ಯಗಳ ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ (1–120).'
}
function reset(){
 if(running)cancel=true
 const {film,rows}=state()
 if(film&&completed.size)for(const row of film.scenes){
  const existing=completed.get(row.id)
  if(existing&&existing.key===signature(film,row))row.still=existing.image
 }
 if(+count.value>rows.length)count.value=String(rows.length||1)
 pick.replaceChildren(...rows.map(r=>new Option(r.id+' • '+r.roles.map(n=>film.cast[n-1]).join(', '),r.id)))
 $('progress').value=0;refresh()
}
function busy(flag){
 running=flag
 for(const node of [engine,pick,count,$('serviceCheck'),$('plan'),$('role')])node.disabled=flag
 $('halt').disabled=!flag
 refresh()
}
async function check(provider){
 const res=await fetch('/api/images/library?folder=Film%20Scenes&projectId=__provider_check__',{cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error('Studio HTTP '+res.status)
 const data=await res.json()
 if(!data.success||data.providers?.[provider]?.configured!==true)throw Error('ಆಯ್ದ ಸೇವೆಯ API ಕೀ ಸರ್ವರ್‌ನಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ.')
 $('frameReady').textContent='ಸರ್ವರ್‌ನಲ್ಲಿ ಆಯ್ದ ಸೇವೆಯ ಕೀ ಇದೆ. ಚಿತ್ರ ರಚನೆಯಿಂದ ಸಂಪರ್ಕ ದೃಢಪಡುತ್ತದೆ.'
}
$('serviceCheck').onclick=async()=>{
 const provider=engine.value
 engine.disabled=$('serviceCheck').disabled=true
 try{await check(provider)}catch(e){$('frameReady').textContent=e.message}
 finally{if(!running)engine.disabled=$('serviceCheck').disabled=false}
}
engine.onchange=()=>{$('frameReady').textContent=''}
$('halt').onclick=()=>{cancel=true;note.textContent='ಈಗ ನಡೆಯುತ್ತಿರುವ ವಿನಂತಿ ಮುಗಿದ ನಂತರ ನಿಲ್ಲುತ್ತದೆ.'}
$('paint').onclick=async()=>{
 if(running)return
 const {film}=state(),provider=engine.value
 const batch=selection().filter(s=>!s.still)
 if(!batch.length||!confirm(provider+' • '+batch.length+' ಚಿತ್ರಗಳು. ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು. ಮುಂದುವರಿಸಬೇಕೇ?'))return
 cancel=false;busy(true)
 $('progress').max=batch.length;$('progress').value=0
 let result='';let current
 try{
  await check(provider)
  for(const row of batch){
   if(cancel||state().film!==film)break
   current=row
   note.textContent=row.id+' ಚಿತ್ರ ತಯಾರಾಗುತ್ತಿದೆ…'
   const res=await fetch('/api/images/generate',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(180000),body:JSON.stringify(requestFor(film,row,provider))})
   if(!res.ok)throw Error('ಚಿತ್ರ ಸೇವೆ HTTP '+res.status)
   const img=parseFrame(await res.json(),provider)
   const preview=new Image();preview.src=img.url;await preview.decode()
   completed.set(row.id,{key:signature(film,row),image:img})
   if(state().film!==film)break
   row.still=img
   $('progress').value++
   $('still').src=img.url;$('still').hidden=false
  }
  result=state().film!==film?'ಯೋಜನೆ ಬದಲಾಗಿದೆ. ಹಿಂದಿನ ಫಲಿತಾಂಶಕ್ಕೆ ಸರ್ವರ್ ಲೈಬ್ರರಿ ನೋಡಿ.':cancel?'ಮುಂದಿನ ವಿನಂತಿಗಳನ್ನು ನಿಲ್ಲಿಸಲಾಗಿದೆ.':''
 }catch(e){result=(current?.id||'')+' '+e.message+' ಮರುಪ್ರಯತ್ನದ ಮೊದಲು ಲೈಬ್ರರಿ ಪರಿಶೀಲಿಸಿ.'}
 finally{busy(false);if(result)note.textContent=result}
}
async function jpeg(row){
 const img=new Image();img.src=row.still.url;await img.decode()
 const c=document.createElement('canvas')
 const scale=Math.min(1,1600/img.naturalWidth,900/img.naturalHeight)
 c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale)
 c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.9))
 if(!blob||blob.size>2097152)throw Error(row.id+' JPG ಗಾತ್ರ ಪರಿಶೀಲಿಸಿ.')
 return blob
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function save(zip){
 const rows=selection().filter(r=>r.still)
 const row=state().rows.find(r=>r.id===pick.value)
 busy(true);cancel=false
 let error=''
 try{
  if(!zip)download(await jpeg(row),row.id+'.jpg')
  else{
   const out=new JSZip()
   for(const r of rows){
    if(cancel){error='ZIP ನಿಲ್ಲಿಸಲಾಗಿದೆ.';return}
    note.textContent='ZIP • '+r.id
    out.file(r.id+'.jpg',await jpeg(r))
   }
   download(await out.generateAsync({type:'blob'}),'ZKMAP-'+rows[0].id+'-'+rows.at(-1).id+'.zip')
  }
 }catch(e){error=e.message}
 finally{busy(false);if(error)note.textContent=error}
}
$('jpg').onclick=()=>save(false)
$('archive').onclick=()=>save(true)
$('all21').onclick=()=>{
 const rows=state().rows
 if(!rows.length||rows.length>120||running)return
 pick.value=rows[0].id;count.value=String(rows.length);refresh()
}
pick.onchange=count.oninput=refresh
window.addEventListener('frame-plan',reset)
reset()
import {attachVideo} from './video-ui.mjs'
try{attachVideo(selection,jpeg)}catch{document.getElementById('renderStatus').textContent='Google ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ.'}

$('makePlate').onclick=async()=>{
 const {film}=state(),provider=engine.value,env=window.readEnvironment(),status=$('plateStatus')
 if(!film||running){status.textContent='ಮೊದಲು ದೃಶ್ಯಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಿ. ನಡೆಯುತ್ತಿರುವ ಕೆಲಸ ಮುಗಿಯಲಿ.';return}
 let request
 try{request=plateRequest(film.title,env,provider)}catch(e){status.textContent=e.message;return}
 if(!confirm(provider+' • ಒಂದು ಹಿನ್ನೆಲೆ ಚಿತ್ರ ರಚಿಸಲು ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು. ಮುಂದುವರಿಸಬೇಕೇ?'))return
 const controls=['makePlate','autoEnv','setEnv','allEnv','undoEnv','place','daytime','weather','light','landmark'].map($)
 controls.forEach(e=>e.disabled=true)
 busy(true);$('halt').disabled=true;status.textContent='ಹಿನ್ನೆಲೆ ಚಿತ್ರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…'
 try{
  await check(provider)
  if(state().film!==film)throw Error('ಯೋಜನೆ ಬದಲಾಗಿದೆ.')
  const res=await fetch('/api/images/generate',{method:'POST',headers:{'Content-Type':'application/json'},
   signal:AbortSignal.timeout(180000),body:JSON.stringify(request)})
  if(!res.ok)throw Error('ಚಿತ್ರ ಸೇವೆ HTTP '+res.status)
  const img=parseFrame(await res.json(),provider)
  const preview=new Image();preview.src=img.url;await preview.decode()
  if(state().film!==film)throw Error('ಯೋಜನೆ ಬದಲಾಗಿದೆ. ಸರ್ವರ್ ಲೈಬ್ರರಿ ಪರಿಶೀಲಿಸಿ.')
  $('plate').src=$('plateSave').href=img.url
  $('plateSave').download='ZKMAP-background.'+img.url.split('.').at(-1)
  $('plate').hidden=$('plateSave').hidden=false
  status.textContent=img.provider+' • ದೃಶ್ಯಗಳಿಗೆ ಅನ್ವಯಿಸುವುದು ಪರಿಸರದ ವಿವರಣೆ ಮಾತ್ರ.'
 }catch(e){status.textContent=e.message}
 finally{controls.forEach(e=>e.disabled=false);busy(false)}
}

