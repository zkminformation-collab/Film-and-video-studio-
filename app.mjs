import {Input,Output,Conversion,BlobSource,ALL_FORMATS,Mp4OutputFormat,BufferTarget,canEncodeVideo} from 'mediabunny'
import {paintFlat} from './layout.mjs'
import {createProjector} from './panorama.mjs'
const $=id=>document.getElementById(id),v=$('movie'),c=$('screen'),ctx=c.getContext('2d',{alpha:false}),out=$('output')
const note=t=>$('status').textContent=t
let file,ready=false,original=false,busy=false,job,cancelled=false,raf,project,link,result
const settings=()=>({mode:$('mode').value,zoom:+$('zoom').value/100,swap:$('swap').checked,yaw:+$('yaw').value,pitch:+$('pitch').value})
const time=t=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':')
const pano=m=>m==='180'||m==='360'
function frame(target,source,w,h,opt,sample=false){
 if(pano(opt.mode)){
  project??=createProjector()
  project(source,target,opt)
 }else paintFlat(target,w,h,opt.mode,opt.zoom,opt.swap,(dst,...args)=>sample?source.draw(dst,...args):dst.drawImage(source,...args))
}
function preview(){
 if(!ready||v.readyState<2||original)return
 try{frame(ctx,v,v.videoWidth,v.videoHeight,settings())}catch(e){v.pause();note(e.message)}
}
function tick(){preview();if(!v.paused&&!v.ended)raf=requestAnimationFrame(tick)}
function switchView(value){original=value;c.hidden=value;v.hidden=!value;$('view').textContent=value?'VR ನೋಟ':'ಮೂಲ ವಿಡಿಯೋ';preview()}
function clearResult(){
 out.pause();out.removeAttribute('src');out.load()
 if(link)URL.revokeObjectURL(link)
 result=link=null;$('result').hidden=true;$('download').removeAttribute('href')
}
function change(){
 const m=$('mode').value
 $('hint').textContent=pano(m)?'Equirectangular ವಿಡಿಯೋ ಮಾತ್ರ. ಬೆರಳಿನಿಂದ ತಿರುಗಿಸಿ. ಆಯ್ದ ದಿಕ್ಕಿನ ಒಂದೇ ನೋಟ ಎರಡೂ ಕಣ್ಣುಗಳಿಗೆ ಉಳಿಯುತ್ತದೆ.':m==='flat'?'ಎರಡೂ ಕಣ್ಣುಗಳಿಗೆ ಒಂದೇ ದೃಶ್ಯ. ಹೊಸ ಆಳ ಅಥವಾ 360° ದೃಶ್ಯ ಸೃಷ್ಟಿಯಾಗುವುದಿಲ್ಲ.':'ಎರಡು ಕ್ಯಾಮೆರಾಗಳ ಮೂಲ ದೃಶ್ಯಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಜೋಡಿಸಲಾಗುತ್ತದೆ.'
 $('sphere').hidden=!pano(m);$('swaprow').hidden=pano(m)||m==='flat'
 $('yaw').min=m==='180'?-90:-180;$('yaw').max=m==='180'?90:180
 $('angle').textContent=$('yaw').value+'° / '+$('pitch').value+'°';$('percent').textContent=$('zoom').value+'%'
 if(link){clearResult();note('ಬದಲಾವಣೆ ಉಳಿಸಲು ಮತ್ತೆ MP4 ತಯಾರಿಸಿ.')}
 switchView(false)
}
$('settings').oninput=change
$('reset').onclick=()=>{$('yaw').value=$('pitch').value=0;change()}
let drag
c.onpointerdown=e=>{if(busy||!pano(settings().mode))return;c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,+$('yaw').value,+$('pitch').value]}
c.onpointermove=e=>{
 if(!drag||!c.hasPointerCapture(e.pointerId))return
 const x=drag[2]+(drag[0]-e.clientX)*180/c.clientWidth
 $('yaw').value=settings().mode==='360'?((x+540)%360)-180:x
 $('pitch').value=drag[3]+(e.clientY-drag[1])*90/c.clientHeight;change()
}
c.onlostpointercapture=()=>drag=null
function choose(f){
 if(!f||busy)return
 v.pause();clearResult();ready=false;$('action').disabled=true;$('transport').hidden=true
 if(v.src)URL.revokeObjectURL(v.src)
 file=f;$('name').textContent=f.name;$('change').hidden=false
 $('drop').hidden=true;ctx.clearRect(0,0,c.width,c.height)
 $('mode').value='flat';$('swap').checked=false;$('zoom').value=100;$('yaw').value=$('pitch').value=0
 change();note('ವಿಡಿಯೋ ತೆರೆಯುತ್ತಿದೆ…');v.src=URL.createObjectURL(f);v.preload='auto';v.load()
}
$('file').onchange=e=>{choose(e.target.files[0]);e.target.value=''}
$('drop').onclick=$('change').onclick=()=>{if(!busy)$('file').click()}
const area=$('area')
area.ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
area.ondragleave=()=>$('drop').classList.remove('over')
area.ondrop=e=>{e.preventDefault();area.ondragleave();choose(e.dataTransfer.files[0])}
v.onloadedmetadata=()=>{
 if(!Number.isFinite(v.duration)||!v.videoWidth){note('ಈ ವಿಡಿಯೋ ಓದಲು ಆಗಲಿಲ್ಲ. H.264 MP4 ಬಳಸಿ.');$('drop').hidden=false;return}
 ready=true;$('action').disabled=false;$('transport').hidden=false
 $('seek').max=v.duration;$('seek').value=0;$('time').textContent=time(0)+' / '+time(v.duration)
 $('name').textContent=file.name+' · '+v.videoWidth+' × '+v.videoHeight
 note('ನೋಟ ಪರಿಶೀಲಿಸಿ. ಮೂಲ ವಿಡಿಯೋ ಪ್ರಕಾರ ಆಯ್ಕೆ ಮಾಡಿ.');preview()
}
v.onerror=()=>{ready=false;$('drop').hidden=false;$('transport').hidden=true;$('action').disabled=true;note('ವಿಡಿಯೋ ತೆರೆಯಲಿಲ್ಲ. ಬೇರೆ MP4 ಆಯ್ಕೆ ಮಾಡಿ.')}
v.onloadeddata=v.onseeked=preview
v.ontimeupdate=()=>{$('seek').value=v.currentTime;$('time').textContent=time(v.currentTime)+' / '+time(v.duration)}
v.onplay=()=>{out.pause();$('play').textContent='Ⅱ ವಿರಾಮ';cancelAnimationFrame(raf);tick()}
v.onpause=()=>{cancelAnimationFrame(raf);$('play').textContent='▶ ಪ್ಲೇ';preview()}
out.onplay=()=>v.pause()
$('seek').oninput=e=>v.currentTime=+e.target.value
async function toggle(){if(!ready||busy)return;if(!v.paused)v.pause();else try{await v.play()}catch{note('ಪ್ಲೇ ಆಗಲಿಲ್ಲ. ವಿಡಿಯೋ ಸ್ವರೂಪ ಪರಿಶೀಲಿಸಿ.')}}
$('play').onclick=toggle
$('view').onclick=()=>switchView(!original)
$('full').onclick=async()=>{try{await area.requestFullscreen();if(v.paused)await toggle()}catch{note('ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಪೂರ್ಣ ಪರದೆ ಲಭ್ಯವಿಲ್ಲ.')}}
area.onclick=e=>{if(document.fullscreenElement===area&&e.target!==$('exit')&&!pano(settings().mode))toggle()}
$('exit').onclick=()=>document.exitFullscreen()
$('cancel').onclick=async()=>{cancelled=true;note('ರದ್ದು ಮಾಡಲಾಗುತ್ತಿದೆ…');await job?.cancel().catch(()=>{})}
$('share').onclick=async()=>{try{await navigator.share({files:[result]})}catch(e){if(e.name!=='AbortError')note('ಹಂಚಲು ಆಗಲಿಲ್ಲ. ಡೌನ್‌ಲೋಡ್ ಬಳಸಿ.')}}
function lock(on){
 busy=on
 for(const id of ['action','settings','change','play','seek','view','full'])$(id).disabled=on
 $('progress').hidden=$('cancel').hidden=!on
}
const read=f=>new Input({formats:ALL_FORMATS,source:new BlobSource(f)})
$('action').onclick=async()=>{
 if(!ready||busy)return
 v.pause();clearResult();lock(true);cancelled=false;$('progress').value=0;note('ವಿಡಿಯೋ ಮತ್ತು ಧ್ವನಿ ಪರಿಶೀಲನೆ…')
 const opt=settings(),w=+$('size').value,h=w*9/16
 let input,check,wake
 try{
  wake=await navigator.wakeLock?.request('screen').catch(()=>{})
  if(!await canEncodeVideo('avc',{width:w,height:h}))throw Error('H.264 ರಫ್ತು ಲಭ್ಯವಿಲ್ಲ. ಕಡಿಮೆ ಗಾತ್ರ ಅಥವಾ ಮತ್ತೊಂದು ಬ್ರೌಸರ್ ಬಳಸಿ.')
  input=read(file)
  const track=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack()
  if(!track||!await track.canDecode())throw Error('ಈ ವಿಡಿಯೋ ಓದಲು ಬ್ರೌಸರ್ ಬೆಂಬಲ ಇಲ್ಲ.')
  const keep=$('sound').checked&&!!audio
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const dst=cv.getContext('2d',{alpha:false}),temp=document.createElement('canvas')
  const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()})
  const dur=await track.computeDuration()
  job=await Conversion.init({input,output,tracks:'primary',audio:keep?{}:{discard:true},video:{
   codec:'avc',bitrate:Math.round(w*h*4.5),allowRotationMetadata:false,processedWidth:w,processedHeight:h,
   process:sample=>{
    const sw=sample.displayWidth,sh=sample.displayHeight
    if(pano(opt.mode)){
     if(temp.width!==sw||temp.height!==sh){temp.width=sw;temp.height=sh}
     sample.draw(temp.getContext('2d'),0,0,sw,sh)
     frame(dst,temp,sw,sh,opt)
    }else frame(dst,sample,sw,sh,opt,true)
    return cv
   }
  }})
  if(cancelled)return
  if(!job.isValid||!job.utilizedTracks.includes(track))throw Error('ವಿಡಿಯೋ ರಫ್ತು ಲಭ್ಯವಿಲ್ಲ.')
  if(keep&&!job.utilizedTracks.includes(audio))throw Error('ಧ್ವನಿ ಉಳಿಯುವುದಿಲ್ಲ. ಬೇರೆ ಮೂಲ ಫೈಲ್ ಅಥವಾ ಮೌನ ರಫ್ತು ಆಯ್ಕೆ ಮಾಡಿ.')
  job.onProgress=p=>{if(!cancelled){$('progress').value=p;note('MP4 ತಯಾರಾಗುತ್ತಿದೆ · '+Math.floor(p*100)+'%')}}
  await job.execute()
  if(cancelled)return
  const name=(file.name.replace(/\.[^.]*$/,'')||'Video')+'-VR-SBS.mp4'
  const mp4=new File([output.target.buffer],name,{type:'video/mp4'})
  check=read(mp4)
  const video=await check.getPrimaryVideoTrack(),sound=await check.getPrimaryAudioTrack()
  if(!video||video.displayWidth!==w||video.displayHeight!==h||Math.abs(await video.computeDuration()-dur)>.35)throw Error('MP4 ಗಾತ್ರ ಅಥವಾ ಅವಧಿ ಸರಿಯಾಗಿಲ್ಲ.')
  if(keep&&(!sound||Math.abs(await audio.computeDuration()-await sound.computeDuration())>.4))throw Error('ಧ್ವನಿ ಟ್ರ್ಯಾಕ್ ಪರಿಶೀಲನೆ ವಿಫಲ.')
  if(cancelled)return
  result=mp4;link=URL.createObjectURL(result);out.src=link
  $('info').textContent=w+' × '+h+' · '+time(dur)+' · '+(mp4.size/1048576).toFixed(1)+' MB · '+(sound?'ಧ್ವನಿ ಇದೆ':'ಮೌನ')
  $('download').href=link;$('download').download=name;$('result').hidden=false
  $('share').hidden=!navigator.canShare?.({files:[mp4]})
  note('VR MP4 ಸಿದ್ಧ. ಪುಟ ಮುಚ್ಚುವ ಮೊದಲು ಉಳಿಸಿ.');$('result').scrollIntoView({block:'nearest'})
 }catch(e){if(!cancelled)note('ರಫ್ತು ಆಗಲಿಲ್ಲ. '+(e.message||'ಗಾತ್ರ ಕಡಿಮೆ ಮಾಡಿ ಪ್ರಯತ್ನಿಸಿ.').slice(0,160))}
 finally{if(cancelled)note('ರದ್ದು ಮಾಡಲಾಗಿದೆ.');job=null;input?.dispose();check?.dispose();wake?.release().catch(()=>{});lock(false)}
}
change()
