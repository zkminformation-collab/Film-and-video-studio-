import {installMouth} from './mouth.mjs'
import {portrait} from './portrait.mjs'
import {cpuRenderer} from './cpuRenderer.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {createBody} from './body.mjs'

const ui=id=>document.getElementById(id)
const message=ui('motionStatus')
function init(){
 const canvas=ui('stage')
 const context=canvas.getContext('webgl2',{antialias:true,alpha:false})
 const renderer=context?new T.WebGLRenderer({canvas,context,antialias:true}):cpuRenderer(canvas)
 const engine=context?'WebGL 2':'CPU 3D'
 ui('engine29').textContent=engine+' • '+(context?'ವೇಗವರ್ಧಿತ ವೀಕ್ಷಣೆ':'ಸರಳ ಬೆಳಕು • ಹಗುರವಾದ GLB ಬಳಸಿ')
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.outputColorSpace=T.SRGBColorSpace
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.02,80)
 scene.background=new T.Color(0x101b2e)
 scene.fog=new T.Fog(0x101b2e,4,10)
 camera.position.set(1.7,1.43,3.25)
 const controls=new OrbitControls(camera,canvas)
 controls.target.set(0,.92,0);controls.enablePan=false;controls.minDistance=1.1;controls.maxDistance=7;controls.maxPolarAngle=1.55
 controls.update()
 scene.add(new T.HemisphereLight(0xe4f5ff,0x85745e,1.7))
 for(const [x,z,color] of [[3,4,0xffebc9],[-3,-3,0x83d5ff]]){
  const key=new T.DirectionalLight(color,2.4);key.position.set(x,4,z);scene.add(key)
 }
 const grid=new T.GridHelper(10,40,0x397574,0x253f53);scene.add(grid)
 const body=createBody();scene.add(body.root)
 const assets=new Map()
 let target,playing=true,t=0,previous=0,visible=true
 function resize(){
  if(take)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 // Drive the existing Three.js scene on the audio clock for a local take.
 let take=false,faces=[],jaw=null
 function mapFace(){
  faces=[];jaw=null
  if(!target)return
  target.group.traverse(obj=>{
   if(!jaw&&obj.isBone&&/^(?:mixamorig|ccbase|j)b?jaw(?:bone)?$|^(?:jaw|lowerjaw|mandible|jbipcjaw)$/i.test(obj.name.replace(/[^a-z0-9]/gi,'')))jaw={bone:obj,x:obj.rotation.x}
   if(!obj.morphTargetDictionary||!obj.morphTargetInfluences)return
   const dict=Object.fromEntries(Object.entries(obj.morphTargetDictionary).map(([k,v])=>[k.toLowerCase().replace(/[^a-z0-9]/g,''),v]))
   for(const [from,to] of Object.entries({aa:'aa',ih:'ih',ou:'ou',ee:'e',oh:'oh'})){
    for(const prefix of ['vrm','fclmth',''])if(dict[prefix+from]!==undefined)dict['viseme'+to]??=dict[prefix+from]
   }
   const fields=['jawopen','mouthopen','mouthpucker','mouthfunnel','mouthsmileleft','mouthsmileright','mouthclose','visemeaa','visemeih','visemee','visemeoh','visemeou','visemepp','visemeff','visemess','visemedd'].filter(k=>dict[k]!==undefined)
   if(fields.length)faces.push({weights:obj.morphTargetInfluences,dict,fields,rest:fields.map(k=>obj.morphTargetInfluences[dict[k]])})
  })
 }
 function speak([amount=0,spread=0,key='C'] = []){
  body.speak(amount,spread)
  if(jaw&&!faces.some(f=>f.fields.some(k=>/^(jawopen|mouthopen|visemeaa)$/.test(k))))jaw.bone.rotation.x=jaw.x+amount*.24
  const viseme=({A:'aa',I:'ih',E:'e',O:'oh',U:'ou',PP:'pp',FF:'ff',SS:'ss',DD:'dd'})[key]
  for(const {weights,dict,fields} of faces){
   const mapped=viseme&&dict['viseme'+viseme]!==undefined
   for(const name of fields){
    let value=0
    if(mapped)value=name==='viseme'+viseme?(key==='PP'?1:Math.min(1,.22+amount)):0
    else if(name==='jawopen'||(name==='mouthopen'&&dict.jawopen===undefined))value=amount*.85
    else if(name==='mouthclose')value=key==='PP'?1:0
    else if(name==='mouthpucker'||name==='mouthfunnel')value=Math.max(0,-spread)*amount
    else if(name.startsWith('mouthsmile'))value=Math.max(0,spread)*amount*.45
    weights[dict[name]]=value
   }
  }
 }
 window.studioTake={
  begin(){
   mapFace();take=true;renderer.setPixelRatio(1);renderer.setSize(1280,720,false);camera.aspect=16/9;camera.updateProjectionMatrix()
   return engine+' • '+(target?('GLB • '+(target.clips.length?'ಚಲನೆ ಲಭ್ಯ':'ದೇಹದ ಕ್ಲಿಪ್ ಇಲ್ಲ')+' • '+(faces.length||jaw?'ಮುಖದ ನಿಯಂತ್ರಣ ಲಭ್ಯ':'ತುಟಿ ನಿಯಂತ್ರಣ ಇಲ್ಲ')):'3D ಅಭ್ಯಾಸ ಮಾದರಿ • ದೇಹ ಮತ್ತು ಬಾಯಿ ಚಲನೆ')
  },
  frame(seconds,cue){
   const {motion}=window.filmMotion.get(),time=seconds*motion.speed
   if(target){target.group.rotation.y=motion.turn*Math.PI/180;target.mixer.setTime(time)}
   else{body.root.rotation.y=motion.turn*Math.PI/180;body.pose(motion.action,time)}
   speak(cue);expression(seconds);target?.mouth?.();renderer.render(scene,camera);return canvas
  },
  end(){
   if(jaw)jaw.bone.rotation.x=jaw.x
   take=false;body.speak(0,0)
   for(const {weights,dict,fields,rest} of faces)fields.forEach((k,i)=>weights[dict[k]]=rest[i])
   if(target?.expressive)expression()
   target?.mouth?.()
   renderer.setPixelRatio(Math.min(2,devicePixelRatio));resize()
  }
 }
 new ResizeObserver(resize).observe(canvas);resize()
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting}).observe(canvas)
 function expression(seconds=0){
  if(!target?.expressive)return
  const selected=ui('mood31').value
  const mood=selected==='cycle'?['rest','smile','wonder','focus','rest'][Math.floor(seconds%5)]||'rest':selected
  for(const {weights,dict} of faces){
   for(const k of ['mouthsmileleft','mouthsmileright','browinnerup','browdownleft','browdownright']){
    if(dict[k]===undefined)continue
    const match=k.startsWith('mouth')?'smile':k==='browinnerup'?'wonder':'focus'
    const w=mood===match?.74:0
    weights[dict[k]]=take&&match==='smile'?Math.max(weights[dict[k]],w):w
   }
  }
 }
 ui('mood31').onchange=()=>expression(t)
 function display(){
  const {name,motion}=window.filmMotion.get()
  if(target)scene.remove(target.group)
  target=assets.get(name)
  body.root.visible=!target
  ui('expression31').hidden=true
  ui('clips').replaceChildren()
  ui('clips').hidden=!target?.clips.length
  ui('dropGLB').hidden=!target
  if(target){
   scene.add(target.group)
   target.clips.forEach((c,i)=>ui('clips').add(new Option(c.name||'Clip '+(i+1),i)))
   const id=target.clips.findIndex(c=>c.name===motion.clip)
   target.mixer.stopAllAction()
   if(id>=0){ui('clips').value=id;target.mixer.clipAction(target.clips[id]).play()}
   mapFace()
   target.expressive=faces.some(f=>f.dict.browinnerup!==undefined&&f.dict.browdownleft!==undefined&&f.dict.mouthsmileleft!==undefined)
   ui('expression31').hidden=!target.expressive
   expression()
   message.textContent='GLB • '+(target.clips.length?target.clips.length+' ಚಲನಾ ಕ್ಲಿಪ್':'ಸ್ಥಿರ ಮಾದರಿ')+' • '+(faces.some(f=>f.fields.some(k=>k.startsWith('viseme')))?'ಸ್ವರಕ್ಕೆ ತುಟಿ ಚಲನೆ':jaw||faces.some(f=>f.fields.some(k=>['jawopen','mouthopen'].includes(k)))?'ದವಡೆ ಚಲನೆ':'ಬಾಯಿ ತೆರೆಯುವ ನಿಯಂತ್ರಣ ಇಲ್ಲ')
  }else message.textContent='3D ಅಭ್ಯಾಸ ಮಾದರಿ • ತಿರುಗಿಸಲು ಎಳೆಯಿರಿ'
  t=0
 }
 function release(asset){
  if(!asset)return
  asset.mixer.stopAllAction()
  asset.group.traverse(obj=>{
   obj.geometry?.dispose()
   for(const m of [obj.material].flat().filter(Boolean)){
    for(const tex of Object.values(m))if(tex?.isTexture)tex.dispose()
    m.dispose()
   }
  })
 }
 ui('clips').onchange=()=>{
  window.filmMotion.attach(target.file,target.clips[+ui('clips').value].name);display()
 }
 ui('dropGLB').onclick=()=>{
  const {name}=window.filmMotion.get()
  release(target);assets.delete(name);window.filmMotion.attach('','');display()
 }
 ui('glb').onchange=async()=>{
  const input=ui('glb'),file=input.files[0],{name}=window.filmMotion.get()
  if(!file)return
  input.disabled=true
  try{
   if(file.size>30*1024*1024||!file.name.toLowerCase().endsWith('.glb'))throw Error()
   const buffer=await file.arrayBuffer(),header=new DataView(buffer)
   if(header.getUint32(0,true)!==0x46546c67||header.getUint32(16,true)!==0x4e4f534a)throw Error()
   const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,header.getUint32(12,true))))
   if([...(data.images||[]),...(data.buffers||[])].some(v=>v.uri!==undefined))throw Error()
   const manager=new T.LoadingManager()
   manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error();return url})
   const upgraded=portrait(buffer,data)
   const gltf=await new GLTFLoader(manager).parseAsync(upgraded||buffer,'')
   const group=new T.Group(),box=new T.Box3().setFromObject(gltf.scene),size=box.getSize(new T.Vector3())
   const center=box.getCenter(new T.Vector3())
   if(!(size.y>0&&Number.isFinite(size.y))||window.filmMotion.get().name!==name)throw Error()
   group.add(gltf.scene);group.scale.setScalar(1.8/size.y)
   group.position.set(-center.x,-box.min.y,-center.z).multiplyScalar(group.scale.x)
   const clips=gltf.animations
   clips.forEach((clip,i)=>{clip.name=(i+1)+' '+(clip.name||'Motion')})
   release(assets.get(name))
   assets.set(name,{mouth:installMouth(T,gltf.scene,data),file:file.name,group,clips,mixer:new T.AnimationMixer(gltf.scene)})
   window.filmMotion.attach(file.name,clips[0]?.name||'');display()
  }catch{message.textContent='30 MB ಒಳಗಿನ ಸ್ವತಂತ್ರ GLB ಆಯ್ಕೆ ಮಾಡಿ. ಹೊರಗಿನ ಫೈಲ್‌ಗಳಿಗೆ ಅನುಮತಿ ಇಲ್ಲ.'}
  finally{input.value='';input.disabled=false}
 }
 ui('pauseBody').onclick=()=>{playing=!playing;ui('pauseBody').textContent=playing?'ವಿರಾಮ':'ಚಾಲನೆ'}
 function frameBody(close){
   if(take)return
   const {height}=window.filmMotion.get()
   const k=target?1:height>=100&&height<=230?height/180:1
   controls.minDistance=close?.42:1.1
   controls.target.set(0,(close?1.56:.92)*k,0)
   camera.position.set(close?.04*k:1.7*k,(close?1.56:1.43)*k,(close?.95:3.25)*k)
   controls.update()
 }
 ui('face29').onclick=()=>frameBody(true)
 ui('resetBody').onclick=()=>frameBody(false)
 window.addEventListener('film-person',display);display()
 function animate(now){
  const dt=Math.min(.05,(now-previous)/1000);previous=now
  if(take||!visible||document.hidden)return
  const {motion,height}=window.filmMotion.get()
  if(playing)t+=dt*motion.speed
  if(target){
   target.group.rotation.y=motion.turn*Math.PI/180
   target.mixer.setTime(t);expression(t)
  }else{
   const scale=height>=100&&height<=230?height/180:1
   body.root.scale.setScalar(scale);body.root.rotation.y=motion.turn*Math.PI/180
   body.pose(motion.action,t)
  }
  renderer.render(scene,camera)
 }
 renderer.setAnimationLoop(animate)
}
try{init()}catch{message.textContent='3D ವೀಕ್ಷಣೆ ಆರಂಭವಾಗಲಿಲ್ಲ. ಪುಟವನ್ನು ಮರುಲೋಡ್ ಮಾಡಿ.'}
