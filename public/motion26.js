(()=>{
 const $=k=>document.getElementById(k+'25'),canvas=$('screen'),ctx=canvas.getContext('2d'),msg=s=>$('msg').textContent=s;
 let media,url,out,busy=false,rigs=[],frame,serial=0,base=document.createElement('canvas');
 const clear=()=>{if(out)URL.revokeObjectURL(out);out=null;$('result').pause();$('result').hidden=true;$('result').removeAttribute('src');$('get').hidden=true};
 function controls(){for(const k of ['file','cam','dust','body','sound','track','demo'])$(k).disabled=busy;$('play').disabled=busy||!media;$('save').disabled=busy||!media||!window.MediaRecorder||!canvas.captureStream}
 async function findPoses(){
  if(!frame){
   frame=document.createElement('iframe');frame.hidden=true;frame.sandbox='allow-scripts';frame.src='/pose26.html?v=2';
   await new Promise(ok=>{frame.onload=ok;document.body.append(frame)});
  }
  const bitmap=await createImageBitmap(base),id=++serial;
  return new Promise(resolve=>{
   const done=value=>{clearTimeout(timer);removeEventListener('message',receive);resolve(value)};
   function receive(e){if(e.source===frame.contentWindow&&e.data?.id===id)done(e.data.poses)}
   const timer=setTimeout(()=>done(null),35000);
   addEventListener('message',receive);frame.contentWindow.postMessage({bitmap,id},'*',[bitmap])
  })
 }
 function makeRig(points){
  const pt=i=>[points[i].x*base.width,points[i].y*base.height],a=pt(11),b=pt(12),cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
  let size=Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.abs(cy-pt(0)[1])*1.18,25);
  if(!Number.isFinite(size+cx+cy)||size>base.width*1.4)return null;
  return {cx,cy,size,points,pt}
 }
 // Feather each articulated joint patch so the rest of the scene stays fixed.
 const layer=document.createElement('canvas'),brush=layer.getContext('2d');
 function rotatePatch(dest,x,y,r,pivotX,pivotY,angle,dy){
  const side=Math.ceil(r*2);if(side<3||side>3000)return;
  if(layer.width!==side){layer.width=side;layer.height=side}
  brush.clearRect(0,0,side,side);brush.save();brush.translate(pivotX-x+r,pivotY-y+r+dy);brush.rotate(angle);brush.drawImage(base,-pivotX,-pivotY);brush.restore();
  const g=brush.createRadialGradient(r,r,r*.4,r,r,r);g.addColorStop(0,'#fff');g.addColorStop(1,'transparent');
  brush.globalCompositeOperation='destination-in';brush.fillStyle=g;brush.fillRect(0,0,side,side);brush.globalCompositeOperation='source-over';
  dest.drawImage(layer,x-r,y-r)
 }
 function draw(p){
 const image=media.play?media:base,w=image.videoWidth||image.width,h=image.videoHeight||image.height,v=$('cam').value,t=p*p*(3-2*p);
 const scale=Math.min(1280/w,720/h)*(1+.18*(v==='out'?1-t:v==='in'?t:v==='pan'?1:0));
 let W=w*scale,H=h*scale;
 ctx.fillStyle='#080e16';ctx.fillRect(0,0,1280,720);ctx.save();ctx.translate(v==='pan'&&W>1280?(1280-W)*t:(1280-W)/2,(720-H)/2);ctx.scale(scale,scale);ctx.drawImage(image,0,0,w,h);
 if(!media.play&&$('body').value!=='off')rigs.forEach(({cx,cy,size:s,pt,points},i)=>{
  let f=p*Math.PI*4+i*.8,breath=-s*.016*(1-Math.cos(f)),wave=Math.sin(f)*($('body').value==='active'?1.6:1);
  rotatePatch(ctx,cx,cy,s*.98,cx,cy+s*.64,wave*.024,breath);
  const [x,y]=pt(0);rotatePatch(ctx,x,y,s*.58,cx,cy,wave*.055,breath);
  for(let k of [13,14]){
   if(points[k].visibility<.55||points[k+2].visibility<.5)continue;
   const [a,b]=pt(k),[c,d]=pt(k+2);
   rotatePatch(ctx,(a+c)/2,(b+d)/2,Math.min(.8*s,.5*Math.hypot(c-a,d-b)+.26*s),a,b,(k===13?1:-1)*.105*wave,breath*.4)
  }
 });
 ctx.restore();
 if($('dust').checked)for(let i=0;i<92;i++){
 const a=(i*.618+p*(.6+i%4*.13))%1,x=((i*257+p*640)%1550)-135,y=755-a*(105+i%9*24),r=i%4?2+i%3:115;
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,203,134,'+Math.sin(a*Math.PI)*(r>10?.21:.78)+')');g.addColorStop(1,'rgba(253,196,120,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
 }
 async function load(f){
 if(!f)return;clear();media?.pause?.();media=null;rigs=[];busy=true;controls();canvas.hidden=true;if(url)URL.revokeObjectURL(url);
 url=typeof f==='string'?null:URL.createObjectURL(f);$('pose').textContent='';msg('ದೃಶ್ಯ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…');
 try{let m;if(f.type?.startsWith('video/')){m=document.createElement('video');m.muted=true;m.playsInline=true;m.loop=true;await new Promise((ok,no)=>{m.onloadeddata=ok;m.onerror=no;m.src=url});$('pose').textContent='ವಿಡಿಯೋದ ಮೂಲ ಚಲನೆ ಉಳಿಯುತ್ತದೆ.'}
 else{
  m=new Image();m.src=url||f;await m.decode();let scale=Math.min(1,1280/Math.max(m.naturalWidth,m.naturalHeight));
  base.width=Math.max(1,Math.round(m.naturalWidth*scale));base.height=Math.max(1,Math.round(m.naturalHeight*scale));base.getContext('2d').drawImage(m,0,0,base.width,base.height);
  media=m;draw(0);canvas.hidden=false;
  if($('body').value!=='off'){
   msg('ಚಿತ್ರದಲ್ಲಿ ವ್ಯಕ್ತಿಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ…');let poses=await findPoses().catch(()=>null);
   rigs=(poses||[]).map(makeRig).filter(Boolean);
   $('pose').textContent=rigs.length?'ಗುರುತಿಸಿದ ವ್ಯಕ್ತಿಗಳು • '+rigs.length:(poses?'ವ್ಯಕ್ತಿ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣಿಸಲಿಲ್ಲ.':'ಸ್ವಯಂ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ.')+' ಚಿತ್ರದಲ್ಲಿ ವ್ಯಕ್ತಿಯ ಎದೆಯ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ.'
  }}
 media=m;draw(0);canvas.hidden=false;msg('ಪ್ರಿವ್ಯೂ ಸಿದ್ಧ • 5 ಸೆಕೆಂಡ್')}
 catch{media=null;msg('ಫೈಲ್ ತೆರೆಯಲಿಲ್ಲ. JPG, PNG ಅಥವಾ MP4 ಪ್ರಯತ್ನಿಸಿ.')}finally{busy=false;controls()}}
 $('file').onchange=()=>load($('file').files[0]);
 $('demo').onclick=()=>{$('file').value='';load('/kuru25.jpg')};
 canvas.onclick=e=>{
 if(busy||!media||media.play)return;
 const rect=canvas.getBoundingClientRect(),s=Math.min(1280/base.width,720/base.height),x=((e.clientX-rect.left)*1280/rect.width-640)/s+base.width/2,y=((e.clientY-rect.top)*720/rect.height-360)/s+base.height/2;
 if(x<0||x>base.width||y<0||y>base.height)return;
 const size=Math.min(base.width,base.height)*.25;rigs=[{cx:x,cy:y,size,pt:()=>[x,y-size*.55],points:{13:{visibility:0},14:{visibility:0}}}];
 $('body').value='active';$('pose').textContent='ಕೈಯಾರೆ ಆಯ್ಕೆ • ತಲೆ ಮತ್ತು ಭುಜದ ಚಲನೆ';clear();draw(.125)
 };
 async function sound(ac){
 const mode=$('sound').value;
 if(mode==='wind'){
 const b=ac.createBuffer(1,ac.sampleRate*5,ac.sampleRate),data=b.getChannelData(0);let n=0;
 for(let i=0;i<data.length;i++){n=.968*n+.032*(Math.random()*2-1);data[i]=n*(.38+.15*Math.sin(i/ac.sampleRate*4))*Math.min(1,i/5000,(data.length-i)/8000)}
 return b}
 let f=$('track').files[0];
 if(mode==='mine'){let src=document.getElementById('mineAudio')?.src;if(!src?.startsWith('blob:'))throw Error('ಕನ್ನಡ ಧ್ವನಿ ವಿಭಾಗದಲ್ಲಿ ಮೊದಲು ನಿಮ್ಮ ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ.');f=await (await fetch(src)).blob()}
 if(!f)throw Error('ಧ್ವನಿ ಫೈಲ್ ಆಯ್ಕೆ ಮಾಡಿ.');return ac.decodeAudioData(await f.arrayBuffer())
 }
 $('track').onchange=()=>{$('sound').value='file';clear()};
 for(const k of ['cam','dust','body','sound'])$(k).onchange=()=>{clear();if(media)draw(0)};
 async function run(save){
 busy=true;controls();$('kuru').pause();let rec,stream,parts=[],done,ac,source,dest;
 try{
 if($('sound').value!=='none'){ac=new AudioContext();await ac.resume();source=ac.createBufferSource();source.buffer=await sound(ac);source.connect(ac.destination);if(save){dest=ac.createMediaStreamDestination();source.connect(dest)}}
 if(media.play){media.currentTime=0;await media.play()}
 if(save){clear();let types=ac?['video/mp4;codecs="avc1.42E01F,mp4a.40.2"','video/webm;codecs=vp8,opus','video/webm']:['video/mp4','video/webm'];
 const mime=types.find(m=>MediaRecorder.isTypeSupported(m));if(!mime)throw Error();
 stream=canvas.captureStream(30);if(dest)stream.addTrack(dest.stream.getAudioTracks()[0]);rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4200000});rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
 done=new Promise(ok=>{rec.onstop=ok});rec.start()}
 source?.start();msg(save?'ವಿಡಿಯೋ ತಯಾರಾಗುತ್ತಿದೆ… ಈ ಪುಟ ತೆರೆದಿಡಿ.':'ಪ್ರಿವ್ಯೂ ನಡೆಯುತ್ತಿದೆ…');
 const start=performance.now();await new Promise((ok,no)=>{function tick(){try{let p=Math.min(1,(performance.now()-start)/5000);draw(p);if(p>=1)ok();else requestAnimationFrame(tick)}catch(e){no(e)}}tick()});
 if(rec){rec.stop();await done;if(!parts.length)throw Error();let ext=rec.mimeType.includes('mp4')?'mp4':'webm',a=$('get');out=URL.createObjectURL(new Blob(parts,{type:rec.mimeType}));$('result').src=out;$('result').hidden=false;a.href=out;a.download='ZKMAP-Motion.'+ext;a.textContent='↓ '+ext.toUpperCase()+' ಡೌನ್‌ಲೋಡ್';a.hidden=false;msg('ವಿಡಿಯೋ ಸಿದ್ಧ. ಈಗ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.')}else msg('ಪ್ರಿವ್ಯೂ ಮುಗಿದಿದೆ.')}
 catch(e){msg(/^(ಧ್ವನಿ|ಕನ್ನಡ)/.test(e.message)?e.message:'ಪ್ರಿವ್ಯೂ ಅಥವಾ ರೆಕಾರ್ಡಿಂಗ್ ವಿಫಲ. Chrome ಅಥವಾ ಬೇರೆ ಧ್ವನಿ ಫೈಲ್ ಪ್ರಯತ್ನಿಸಿ.')}
 finally{stream?.getTracks().forEach(t=>t.stop());ac?.close();media?.pause?.();busy=false;controls()}}
 $('play').onclick=()=>run(false);$('save').onclick=()=>run(true)
})();
