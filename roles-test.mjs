import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
class El extends EventTarget{
 constructor(){super();this.style={};this.options=[];this.classList={remove(){}};this.value='';this.hidden=true}
 add(x){this.options.push(x)}append(){}replaceChildren(){}click(){this.onclick?.()}
 getContext(){return null}
 pause(){this.paused=true}
 async play(){this.paused=false;this.dispatchEvent(new Event('play'))}
}
const els={},el=s=>els[s]??=new El()
const env={document:{body:el('body'),addEventListener(){},querySelector:el,createElement:()=>new El()},window:el('window'),location:{search:'?cast=1'},Option:class{},URL,requestAnimationFrame(){},cancelAnimationFrame(){},setTimeout(){},clearTimeout(){}}
const js=['rolelogic','main','tools','sphere','roles'].map(f=>readFileSync('cinema/'+f+'.js','utf8')).join('\n;')
runInNewContext(js,env)
const v=el('video'),who=el('#who'),only=el('#only')
assert.equal(who.options.length,20);assert(!el('#cast').hidden)
Object.assign(v,{duration:8,videoWidth:720,videoHeight:1280,readyState:4,currentTime:0,paused:true})
function upload(input,name,seconds){
 const e=el(input);e.files=[new File(['test'],name)];e.onchange({target:e});v.duration=seconds;v.onloadedmetadata()
}
upload('input[type=file]','base.mp4',8)
const base=v.src
function add(a,b){
 el('#fromsec').valueAsNumber=a;el('#tosec').valueAsNumber=b;el('#addScene').click()
}
function select(i){who.value=i;who.onchange({target:who});v.onloadedmetadata?.()}
add(1,2);add(4,6)
only.checked=true;only.onchange();assert.equal(v.currentTime,1)
v.currentTime=2;v.dispatchEvent(new Event('timeupdate'));assert.equal(v.currentTime,4)
v.currentTime=6;v.dispatchEvent(new Event('timeupdate'));assert(v.paused)
select(1);assert(!only.checked);assert.equal(v.src,base)
v.currentTime=4.25;upload('#povfile','pov.mp4',8);const pov=v.src
assert.notEqual(pov,base);assert.equal(v.currentTime,4.25)
select(0);assert.equal(v.src,base);assert.equal(v.currentTime,4.25)
select(1);assert.equal(v.src,pov);assert.equal(v.currentTime,4.25)
upload('#povfile','bad.mp4',11);assert.equal(v.src,pov)
console.log('20 roles, scene-only playback, POV synchronization and mismatch recovery passed in simulated player')
const tracker=runInNewContext(readFileSync('cinema/rolelogic.js','utf8')+';roleLogic')
const pattern=x=>{
 const p=new Uint8Array(160*90*4)
 for(let y=28;y<=52;y++)for(let j=x-12;j<=x+12;j++){
  const k=4*(y*160+j)
  p[k]=180+(y-28)*2;p[k+1]=80+5*(j-x);p[k+2]=j<x?80:185
 }
 return p
}
const tr=tracker.tracker(pattern(26),160,90,26,40,10)
assert(tr)
for(let i=1;i<=9;i++){
 const x=26+i*6
 const pt=tracker.advance(pattern(x),160,90,tr,30)
 assert(pt&&Math.abs(pt.x*160-x)<=2)
}
assert.equal(tracker.advance(new Uint8Array(160*90*4),160,90,tr,30),null)
const restored=tracker.advance(pattern(112),160,90,tr,30)
assert(restored&&Math.abs(restored.x*160-112)<=2)
assert.equal(tracker.tracker(new Uint8Array(160*90*4),160,90,40,40,10),null)
console.log('Selected patch follows motion, rejects blank frames and reacquires after a cut')
