import {analyse,mouthAt} from './lip.mjs'
let curve=[],recorded,recorder,recording=false,listenURL,playId=0,renderedFile
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Output,Mp4OutputFormat,BufferTarget,CanvasSource,AudioBufferSource,canEncodeAudio,canEncodeVideo,Input,ALL_FORMATS,BlobSource,CanvasSink} from 'mediabunny'
const $=id=>document.getElementById(id),msg=t=>$('report').textContent=t
const cvs=$('stage'),ctx=cvs.getContext('2d'),gallery=$('gallery'),assets=[],W=720,H=1280
let filter='All',model,mixer,smile,renderer,playing=false,busy=false,stopping=false,raf,clock,previewSound,ac,voice,sourceURL,thumbId=0
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.535625,1.535625,2.73,-2.73,.01,60)
function tab(t){
 if(recording||busy)return
 stop()
 for(const name of ['preview','assets','ai'])$('pane-'+name).hidden=name!==t
 $('workspace').dataset.tab=t
 for(const b of document.querySelectorAll('.bar button'))b.setAttribute('aria-pressed',b.dataset.tab===t)
 for(const v of document.querySelectorAll('video'))v.pause()
 if(t==='assets')drawLibrary()
}
for(const b of document.querySelectorAll('[data-tab]:not(#workspace)'))b.onclick=()=>tab(b.dataset.tab)
if(location.hash==='#artifacts')tab('assets')
function add(name,kind,blob,extra={}){
 if(!blob)return
 const a={name,kind,blob,url:URL.createObjectURL(blob),...extra}
 assets.unshift(a);if(!gallery.parentElement.hidden)drawLibrary()
 return a
}
const kinds=['All','Documents','Images','3D Models','Skin','Hair','Eyes','Clothes','Videos','Audio','Other']
function drawLibrary(){
 $('filters').replaceChildren();gallery.replaceChildren()
 const match=(a,k)=>k==='All'||k===a.kind||(k==='Images'&&a.blob.type.startsWith('image/'))
 for(const kind of kinds){
  const b=document.createElement('button');b.textContent=kind+' '+assets.filter(a=>match(a,kind)).length
  b.setAttribute('aria-pressed',filter===kind);b.onclick=()=>{filter=kind;drawLibrary()};$('filters').append(b)
 }
 for(const a of assets.filter(x=>match(x,filter))){
  const card=document.createElement('div');card.className='card'
  const btn=document.createElement('button');btn.className='thumb';btn.onclick=()=>openAsset(a)
  if(a.blob.type.startsWith('image/')||a.cover){
   const img=new Image();img.src=a.cover||a.url;img.alt=a.name;btn.append(img)
  }else if(a.kind==='Videos'){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='metadata';v.src=a.url;btn.append(v)}
  else btn.textContent=({'Audio':'♫ Audio','3D Models':'◇ 3D · GLB','Documents':'▤ Document'})[a.kind]||a.kind
  const label=document.createElement('div');label.className='info'
  const title=document.createElement('b');title.textContent=a.name
  const link=document.createElement('a');link.href=a.url;link.download=a.name;link.textContent='↓ ಡೌನ್‌ಲೋಡ್'
  label.append(title,document.createElement('br'),link);card.append(btn,label);gallery.append(card)
 }
 if(!gallery.childElementCount)gallery.textContent='ಈ ವಿಭಾಗಕ್ಕೆ ಇನ್ನೂ ಫೈಲ್‌ಗಳಿಲ್ಲ.'
}
let release,dialogToken=0
$('closeAsset').onclick=()=>$('assetDialog').close()
$('assetDialog').onclose=()=>{dialogToken++;release?.();release=null;$('modelview').replaceChildren()}
async function parse(blob){
 const bytes=await blob.arrayBuffer(),dv=new DataView(bytes)
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(8,true)!==bytes.byteLength)throw Error('GLB')
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,dv.getUint32(12,true))))
 if([...(g.buffers||[]),...(g.images||[])].some(b=>b.uri!=null))throw Error('Embedded GLB only')
 const manager=new T.LoadingManager()
 manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error();return url})
 return new GLTFLoader(manager).parseAsync(bytes,'')
}
function lights(s){
 const key=new T.DirectionalLight(0xffedd4,2.05);key.position.set(-3,4,4)
 const rim=new T.DirectionalLight(0xffe2af,2.3);rim.position.set(2,2,-3)
 s.add(new T.HemisphereLight(0xfffbff,0xc5cebb,1.52),key,rim)
}
async function openAsset(a){
 const target=$('modelview'),n=++dialogToken
 target.replaceChildren();$('assetName').textContent=a.name;$('assetDialog').showModal()
 if(a.kind==='3D Models'){
  target.textContent='Loading…'
  try{
   const gltf=await parse(a.blob);if(n!==dialogToken)return
   const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});render.setSize(540,540,false)
   const sc=new T.Scene(),c=new T.PerspectiveCamera(32,1,.01,30)
   c.position.z=4;sc.background=new T.Color(0x313340);lights(sc)
   const obj=gltf.scene,box=new T.Box3().setFromObject(obj),pivot=new T.Group()
   obj.position.sub(box.getCenter(new T.Vector3()));pivot.add(obj)
   pivot.scale.setScalar(1.92/Math.max(...box.getSize(new T.Vector3()).toArray()));sc.add(pivot)
   const gray=new T.MeshStandardMaterial({color:0xf7f5e9,roughness:.78})
   const draw=()=>render.render(sc,c)
   const slider=document.createElement('input');slider.type='range';slider.max=360;slider.value=0;slider.oninput=()=>{pivot.rotation.y=slider.value*Math.PI/180;draw()}
   const clay=document.createElement('button');clay.textContent='ಬಣ್ಣ ರಹಿತ / ಬಣ್ಣದ ಮಾದರಿ'
   clay.onclick=()=>{sc.overrideMaterial=sc.overrideMaterial?null:gray;draw()}
   const shot=document.createElement('button');shot.textContent='ಚಿತ್ರ ಉಳಿಸಿ';shot.onclick=()=>render.domElement.toBlob(blob=>add('Model-'+(++thumbId)+'.png','Images',blob))
   target.replaceChildren(render.domElement,slider,clay,shot);draw()
   release=()=>{obj.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of [o.material].flat()){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}});gray.dispose();render.dispose()}
  }catch{target.textContent='GLB ತೆರೆಯಲಿಲ್ಲ. WebGL ಮತ್ತು ಫೈಲ್ ಪರಿಶೀಲಿಸಿ.'}
 }else if(a.blob.type.startsWith('image/')){const i=new Image();i.src=a.url;target.append(i)}
 else if(['Videos','Audio'].includes(a.kind)){const p=document.createElement(a.kind==='Videos'?'video':'audio');p.src=a.url;p.controls=true;p.playsInline=true;target.append(p)}
 else if(a.blob.type.startsWith('text/')||a.name.endsWith('.json')){const p=document.createElement('p');p.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';p.textContent=await a.blob.slice(0,40000).text();target.append(p)}
 else target.textContent='ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ತೆರೆಯಿರಿ.'
}
function category(str){
 if(/eye|iris|pupil|sclera|glint/i.test(str))return 'Eyes'
 if(/hair|fur|brow|tuft|locks|beard/i.test(str))return 'Hair'
 if(/cloth|trim|cotton|woven|scarf|knot|shirt|leather|costume|trouser/i.test(str))return 'Clothes'
 if(/skin|face|ear|cheek|nose|belly|muzzle|hand|portrait|body|pad/i.test(str))return 'Skin'
 return 'Images'
}
async function extract(file,name){
 const bytes=await file.arrayBuffer(),dv=new DataView(bytes),l=dv.getUint32(12,true)
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(8,true)!==bytes.byteLength)throw Error()
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,l)))
 const names=new Map(),used=new Set()
 for(const n of g.nodes||[])for(const p of g.meshes?.[n.mesh]?.primitives||[])if(!names.has(p.material))names.set(p.material,n.name)
 for(const [i,m] of (g.materials||[]).slice(0,80).entries()){
  const label=[names.get(i),m.name].filter(Boolean).join('-')||'Material'+i
  const kind=category(label),p=m.pbrMetallicRoughness||{}
  for(const [type,tx] of [['Base',p.baseColorTexture],['Normal',m.normalTexture],['Roughness',p.metallicRoughnessTexture],['AO',m.occlusionTexture],['Emission',m.emissiveTexture]]){
   const j=g.textures?.[tx?.index]?.source,img=g.images?.[j],bv=g.bufferViews?.[img?.bufferView]
   if(!bv||used.has(j)||!['image/png','image/jpeg','image/webp'].includes(img.mimeType))continue
   const start=l+28+(bv.byteOffset||0)
   if(start+bv.byteLength>bytes.byteLength)continue
   used.add(j);add(name+'-'+label+'-'+type+'.'+img.mimeType.split('/')[1],kind,file.slice(start,start+bv.byteLength,img.mimeType))
  }
  if(!p.baseColorTexture&&p.baseColorFactor){
   const c=document.createElement('canvas');c.width=192;c.height=192;const g2=c.getContext('2d')
   g2.fillStyle='#'+new T.Color().fromArray(p.baseColorFactor).getHexString();g2.fillRect(0,0,192,192)
   c.toBlob(b=>add(name+'-'+label+'-Colour.png',kind,b))
  }
 }
}
$('imports').onchange=async e=>{
 filter='All'
 for(const file of [...e.target.files]){
  if(file.size>64000000){$('hint').textContent='64 MB ಗಿಂತ ಚಿಕ್ಕ ಫೈಲ್ ಬಳಸಿ.';continue}
  const isModel=/\.glb$/i.test(file.name)
  add(file.name,isModel?'3D Models':file.type.startsWith('image/')?category(file.name):file.type.startsWith('audio/')?'Audio':file.type.startsWith('video/')?'Videos':'Documents',file)
  if(isModel)try{await extract(file,file.name.slice(0,-4))}catch{$('hint').textContent='ಮಾದರಿಯ ಟೆಕ್ಸ್ಚರ್ ಓದಲು ಆಗಲಿಲ್ಲ.'}
 }
 e.target.value=''
}
window.addEventListener('newClip',e=>add('AI-Short.mp4','Videos',e.detail))
$('photo').addEventListener('change',e=>{const f=e.target.files[0];if(f)add(f.name,'Images',f)})
$('local').addEventListener('change',e=>{const f=e.target.files[0];if(f)add(f.name,'Videos',f)})
$('save').addEventListener('click',()=>add('Prompt.txt','Documents',new Blob([$('script').value],{type:'text/plain'})))
const field=document.createElement('canvas');field.width=W;field.height=H
function meadow(){
 const g=field.getContext('2d'),sky=g.createLinearGradient(0,0,0,830)
 sky.addColorStop(0,'#71c6ed');sky.addColorStop(.76,'#fff6db');sky.addColorStop(1,'#d1df91')
 g.fillStyle=sky;g.fillRect(0,0,W,H)
 const oval=(x,y,w,h,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()}
 g.filter='blur(10px)'
 for(const [x,y] of [[90,185],[630,260],[590,80]]){oval(x,y,128,28,'#fffdf1');oval(x+12,y-22,54,36,'#fffdf1')}
 oval(60,745,680,248,'#88b998');oval(700,771,590,300,'#a5c882');g.filter='none'
 const grass=g.createLinearGradient(0,640,0,H);grass.addColorStop(0,'#bfd869');grass.addColorStop(1,'#568940')
 oval(385,1340,1620,725,grass)
 let seed=572;const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<950;i++){
  const x=rnd()*W,y=653+rnd()*650,r=2+(y-650)/63
  g.strokeStyle=rnd()>.5?'#d6e28280':'#44713844';g.lineWidth=r*.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+rnd()*16-8,y-r*2.7);g.stroke()
  if(i%18||Math.abs(x-360)<242&&y>900)continue
  for(let j=0;j<6;j++)oval(x+r*Math.sin(j*1.047),y+r*Math.cos(j*1.047),r*.7,r*.7,['#fffaf2','#ffd2de','#e8bbff'][i%5%3])
  oval(x,y,r*.64,r*.64,'#ffad32')
 }
 const shadow=g.createRadialGradient(0,0,3,0,0,275);shadow.addColorStop(0,'#24331fcc');shadow.addColorStop(1,'#24331f00')
 g.save();g.translate(360,1105);g.scale(1,.2);g.fillStyle=shadow;g.fillRect(-280,-280,560,560);g.restore()
}
function paint(t,audio){
 ctx.drawImage(field,0,0);mixer.setTime(t)
 if(smile){
  const speech=audio&&['voice','source'].includes($('sound').value)
  if(speech&&t>=Number($('speechStart').value)&&!(t>1.2&&t<2.25)){
   smile.scale.fromArray(mouthAt(curve,t,Number($('delay').value)/1000,Number($('gain').value)/100))
  }else{
   smile.scale.x=smile.scale.z=1
   if(t>2.4)smile.scale.y=.27
  }
 }
 renderer.render(scene,cam);ctx.drawImage(renderer.domElement,0,0)
}
function caption(t){
 const text=$('caption').value.trim()
 if(!text||t<2.45)return
 ctx.save();ctx.font='bold 37px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
 const lines=[];let line=''
 for(const word of text.split(/\s+/)){if(line&&ctx.measureText(line+' '+word).width>608){lines.push(line);line=''}line=(line+' '+word).trim()}
 lines.push(line)
 ctx.fillStyle='#0c191ce0';ctx.beginPath();ctx.roundRect(30,1164-58*lines.length,660,58*lines.length+26,20);ctx.fill()
 ctx.fillStyle='#fffdf6';lines.forEach((l,i)=>ctx.fillText(l,360,1204-58*(lines.length-i),612));ctx.restore()
}
function stop(){
 playId++;playing=false;cancelAnimationFrame(raf);previewSound?.stop();previewSound=null
 $('play').textContent='▶ ಪ್ಲೇ';$('sourceView').pause();$('movie').pause();$('listen').pause()
}
function update(){
 stop();const file=$('mode').value==='file'
 if(!file&&$('sound').value==='source')$('sound').value='fx'
 $('sourceLabel').hidden=!file;$('sourceView').hidden=!file;cvs.hidden=file;$('movie').hidden=true
 $('lipPanel').hidden=file
 $('lipSettings').hidden=file||$('sound').value!=='voice'
 $('sound').querySelector('[value="source"]').disabled=!file
 $('listen').hidden=!recorded||$('sound').value!=='voice'
 $('voiceLabel').hidden=$('sound').value!=='voice'
 $('play').disabled=recording||busy||file||!model;$('make').disabled=recording||busy||(file?!$('clip').files.length:!model)
 if(model&&!file){model.traverse(o=>{if(o.material&&['fff5e9','fffcf2'].includes(o.material.name))o.material.color.set($('fur').value)});paint(0);caption(3)}
 if(!busy)msg(file?'ಮೊದಲ 8 ಸೆಕೆಂಡು · 9:16 ಮಧ್ಯಭಾಗ':'3D ಪಿಹು · ಪ್ಲೇ ಅಥವಾ MP4 ಆಯ್ಕೆ ಮಾಡಿ')
}
$('mode').onchange=()=>{$('sound').value=$('mode').value==='file'?'source':'fx';update()}
for(const id of ['fur','sound','caption','speechStart'])$(id).onchange=update
$('clip').onchange=()=>{
 const f=$('clip').files[0];if(sourceURL)URL.revokeObjectURL(sourceURL)
 if(f){sourceURL=URL.createObjectURL(f);$('sourceView').src=sourceURL;add(f.name,'Videos',f)}
 update()
}
$('voice').onchange=()=>{recorded=null;$('speechStart').value='0';$('listen').hidden=true;const f=$('voice').files[0];if(f)add(f.name,f.type.startsWith('video/')?'Videos':'Audio',f);update()}
function ensureSound(){ac??=new AudioContext();return ac.resume()}
async function soundtrack(duration){
 const mode=$('sound').value
 if(mode==='off')return null
 const sampleRate=48000,buf=new AudioBuffer({length:Math.round(sampleRate*duration),sampleRate,numberOfChannels:1}),data=buf.getChannelData(0)
 if(mode==='fx'){
  for(let i=0;i<data.length;i++){
   const t=i/sampleRate
   for(const start of [.13,.39,2.68,6.38,6.67]){
    const d=t-start;if(d>=0&&d<.17)data[i]+=.07*Math.sin(Math.PI*d/.17)*Math.sin(6.283*d*(1650+2500*d))
   }
   for(const start of [1.46,1.52,1.62,1.76]){
    const d=t-start;if(d>=0&&d<.08)data[i]+=(Math.random()-.5)*.69*Math.exp(-45*d)
   }
  }
 }else{
  const file=mode==='voice'?(recorded||$('voice').files[0]):$('clip').files[0]
  if(!file||file.size>64000000)throw Error('ಧ್ವನಿ ಇರುವ 64 MB ಒಳಗಿನ ಆಡಿಯೋ ಅಥವಾ ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')
  let audio
  try{audio=await new OfflineAudioContext(1,1,sampleRate).decodeAudioData(await file.arrayBuffer())}catch{throw Error('ಧ್ವನಿ ಓದಲು ಆಗಲಿಲ್ಲ. MP3, WAV ಅಥವಾ ಮೌನ ಆಯ್ಕೆ ಮಾಡಿ.')}
  for(let j=0;j<audio.numberOfChannels;j++){
   const ch=audio.getChannelData(j)
   for(let i=0;i<Math.min(ch.length,data.length);i++)data[i]+=ch[i]/audio.numberOfChannels
  }
 }
 if(mode==='voice'||mode==='source')curve=analyse(data,sampleRate)
 return buf
}
$('play').onclick=async()=>{
 if(playing){stop();return}
 update();const id=++playId;playing=true;$('play').textContent='Ⅱ ವಿರಾಮ'
 try{
  await ensureSound();const decoded=await soundtrack(8);if(!playing||id!==playId)return;voice=decoded
  if(voice){previewSound=ac.createBufferSource();previewSound.buffer=voice;previewSound.connect(ac.destination);previewSound.start()}
  clock=ac.currentTime
  function tick(now){if(!playing)return;const t=Math.max(0,ac.currentTime-clock);if(t>=8){stop();return}paint(t,voice);caption(t);raf=requestAnimationFrame(tick)}
  raf=requestAnimationFrame(tick)
 }catch(e){stop();msg(e.message)}
}
$('abort').onclick=()=>{stopping=true}
$('make').onclick=async()=>{
 if(busy||recording)return
 stop();busy=true;stopping=false
 const controls=document.querySelectorAll('#controls input,#controls select,#make,#play,#mic,button[data-tab]')
 controls.forEach(b=>b.disabled=true);$('meter').value=0;$('meter').hidden=$('abort').hidden=false
 let input,out,done=false
 try{
  msg('MP4 ಬೆಂಬಲ ಪರಿಶೀಲನೆ…')
  if(!await canEncodeVideo('avc',{width:W,height:H,frameRate:24,bitrate:4000000}))throw Error('ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ H.264 ಎನ್‌ಕೋಡರ್ ಲಭ್ಯವಿಲ್ಲ. Chrome ಅಥವಾ Edge ಬಳಸಿ.')
  const file=$('mode').value==='file'
  let frames=192,sink
  if(file){
   input=new Input({formats:ALL_FORMATS,source:new BlobSource($('clip').files[0])})
   const track=await input.getPrimaryVideoTrack()
   if(!track||!await track.canDecode())throw Error('ವಿಡಿಯೋ ಓದಲು ಆಗಲಿಲ್ಲ.')
   frames=Math.min(192,Math.floor((await track.computeDuration())*24+.001))
   if(!(frames>0))throw Error('ವಿಡಿಯೋ ಅವಧಿ ಪರಿಶೀಲಿಸಿ.')
   sink=new CanvasSink(track,{width:W,height:H,fit:'cover',poolSize:2})
  }
  const sound=await soundtrack(frames/24)
  const codec=sound&&await canEncodeAudio('aac',{sampleRate:48000,numberOfChannels:1})?'aac':'opus'
  if(sound&&!await canEncodeAudio(codec,{sampleRate:48000,numberOfChannels:1}))throw Error('ಆಡಿಯೋ ಎನ್‌ಕೋಡರ್ ಲಭ್ಯವಿಲ್ಲ. ಬೇರೆ ಬ್ರೌಸರ್ ಬಳಸಿ.')
  out=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()})
  const src=new CanvasSource(cvs,{codec:'avc',bitrate:4000000})
  out.addVideoTrack(src,{frameRate:24})
  const audio=sound?new AudioBufferSource({codec,bitrate:112000}):null
  if(audio)out.addAudioTrack(audio)
  await out.start();$('meter').max=frames
  const audioDone=audio?audio.add(sound).then(()=>audio.close()):Promise.resolve()
  audioDone.catch(()=>{})
  for(let i=0;i<frames;i++){
   if(stopping)throw Error('ರದ್ದು ಮಾಡಲಾಗಿದೆ.')
   const t=i/24
   if(file){const p=await sink.getCanvas(t+.001);if(!p)throw Error('ವಿಡಿಯೋ ಫ್ರೇಮ್ ಲಭ್ಯವಿಲ್ಲ.');ctx.drawImage(p.canvas,0,0,W,H)}
   else paint(t,sound)
   caption(t);await src.add(t,1/24)
   $('meter').value=i+1
   if(i%4===0){msg('MP4 · '+(i+1)+' / '+frames);await new Promise(resolve=>setTimeout(resolve,0))}
  }
  src.close();await audioDone;await out.finalize();done=true
  const clip=new Blob([out.target.buffer],{type:'video/mp4'})
  const check=new Input({formats:ALL_FORMATS,source:new BlobSource(clip)})
  try{
   const vt=await check.getPrimaryVideoTrack(),at=await check.getPrimaryAudioTrack()
   if(!vt||vt.displayWidth!==W||vt.displayHeight!==H||Math.abs(await vt.computeDuration()-frames/24)>.15)throw Error('MP4 ಗಾತ್ರ ಅಥವಾ ಅವಧಿ ಪರಿಶೀಲನೆ ವಿಫಲ.')
   if(sound&&(!at||Math.abs(await at.computeDuration()-frames/24)>.2))throw Error('ಧ್ವನಿ ಟ್ರ್ಯಾಕ್ ಅಪೂರ್ಣವಾಗಿದೆ.')
  }finally{check.dispose()}
  renderedFile=new File([clip],'ZKMAP-Short.mp4',{type:'video/mp4'})
  $('shareClip').hidden=!navigator.canShare?.({files:[renderedFile]})
  const a=add('ZKMAP-'+Date.now()+'.mp4','Videos',clip)
  $('movie').src=a.url;$('movie').hidden=false;cvs.hidden=$('sourceView').hidden=true
  $('getMovie').href=a.url;$('getMovie').hidden=false;msg('MP4 ಸಿದ್ಧ · '+frames+' frames · '+(sound?codec.toUpperCase():'ಮೌನ'))
 }catch(e){msg(e.message||'ವಿಡಿಯೋ ರಚಿಸಲಾಗಿಲ್ಲ.');if(out&&!done)try{await out.cancel()}catch{}}
 finally{input?.dispose();busy=false;controls.forEach(b=>b.disabled=false);$('play').disabled=$('mode').value==='file'||!model;$('meter').hidden=$('abort').hidden=true}
}
async function init(){
 meadow()
 fetch('/Pihu.mp4').then(r=>r.ok?r.blob():null).then(b=>add('Pihu-Music.mp4','Videos',b)).catch(()=>{})
 add('Shot-list.txt','Documents',new Blob(['0–1 s · Lift carrot\n1–3 s · Bite and chew\n3–6 s · Wave and speak\n6–8 s · Smile'],{type:'text/plain'}))
 const response=await fetch('/Pihu.glb')
 if(!response.ok)throw Error()
 const blob=await response.blob()
 const a=add('Pihu.glb','3D Models',blob)
 await extract(blob,'Pihu')
 const gltf=await parse(blob)
 renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(W,H,false);cam.position.set(0,3.55,10);cam.lookAt(0,2.03,0);lights(scene)
 model=gltf.scene;scene.add(model);mixer=new T.AnimationMixer(model)
 for(const clip of gltf.animations)mixer.clipAction(clip).play()
 smile=model.getObjectByName('Smile')
 paint(0)
 const shot=name=>new Promise(resolve=>cvs.toBlob(b=>resolve(add(name,'Images',b))))
 a.cover=(await shot('Pihu-Colour.png')).url
 const mat=new T.MeshStandardMaterial({color:0xfff9ed})
 scene.overrideMaterial=mat;paint(0);await shot('Pihu-Clay.png');scene.overrideMaterial=null;mat.dispose()
 update()
}
init().catch(()=>{msg('3D ತೆರೆಯಲಿಲ್ಲ. WebGL ಪರಿಶೀಲಿಸಿ ಅಥವಾ ನಿಮ್ಮ ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')})

$('shareClip').onclick=async()=>{
 try{await navigator.share({files:[renderedFile]})}catch(e){if(e.name!=='AbortError')msg('ಹಂಚಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. MP4 ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.')}
}
for(const [key,unit] of [['delay',' ms'],['gain','%']])$(key).oninput=()=>{$(key+'Text').value=$(key).value+unit}
function lockMic(on){
 recording=on
 for(const b of document.querySelectorAll('button[data-tab]'))b.disabled=on
 for(const e of document.querySelectorAll('#controls input,#controls select,#make,#play'))e.disabled=on
 $('mic').textContent=on?'■ ನಿಲ್ಲಿಸಿ':'● ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ'
 if(!on)update()
}
$('mic').onclick=async()=>{
 if(recording){if(recorder?.state==='recording')recorder.stop();return}
 if(busy)return
 stop()
 let stream,timer
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error()
  lockMic(true);$('mic').disabled=true;$('recState').textContent='ಮೈಕ್ ಅನುಮತಿ ನೀಡಿ'
  stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false})
  if(document.hidden)throw Error()
  const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))
  const r=recorder=new MediaRecorder(stream,type?{mimeType:type}:{})
  const chunks=[]
  r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  r.onstop=()=>{
   clearInterval(timer);stream.getTracks().forEach(t=>t.stop());lockMic(false)
   if(!chunks.length){$('recState').textContent='ಧ್ವನಿ ಸಿಗಲಿಲ್ಲ';return}
   const ext=r.mimeType.includes('mp4')?'m4a':r.mimeType.includes('ogg')?'ogg':'webm'
   recorded=new File(chunks,'Pihu-Voice.'+ext,{type:r.mimeType})
   $('voice').value='';$('sound').value='voice';$('speechStart').value='0'
   listenURL=add(recorded.name,'Audio',recorded).url;$('listen').src=listenURL;$('listen').hidden=false
   $('recState').textContent='ಧ್ವನಿ ಸಿದ್ಧ';update()
  }
  r.start();$('mic').disabled=false;const start=performance.now()
  $('recState').textContent='0 / 8 s'
  timer=setInterval(()=>{const elapsed=performance.now()-start;$('recState').textContent=Math.min(8,elapsed/1000).toFixed(1)+' / 8 s';if(elapsed>=8000&&r.state==='recording')r.stop()},100)
 }catch{stream?.getTracks().forEach(t=>t.stop());$('mic').disabled=false;lockMic(false);$('recState').textContent='ಮೈಕ್ ಲಭ್ಯವಿಲ್ಲ. ಧ್ವನಿ ಫೈಲ್ ಆಯ್ಕೆ ಮಾಡಿ.'}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&recorder?.state==='recording')recorder.stop()})
async function inspect(){
 const video=await canEncodeVideo('avc',{width:W,height:H,frameRate:24,bitrate:4000000})
 const args={numberOfChannels:1,sampleRate:48000,bitrate:112000}
 const sound=await canEncodeAudio('aac',args)?'AAC':await canEncodeAudio('opus',args)?'Opus':''
 $('support').textContent=video?'720p H.264 · '+(sound||'ಧ್ವನಿ ಬೆಂಬಲ ಇಲ್ಲ'):'ಈ ಸಾಧನದಲ್ಲಿ H.264 ಲಭ್ಯವಿಲ್ಲ. ಮಾದರಿ MP4 ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
}
inspect().catch(()=>{$('support').textContent='ಬ್ರೌಸರ್ ಬೆಂಬಲ ಪರಿಶೀಲನೆ ಬಾಕಿ'})
