(()=>{
 const $=k=>document.getElementById(k+'25'),canvas=$('screen'),ctx=canvas.getContext('2d'),msg=s=>$('msg').textContent=s;
 let media,url,out,busy=false,rigs=[],frame,serial=0,base=document.createElement('canvas');
 const clear=()=>{if(out)URL.revokeObjectURL(out);out=null;$('result').pause();$('result').hidden=true;$('result').removeAttribute('src');$('get').hidden=true};
 function controls(){for(const k of ['audit','say','file','cam','dust','body','sound','track','demo','model','words','timing','actor','width','sync'])$(k).disabled=busy;$('play').disabled=busy||!media;$('save').disabled=busy||!media||!window.MediaRecorder||!canvas.captureStream}
 async function findPoses(){
  if(!frame){
   frame=document.createElement('iframe');frame.hidden=true;frame.sandbox='allow-scripts';frame.src='/pose26.html?v=3';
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
 function rotatePatch(dest,x,y,r,pivotX,pivotY,angle,dy,dx=0){
  const side=Math.ceil(r*2);if(side<3||side>3000)return;
  if(layer.width<side||layer.height<side){layer.width=side;layer.height=side}
  brush.clearRect(0,0,side,side);brush.save();brush.translate(pivotX-x+r+dx,pivotY-y+r+dy);brush.rotate(angle);brush.drawImage(base,-pivotX,-pivotY);brush.restore();
  const g=brush.createRadialGradient(r,r,r*.4,r,r,r);g.addColorStop(0,'#fff');g.addColorStop(1,'transparent');
  brush.globalCompositeOperation='destination-in';brush.fillStyle=g;brush.fillRect(0,0,side,side);brush.globalCompositeOperation='source-over';
  dest.drawImage(layer,0,0,side,side,x-r,y-r,side,side)
 }
 let levels=[],placing=false;
 function speechFrames(buffer){
  const pcm=buffer.getChannelData(0),rate=buffer.sampleRate,window=Math.round(.034*rate),frames=[];
  for(let i=0;i<251;i++){
   const start=Math.round(i*.02*rate);let energy=0,changes=0;
   for(let j=start;j<Math.min(pcm.length,start+window);j++){energy+=pcm[j]*pcm[j];if(j>0&&pcm[j]*pcm[j-1]<0)changes++}
   frames.push([Math.sqrt(energy/window),Math.min(1,changes/115)])
  }
  const reference=Math.max(.018,frames.map(f=>f[0]).sort((a,b)=>b-a)[12]);
  let last=0;
  return frames.map(([v,h])=>{const target=Math.min(1,Math.max(0,(v/reference-.065)*1.12));last+= (target-last)*(target>last?.86:.56);return [last,h]})
 }
 // 20 ms audio windows. Optional user anchors are absolute syllable onsets.
 function speechPlan(text,frames,anchors){
  const syllables=[],breaks=new Map();
  for(const {segment:s} of new Intl.Segmenter('kn',{granularity:'grapheme'}).segment(text.normalize('NFC'))){
   if(/[ಅ-ಹೞ]/u.test(s))syllables.push(s);
   else if(/[,.!?।;…\s]/u.test(s)&&syllables.length)breaks.set(syllables.length,(breaks.get(syllables.length)||false)||/\S/u.test(s))
  }
  const shapes=syllables.map(s=>{
   const vowel=/[ಉಊುೂ]/.test(s)?'U':/[ಒಓಔೊೋೌ]/.test(s)?'O':/[ಇಈಿೀ]/.test(s)?'I':/[ಎಏಐೆೇೈ]/.test(s)?'E':s.endsWith('್')?'C':'A';
   const start=/^[ಪಫಬಭಮ]/.test(s)?'PP':/^ವ/.test(s)?'FF':/^[ಸಶಷಚಜ]/.test(s)?'SS':/^[ತಥದಧನಲರಟಡಣಳ]/.test(s)?'DD':'';
   return {s,vowel,start,weight:s.endsWith("್")?.55:/[ಆಈಊಏಓಐಔಾೀೂೇೋೈೌ]/.test(s)?1.55:1}
  });
  const voice=frames.map((f,i)=>f[0]>.075?i:-1).filter(i=>i>=0);
  let times=[],total=shapes.reduce((a,b)=>a+b.weight,0);
  const locked=new Set();
  if(anchors.trim()){
   times=anchors.trim().split(/[,\s]+/).map(n=>Math.round(Number(n)*50));
   if(!shapes.length||times.length!==shapes.length||times.some((v,i)=>!Number.isFinite(v)||v<0||v>=250||(i&&v<=times[i-1])))throw Error('ಸಮಯ • '+shapes.length+' ಅಕ್ಷರಗಳಿಗೆ ಏರಿಕೆಯ ಕ್ರಮದಲ್ಲಿ 0 ರಿಂದ 5 ಸೆಕೆಂಡಿನೊಳಗೆ ಆರಂಭದ ಸಮಯ ನೀಡಿ.')
  }else if(voice.length&&shapes.length){
   const sum=[0];for(const item of shapes)sum.push(sum.at(-1)+item.weight)
   let start=0,first=0;
   function span(end,last){
    for(let k=start;k<end;k++){
     const pos=first+Math.floor((last-first)*(sum[k]-sum[start])/(sum[end]-sum[start]))
     times[k]=voice[Math.min(last-1,pos)]
    }
    start=end;first=last;locked.add(end)
   }
   // Reserve phrase boundaries for pauses of at least 120 ms.
   for(let i=1;i<voice.length;i++){
    if(voice[i]-voice[i-1]<7)continue
    let best=-1,cost=.32
    for(const [k,strong] of breaks){
     if(k<=start||k>=shapes.length||k-start>i-first||shapes.length-k>voice.length-i)continue
     const score=Math.abs((sum[k]-sum[start])/(total-sum[start])-(i-first)/(voice.length-first))+(strong?0:.06)
     // Avoid compressing multiple words into a very short voiced interval.
     if(!strong&&i-first<(k-start)*7)continue
     if(score<cost){best=k;cost=score}
    }
    if(best>0)span(best,i)
   }
   span(shapes.length,voice.length)
  }
  // Move inferred boundaries to nearby acoustic valleys. Keep explicit times untouched.
  if(!anchors.trim())for(let k=1;k<times.length;k++){
   if(locked.has(k))continue;
   const t=times[k],radius=Math.min(5,Math.floor((t-times[k-1])/3),Math.floor(((times[k+1]??frames.length)-t)/3));
   let best=frames[t][0];
   for(let j=t-radius;j<=t+radius;j++){
    const score=frames[j][0]+.035*Math.abs(j-t);
    if(score<best&&frames[j][0]>.05){best=score;times[k]=j}
   }
  }
  const result=frames.map(([energy,hiss],i)=>{
   let index=times.findLastIndex(t=>t<=i),item=shapes[index];
   let key='A',label='';
   if(shapes.length&&index<0)return [0,0,'C',''];
   if(item){
    const elapsed=i-times[index],duration=(times[index+1]??((voice.at(-1)??249)+1))-times[index];
    key=item.start&&elapsed<Math.max(1,Math.min(5,duration*.29))?item.start:item.vowel;
    if(elapsed>=duration*.65){
     if(/[ಐೈ]/.test(item.s))key='I';
     if(/[ಔೌ]/.test(item.s))key='U';
    }
    if(/ಂ$/.test(item.s)&&elapsed>=duration*.84)key=shapes[index+1]?.start==='PP'?'PP':'DD';
    if(shapes[index+1]?.start==='PP'&&duration>=6&&times[index+1]-i===1)key='PP';
    label=item.s;
   }
   const [amount,spread]=({PP:[0,0],C:[0,0],FF:[.2,.55],SS:[.24,.95],DD:[.48,.43],A:[1,.18],I:[.39,1],U:[.52,-.7],O:[.8,-.52],E:[.62,.9]})[key];
   return energy<.05?[0,0,'C',label]:[energy*amount,item?spread:hiss,key,label]
  });
  // Blend neighboring vowels without opening during pauses or lip seals.
  const raw=result.map(v=>v.slice())
  result.forEach((cue,i)=>{
   if(!cue[0]||!i||i===raw.length-1)return
   for(let k=0;k<2;k++)cue[k]=.6*raw[i][k]+.2*(raw[i-1][k]+raw[i+1][k])
  })
  return {result,times,syllables,summary:shapes.map((o,i)=>o.s+' '+(times[i]===undefined?'–':(times[i]/50).toFixed(2))).join(' · ')}
 }
 function auditTiming(text,frames,anchors){
  const auto=speechPlan(text,frames,'')
  if(!auto.syllables.length)return 'ಕನ್ನಡ ಸಂಭಾಷಣೆ ನಮೂದಿಸಿ.'
  if(!auto.times.length)return 'ಮಾತು ಪತ್ತೆಯಾಗಿಲ್ಲ. ಧ್ವನಿ ಪರಿಶೀಲಿಸಿ.'
  if(!anchors.trim())return 'ಸ್ವಯಂ ಸಮಯ (ಸೆಕೆಂಡ್) • '+auto.summary+'\nಹೋಲಿಕೆಗೆ '+auto.syllables.length+' ಆರಂಭದ ಸಮಯಗಳನ್ನು ನೀಡಿ.'
  speechPlan(text,frames,anchors)
  const reference=anchors.trim().split(/[,\s]+/).map(v=>Number(v)*1000)
  const delta=auto.times.map((v,i)=>Math.round(v*20-reference[i]))
  const abs=delta.map(Math.abs),mean=Math.round(abs.reduce((a,b)=>a+b,0)/abs.length)
  const matches=abs.filter(v=>v<=40).length
  return 'ಸ್ವಯಂ ಸಮಯ ಮತ್ತು ಉಲ್ಲೇಖದ ವ್ಯತ್ಯಾಸ • ±40 ms ಒಳಗೆ '+matches+'/'+abs.length+
   '\nಸರಾಸರಿ ಅಂತರ '+mean+' ms • ಗರಿಷ್ಠ '+Math.max(...abs)+' ms'+
   '\nಮುಂಚಿತ (−) / ತಡ (+) ಮಿಲಿಸೆಕೆಂಡ್\n'+delta.map((v,i)=>auto.syllables[i]+' '+(v>0?'+':'')+v).join(' · ')+
   '\nಇದು ಅಕ್ಷರಗಳ ಆರಂಭದ ಹೋಲಿಕೆ ಮಾತ್ರ. ಮುಖದ ಚಲನೆ ಅಥವಾ ವಿಡಿಯೋ ವಿಳಂಬದ ಅಳತೆಯಲ್ಲ.'
 }
 function setPlan(buffer){
  const test=$('sound').value==='test';
  const plan=speechPlan(test?'ಆ ಈ ಊ ಏ ಓ':$('words').value,speechFrames(buffer),test?'0.12 1.12 2.12 3.12 4.12':$('timing').value);
  levels=plan.result;$('cues').textContent=plan.summary||'ಧ್ವನಿಯ ಏರಿಳಿತ ಮಾತ್ರ'
 }
 function lipsFor(r){
  if(r.lips)return r.lips;
  let [x,y]=r.pt(0),w=r.size*.145;
  if(r.points[9]?.visibility>.35&&r.points[10]?.visibility>.35){
   const [a,b]=r.pt(9),[c,d]=r.pt(10);return [(a+c)/2,(b+d)/2,Math.max(w*.65,Math.hypot(a-c,b-d))]
  }
  if(r.points[2]?.visibility>.25&&r.points[5]?.visibility>.25){
   const [a,b]=r.pt(2),[c,d]=r.pt(5),ey=Math.hypot(a-c,b-d);
   w=Math.max(w*.6,Math.min(w*1.5,ey*.74));
  }
  return [x,y+w*.43,w]
 }
 function actors(){
  const list=$('actor');list.replaceChildren();
  rigs.sort((a,b)=>a.cx-b.cx);
  rigs.forEach((r,i)=>list.add(new Option('ಪಾತ್ರ '+(i+1),String(i))));
  if(!rigs.length)list.add(new Option('ಕೈಯಾರೆ ಆಯ್ಕೆ','0'));
  $('mark').disabled=!!media?.play||!media;placing=false;$('mark').textContent='ತುಟಿ ಗುರುತಿಸಿ';
 }
 function marker(){
  const r=rigs[Number($('actor').value)];if(!r)return;
  const [x,y,w]=lipsFor(r);ctx.strokeStyle='#63ffe2';ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(x,y,Math.max(6,w*.65*Number($('width').value)/100),Math.max(4,w*.32),0,0,7);ctx.stroke();
 }
 // Displace the original lip pixels above and below the opening.
 function mouth(r,angle,dy,p){
  if(!levels.length||!$('sync').checked)return;
  const [open,hiss]=levels[Math.min(250,Math.round(p*250))];if(open<.035)return;
  const [x,y,width]=lipsFor(r),w=Math.max(4,width*Number($('width').value)/100),gap=w*.32*open*(1-.55*hiss);
  ctx.save();ctx.translate(r.cx,r.cy+dy);ctx.rotate(angle);ctx.translate(x-r.cx,y-r.cy);
  const lip=w*.48,half=w*(.45+.11*hiss-.06*open);
  ctx.beginPath();ctx.ellipse(0,0,w*.59,lip,0,0,Math.PI*2);ctx.clip();
  ctx.drawImage(base,x-w*.6,y-lip,w*1.2,lip,-w*.6,-lip,w*1.2,lip-gap*.28);
  ctx.drawImage(base,x-w*.6,y,w*1.2,lip,-w*.6,gap*.72,w*1.2,lip-gap*.72);
  ctx.drawImage(base,x-w*.6,y-.5,w*1.2,1,-w*.6,-gap*.28,w*1.2,gap);
  ctx.beginPath();ctx.ellipse(0,gap*.2,half,gap*.62,0,0,Math.PI*2);ctx.fillStyle='#270f10';ctx.fill();ctx.clip();
  if(open>.32){ctx.fillStyle='rgba(240,210,182,.79)';ctx.fillRect(-half*.74,-gap*.34,half*1.48,gap*.31)}
  ctx.fillStyle='#914749';ctx.beginPath();ctx.ellipse(0,gap*.78,half*.76,gap*.25,0,0,7);ctx.fill();ctx.restore()
 }
 // Rotate a visible limb in depth about its joint, project the endpoint,
 // then blend the adjacent limb around the displaced joint.
 function segment(r,k,j,theta,depth,offset=[0,0],thick=.2){
  const a=r.points[k],b=r.points[j];if(!a||!b||a.visibility<.46||b.visibility<.45)return offset;
  const [x,y]=r.pt(k),[u,v]=r.pt(j),dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
  if(len<3||len>r.size*2.2||v>base.height||v<0)return offset;
  const z=(b.z||0)-(a.z||0),dz=Math.max(-len,Math.min(len,z*base.width));
  const fy=dy*Math.cos(depth)-dz*Math.sin(depth),fz=dy*Math.sin(depth)+dz*Math.cos(depth);
  const zoom=1/(1+(fz-dz)/Math.max(1200,r.size*9));
  const nx=(dx*Math.cos(theta)-fy*Math.sin(theta))*zoom,ny=(dx*Math.sin(theta)+fy*Math.cos(theta))*zoom;
  let end=[offset[0]+nx-dx,offset[1]+ny-dy];
  const pieces=Math.min(6,Math.max(2,Math.ceil(len/(r.size*thick))));
  for(let n=0;n<=pieces;n++){
   const t=n/pieces,xx=x+dx*t,yy=y+dy*t;
   rotatePatch(ctx,xx,yy,r.size*thick,xx,yy,theta,offset[1]+(end[1]-offset[1])*t,offset[0]+(end[0]-offset[0])*t)
  }
  return end
 }
 function animate(r,i,p){
  const {cx,cy,size:s,pt}=r,active=$('body').value==='active',full=$('body').value==='full',still=$('body').value==='off';
  const f=p*Math.PI*4+i*.8,breath=still?0:-s*.014*(1-Math.cos(f)),wave=still?0:Math.sin(f)*(active?1.6:1);
  const angle=wave*.047;
  if(!still){
   if(full){
    for(let side=0;side<2;side++){
     const swing=Math.sin(4*Math.PI*p+i*.4+side*Math.PI);
     const knee=segment(r,23+side,25+side,swing*.043,.11*swing,[0,0],.29);
     segment(r,25+side,27+side,-swing*.042,-.09*swing,knee,.225)
    }
   }
   rotatePatch(ctx,cx,cy,s*.98,cx,cy+s*.64,wave*.024,breath);
   for(let side=0;side<2;side++){
    const swing=(side?1:-1)*wave,elbow=segment(r,11+side,13+side,swing*.038,.048*swing,[0,breath*.6],.235);
    segment(r,13+side,15+side,swing*.085,.085*swing,elbow,.19)
   }
   const [x,y]=pt(0);rotatePatch(ctx,x,y,s*.58,cx,cy,angle,breath)
  }
  if(i===Number($('actor').value))mouth(r,angle,breath,p)
 }
 function draw(p){
 const cue=levels[Math.min(250,Math.round(p*250))];
 const now=cue&&cue[2]!=='C'?cue[3]:'';
 if($('now').textContent!==now)$('now').textContent=now;
 if(media.model){if(busy)ctx.drawImage(window.studioTake.frame(5*p,cue),0,0,1280,720);return}
 const image=media.play?media:base,w=image.videoWidth||image.width,h=image.videoHeight||image.height,v=placing?'still':$('cam').value,t=p*p*(3-2*p);
 const scale=Math.min(1280/w,720/h)*(1+.18*(v==='out'?1-t:v==='in'?t:v==='pan'?1:0));
 let W=w*scale,H=h*scale;
 ctx.fillStyle='#080e16';ctx.fillRect(0,0,1280,720);ctx.save();ctx.translate(v==='pan'&&W>1280?(1280-W)*t:(1280-W)/2,(720-H)/2);ctx.scale(scale,scale);ctx.drawImage(image,0,0,w,h);
 if(!media.play){if(placing)marker();else rigs.forEach((r,i)=>animate(r,i,p))}
 ctx.restore();
 if($('dust').checked)for(let i=0;i<92;i++){
 const a=(i*.618+p*(.6+i%4*.13))%1,x=((i*257+p*640)%1550)-135,y=755-a*(105+i%9*24),r=i%4?2+i%3:115;
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,203,134,'+Math.sin(a*Math.PI)*(r>10?.21:.78)+')');g.addColorStop(1,'rgba(253,196,120,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
 }
 async function load(f){
 if(!f)return;$('modelInfo').textContent='';$('cues').textContent='';clear();media?.pause?.();media=null;levels=[];placing=false;rigs=[];busy=true;controls();canvas.hidden=true;if(url)URL.revokeObjectURL(url);
 url=typeof f==='string'?null:URL.createObjectURL(f);$('pose').textContent='';msg('ದೃಶ್ಯ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…');
 try{let m;if(f.type?.startsWith('video/')){m=document.createElement('video');m.muted=true;m.playsInline=true;m.loop=true;await new Promise((ok,no)=>{m.onloadeddata=ok;m.onerror=no;m.src=url});$('pose').textContent='ವಿಡಿಯೋದ ಮೂಲ ಚಲನೆ ಉಳಿಯುತ್ತದೆ.'}
 else{
  m=new Image();m.src=url||f;await m.decode();let scale=Math.min(1,1280/Math.max(m.naturalWidth,m.naturalHeight));
  base.width=Math.max(1,Math.round(m.naturalWidth*scale));base.height=Math.max(1,Math.round(m.naturalHeight*scale));base.getContext('2d').drawImage(m,0,0,base.width,base.height);
  media=m;draw(0);canvas.hidden=false;
  if($('body').value!=='off'||$('sync').checked){
   msg('ಚಿತ್ರದಲ್ಲಿ ವ್ಯಕ್ತಿಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ…');let poses=await findPoses().catch(()=>null);
   rigs=(poses||[]).map(makeRig).filter(Boolean);
   $('pose').textContent=rigs.length?'ಗುರುತಿಸಿದ ವ್ಯಕ್ತಿಗಳು • '+rigs.length:(poses?'ವ್ಯಕ್ತಿ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣಿಸಲಿಲ್ಲ.':'ಸ್ವಯಂ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ.')+' ಚಿತ್ರದಲ್ಲಿ ವ್ಯಕ್ತಿಯ ಎದೆಯ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ.'
  }}
 media=m;actors();draw(0);canvas.hidden=false;msg('ಪ್ರಿವ್ಯೂ ಸಿದ್ಧ • 5 ಸೆಕೆಂಡ್')}
 catch{media=null;msg('ಫೈಲ್ ತೆರೆಯಲಿಲ್ಲ. JPG, PNG ಅಥವಾ MP4 ಪ್ರಯತ್ನಿಸಿ.')}finally{busy=false;controls()}}
 $('model').onclick=()=>{
 if(!window.studioTake){$('modelInfo').textContent='3D ಸಿದ್ಧವಾಗಿಲ್ಲ. ಪುಟ ಲೋಡ್ ಆದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.';return}
 clear();media?.pause?.();media={model:true};rigs=[];levels=[];placing=false;canvas.hidden=false;
 $('pose').textContent='';$('mark').disabled=true;$('file').value='';
 try{$('modelInfo').textContent=window.studioTake.begin();ctx.drawImage(window.studioTake.frame(0),0,0,1280,720)}
 finally{window.studioTake.end()}
 controls();msg('3D ವಿಭಾಗದಲ್ಲಿ ಆಯ್ದ ಕ್ರಿಯೆ, ವೇಗ ಮತ್ತು ಕ್ಯಾಮೆರಾ ಬಳಸಲಾಗುತ್ತದೆ.')
 };
 $('file').onchange=()=>load($('file').files[0]);
 $('demo').onclick=()=>{$('file').value='';load('/kuru25.jpg')};
 $('mark').onclick=()=>{if(busy||!media||media.model||media.play)return;placing=!placing;draw(0);$('mark').textContent=placing?'ಮುಗಿಸಿ':'ತುಟಿ ಗುರುತಿಸಿ';msg(placing?'ಚಿತ್ರದಲ್ಲಿ ಮಾತನಾಡುವ ಪಾತ್ರದ ತುಟಿಯ ಮಧ್ಯದಲ್ಲಿ ಟ್ಯಾಪ್ ಮಾಡಿ.':'ಪ್ರಿವ್ಯೂ ಸಿದ್ಧ')};
 canvas.onclick=e=>{
 if(busy||!media||media.model||media.play||(!placing&&rigs.length&&rigs[0].points[11]))return;
 const rect=canvas.getBoundingClientRect(),s=Math.min(1280/base.width,720/base.height),x=((e.clientX-rect.left)*1280/rect.width-640)/s+base.width/2,y=((e.clientY-rect.top)*720/rect.height-360)/s+base.height/2;
 if(x<0||x>base.width||y<0||y>base.height)return;
 if(placing){
  let r=rigs[Number($('actor').value)];
  if(!r){let size=Math.min(base.width,base.height)*.32;r={cx:x,cy:y+size*.5,size,pt:()=>[x,y-size*.075],points:{}};rigs=[r];actors();placing=true}
  r.lips=[x,y,r.size*.145];clear();draw(0);msg('ತುಟಿ ಗುರುತಿಸಲಾಗಿದೆ. ಧ್ವನಿ ಆಯ್ಕೆ ಮಾಡಿ ಪ್ರಿವ್ಯೂ ಒತ್ತಿ.');return
 }
 const size=Math.min(base.width,base.height)*.25;rigs=[{cx:x,cy:y,size,pt:()=>[x,y-size*.55],points:{13:{visibility:0},14:{visibility:0}}}];
 $('body').value='active';$('pose').textContent='ಕೈಯಾರೆ ಆಯ್ಕೆ • ತಲೆ ಮತ್ತು ಭುಜದ ಚಲನೆ';actors();clear();draw(.125)
 };
 async function sound(ac){
 const mode=$('sound').value;
 if(mode==='test'){
  const rate=ac.sampleRate,b=ac.createBuffer(1,rate*5,rate),data=b.getChannelData(0);
  const formants=[[730,1090,2440],[270,2290,3010],[300,870,2240],[530,1840,2480],[570,840,2410]];
  formants.forEach((freq,k)=>{
   const pitch=122+k*4;
   for(let harmonic=1;harmonic<29;harmonic++){
    const hz=harmonic*pitch;
    const gain=.04/harmonic+freq.reduce((a,f,j)=>a+.13/(j+1)*Math.exp(-Math.pow((hz-f)/92,2)),0);
    for(let i=0;i<rate*.60;i++){
     const t=i/rate;data[k*rate+i+Math.floor(rate*.12)]+=gain*Math.sin(Math.PI*t/.6)*Math.sin(2*Math.PI*hz*t)
    }
   }
  });return b
 }
 if(mode==='wind'){
 const b=ac.createBuffer(1,ac.sampleRate*5,ac.sampleRate),data=b.getChannelData(0);let n=0;
 for(let i=0;i<data.length;i++){n=.968*n+.032*(Math.random()*2-1);data[i]=n*(.38+.15*Math.sin(i/ac.sampleRate*4))*Math.min(1,i/5000,(data.length-i)/8000)}
 return b}
 let f=$('track').files[0];
 if(mode==='mine'){let src=document.getElementById('mineAudio')?.src;if(!src?.startsWith('blob:'))throw Error('ಕನ್ನಡ ಧ್ವನಿ ವಿಭಾಗದಲ್ಲಿ ಮೊದಲು ನಿಮ್ಮ ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ.');f=await (await fetch(src)).blob()}
 if(!f)throw Error('ಧ್ವನಿ ಫೈಲ್ ಆಯ್ಕೆ ಮಾಡಿ.');return ac.decodeAudioData(await f.arrayBuffer())
 }
 $('track').onchange=()=>{$('sound').value='file';clear()};
 for(const k of ['cam','dust','body','sound','actor','width','sync','words','timing'])$(k).onchange=()=>{clear();if(media)draw(0)};
 let auditVersion=0
 for(const id of ['words','sound','track','timing'])$(id).addEventListener('input',()=>{auditVersion++;$('auditResult').textContent=''})
 $('audit').onclick=async()=>{
  const version=++auditVersion,mode=$('sound').value,box=$('auditResult')
  if(!['test','mine','file'].includes(mode)){box.textContent='ಮಾತಿನ ಧ್ವನಿ ಅಥವಾ ಸ್ವರ ಪರೀಕ್ಷೆ ಆಯ್ಕೆ ಮಾಡಿ.';return}
  let ac
  box.textContent='ಸಮಯ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…'
  try{
   ac=new AudioContext()
   const frames=speechFrames(await sound(ac))
   if(version!==auditVersion)return
   box.textContent=mode==='test'?'ಕೃತಕ ಸ್ವರಗಳ ಪರೀಕ್ಷೆ\n'+auditTiming('ಆ ಈ ಊ ಏ ಓ',frames,'0.12 1.12 2.12 3.12 4.12'):auditTiming($('words').value,frames,$('timing').value)
  }catch(e){if(version===auditVersion)box.textContent=/^(ಸಮಯ|ಧ್ವನಿ|ಕನ್ನಡ)/.test(e.message)?e.message:'ಧ್ವನಿ ಫೈಲ್ ಓದಲಾಗಿಲ್ಲ.'}
  finally{ac?.close()}
 }
 let rehearsing=false
 function finishRehearsal(note){
  rehearsing=false;$('say').textContent='ಕನ್ನಡ ಉಚ್ಚಾರಣೆ ಕೇಳಿ';$('sayStatus').textContent=note
 }
 $('say').onclick=()=>{
  if(rehearsing){window.speechSynthesis.cancel();finishRehearsal('ನಿಲ್ಲಿಸಲಾಗಿದೆ.');return}
  const line=$('words').value.trim()
  if(!line)return finishRehearsal('ಮೊದಲು ಕನ್ನಡ ಸಂಭಾಷಣೆ ನಮೂದಿಸಿ.')
  const synth=window.speechSynthesis
  const voice=synth?.getVoices().find(v=>v.localService&&/^kn(?:[-_]|$)/i.test(v.lang))
  if(!voice)return finishRehearsal('ಸಾಧನದಲ್ಲಿ ಸ್ಥಳೀಯ ಕನ್ನಡ ಧ್ವನಿ ಸಿಗಲಿಲ್ಲ. ನಿಮ್ಮ ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಬಹುದು.')
  const u=new SpeechSynthesisUtterance(line)
  u.voice=voice;u.lang=voice.lang;u.rate=.92
  u.onend=()=>finishRehearsal('ಅಭ್ಯಾಸ ಮುಗಿದಿದೆ. ವಿಡಿಯೋಗೆ ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ ಅಥವಾ ಫೈಲ್ ಆಯ್ಕೆ ಮಾಡಿ.')
  u.onerror=()=>finishRehearsal('ಧ್ವನಿ ಕೇಳಿಸಲು ಆಗಲಿಲ್ಲ. ಸಾಧನದ ಧ್ವನಿ ಸೆಟ್ಟಿಂಗ್ ಪರಿಶೀಲಿಸಿ.')
  rehearsing=true;$('say').textContent='ನಿಲ್ಲಿಸಿ';synth.speak(u)
 }
 async function run(save){
 if(rehearsing)window.speechSynthesis.cancel()

 busy=true;placing=false;levels=[];$('mark').textContent='ತುಟಿ ಗುರುತಿಸಿ';controls();$('kuru').pause();$('result').pause();let rec,stream,parts=[],done,ac,source,dest;
 try{
 if($('sound').value!=='none'){ac=new AudioContext();await ac.resume();source=ac.createBufferSource();source.buffer=await sound(ac);if(['mine','file','test'].includes($('sound').value)&&$('sync').checked&&!media.play)setPlan(source.buffer);source.connect(ac.destination);if(save){dest=ac.createMediaStreamDestination();source.connect(dest)}}
 if(media.model)$('modelInfo').textContent=window.studioTake.begin();
 if(media.play){media.currentTime=0;await media.play()}
 if(save){clear();let types=ac?['video/mp4;codecs="avc1.42E01F,mp4a.40.2"','video/webm;codecs=vp8,opus','video/webm']:['video/mp4','video/webm'];
 const mime=types.find(m=>MediaRecorder.isTypeSupported(m));if(!mime)throw Error();
 stream=canvas.captureStream(30);if(dest)stream.addTrack(dest.stream.getAudioTracks()[0]);rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4200000});rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
 done=new Promise(ok=>{rec.onstop=ok});rec.start()}
 const audioStart=ac?.currentTime;source?.start();msg(save?'ವಿಡಿಯೋ ತಯಾರಾಗುತ್ತಿದೆ… ಈ ಪುಟ ತೆರೆದಿಡಿ.':'ಪ್ರಿವ್ಯೂ ನಡೆಯುತ್ತಿದೆ…');
 const start=performance.now();await new Promise((ok,no)=>{function tick(){try{let p=Math.min(1,ac&&ac.state==="running"?(ac.currentTime-audioStart)/5:(performance.now()-start)/5000);draw(p);if(p>=1)ok();else requestAnimationFrame(tick)}catch(e){no(e)}}tick()});
 if(rec){rec.stop();await done;if(!parts.length)throw Error();let ext=rec.mimeType.includes('mp4')?'mp4':'webm',a=$('get');out=URL.createObjectURL(new Blob(parts,{type:rec.mimeType}));$('result').src=out;$('result').hidden=false;a.href=out;a.download='ZKMAP-Motion.'+ext;a.textContent='↓ '+ext.toUpperCase()+' ಡೌನ್‌ಲೋಡ್';a.hidden=false;msg('ವಿಡಿಯೋ ಸಿದ್ಧ. ಈಗ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.')}else msg('ಪ್ರಿವ್ಯೂ ಮುಗಿದಿದೆ.')}
 catch(e){msg(/^(ಸಮಯ|ಧ್ವನಿ|ಕನ್ನಡ)/.test(e.message)?e.message:'ಪ್ರಿವ್ಯೂ ಅಥವಾ ರೆಕಾರ್ಡಿಂಗ್ ವಿಫಲ. Chrome ಅಥವಾ ಬೇರೆ ಧ್ವನಿ ಫೈಲ್ ಪ್ರಯತ್ನಿಸಿ.')}
 finally{if(media.model)window.studioTake.end();levels=[];$('now').textContent='';stream?.getTracks().forEach(t=>t.stop());ac?.close();media?.pause?.();busy=false;controls()}}
 $('play').onclick=()=>run(false);$('save').onclick=()=>run(true)
})();
