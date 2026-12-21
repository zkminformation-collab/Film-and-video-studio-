import {renderStereo} from './stereo.mjs'
let stillStereo
import {surface,gray,motion,follow,detect} from './vision.mjs'
import {processing,cadence} from './process.mjs'
import {presets,dimensions,atTime,playerModes} from './modes.mjs'
let keys=[],transfer
const newView=f=>['interactive','scene'].includes(f)
const special=f=>['cube','ai','180','180sbs','180tb','360','360sbs','360tb'].includes(f)
import {inspect,sizeText,maxSeconds,checkClip} from './imports.mjs'
import {VideoSample,Input,Output,Conversion,BlobSource,ALL_FORMATS,Mp4OutputFormat,BufferTarget,StreamTarget,canEncodeVideo} from 'mediabunny'
import {paintFlat} from './layout.mjs'
import {createProjector} from './panorama.mjs'
const $=id=>document.getElementById(id),v=$('movie'),c=$('screen'),ctx=c.getContext('2d',{alpha:false}),out=$('output')
const note=t=>$('status').textContent=t
let file,ready=false,original=false,busy=false,job,cancelled=false,raf,project,link,result
const outputMode=()=> $('format').value==='ai'?$('projection').value:$('format').value
function stereo(target,source,opt,previous,eye='pair'){
 if(opt.projection!=='sbs'&&eye==='pair')project??=createProjector()
 return renderStereo(target,source,opt,previous,eye,project)
}
const settings=()=>({roll:+$('roll').value,lens:+$('lens').value,seam:+$('seam').value,backdrop:$('backdrop').checked,
 fov:pano($('mode').value)&&special($('format').value)?90:+$('fov').value,projection:$('projection').value,format:$('format').value,encode:special($('format').value),strength:+$('strength').value/1000,baseline:+$('baseline').value,offset:+$('offset').value/100,auto:$('autoDepth').checked,fill:$('fill').checked,mode:$('mode').value,zoom:$('zoom').disabled?1:+$('zoom').value/100,swap:$('swap').checked,yaw:+$('yaw').value,pitch:+$('pitch').value})
const time=t=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':')
const pano=m=>/^(180|360)/.test(m)||['fish','dual','cube'].includes(m)
function frame(target,source,w,h,opt,sample=false){
 if(opt.format!=='ai'&&(pano(opt.mode)||opt.encode)&&!newView(opt.format)&&!["tb","full"].includes(opt.format)){
  project??=createProjector()
  project(source,target,opt)
 }else{
  const draw=(dst,...args)=>sample?source.draw(dst,...args):dst.drawImage(source,...args)
  if(newView(opt.format)){const a=Math.min(target.canvas.width/w,target.canvas.height/h)
   target.fillStyle='black';target.fillRect(0,0,target.canvas.width,target.canvas.height)
   draw(target,0,0,w,h,(target.canvas.width-w*a)/2,(target.canvas.height-h*a)/2,w*a,h*a)
  }else paintFlat(target,w,h,opt.mode,opt.zoom,opt.swap,draw,opt.format)
 }
}
function preview(){
 if(!ready||v.readyState<2||original)return
 try{
  const opt=settings()
  if(opt.format==='ai'&&v.paused&&stillStereo&&Math.abs(stillStereo.t-v.currentTime)<.0001){
   stereo(ctx,stillStereo.img,{...opt,depth:stillStereo.depth},null,$('eye').value);return
  }
  if(opt.format==='ai'&&opt.projection!=='sbs'){opt.format=opt.projection;opt.encode=true}
  if(opt.format==='pov'&&!v.paused)Object.assign(opt,atTime(keys,v.currentTime,opt))
  frame(ctx,v,v.videoWidth,v.videoHeight,opt)
 }catch(e){v.pause();note(e.message)}
}
function tick(){preview();if(!v.paused&&!v.ended)raf=requestAnimationFrame(tick)}
function switchView(value){original=value;c.hidden=value;v.hidden=!value;$('view').textContent=value?'VR ನೋಟ':'ಮೂಲ ವಿಡಿಯೋ';preview()}
let discardOutput
async function outputStorage(estimate){
 if(estimate<64*1024*1024)return {target:new BufferTarget()}
 if(!navigator.storage?.getDirectory){
  if(estimate>384*1024*1024)throw Error('ದೊಡ್ಡ ಫೈಲ್‌ಗೆ ಸ್ಥಳೀಯ ಸಂಗ್ರಹ ಬೆಂಬಲ ಬೇಕು. ಚಿಕ್ಕ ಭಾಗ ಆರಿಸಿ.')
  return {target:new BufferTarget()}
 }
 const {quota,usage}=await navigator.storage.estimate()
 if(quota-usage<estimate*1.15)throw Error('ಸ್ಥಳೀಯ ಜಾಗ ಸಾಲದು. ಸುಮಾರು '+sizeText(estimate*1.15)+' ಬೇಕು. ಚಿಕ್ಕ ಭಾಗ ಆರಿಸಿ.')
 const dir=await navigator.storage.getDirectory(),path='zkmap-'+crypto.randomUUID()+'.mp4'
 const handle=await dir.getFileHandle(path,{create:true})
 let writer
 const release=async()=>{
  try{await writer?.abort()}catch{}
  try{await dir.removeEntry(path)}catch{}
 }
 try{
  writer=await handle.createWritable()
  const stream=new WritableStream({write:chunk=>writer.write(chunk),close:()=>writer.close(),abort:()=>writer.abort()})
  return {handle,release,target:new StreamTarget(stream,{chunked:true,chunkSize:4194304})}
 }catch(e){await release();throw e}
}
function clearResult(){
 out.pause();out.removeAttribute('src');out.load()
 if(link)URL.revokeObjectURL(link)
 discardOutput?.();discardOutput=null
 result=link=null;$('result').hidden=true;$('download').removeAttribute('href')
}
presets.forEach((item,i)=>{
 const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+'. '+item[2];$('preset').append(o)
})
function resetKeys(){keys=[];$('marks').textContent=''}
$('clearpath').onclick=()=>{resetKeys();change()}
$('mark').onclick=()=>{
 if(!ready||!pano(settings().mode))return note('ಮೊದಲು 180° ಅಥವಾ 360° ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')
 const {yaw,pitch}=settings(),t=v.currentTime
 keys=keys.filter(k=>Math.abs(k.t-t)>.01)
 keys.push({yaw,pitch,t});keys.sort((a,b)=>a.t-b.t)
 $('marks').textContent=keys.map(k=>k.t.toFixed(1)+'s · '+k.yaw+'° / '+k.pitch+'°').join(' | ')
 change()
}
$('estimate').onclick=async()=>{
 if(!ready||busy||v.readyState<2)return note('ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')
 v.pause();switchView(false);lock(true);cancelled=false;note('AI ಆಳವನ್ನು ಅಂದಾಜಿಸುತ್ತಿದೆ…')
 try{
  const fx=effects(),t=v.currentTime
  if(fx.up&&v.videoWidth*v.videoHeight>1280*720)throw Error('AI 2× ಗೆ 720p ಅಥವಾ ಚಿಕ್ಕ ಮೂಲ ಆರಿಸಿ.')
  const {img,depth}=await processing(fx)(v,t)
  if(!cancelled){stillStereo={t,img,depth};preview();note('AI ನೋಟ ಸಿದ್ಧ. ಎಡ ಮತ್ತು ಬಲ ಕಣ್ಣುಗಳ ನೋಟ ಪರಿಶೀಲಿಸಿ.')}
 }catch(e){note('AI ಪೂರ್ವವೀಕ್ಷಣೆ ವಿಫಲ. '+e.message)}
 finally{lock(false);if(cancelled)note('ರದ್ದು ಮಾಡಲಾಗಿದೆ.')}
}
$('standard').onclick=()=>{
 $('projection').value='sbs';$('baseline').value=64;$('strength').value=12;$('offset').value=0;$('eye').value='pair'
 $('autoDepth').checked=$('fill').checked=true;$('swap').checked=false;change()
}
function cameraReset(){
 $('yaw').value=$('pitch').value=$('roll').value=0;$('zoom').value=100
 $('lens').value=190;$('fov').value=pano($('mode').value)?90:110;$('seam').value=3;$('backdrop').checked=false
}
$('level').onclick=()=>{cameraReset();change()}
for(const [button,fmt] of [['tohalf','180'],['tofull','360'],['tocube','cube']]){
 $(button).onclick=()=>{
  const m=$('mode').value,stereoInput=m.endsWith('sbs')||m.endsWith('tb')||['half','sbs','tb'].includes(m)
  if($('format').value==='ai'&&fmt!=='cube')$('projection').value=fmt==='180'?'180sbs':'360tb'
  else $('format').value=stereoInput&&fmt!=='cube'?fmt+'sbs':fmt
  $('preset').value='';resetKeys();change()
 }
}
function change(){
 $('gaintext').textContent=$('strength').value+' / 25'
 $('basetext').textContent=$('baseline').value+' mm'
 $('offsettext').textContent=$('offset').value+'%'

 const m=$('mode').value
 $('hint').textContent=pano(m)?'Equirectangular ವಿಡಿಯೋ ಮಾತ್ರ. ಬೆರಳಿನಿಂದ ತಿರುಗಿಸಿ. ಆಯ್ದ ದಿಕ್ಕಿನ ಒಂದೇ ನೋಟ ಎರಡೂ ಕಣ್ಣುಗಳಿಗೆ ಉಳಿಯುತ್ತದೆ.':m==='flat'?'ಎರಡೂ ಕಣ್ಣುಗಳಿಗೆ ಒಂದೇ ದೃಶ್ಯ. ಹೊಸ ಆಳ ಅಥವಾ 360° ದೃಶ್ಯ ಸೃಷ್ಟಿಯಾಗುವುದಿಲ್ಲ.':'ಎರಡು ಕ್ಯಾಮೆರಾಗಳ ಮೂಲ ದೃಶ್ಯಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಜೋಡಿಸಲಾಗುತ್ತದೆ.'
 const opt=settings()
 if(pano(m))$('hint').textContent='Equirectangular ಮೂಲ. ಬೆರಳಿನಿಂದ ದಿಕ್ಕು ಆರಿಸಿ. '+(opt.encode?'ಆ ದಿಕ್ಕಿನ 180° ಭಾಗ ಉಳಿಯುತ್ತದೆ.':'ಆ ದಿಕ್ಕಿನ ನೋಟ ಮಾತ್ರ ಉಳಿಯುತ್ತದೆ.')
 else if(opt.encode)$('hint').textContent='180° ಪರದೆಯ ಮಧ್ಯದಲ್ಲಿ ವಿಡಿಯೋ ಕಾಣುತ್ತದೆ. ಹೊರಭಾಗ ಕಪ್ಪಾಗಿರುತ್ತದೆ. 2D ಮೂಲಕ್ಕೆ ಹೊಸ ಆಳ ಸೃಷ್ಟಿಯಾಗುವುದಿಲ್ಲ.'
 const f=opt.format,live=newView(f)
 $('lab').hidden=live||m!=='flat'
 $('guide').textContent=presets[$('preset').value]?.[3]||''
 $('depthpanel').hidden=f!=='ai';$('pathpanel').hidden=f!=='pov'
 $('action').textContent=live?(f==='scene'?'3D Studio ತೆರೆಯಿರಿ':'VR Cinema ತೆರೆಯಿರಿ'):'MP4 ತಯಾರಿಸಿ'
 if(live)$('hint').textContent='ಪೂರ್ಣ ಮೂಲ ವಿಡಿಯೋ Cinema ದಲ್ಲಿ ತೆರೆಯುತ್ತದೆ. ಇಲ್ಲಿ ಆಯ್ದ ಸಮಯ ಅಥವಾ ಗಾತ್ರ ಅನ್ವಯಿಸುವುದಿಲ್ಲ.'
 else if(f==='ai')$('hint').textContent='ಸಾಮಾನ್ಯ 2D ಮೂಲ ಮಾತ್ರ. ಆಳದ ಅಂದಾಜಿಗೆ ಸಮಯ ಬೇಕು.'
 else if(['normal','pov'].includes(f))$('hint').textContent='ಆಯ್ದ ದಿಕ್ಕಿನ ಒಂದೇ ನೋಟ ಉಳಿಯುತ್ತದೆ. ಸ್ಟೀರಿಯೋ ಮೂಲಕ್ಕೆ ಕಣ್ಣು ಬದಲಿಸಬಹುದು.'
 else if(opt.encode)$('hint').textContent='ಮೂಲದಲ್ಲಿ ಕಾಣದ ಭಾಗಗಳು ಕಪ್ಪಾಗಿರುತ್ತವೆ. ಪ್ಲೇಯರ್‌ನಲ್ಲಿ ಸರಿಯಾದ 180° ಅಥವಾ 360° ಮೋಡ್ ಆರಿಸಿ.'
 else if(f==='tb'||f==='full')$('hint').textContent='ಪ್ರತಿ ಕಣ್ಣಿಗೆ 16∶9 ಚೌಕಟ್ಟು. ಮೂಲದ ಅನುಪಾತ ಉಳಿಯುತ್ತದೆ.'
 $('size').disabled=$('sound').disabled=$('zoom').disabled=live
 const converted=special(outputMode()),active=(pano(m)||converted)&&!live
 $('zoom').disabled=live||(pano(m)&&converted)
 $('camera').hidden=!active;$('optics').hidden=live
 $('fovrow').hidden=pano(m)&&converted
 $('lensrow').hidden=!['fish','dual'].includes(m)
 $('seamrow').hidden=m!=='dual'&&!m.startsWith('360')
 $('bgrow').hidden=pano(m)
 for(const k of ['roll','lens','seam','fov'])$(k+'text').textContent=$(k).value+'°'
 $('sphere').hidden=!active
 $('opticshelp').textContent=[
  m==='dual'?'ಎಡಕ್ಕೆ ಮುಂಭಾಗ, ಬಲಕ್ಕೆ ಹಿಂಭಾಗ. ಸಮಾನ ಗಾತ್ರದ ಎರಡು ವೃತ್ತಗಳು ಬೇಕು. ಅಂಚು ಮಿಶ್ರಣಕ್ಕೆ 180°ಗಿಂತ ಹೆಚ್ಚು ವ್ಯಾಪ್ತಿ ಬೇಕು.':'',
  m==='fish'?'ಮಧ್ಯದಲ್ಲಿರುವ ವೃತ್ತಾಕಾರದ ಫಿಶ್‌ಐ ಮೂಲಕ್ಕೆ ಲೆನ್ಸ್ ಕೋನ ಹೊಂದಿಸಿ.':'',
  m==='cube'||f==='cube'?'3×2 ಕ್ರಮದಲ್ಲಿ ಮೇಲಿನ ಸಾಲು ಬಲ, ಎಡ, ಮೇಲೆ. ಕೆಳಗಿನ ಸಾಲು ಕೆಳಗೆ, ಮುಂದೆ, ಹಿಂದೆ.':'',
  f==='cube'?'ಒಂದೇ ಕಣ್ಣಿನ MP4. ಮರಳಿ ನೋಡಲು ಮೂಲ ಪ್ರಕಾರ Cubemap ಆಯ್ಕೆ ಮಾಡಿ.':'',
  !pano(m)&&converted?'ಕ್ಯಾಮೆರಾ ವ್ಯಾಪ್ತಿಯ ಹೊರಗೆ ಮೂಲ ದೃಶ್ಯ ಇರುವುದಿಲ್ಲ. ಮಸುಕು ಆಯ್ಕೆಯು ಹೊಸ ದೃಶ್ಯ ಸೃಷ್ಟಿಸುವುದಿಲ್ಲ.':'',
  !active?'180°, 360° ಅಥವಾ Cubemap ರಫ್ತು ಆರಿಸಿ.':''
 ].filter(Boolean).join(' ')
 if(active)$('hint').textContent=converted?'ಪ್ರೊಜೆಕ್ಷನ್ ನಕ್ಷೆ ಕಾಣುತ್ತಿದೆ. ದಿಕ್ಕು ಮತ್ತು ಕ್ಷಿತಿಜ ಹೊಂದಿಸಿ.':'ಬೇಕಾದ ದಿಕ್ಕಿಗೆ ತಿರುಗಿಸಿ. ಆ ನೋಟ MP4ಯಲ್ಲಿ ಉಳಿಯುತ್ತದೆ.'
 $('swaprow').hidden=f!=='ai'&&['flat','180','360','fish','dual','cube'].includes(m)
 for(const o of $('size').options)o.textContent=dimensions(+o.value,outputMode()).join(' × ')
 const [cw,ch]=dimensions(1280,outputMode())
 if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
 $('yaw').min=m.startsWith('180')?-90:-180;$('yaw').max=m.startsWith('180')?90:180
 $('angle').textContent=$('yaw').value+'° / '+$('pitch').value+'°';$('percent').textContent=($('zoom').disabled?100:$('zoom').value)+'%'
 if(link){clearResult();note('ಬದಲಾವಣೆ ಉಳಿಸಲು ಮತ್ತೆ MP4 ತಯಾರಿಸಿ.')}
 switchView(false)
}
$('settings').oninput=e=>{
 const id=e.target.id
 if(id==='analysis')return
 if(id==='eye'){switchView(false);return}
 if(['layer','expand','up','threshold','mode','preset','format'].includes(id))stillStereo=null
 if(id==='preset'&&e.target.value!==''){
  const [m,f]=presets[e.target.value]
  $('mode').value=m;$('format').value=f;$('yaw').value=$('pitch').value=0;$('zoom').value=100;$('swap').checked=false
 }
 if(id==='format'||id==='mode')$('preset').value=''
 if(['mode','format','preset'].includes(id)){
  const f=$('format').value,m=$('mode').value
  if(id==='format'){
   if(f==='ai'||(['full','tb'].includes(f)&&pano(m)))$('mode').value='flat'
   if(f==='pov'&&!pano(m))$('mode').value='360'
  }else if(id==='mode'&&((f==='ai'&&m!=='flat')||(['tb','full'].includes(f)&&pano(m))||(f==='pov'&&!pano(m))))$('format').value='sbs'
  if(['fish','dual','cube'].includes($('mode').value)&&newView($('format').value))$('format').value='360'
  if(id==='mode'||id==='preset')cameraReset()
  resetKeys()
 }
 change()
}
$('reset').onclick=()=>{$('yaw').value=$('pitch').value=0;change()}
let drag
c.onpointerdown=e=>{if(busy||$('sphere').hidden)return;c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,+$('yaw').value,+$('pitch').value]}
c.onpointermove=e=>{
 if(!drag||!c.hasPointerCapture(e.pointerId))return
 const x=drag[2]+(drag[0]-e.clientX)*180/c.clientWidth
 $('yaw').value=!settings().mode.startsWith('180')?((x+540)%360)-180:x
 $('pitch').value=drag[3]+(e.clientY-drag[1])*90/c.clientHeight;change()
}
c.onlostpointercapture=()=>drag=null
const visual=$('visual'),paint=visual.getContext('2d')
let anchor,stillURL
function report(t){$('report').textContent=t}
function effects(){
 const flat=$('mode').value==='flat'
 return {map:flat&&$('layer').value==='map',mask:flat&&$('layer').value==='mask',threshold:+$('threshold').value,
 stable:flat&&$('stable').checked,expand:flat&&$('expand').checked,up:flat&&$('up').checked,blend:flat&&$('blend').checked,stereo:$('format').value==='ai'}
}
function cleanLab(){
 stillStereo=null
 anchor=null;visual.hidden=true;$('png').hidden=true;$('cuts').replaceChildren();report('')
 if(stillURL)URL.revokeObjectURL(stillURL);stillURL=null
}
$('resetfx').onclick=()=>{stillStereo=null;for(const k of ['stable','blend','expand','up'])$(k).checked=false;$('layer').value='none';change()}
function photo(img){
 const width=512,height=Math.max(1,Math.round(width*(img.videoHeight||img.height)/(img.videoWidth||img.width)))
 visual.width=width;visual.height=height;visual.hidden=false;paint.drawImage(img,0,0,width,height)
}
function dot(pt){
 paint.strokeStyle='#41ffbf';paint.lineWidth=3;paint.beginPath();paint.arc(pt.x*visual.width/128,pt.y*visual.height/80,9,0,Math.PI*2);paint.stroke()
}
visual.onclick=e=>{
 if(busy||$('analysis').value!=='track')return
 const box=visual.getBoundingClientRect()
 anchor={x:(e.clientX-box.left)*128/box.width,y:(e.clientY-box.top)*80/box.height,t:v.currentTime}
 photo(v);dot(anchor);report('ಬಿಂದು ಆಯ್ಕೆಯಾಗಿದೆ. ವಿಶ್ಲೇಷಿಸಿ ಒತ್ತಿ.')
}
function waitFor(t){
 return new Promise((ok,fail)=>{
  if(Math.abs(v.currentTime-t)<.0001&&v.readyState>=2&&!v.seeking)return ok()
  const end=()=>{clearTimeout(timer);v.removeEventListener('seeked',finish)}
  const finish=()=>{end();ok()}
  const timer=setTimeout(()=>{end();fail(Error('ವಿಡಿಯೋ ಸಮಯ ಓದಲು ಆಗಲಿಲ್ಲ.'))},10000)
  v.addEventListener('seeked',finish);v.currentTime=t
 })
}
async function analyseMotion(kind){
 const scene=kind==='scene',track=kind==='track'
 if(track&&!anchor){photo(v);report('ಪಾತ್ರದ ಮೇಲೆ ಮುಟ್ಟಿ ಮತ್ತೆ ವಿಶ್ಲೇಷಿಸಿ ಒತ್ತಿ.');return}
 const from=scene?$('begin').valueAsNumber:track?anchor.t:v.currentTime
 const end=Math.min($('end').valueAsNumber,scene?v.duration:from+(track?5:.1))
 checkClip(from,end,v.duration)
 const step=scene?Math.max(.25,(end-from)/1500):.05
 let prev,point=anchor,found=0,flow
 const small=surface(128,80)
 for(let i=0;from+i*step<end&&!cancelled;i++){
  const t=from+i*step
  await waitFor(t)
  small.drawImage(v,0,0,128,80)
  const now=gray(small.getImageData(0,0,128,80).data)
  $('progress').value=(t-from)/(end-from)
  if(prev){
   flow=motion(prev,now,128,80)
   if(scene&&flow.cut){
    const b=document.createElement('button');b.textContent=t.toFixed(2)+' s';b.onclick=()=>{if(!busy)v.currentTime=t};$('cuts').append(b);found++
   }else if(track){
    point=follow(point,flow)
    if(!point||point.x<0||point.x>128||point.y<0||point.y>80){report('ಬಿಂದು ಕಳೆದುಹೋಯಿತು. ಹೊಸ ಬಿಂದು ಆಯ್ಕೆ ಮಾಡಿ.');anchor=null;return}
    photo(v);dot(point)
   }
  }
  prev=now
 }
 if(cancelled)return
 if(scene){report(found+' ಸಂಭಾವ್ಯ ಬದಲಾವಣೆಗಳು · ಪ್ರತಿ '+step.toFixed(2)+' ಸೆಕೆಂಡಿಗೆ ಪರಿಶೀಲನೆ');return}
 if(track){report('ಬಿಂದುವಿನ ಅಂದಾಜು ಚಲನೆ · '+(v.currentTime-from).toFixed(2)+' s');anchor={...point,t:v.currentTime};return}
 photo(v)
 if(!flow||flow.cut)return report('ಚಲನೆ ಅಳೆಯಲು ಒಂದೇ ದೃಶ್ಯದಲ್ಲಿ ಮತ್ತಷ್ಟು ಫ್ರೇಮ್‌ಗಳು ಬೇಕು.')
 paint.strokeStyle='#35ffad';paint.lineWidth=2
 for(const {x,y,dx,dy} of flow.vectors){paint.beginPath();paint.moveTo(x*4,y*visual.height/80);paint.lineTo((x+dx)*4,(y+dy)*visual.height/80);paint.stroke()}
 report(flow.vectors.length+' ಚಲನೆಯ ಬ್ಲಾಕ್‌ಗಳು · Δx '+flow.dx+' / Δy '+flow.dy+' (128 × 80)')
}
async function analyze(kind){
 if(busy||!ready||v.readyState<2)return note('ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')
 v.pause();lock(true);cancelled=false;$('progress').value=0;$('cuts').replaceChildren()
 $('png').hidden=true;report('ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…');const before=v.currentTime
 try{
  if(['scene','track','flow'].includes(kind))await analyseMotion(kind)
  else{
   const w=v.videoWidth,h=v.videoHeight
   if(kind==='depth'||kind==='effect'){
    const opts=effects()
    if(kind==='depth'){opts.map=true;opts.mask=opts.up=opts.expand=opts.stable=false}
    if(opts.up&&w*h>1280*720)throw Error('AI 2× ಗೆ 720p ಅಥವಾ ಚಿಕ್ಕ ಮೂಲ ಆರಿಸಿ.')
    const {img}=await processing(opts)(v,before)
    photo(img);report(kind==='depth'?'ಬೆಳಕಿನ ಭಾಗ ಹತ್ತಿರದಲ್ಲಿದೆ.':'ಒಂದು ಫ್ರೇಮ್‌ನ ನೋಟ. ಚಲನೆಯ ಎಫೆಕ್ಟ್‌ಗಳು MP4ಯಲ್ಲಿ ಕಾಣುತ್ತವೆ.')
    if(stillURL)URL.revokeObjectURL(stillURL)
    const blob=await new Promise(resolve=>img.toBlob(resolve))
    if(blob&&!cancelled){stillURL=URL.createObjectURL(blob);$('png').href=stillURL;$('png').hidden=false}
   }else{
    photo(v)
    let boxes
    if(kind==='face'){
     if(!globalThis.FaceDetector)throw Error('ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮುಖ ಪತ್ತೆ ಬೆಂಬಲ ಇಲ್ಲ.')
     boxes=(await new FaceDetector().detect(visual)).map(({boundingBox:b})=>({x:b.x/visual.width,y:b.y/visual.height,w:b.width/visual.width,h:b.height/visual.height,label:'Face'}))
    }else boxes=(await detect(visual)).filter(b=>kind!=='human'||b.id===1)
    paint.strokeStyle=paint.fillStyle='#26ffb7';paint.lineWidth=2;paint.font='16px sans-serif'
    for(const b of boxes){
     const x=b.x*visual.width,y=b.y*visual.height
     paint.strokeRect(x,y,b.w*visual.width,b.h*visual.height)
     paint.fillText(b.label||((b.id===1?'Person':'Object '+b.id)+' '+Math.round(b.score*100)+'%'),Math.max(0,x),Math.max(18,y))
    }
    report('ಪತ್ತೆಯಾದ ಪ್ರದೇಶಗಳು · '+boxes.length)
   }
  }
 }catch(e){report('ವಿಶ್ಲೇಷಣೆ ವಿಫಲ. '+String(e.message).slice(0,110))}
 finally{
  if(kind==='scene'||kind==='flow')await waitFor(before).catch(()=>{})
  if(cancelled)report('ರದ್ದು ಮಾಡಲಾಗಿದೆ.')
  lock(false)
 }
}
$('analyze').onclick=()=>analyze($('analysis').value)
$('effect').onclick=()=>analyze('effect')
$('analysis').onchange=()=>{cleanLab();if(ready&&$('analysis').value==='track'){v.pause();photo(v);report('ಪಾತ್ರದ ಮೇಲೆ ಮುಟ್ಟಿ.')}}

function choose(f){
 if(!f||busy)return
 v.pause();clearResult();ready=false;$('action').disabled=true;$('clip').hidden=$('transport').hidden=true
 if(v.src)URL.revokeObjectURL(v.src)
 cleanLab();file=f;drawList();$('name').textContent=f.name;$('change').hidden=false
 $('drop').hidden=true;ctx.clearRect(0,0,c.width,c.height)
 resetKeys();$('swap').checked=false;$('zoom').value=100;$('yaw').value=$('pitch').value=0
 change();note('ವಿಡಿಯೋ ತೆರೆಯುತ್ತಿದೆ…');v.src=URL.createObjectURL(f);v.preload='auto';v.load()
}
const entries=[]
let scanning=false,done=0,total=0
function drawList(){
 $('library').hidden=!entries.length
 $('count').textContent='ವಿಡಿಯೋ ಪಟ್ಟಿ · '+entries.length+' · '+sizeText(entries.reduce((n,e)=>n+e.f.size,0))
 $('items').replaceChildren()
 for(const e of entries){
  const row=document.createElement('div'),select=document.createElement('button'),remove=document.createElement('button')
  const title=document.createElement('b'),meta=document.createElement('span')
  title.textContent=e.f.name
  meta.textContent=sizeText(e.f.size)+' · '+(e.status||'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…')
  select.append(title,meta);select.disabled=busy||!e.ok
  select.setAttribute('aria-pressed',String(file===e.f))
  select.onclick=()=>{if(file!==e.f||!ready)choose(e.f)}
  remove.textContent='×';remove.disabled=busy;remove.setAttribute('aria-label',e.f.name+' ಪಟ್ಟಿಯಿಂದ ತೆಗೆದುಹಾಕಿ')
  remove.onclick=()=>{
   if(busy)return
   entries.splice(entries.indexOf(e),1)
   if(file===e.f){
    cleanLab();ready=false;v.pause();clearResult();URL.revokeObjectURL(v.src);v.removeAttribute('src');v.load();file=null
    $('clip').hidden=$('transport').hidden=true;$('drop').hidden=false;$('action').disabled=true
    $('name').textContent='ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿಲ್ಲ';$('change').hidden=!entries.length
    ctx.clearRect(0,0,c.width,c.height);note('ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')
    const next=entries.find(t=>t.ok)
    if(next)choose(next.f)
   }
   drawList()
  }
  row.append(select,remove);$('items').append(row)
 }
}
async function addFiles(files){
 if(busy||!files.length)return
 for(const f of files){entries.push({f});total++}
 $('change').hidden=false;drawList()
 if(scanning)return
 scanning=true
 $('scan').hidden=false
 while(true){
  const e=entries.find(t=>!t.status)
  if(!e)break
  $('scanbar').max=total;$('scanbar').value=done
  $('scantxt').textContent='ಫೈಲ್ ಪರಿಶೀಲನೆ · '+done+' / '+total
  try{
   const {width,height,duration,fps,codec,avi}=await inspect(e.f,read)
   e.status=[width+' × '+height,time(duration),Number.isFinite(fps)&&fps>0?'≈ '+Number(fps.toFixed(2))+' FPS':'FPS ಲಭ್ಯವಿಲ್ಲ',codec?.toUpperCase(),duration>maxSeconds?'3 ಗಂಟೆಯ ಭಾಗ ಆರಿಸಿ':'',avi?'AVI · ರಫ್ತಿಗೆ ಮೊದಲು H.264 MP4ಗೆ ಬದಲಿಸಿ':''].filter(Boolean).join(' · ')
   e.ok=true;e.avi=avi
   if(!file&&!busy&&entries.includes(e)&&!avi)choose(e.f)
  }catch{e.status='ವಿಡಿಯೋ ಓದಲಾಗಲಿಲ್ಲ. H.264 MP4 ಪ್ರಯತ್ನಿಸಿ.'}
  done++;drawList()
 }
 if(!file&&!busy&&entries.some(e=>e.ok))choose(entries.find(e=>e.ok).f)
 $('scanbar').value=$('scanbar').max
 $('scantxt').textContent='ಪರಿಶೀಲನೆ ಮುಗಿದಿದೆ · '+entries.filter(e=>e.ok).length+' / '+entries.length+' ಫೈಲ್‌ಗಳ ವಿವರ ಸಿಕ್ಕಿದೆ'
 done=total=0;scanning=false
}
$('file').onchange=e=>{addFiles([...e.target.files]);e.target.value=''}
$('drop').onclick=$('change').onclick=()=>{if(!busy)$('file').click()}
const area=$('area')
area.ondragover=e=>{e.preventDefault();area.classList.add('over')}
area.ondragleave=()=>area.classList.remove('over')
area.ondrop=e=>{e.preventDefault();area.ondragleave();addFiles([...e.dataTransfer.files])}
function fullClip(){$('begin').value=0;$('end').value=Math.min(v.duration,maxSeconds);$('all').textContent=v.duration>maxSeconds?'ಮೊದಲ 3 ಗಂಟೆ':'ಪೂರ್ಣ ವಿಡಿಯೋ';$('begin').max=$('end').max=v.duration}
$('all').onclick=()=>{fullClip();change()}
$('clip').oninput=()=>change()
v.onloadedmetadata=()=>{
 if(!Number.isFinite(v.duration)||!v.videoWidth){note('ಈ ವಿಡಿಯೋ ಓದಲು ಆಗಲಿಲ್ಲ. H.264 MP4 ಬಳಸಿ.');$('drop').hidden=false;return}
 fullClip();$('clip').hidden=false;ready=true;$('action').disabled=!!entries.find(e=>e.f===file)?.avi;$('transport').hidden=false
 $('seek').max=v.duration;$('seek').value=0;$('time').textContent=time(0)+' / '+time(v.duration)
 $('name').textContent=file.name+' · '+v.videoWidth+' × '+v.videoHeight
 note($('action').disabled?'AVI ವೀಕ್ಷಣೆ ಮಾತ್ರ. ರಫ್ತಿಗೆ MP4 ಬಳಸಿ.':v.duration>maxSeconds?'ಮೊದಲ 3 ಗಂಟೆ ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ.':'ನೋಟ ಪರಿಶೀಲಿಸಿ. ಮೂಲ ವಿಡಿಯೋ ಪ್ರಕಾರ ಆಯ್ಕೆ ಮಾಡಿ.');preview()
}
v.onerror=()=>{if(!file)return
 const entry=entries.find(e=>e.f===file)
 if(entry&&!entry.failed){entry.status+=' · ಪ್ಲೇ ಆಗಲಿಲ್ಲ';entry.failed=true;drawList()}
 ready=false;$('drop').hidden=false;$('clip').hidden=$('transport').hidden=true;$('action').disabled=true;note('ವಿಡಿಯೋ ತೆರೆಯಲಿಲ್ಲ. ಬೇರೆ MP4 ಆಯ್ಕೆ ಮಾಡಿ.')}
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
 busy=on;drawList()
 for(const id of ['action','settings','change','play','seek','view','full','begin','end','all'])$(id).disabled=on
 if(!on)$('action').disabled=!ready||!!entries.find(e=>e.f===file)?.avi
 $('progress').hidden=$('cancel').hidden=!on
}
const read=f=>new Input({formats:ALL_FORMATS,source:new BlobSource(f)})
$('action').onclick=async()=>{
 if(!ready||busy)return
 const f=$('format').value
 if(newView(f)){v.pause();openCinema(file,playerModes[$('mode').value],f==='scene');return}
 v.pause();clearResult();lock(true);cancelled=false;$('progress').value=0;note('ವಿಡಿಯೋ ಮತ್ತು ಧ್ವನಿ ಪರಿಶೀಲನೆ…')
 const opt=settings(),[w,h]=dimensions(+$('size').value,outputMode())
 let input,check,wake,storage
 try{
  const start=$('begin').valueAsNumber,end=$('end').valueAsNumber
  checkClip(start,end,v.duration)
  const fx=effects(),processImage=fx.stereo||fx.mask||fx.map||fx.up||fx.stable||fx.expand||fx.blend?processing(fx):null
  if(fx.up&&v.videoWidth*v.videoHeight>1280*720)throw Error('AI 2× ಗೆ 720p ಅಥವಾ ಚಿಕ್ಕ ಮೂಲ ಆರಿಸಿ.')
  let calibration
  const interpolate=fx.blend?cadence(VideoSample):null
  const path=keys
  if(opt.format==='pov'&&!path.length)throw Error('ಕನಿಷ್ಠ ಒಂದು ದಿಕ್ಕಿನ ಗುರುತು ಸೇರಿಸಿ.')
  const trim=start>0||end<v.duration-.001?{start,end}:undefined
  wake=await navigator.wakeLock?.request('screen').catch(()=>{})
  if(!await canEncodeVideo('avc',{width:w,height:h}))throw Error('H.264 ರಫ್ತು ಲಭ್ಯವಿಲ್ಲ. ಕಡಿಮೆ ಗಾತ್ರ ಅಥವಾ ಮತ್ತೊಂದು ಬ್ರೌಸರ್ ಬಳಸಿ.')
  input=read(file)
  const track=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack()
  if(!track||!await track.canDecode())throw Error('ಈ ವಿಡಿಯೋ ಓದಲು ಬ್ರೌಸರ್ ಬೆಂಬಲ ಇಲ್ಲ.')
  const keep=$('sound').checked&&!!audio
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const dst=cv.getContext('2d',{alpha:false}),temp=document.createElement('canvas')
  storage=await outputStorage((end-start)*(w*h*4.5+256000)/8)
  if(cancelled)return
  const output=new Output({format:new Mp4OutputFormat({fastStart:storage.handle?false:'in-memory'}),target:storage.target})
  const dur=trim?end-start:await track.computeDuration()
  job=await Conversion.init({input,output,trim,tracks:'primary',audio:keep?{}:{discard:true},video:{
   codec:'avc',bitrate:Math.round(w*h*4.5),allowRotationMetadata:false,processedWidth:w,processedHeight:h,
   process:async sample=>{
    const sw=sample.displayWidth,sh=sample.displayHeight
    let cut=false
    if(pano(opt.mode)||opt.encode||processImage){
     if(temp.width!==sw||temp.height!==sh){temp.width=sw;temp.height=sh}
     sample.draw(temp.getContext('2d'),0,0,sw,sh)
     const view=opt.format==='pov'?{...opt,...atTime(path,start+sample.timestamp,opt)}:opt
     const fxFrame=processImage?await processImage(temp,sample.timestamp):null
     const img=fxFrame?.img||temp
     if(cancelled)return null
     cut=fxFrame?.flow.cut
     if(fx.stereo)calibration=stereo(dst,img,{...view,depth:fxFrame.depth},cut?null:calibration)
     else frame(dst,img,img.width,img.height,view)
    }else frame(dst,sample,sw,sh,opt,true)
    return interpolate?interpolate(cv,sample,cut):cv
   }
  }})
  if(cancelled)return
  if(!job.isValid||!job.utilizedTracks.includes(track))throw Error('ವಿಡಿಯೋ ರಫ್ತು ಲಭ್ಯವಿಲ್ಲ.')
  if(keep&&!job.utilizedTracks.includes(audio))throw Error('ಧ್ವನಿ ಉಳಿಯುವುದಿಲ್ಲ. ಬೇರೆ ಮೂಲ ಫೈಲ್ ಅಥವಾ ಮೌನ ರಫ್ತು ಆಯ್ಕೆ ಮಾಡಿ.')
  job.onProgress=p=>{if(!cancelled){$('progress').value=p;note('MP4 ತಯಾರಾಗುತ್ತಿದೆ · '+Math.floor(p*100)+'%')}}
  await job.execute()
  if(cancelled)return
  const name=(file.name.replace(/\.[^.]*$/,'')||'Video')+'-'+({cube:'Cube-3x2',sbs:'VR-SBS','180':'180-Mono','180sbs':'180-SBS','180tb':'180-TB',normal:'2D',ai:'AI-3D-'+opt.projection.toUpperCase(),tb:'TB',full:'Full-SBS','360':'360-Mono','360sbs':'360-SBS','360tb':'360-TB',pov:'POV'})[opt.format]+'.mp4'
  const mp4=new File([storage.handle?await storage.handle.getFile():output.target.buffer],name,{type:'video/mp4'})
  check=read(mp4)
  const video=await check.getPrimaryVideoTrack(),sound=await check.getPrimaryAudioTrack()
  if(!video||video.displayWidth!==w||video.displayHeight!==h||Math.abs(await video.computeDuration()-dur)>.35)throw Error('MP4 ಗಾತ್ರ ಅಥವಾ ಅವಧಿ ಸರಿಯಾಗಿಲ್ಲ.')
  if(keep&&(!sound||Math.abs((trim?Math.max(0,Math.min(end,await audio.computeDuration())-start):await audio.computeDuration())-await sound.computeDuration())>.4))throw Error('ಧ್ವನಿ ಟ್ರ್ಯಾಕ್ ಪರಿಶೀಲನೆ ವಿಫಲ.')
  if(cancelled)return
  discardOutput=storage.release;storage=null;result=mp4;link=URL.createObjectURL(result);out.src=link
  $('info').textContent=w+' × '+h+' · '+time(dur)+' · '+(mp4.size/1048576).toFixed(1)+' MB · '+(sound?'ಧ್ವನಿ ಇದೆ':'ಮೌನ')
  $('download').href=link;$('download').download=name;$('result').hidden=false
  $('watch').hidden=opt.format==='cube'
  $('share').hidden=!navigator.canShare?.({files:[mp4]})
  note('VR MP4 ಸಿದ್ಧ. ಪುಟ ಮುಚ್ಚುವ ಮೊದಲು ಉಳಿಸಿ.');$('result').scrollIntoView({block:'nearest'})
 }catch(e){if(!cancelled)note('ರಫ್ತು ಆಗಲಿಲ್ಲ. '+(e.message||'ಗಾತ್ರ ಕಡಿಮೆ ಮಾಡಿ ಪ್ರಯತ್ನಿಸಿ.').slice(0,160))}
 finally{if(cancelled)note('ರದ್ದು ಮಾಡಲಾಗಿದೆ.');job=null;input?.dispose();check?.dispose();await storage?.release?.();wake?.release().catch(()=>{});lock(false)}
}
change()

let player
function openCinema(file,index,scene=false){
 transfer={file,index,scene}
 player=window.open('/cinema/?receive=1','zkmapCinema')
 if(!player){transfer=null;note('Cinema ತೆರೆಯಲು ಪಾಪ್‌ಅಪ್ ಅನುಮತಿಸಿ.')}
}
$('watch').onclick=()=>{out.pause();openCinema(result,playerModes[outputMode()])}
window.addEventListener('message',e=>{
 if(transfer&&player&&e.origin===location.origin&&e.source===player&&e.data==='vr-ready'){
  player.postMessage(transfer,location.origin);transfer=null
 }
})
window.addEventListener('pagehide',e=>{if(!e.persisted)discardOutput?.()})
