
const studio=id('studio'),native=window.NativeVR
id('closeStudio').onclick=()=>studio.hidden=true
mode.onchange=()=>id('center').click()
if(!native){
 window.addEventListener('deviceorientation',e=>{
  if(!id('gyro').checked||e.alpha==null||e.beta==null||e.gamma==null)return
  const a=e.alpha*Math.PI/180,b=e.beta*Math.PI/180,h=e.gamma*Math.PI/180
  const x=-Math.cos(a)*Math.sin(h)-Math.sin(a)*Math.sin(b)*Math.cos(h)
  const y=-Math.sin(a)*Math.sin(h)+Math.cos(a)*Math.sin(b)*Math.cos(h)
  window.pose(Math.atan2(x,y),Math.asin(Math.max(-1,Math.min(1,-Math.cos(b)*Math.cos(h)))))
 })
 const gyro=id('gyro')
 if(window.DeviceOrientationEvent?.requestPermission){
  gyro.checked=false
  gyro.addEventListener('change',async()=>{
   if(!gyro.checked)return
   try{if(await DeviceOrientationEvent.requestPermission()==='granted')return}catch{}
   gyro.checked=false;set('gyro',false);note('ಸೆನ್ಸರ್ ಅನುಮತಿ ಸಿಗಲಿಲ್ಲ. ಬೆರಳಿನಿಂದ ತಿರುಗಿಸಿ.')
  })
 }
}
window.addEventListener('DOMContentLoaded',()=>{if(window.opener&&location.search==='?receive=1'){
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==window.opener||!(e.data?.file instanceof File)||![0,1,2,3,4,5,6,7,8,9].includes(e.data.index))return
  mode.selectedIndex=e.data.index;mode.onchange();load(0,e.data.file);if(e.data.scene)studio.hidden=false
 })
 window.opener.postMessage('vr-ready',location.origin)
}})
id('tools').onclick=()=>{id('cast').hidden=true;studio.hidden=!studio.hidden;panel.hidden=true}
function videoId(s){
let u=new URL(s.trim()),a=u.pathname.split('/')
if(!['www.youtube.com','youtube.com','m.youtube.com','youtu.be','music.youtube.com'].includes(u.hostname))throw Error()
let k=u.hostname==='youtu.be'?a[1]:['shorts','embed','live'].includes(a[1])?a[2]:u.searchParams.get('v')
if(!/^[\w-]{11}$/.test(k||''))throw Error();return k}
id('yt').onclick=()=>{try{let k=videoId(id('link').value);v.pause();if(native)native.youtube(k);else window.open('https://youtu.be/'+k,'_blank','noopener')}catch{note('YouTube ಲಿಂಕ್ ಪರಿಶೀಲಿಸಿ')}}
let chunks=[],busy=false,session
function begin(){chunks=[];if(native&&!native.begin())throw Error('Storage busy')}
async function write(b){
if(!native){chunks.push(b);return}
for(let i=0;i<b.size;i+=196608){
let arr=new Uint8Array(await b.slice(i,i+196608).arrayBuffer()),s=''
for(let j=0;j<arr.length;j+=8192)s+=String.fromCharCode(...arr.subarray(j,j+8192))
if(!native.append(btoa(s)))throw Error('Storage full')}}
function finish(ext){
if(native)native.finish(ext)
else if(ext){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks));a.download='ZKMAP.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}
async function depth(){
if(v.readyState<2||busy)return note('ವಿಡಿಯೋ ತೆರೆಯಿರಿ')
busy=true;v.pause();let opened=false
try{
id('ai').textContent='AI • ಕಾಯಿರಿ…'
let w=252,h=140,n=w*h,can=document.createElement('canvas');can.width=w;can.height=h
let ctx=can.getContext('2d');ctx.drawImage(v,0,0,w,h)
let rgb=ctx.getImageData(0,0,w,h).data,data=new Float32Array(n*3)
for(let i=0;i<n;i++)for(let j=0;j<3;j++)data[n*j+i]=(rgb[4*i+j]/255-[.485,.456,.406][j])/[.229,.224,.225][j]
ort.env.wasm.numThreads=1
if(!session)session=await ort.InferenceSession.create('model.onnx',{executionProviders:['wasm']})
let res=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,h,w])})
let d=res[session.outputNames[0]].data,lo=Math.min(...d),hi=Math.max(...d)
if(!(hi>lo)||d.length!==n)throw Error('No depth')
let rows=['ply','format ascii 1.0','comment Estimated single view, relative units','element vertex '+n,'property float x','property float y','property float z','property uchar red','property uchar green','property uchar blue','end_header']
for(let i=0;i<n;i++){
let z=1/(.3+(d[i]-lo)/(hi-lo))
rows.push([((i%w-w/2)/w*z).toFixed(5),((h/2-Math.floor(i/w))/w*v.videoHeight/v.videoWidth*z).toFixed(5),(-z).toFixed(5),rgb[4*i],rgb[4*i+1],rgb[4*i+2]].join(' '))}
begin();opened=true;await write(new Blob([rows.join('\n')+'\n']));finish('ply')
}catch(e){if(opened)finish('');console.error(String(e));note('AI 3D ವಿಫಲ • '+String(e).slice(0,80))}
finally{busy=false;id('ai').textContent='AI 3D • PLY ಉಳಿಸಿ'}}
id('ai').onclick=depth
id('exp').onclick=async()=>{
if(busy||!g||v.readyState<2)return note('ವಿಡಿಯೋ ತೆರೆಯಿರಿ')
let opened=false,old=dual,stream,rec,failed=false,chain=Promise.resolve(),bytes=0
function resetExport(){busy=false;dual=old;id('stop').hidden=true;document.body.classList.remove('clean');stream?.getTracks().forEach(x=>x.stop());v.onended=null;v.onpause=()=>id('play').textContent='▶';id('play').textContent='▶'}
try{
busy=true;v.pause();studio.hidden=panel.hidden=true;dual=true;id('grid').checked=false;document.body.classList.add('clean')
await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
stream=c.captureStream(24)
let audio=typeof v.captureStream==="function"?v.captureStream().getAudioTracks():[]
for(let t of audio)stream.addTrack(t)
let mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'].find(s=>MediaRecorder.isTypeSupported(s))
if(!mime)throw Error('Encoder unavailable')
rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5000000})
begin();opened=true
function stop(){if(rec.state!=='inactive')rec.stop();v.pause()}
rec.ondataavailable=e=>{bytes+=e.data.size;chain=chain.then(()=>write(e.data)).catch(()=>{failed=true;stop()})}
rec.onerror=()=>{failed=true;stop()}
rec.onstop=async()=>{await chain;resetExport();finish(failed||!bytes?'':mime.includes('mp4')?'mp4':'webm');if(failed||!bytes)note('Export ವಿಫಲ')}
v.onended=v.onpause=id('stop').onclick=stop;id('stop').hidden=false
rec.start(1000);await v.play();if(!audio.length)note('Audio track ಇಲ್ಲ')
}catch(e){if(rec?.state==='recording'){failed=true;rec.stop();return}if(opened)finish('');resetExport();note('Export ವಿಫಲ • '+e.message);console.error(e)}}
