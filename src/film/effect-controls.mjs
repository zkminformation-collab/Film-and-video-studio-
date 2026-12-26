import {visuals,sounds,layer,bus,rate,W,H,inferFX} from './effects.mjs'
export function effectControls(selection,apply){
 const el=id=>document.getElementById(id)
 const names={fire:'ಬೆಂಕಿ',smoke:'ಹೊಗೆ',blast:'ಸ್ಫೋಟ',lightning:'ಮಿಂಚು',arrows:'ಬಾಣಗಳು',rain:'ಮಳೆ',dust:'ಧೂಳು',thunder:'ಗುಡುಗು',hooves:'ಕುದುರೆಯ ಓಟ',battle:'ಆಯುಧಗಳ ಘರ್ಷಣೆ',wind:'ಗಾಳಿ',river:'ನದಿ'}
 const level=el('fxLevel'),note=el('fxNote'),canvas=el('fxView'),ctx=canvas.getContext('2d')
 const controls={}
 for(const [group,title,values] of [['visual','VFX',visuals],['sound','SFX',sounds]]){
  const box=document.createElement('fieldset'),label=document.createElement('legend')
  label.textContent=title;box.append(label);box.style.border='1px solid #526578'
  controls[group]=new Map()
  for(const value of values){
   const input=document.createElement('input'),tag=document.createElement('label')
   input.type='checkbox';input.value=value;input.id=group+'-'+value
   tag.style.cssText='display:inline-block;padding:5px 9px 5px 0'
   tag.append(input,' '+names[value]);box.append(tag);controls[group].set(value,input)
  }
  el('fxChoices').append(box)
 }
 let source,raf,context
 function stop(){
  cancelAnimationFrame(raf);source?.stop();source=null
  ctx.clearRect(0,0,W,H)
 }
 function read(){
  const checked=key=>[...controls[key]].filter(([,input])=>input.checked).map(([name])=>name)
  return {visual:checked('visual'),sound:checked('sound'),level:+level.value}
 }
 function sync(){
  stop()
  const rows=selection(),first=rows[0],fx=first?.effects
  for(const group in controls)for(const [key,input] of controls[group])input.checked=!!fx?.[group].includes(key)
  level.value=fx?.level??50;level.oninput()
  canvas.style.backgroundImage=first?.still?'url("'+first.still.url+'")':''
  canvas.style.backgroundSize='cover'
  note.textContent=first?first.id+' • '+rows.filter(r=>r.effects).length+' / '+rows.length+' ದೃಶ್ಯಗಳಿಗೆ ಪರಿಣಾಮಗಳಿವೆ':'ದೃಶ್ಯಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.'
 }
 level.oninput=()=>{el('fxPercent').textContent=level.value+'%'}
 for(const button of ['fxAuto','fxSet','fxRemove'])el(button).onclick=()=>{
  const rows=selection()
  if(!rows.length){note.textContent='ದೃಶ್ಯಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.';return}
  const chosen=read()
  for(const r of rows){
   const fx=button==='fxAuto'?inferFX(r,chosen.level):chosen
   apply(r,button==='fxRemove'||!(fx.visual.length||fx.sound.length)?null:fx)
  }
  sync()
 }
 el('fxStop').onclick=stop
 el('fxPlay').onclick=async()=>{
  stop()
  const fx=read()
  if(!fx.visual.length&&!fx.sound.length){note.textContent='ಪರಿಣಾಮಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.';return}
  if(fx.sound.length){
   try{
    context??=new AudioContext()
    await context.resume()
    const values=bus(fx),buffer=context.createBuffer(1,values.length,rate)
    buffer.copyToChannel(Float32Array.from(values,x=>x/32768),0)
    source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);source.start()
   }catch{note.textContent='ಆಡಿಯೋ ಲಭ್ಯವಿಲ್ಲ.'}
  }
  const start=performance.now()
  let last=-1
  function tick(now){
   const n=Math.floor((now-start)*.024)
   if(n>=120){stop();return}
   if(n!==last){ctx.putImageData(new ImageData(layer(fx,n/24),W,H),0,0);last=n}
   raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
 }
 window.addEventListener('pagehide',stop)
 sync()
 return sync
}
