export async function encodeSample(blob,clone){
 if(!blob?.size||blob.size>32*1024*1024)throw Error('32 MB ಒಳಗಿನ ಆಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')
 const ctx=new AudioContext({sampleRate:24000})
 try{
  const decoded=await ctx.decodeAudioData(await blob.arrayBuffer())
  const min=clone?30:.15,max=clone?300:5
  if(decoded.duration<min||decoded.duration>max)throw Error(min+'–'+max+' ಸೆಕೆಂಡಿನ ಆಡಿಯೋ ಬೇಕು.')
  const out=new Uint8Array(decoded.length*2),view=new DataView(out.buffer)
  const channels=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i))
  let peak=0
  for(let i=0;i<decoded.length;i++){
   let v=0
   for(const ch of channels)v+=ch[i]
   v=Math.max(-1,Math.min(1,v/channels.length))
   peak=Math.max(peak,Math.abs(v));view.setInt16(2*i,Math.round(v*32767),true)
  }
  if(peak<.002)throw Error('ಧ್ವನಿ ಕೇಳಿಸುತ್ತಿಲ್ಲ. ಮತ್ತೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ.')
  return await new Promise((resolve,reject)=>{
   const r=new FileReader()
   r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('ಆಡಿಯೋ ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'))
   r.readAsDataURL(new Blob([out]))
  })
 }finally{await ctx.close()}
}
export function attachMyVoice(getOwner){
 const el=id=>document.getElementById(id),cast=window.myCast
 const msg=el('mineStatus'),audio=el('mineAudio'),lib=el('myLibrary'),line=el('myLine'),mode=el('mineMode')
 const say=e=>{msg.textContent=e.message}
 let lastUser,sample,url,rec,timer,voices=[],epoch=0,cloneEnabled=false,recordEpoch=0
 async function api(method='GET',body,id=''){
  const user=getOwner()
  if(!user)throw Error('ಮೊದಲು Google ಲಾಗಿನ್ ಮಾಡಿ.')
  const token=await user.getIdToken()
  if(user!==getOwner())throw Error('ಖಾತೆ ಬದಲಾಗಿದೆ.')
  const res=await fetch('/api/scene-pipeline/my-voices'+(id?'/'+encodeURIComponent(id):''),{method,
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',redirect:'error',
   signal:AbortSignal.timeout(110000),body:body?JSON.stringify(body):undefined})
  if(!res.ok||user!==getOwner())throw Error('My Voice • HTTP '+res.status+' • ಮತ್ತೆ ಉಳಿಸುವ ಮೊದಲು ಪಟ್ಟಿ ಪರಿಶೀಲಿಸಿ.')
  return res.status===204?null:res.json()
 }
 function render(){
  const {film}=window.framePlan()
  const rows=film?.scenes.filter(r=>r.dialogue&&film.cast[r.speakerId-1]===cast.name())||[]
  const keep=line.value
  line.replaceChildren(...rows.map(r=>new Option(r.id+' '+r.dialogue+(r.voice?.name==='Recording'?' • 🎙':''),r.id)))
  if(rows.some(r=>r.id===keep))line.value=keep
  const clone=voices.find(v=>v.id===cast.bound()?.id)
  el('bindingInfo').textContent=cast.name()+' • '+(clone?.label||'ಮೂಲ ಧ್ವನಿ')+' • ನೇರ ಮಾತುಗಳು '+rows.filter(r=>r.voice?.name==='Recording').length
 }
 window.addEventListener('voice-change',render)
 window.addEventListener('frame-plan',render)
 async function refresh(){
  const stamp=epoch,data=await api()
  if(stamp!==epoch)return
  voices=data.voices;cloneEnabled=data.cloneEnabled
  lib.replaceChildren(...voices.map(v=>new Option(v.label+(v.kind==='Clone'?' • AI':' • 🎙'),v.id)))
  render()
 }
 function setSample(blob){
  audio.pause();audio.removeAttribute('src');audio.load()
  if(url)URL.revokeObjectURL(url)
  sample=blob;audio.hidden=!blob;el('consent').checked=false
  if(blob){url=URL.createObjectURL(blob);audio.src=url;msg.textContent='ಉಳಿಸುವ ಮೊದಲು ಧ್ವನಿ ಕೇಳಿ ನೋಡಿ.'}
  else el('micFile').value=''
 }
 function stop(){
  if(rec?.state==='recording')rec.stop()
  rec?.stream.getTracks().forEach(t=>t.stop());clearInterval(timer)
  el('micStop').disabled=true
 }
 function clear(){
  recordEpoch++;stop();setSample(null);el('elapsed').textContent='';msg.textContent=''
 }
 el('eraseSample').onclick=clear
 el('micFile').onchange=()=>{const file=el('micFile').files[0];if(file){clear();setSample(file)}}
 el('micStop').onclick=stop
 mode.onchange=()=>{el('consent').checked=false;stop()}
 el('micStart').onclick=async()=>{
  clear()
  const stamp=recordEpoch,parts=[]
  let stream
  el('micStart').disabled=true
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
   if(stamp!==recordEpoch){stream.getTracks().forEach(t=>t.stop());el('micStart').disabled=false;return}
   const active=new MediaRecorder(stream)
   rec=active
   active.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   active.onstop=()=>{
    stream.getTracks().forEach(t=>t.stop())
    clearInterval(timer);el('micStart').disabled=false;el('micStop').disabled=true
    if(stamp===recordEpoch&&parts.length)setSample(new Blob(parts,{type:active.mimeType}))
   }
   active.start();el('micStop').disabled=false
   const start=performance.now(),limit=mode.value==='Clone'?299:4.8
   timer=setInterval(()=>{const t=(performance.now()-start)/1000;el('elapsed').textContent=t.toFixed(1)+' s';if(t>=limit)stop()},100)
  }catch{stream?.getTracks().forEach(t=>t.stop());el('micStart').disabled=false;msg.textContent='ಮೈಕ್ ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಆಡಿಯೋ ಫೈಲ್ ಆಯ್ಕೆ ಮಾಡಿ.'}
 }
 window.addEventListener('pagehide',stop)
 el('voiceLogin').onclick=()=>el('connectVideo').click()
 el('myRefresh').onclick=()=>refresh().then(()=>msg.textContent=voices.length+' ಧ್ವನಿಗಳು').catch(say)
 el('storeMine').onclick=async()=>{
  const kind=mode.value,clone=kind==='Clone',label=el('mineLabel').value.trim(),stamp=epoch,blob=sample
  if(!getOwner()){msg.textContent='ಮೊದಲು Google ಲಾಗಿನ್ ಮಾಡಿ.';return}
  if(!blob||!label||!el('consent').checked){msg.textContent='ಮಾದರಿ, ಹೆಸರು ಮತ್ತು ನಿಮ್ಮ ಒಪ್ಪಿಗೆ ಬೇಕು.';return}
  if(clone&&!cloneEnabled){msg.textContent='AI ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ. ಧ್ವನಿ ಪಟ್ಟಿ ಪರಿಶೀಲಿಸಿ.';return}
  if(clone&&!confirm('ನಿಮ್ಮ ಧ್ವನಿ ಮಾದರಿಯನ್ನು ElevenLabsಗೆ ಕಳುಹಿಸಿ AI ಪ್ರತಿ ರಚಿಸಬೇಕೇ? ಶುಲ್ಕ ಅನ್ವಯಿಸಬಹುದು.'))return
  el('storeMine').disabled=true
  try{
   msg.textContent='ಧ್ವನಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…'
   const pcm=await encodeSample(blob,clone)
   if(stamp!==epoch||sample!==blob||!el('consent').checked)return
   const result=await api('POST',{label,kind,pcm,consent:true,noise:el('noise').checked})
   clear();await refresh();lib.value=result.id
   msg.textContent=result.verification?'ElevenLabs ಪರಿಶೀಲನೆ ಬಾಕಿ.':'ಉಳಿಸಲಾಗಿದೆ. ಪಾತ್ರಕ್ಕೆ ಜೋಡಿಸಿ.'
  }catch(e){say(e)}finally{el('storeMine').disabled=false}
 }
 el('bindMine').onclick=()=>{
  const v=voices.find(v=>v.id===lib.value)
  if(!v){msg.textContent='ಉಳಿಸಿದ ಧ್ವನಿ ಆಯ್ಕೆ ಮಾಡಿ.';return}
  try{cast.assign({name:v.kind,id:v.id},line.value);render();msg.textContent='ಧ್ವನಿ ಜೋಡಿಸಲಾಗಿದೆ.'}catch(e){say(e)}
 }
 el('clearMine').onclick=()=>{cast.release();render();msg.textContent='ಪಾತ್ರದ ಮೂಲ ಧ್ವನಿ ಮರುಸ್ಥಾಪಿಸಲಾಗಿದೆ.'}
 el('deleteMine').onclick=async()=>{
  const v=voices.find(v=>v.id===lib.value)
  if(!v||!confirm(v.label+' ಅಳಿಸಬೇಕೇ? AI ಪ್ರತಿಯಿದ್ದರೆ ElevenLabsನಿಂದಲೂ ಅಳಿಸಲಾಗುತ್ತದೆ. ಈಗಾಗಲೇ ತಯಾರಿಸಿದ ಕ್ಲಿಪ್‌ಗಳು ಉಳಿಯುತ್ತವೆ.'))return
  try{await api('DELETE',null,v.id);cast.release(v.id);await refresh();msg.textContent='ಧ್ವನಿ ಅಳಿಸಲಾಗಿದೆ.'}catch(e){say(e)}
 }
 render()
 return {account(user){
  epoch++;if(lastUser)clear();lastUser=user;cast.reset();voices=[];cloneEnabled=false;lib.replaceChildren();render()
  if(user)refresh().catch(say)
 }}
}
