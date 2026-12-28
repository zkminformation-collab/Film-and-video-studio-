(()=>{
'use strict'
const $=id=>document.getElementById(id),screen=$('screen'),ctx=screen.getContext('2d'),note=s=>$('note').textContent=s
const modes=[
 ['2D Anime Studio','OpenToonz','ಫ್ರೇಮ್‌ಗಳನ್ನು ಬಿಡಿಸಿ ಅಥವಾ PNG ಸೇರಿಸಿ. ಪ್ರತಿ + ಮೂಲಕ ಮುಂದಿನ ಚಿತ್ರಕ್ಕೆ ಬದಲಾವಣೆ ಮಾಡಿ.'],
 ['3D Animation Studio','Blender','3D / GLB ತೆರೆಯಿರಿ ಅಥವಾ ಸಂಪರ್ಕಿತ Windows ನಲ್ಲಿ Blender ತೆರೆಯಿರಿ. ಕೆಳಗಿನ ಫಲಕ 2D ಸ್ಟೋರಿಬೋರ್ಡ್‌ಗೆ.'],
 ['Drawing Studio','Krita','ಬಣ್ಣ ಮತ್ತು ಗೆರೆ ಆಯ್ಕೆ ಮಾಡಿ. ಬೆರಳು ಅಥವಾ ಮೌಸ್‌ನಿಂದ ಚಿತ್ರ ಬಿಡಿಸಿ.'],
 ['Motion Studio','Synfig','ಚಲನೆ ಆಯ್ಕೆ ಮಾಡಿ. ಪ್ರಿವ್ಯೂ ಒತ್ತಿ. ಚಲನೆ ಸಂಪೂರ್ಣ ಚಿತ್ರಕ್ಕೆ ಅನ್ವಯಿಸುತ್ತದೆ.'],
 ['Video Export','FFmpeg','ಫ್ರೇಮ್‌ಗಳನ್ನು ರೆಂಡರ್ ಮಾಡಿ ಅಥವಾ Video Export ವಿಭಾಗದಲ್ಲಿ ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.']]
let mode=0,tools=[],frames=[],pos=0,history=[],stroke=null,run=null,url='',video,dirty=false,loading=false,exporting=false
const name=()=>modes[mode][1]
function status(){
 $('open').textContent=name()+' ತೆರೆಯಿರಿ'
 $('open').hidden=mode===4
 $('open').disabled=!tools.includes(name())
 $('mp4').disabled=exporting||!tools.includes('FFmpeg')||!video
}
function choose(i){
 mode=i
 Array.from($('tabs').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
 $('heading').textContent=modes[i][0];$('help').textContent=modes[i][2]
 status()
}
modes.forEach(([label,app],i)=>{
 const b=document.createElement('button'),s=document.createElement('small')
 b.textContent=label;s.textContent=app;b.append(s);b.onclick=()=>{choose(i);if(i===4)$('output').scrollIntoView({block:'center'})}
 $('tabs').append(b)
})
function layer(src){
 const c=document.createElement('canvas');c.width=1280;c.height=720
 if(src)c.getContext('2d').drawImage(src,0,0)
 return c
}
function display(p){
 const playing=typeof p==='number',m=$('motion').value
 ctx.fillStyle='white';ctx.fillRect(0,0,1280,720)
 ctx.save()
 if(playing){
  ctx.translate(640+(m==='slide'?(p-.5)*480:0),360+(m==='rise'?(.5-p)*300:0))
  const k=m==='zoom'?.65+.35*p:m==='still'?1:.62
  ctx.scale(k,k);ctx.translate(-640,-360)
 }
 ctx.drawImage(frames[playing?Math.min(frames.length-1,Math.floor(frames.length*p)):pos],0,0)
 ctx.restore();$('counter').textContent=(pos+1)+' / '+frames.length
}
function edit(){dirty=true;history.push(layer(frames[pos]));if(history.length>6)history.shift()}
function select(n){pos=n;history=[];display()}
function add(copy){
 if(frames.length>=24)return note('ಗರಿಷ್ಠ 24 ಫ್ರೇಮ್‌ಗಳು.')
 frames.splice(pos+1,0,layer(copy?frames[pos]:null));dirty=true;select(pos+1)
}
$('duplicate').onclick=()=>add(true);$('blank').onclick=()=>add(false)
$('remove').onclick=()=>{if(frames.length>1){frames.splice(pos,1);dirty=true;select(Math.min(pos,frames.length-1))}else{edit();frames[0]=layer();display()}}
$('next').onclick=()=>select((pos+1)%frames.length)
$('prev').onclick=()=>select((pos+frames.length-1)%frames.length)
$('undo').onclick=()=>{if(history.length){frames[pos]=history.pop();dirty=true;display()}}
function point(e){const r=screen.getBoundingClientRect();return [(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height]}
function line(e){
 if(stroke?.id!==e.pointerId)return
 const g=frames[pos].getContext('2d'),pt=point(e)
 g.lineCap='round';g.strokeStyle=$('ink').value;g.lineWidth=+$('size').value
 g.beginPath();g.moveTo(...stroke.pt);g.lineTo(...pt);g.stroke();stroke.pt=pt;display()
}
screen.onpointerdown=e=>{
 if(run||loading||stroke||e.button!==0)return
 edit();screen.setPointerCapture(e.pointerId);const pt=point(e);pt[0]-=.01;stroke={id:e.pointerId,pt};line(e)
}
screen.onpointermove=line;screen.onlostpointercapture=()=>stroke=null
$('motion').onchange=$('seconds').onchange=()=>dirty=true
function lock(v){
 loading=v
 document.querySelectorAll('main>div input,main>div select,main>div button:not(#mp4)').forEach(b=>b.disabled=v)
 $('stop').disabled=!run
}
$('pic').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 lock(true)
 try{
  const img=await createImageBitmap(f),k=Math.min(1280/img.width,720/img.height)
  edit();frames[pos].getContext('2d').drawImage(img,(1280-img.width*k)/2,(720-img.height*k)/2,img.width*k,img.height*k)
  img.close();display()
 }catch{note('ಚಿತ್ರ ತೆರೆಯಲು ಆಗಲಿಲ್ಲ.')}finally{e.target.value='';lock(false)}
}
const png=c=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no()))
$('png').onclick=async()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(await png(frames[pos]));a.download='Frame-'+(pos+1)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const db=new Promise((ok,no)=>{
 const r=indexedDB.open('zkmap-animation-1',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('projects')
 r.onsuccess=()=>ok(r.result);r.onerror=no
})
async function query(fn,write=false){
 const d=await db
 return new Promise((ok,no)=>{
  const t=d.transaction('projects',write?'readwrite':'readonly'),r=fn(t.objectStore('projects'))
  t.oncomplete=()=>ok(r.result);t.onabort=no
 })
}
let current=''
async function list(){
 const keys=await query(x=>x.getAllKeys())
 $('projects').replaceChildren(new Option('ಹೊಸ ಪ್ರಾಜೆಕ್ಟ್',''),...keys.map(k=>new Option(k,k)))
 $('projects').value=current
}
$('save').onclick=async()=>{
 const title=$('title').value.trim()
 if(!title)return note('ಪ್ರಾಜೆಕ್ಟ್ ಹೆಸರು ನೀಡಿ.')
 lock(true)
 try{
  const item={images:await Promise.all(frames.map(png)),motion:$('motion').value,seconds:$('seconds').value}
  await query(x=>title===current?x.put(item,title):x.add(item,title),true)
  dirty=false;current=title;await list();note('ಪ್ರಾಜೆಕ್ಟ್ ಉಳಿಸಲಾಗಿದೆ.')
 }catch{note('ಉಳಿಸಲು ಆಗಲಿಲ್ಲ. ಬೇರೆ ಹೆಸರು ಅಥವಾ ಖಾಲಿ ಜಾಗ ಪರಿಶೀಲಿಸಿ.')}finally{lock(false)}
}
$('projects').onchange=async e=>{
 const key=e.target.value
 if(dirty&&!confirm('ಉಳಿಸದ ಬದಲಾವಣೆಗಳು ಕಳೆದುಹೋಗುತ್ತವೆ. ಮುಂದುವರಿಸಬೇಕೇ?')){e.target.value=current;return}
 lock(true)
 try{
  const data=key?await query(x=>x.get(key)):null
  if(key&&!data)throw Error()
  frames=data?await Promise.all(data.images.map(async b=>{const im=await createImageBitmap(b),c=layer(im);im.close();return c})):[layer()]
  $('motion').value=data?.motion||'still';$('seconds').value=data?.seconds||'5'
  current=key;$('title').value=key;dirty=false;select(0);clearVideo();note('')
 }catch{e.target.value=current;note('ಪ್ರಾಜೆಕ್ಟ್ ತೆರೆಯಲು ಆಗಲಿಲ್ಲ.')}finally{lock(false)}
}
function clearVideo(){
 $('player').pause();$('player').removeAttribute('src');$('player').hidden=$('download').hidden=true
 if(url)URL.revokeObjectURL(url);url='';video=null;status()
}
function show(b){
 clearVideo();video=b;url=URL.createObjectURL(b)
 $('player').src=$('download').href=url
 const ext=b.type.includes('mp4')?'mp4':'webm'
 $('download').download='ZKMAP-Animation.'+ext;$('download').textContent='↓ Download '+ext.toUpperCase()
 $('player').hidden=$('download').hidden=false;status();$('output').scrollIntoView({block:'center'})
}
$('clip').onchange=e=>{const f=e.target.files[0];if(f)show(f);e.target.value=''}
$('stop').onclick=()=>{if(run)run.cancel=true}
async function play(save){
 let stream,rec,parts=[],done
 run={};lock(true)
 try{
  display(0)
  if(save){
   stream=screen.captureStream(30)
   const mimeType=['video/webm;codecs=vp8','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
   if(!mimeType)throw Error()
   rec=new MediaRecorder(stream,{mimeType})
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   done=new Promise(ok=>{rec.onstop=()=>ok(true);rec.onerror=()=>ok(false)});rec.start()
  }
  const start=performance.now(),ms=+$('seconds').value*1000
  note(save?'ರೆಂಡರ್ ನಡೆಯುತ್ತಿದೆ. ಪುಟ ತೆರೆದಿಡಿ.':'ಪ್ರಿವ್ಯೂ ನಡೆಯುತ್ತಿದೆ.')
  while(!run.cancel){
   const p=Math.min(1,(performance.now()-start)/ms);display(p)
   if(p===1)break
   await new Promise(requestAnimationFrame)
  }
  if(rec){if(rec.state!=='inactive')rec.stop();if(!await done||!parts.length)throw Error()
   if(!run.cancel)show(new Blob(parts,{type:rec.mimeType}))
  }
  note(run.cancel?'ನಿಲ್ಲಿಸಲಾಗಿದೆ.':save?'ವಿಡಿಯೋ ಸಿದ್ಧವಾಗಿದೆ.':'ಪ್ರಿವ್ಯೂ ಮುಗಿದಿದೆ.')
 }catch{note('ರೆಂಡರ್ ವಿಫಲವಾಗಿದೆ. ಇತ್ತೀಚಿನ Chrome ಬಳಸಿ.')}
 finally{stream?.getTracks().forEach(t=>t.stop());run=null;lock(false);display()}
}
$('preview').onclick=()=>play(false);$('render').onclick=()=>play(true)
async function call(cmd,body){
 const key=$('key').value.trim()
 if(!key)throw Error('Worker ಕೋಡ್ ನೀಡಿ.')
 const r=await fetch('http://127.0.0.1:48751/'+cmd,{method:'POST',headers:{'X-Studio':key},body,credentials:'omit',redirect:'error',signal:AbortSignal.timeout(cmd==='FFmpeg'?190000:12000)})
 if(cmd==='diagnose'&&r.status===404)return null
 if(!r.ok)throw Error(r.status===403?'ಕೋಡ್ ಪರಿಶೀಲಿಸಿ.':'Worker ದೋಷ '+r.status)
 return r
}
let checkId=0
function reset(){
 checkId++;tools=[];status();$('state').textContent='ಸಂಪರ್ಕ ಇಲ್ಲ'
 $('report').replaceChildren();$('unpair').hidden=true
}
function fail(e){
 reset()
 $('state').textContent=e.name==='TimeoutError'?'Worker ಉತ್ತರಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.':e instanceof TypeError?'Worker ಕಿಟಕಿ ತೆರೆದಿದೆಯೇ ಮತ್ತು ಬ್ರೌಸರ್‌ಗೆ ಸ್ಥಳೀಯ ಸಂಪರ್ಕ ಅನುಮತಿ ಇದೆಯೇ ಪರಿಶೀಲಿಸಿ.':e.message
}
$('key').oninput=reset
$('unpair').onclick=()=>{$('key').value='';reset();$('state').textContent='ಕೋಡ್ ತೆಗೆದುಹಾಕಲಾಗಿದೆ. Worker ನಿಲ್ಲಿಸಲು ಅದರ ಕಿಟಕಿ ಮುಚ್ಚಿ.'}
async function check(){
 reset()
 const id=checkId
 $('state').textContent='ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…'
 try{
  const res=await call('diagnose')
  if(id!==checkId)return
  const result=res?await res.json():{apps:await(await call('status')).json()}
  if(id!==checkId)return
  const found=result.apps
  if(!Array.isArray(found))throw Error('Worker ಆವೃತ್ತಿ ಪರಿಶೀಲಿಸಿ.')
  tools=modes.map(m=>m[1]).filter(app=>found.includes(app)&&(app!=='FFmpeg'||result.encoder!==false))
  status();$('unpair').hidden=false
  $('state').textContent='ಸಂಪರ್ಕವಾಗಿದೆ • '+(res?(result.windows?'Windows':'ಇತರೆ ವ್ಯವಸ್ಥೆ'):'ಹಳೆಯ Worker • ಸಂಪೂರ್ಣ ಪರೀಕ್ಷೆಗೆ ಹೊಸ Worker ಬಳಸಿ')
  for(const [,app] of modes){
   const line=document.createElement('div')
   line.textContent=app+' — '+(!found.includes(app)?'ಪತ್ತೆಯಾಗಿಲ್ಲ':app==='FFmpeg'&&result.encoder===false?'H.264 / AAC ಪರಿಶೀಲನೆ ವಿಫಲ':app==='FFmpeg'&&result.encoder?'H.264 / AAC ಲಭ್ಯ':'ಪತ್ತೆಯಾಗಿದೆ')
   $('report').append(line)
  }
  if(found.length<5){
   const tip=document.createElement('small')
   tip.textContent='ಪತ್ತೆಯಾಗದ ಆ್ಯಪ್ ಸ್ಥಾಪನೆಯಾಗಿದೆಯೇ ನೋಡಿ. ಅದರ .exe ಫೋಲ್ಡರ್ PATH ನಲ್ಲಿ ಇದ್ದರೆ Worker ಮರುಪ್ರಾರಂಭಿಸಿ.'
   $('report').append(tip)
  }
 }catch(e){if(id===checkId)fail(e)}
}
$('checkWorker').onclick=check
$('open').onclick=async()=>{const app=name();try{await call(app);$('state').textContent=app+' ತೆರೆಯಲು ವಿನಂತಿಸಲಾಗಿದೆ.'}catch(e){fail(e)}}
$('mp4').onclick=async()=>{
 const src=video
 if(!src||src.size>67108864||!Number.isFinite($('player').duration)||$('player').duration>30)return note('30 ಸೆಕೆಂಡ್ ಮತ್ತು 64 MiB ಒಳಗಿನ ವಿಡಿಯೋ ಬಳಸಿ.')
 exporting=true;status();note('MP4 ತಯಾರಾಗುತ್ತಿದೆ…')
 try{const b=await(await call('FFmpeg',src)).blob();if(video===src){show(b);note('MP4 ಸಿದ್ಧವಾಗಿದೆ.')}}
 catch(e){fail(e);note('MP4 ತಯಾರಾಗಲಿಲ್ಲ.')}finally{exporting=false;status()}
}
frames=[layer()];choose(0);display();list().catch(()=>note('ಸ್ಥಳೀಯ ಸಂಗ್ರಹಣೆ ಲಭ್ಯವಿಲ್ಲ.'))
})()
