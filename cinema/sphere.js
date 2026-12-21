(()=>{
const W=384,H=192,N=196,F=1.24,pi=Math.PI,T=W*H
let cancelled=false
const report=s=>id('status').textContent=s
id('abort').onclick=()=>cancelled=true
function check(){if(cancelled)throw Error('ರದ್ದಾಗಿದೆ')}
function ctx(w,h){let a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d',{willReadFrequently:true})}
async function seek(t){
 if(Math.abs(t-v.currentTime)<.001&&v.readyState>=2)return
 await new Promise((ok,no)=>{
 let timer=setTimeout(()=>done(true),8000)
 function done(err){clearTimeout(timer);v.removeEventListener('seeked',ready);err?no(Error('Seek failed')):ok()}
 function ready(){done(false)}
 v.addEventListener('seeked',ready);v.currentTime=t})
}
async function source(pan){
 let a=ctx(W,H),top=0,bottom=H
 if(!pan){
 if(Math.abs(v.videoWidth/v.videoHeight-2)>.06)throw Error('2:1 360° ವಿಡಿಯೋ ಬೇಕು')
 a.drawImage(v,0,0,W,H)
 }else{
 let fov=Number(id('camAngle').value)
 if(!(fov>=40&&fov<=120))throw Error('FOV 40–120°')
 let f=v.videoWidth/2/Math.tan(fov*pi/360)
 top=Math.max(54,Math.ceil(H/2-Math.atan(v.videoHeight/2/f)*H/pi))
 bottom=H-top
 if(bottom-top<10)throw Error('ದೃಶ್ಯ ತುಂಬಾ ಕಿರಿದಾಗಿದೆ')
 let time=v.currentTime
 try{
 for(let i=0;i<48;i++){
 check();report('Pan '+(i+1)+'/48')
 await seek((i+.5)*v.duration/48)
 for(let j=top;j<bottom;j++){
 let y=k=>v.videoHeight/2+f*Math.tan((k-H/2)*pi/H)
 a.drawImage(v,v.videoWidth/2-f*Math.tan(pi/48),y(j),2*f*Math.tan(pi/48),y(j+1)-y(j),i*8,j,8,1)
 }}
 }finally{await seek(time)}
 for(let j=0;j<top;j++){a.drawImage(a.canvas,0,top,W,1,0,j,W,1);a.drawImage(a.canvas,0,bottom-1,W,1,0,H-j-1,W,1)}
 }
 return {pixels:a.getImageData(0,0,W,H).data,top,bottom}
}
const faces=[[0,0,1,1,0,0,0,1,0],[1,0,0,0,0,-1,0,1,0],[0,0,-1,-1,0,0,0,1,0],[-1,0,0,0,0,1,0,1,0],[0,1,0,1,0,0,0,0,-1],[0,-1,0,1,0,0,0,0,1]]
async function predict(b,rgb){
 let n=N*N,data=new Float32Array(3*n)
 for(let i=0;i<n;i++){
 let u=((i%N+.5)*2/N-1)*F,t=(1-(Math.floor(i/N)+.5)*2/N)*F
 let [x,y,z]=[0,1,2].map(j=>b[j]+b[j+3]*u+b[j+6]*t)
 let col=Math.floor(W*(.5+Math.atan2(x,z)/(2*pi)))%W,row=Math.floor(H*(.5-Math.atan2(y,Math.hypot(x,z))/pi))
 for(let j=0;j<3;j++)data[j*n+i]=(rgb[4*(row*W+col)+j]/255-[.485,.456,.406][j])/[.229,.224,.225][j]
 }
 let res=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,N,N])})
 let d=res[session.outputNames[0]].data
 if(d.length!==n||!d.every(Number.isFinite))throw Error('Invalid depth')
 return d
}
async function reconstruct(pan){
 if(busy||v.readyState<2)return note('ವಿಡಿಯೋ ತೆರೆಯಿರಿ')
 busy=true;v.pause();cancelled=false;id('abort').hidden=false
 let opened=false
 const lock=[role,mode,id('play'),id('seek'),id('next'),id('back'),$('input[type=file]'),id('yt'),id('tools')]
 lock.forEach(k=>k.disabled=true)
 try{
 report('AI ಪ್ರಾರಂಭ…')
 let {pixels,top,bottom}=await source(pan)
 ort.env.wasm.numThreads=1
 if(!session)session=await ort.InferenceSession.create('model.onnx',{executionProviders:['wasm']})
 let maps=[]
 for(let b of faces.slice(0,pan?4:6)){
 check();report('AI • '+(maps.length+1)+' / '+(pan?4:6))
 maps.push(await predict(b,pixels))
 }
 check()
 let sorted=maps.flatMap(m=>Array.from(m)).sort((a,b)=>a-b),lo=sorted[Math.floor(sorted.length*.02)],hi=sorted[Math.floor(sorted.length*.98)]
 if(!(hi>lo))throw Error('ಆಳ ಪತ್ತೆಯಾಗಿಲ್ಲ')
 let points=[],tri=[],radius=[],xyz=[]
 for(let j=top;j<bottom;j++)for(let i=0;i<W;i++){
 let a=((i+.5)/W-.5)*2*pi,l=(.5-(j+.5)/H)*pi
 let x=Math.sin(a)*Math.cos(l),y=Math.sin(l),z=Math.cos(a)*Math.cos(l),sum=0,wt=0
 maps.forEach((m,k)=>{
 let b=faces[k],dot=s=>x*b[s]+y*b[s+1]+z*b[s+2],q=dot(0)
 if(q<=0)return
 let u=dot(3)/q/F,t=-dot(6)/q/F,w=Math.max(0,1-Math.max(Math.abs(u),Math.abs(t)))**2
 if(!w)return
 let val=m[Math.floor((t+1)*N/2)*N+Math.floor((u+1)*N/2)]
 sum+=w*q*(.25+Math.min(1,Math.max(0,(val-lo)/(hi-lo))));wt+=w
 })
 if(!wt)throw Error('ಕ್ಯಾಮೆರಾ ಕೋನಕ್ಕೆ ಬೆಂಬಲವಿಲ್ಲ')
 let r=wt/sum,s=(j*W+i)*4;radius.push(r);xyz.push([r*x,r*y,r*z,s])
 points.push([r*x,r*y,r*z].map(n=>n.toFixed(5)).join(' ')+' '+[pixels[s],pixels[s+1],pixels[s+2]].join(' '))
 }
 function face(a,b,c){let ds=[radius[a],radius[b],radius[c]];if(Math.max(...ds)<1.35*Math.min(...ds))tri.push('3 '+a+' '+b+' '+c)}
 for(let a=0;a<points.length-W;a++){let b=a%W===W-1?a-W+1:a+1;face(a,b,a+W);face(b,b+W,a+W)}
 let head=['ply','format ascii 1.0','comment AI relative depth '+(pan?'partial vertical coverage':'spherical frame'),'element vertex '+points.length,'property float x','property float y','property float z','property uchar red','property uchar green','property uchar blue','element face '+tri.length,'property list uchar int vertex_indices','end_header']
 let blob=new Blob([head.join('\n'),'\n',points.join('\n'),'\n',tri.join('\n'),'\n'])
 report(points.length+' points • '+tri.length+' faces')
 preview(xyz,pixels,blob,pan)
 }catch(e){if(opened)finish('');report(e.message);console.error(e)}
 finally{lock.forEach(k=>k.disabled=false);busy=false;id('abort').hidden=true}
}
function preview(points,rgb,blob,pan){
 let box=document.createElement('dialog')
 box.style='background:#091125;color:white;border:0;padding:6px;width:92vw;height:90vh'
 box.innerHTML='<div style="position:absolute;z-index:2"><button>PLY ಉಳಿಸಿ</button> <button>×</button> ↔ 3D <input type="range" min="-15" max="15" value="0" style="width:90px"> '+(pan?'ಸುತ್ತಿನ ಭಾಗ ಮಾತ್ರ':'360°')+'</div>'
 let a=ctx(600,320),el=a.canvas;el.style='position:static;width:100%;height:100%;object-fit:contain';box.append(el);document.body.append(box);box.showModal()
 let [save,close]=box.querySelectorAll('button'),slider=box.querySelector('input')
 close.onclick=()=>box.close();box.onclose=()=>box.remove()
 save.onclick=async()=>{let ok=false;save.disabled=true;try{begin();ok=true;await write(blob);finish('ply')}catch(e){if(ok)finish('');save.textContent='Save failed'}finally{save.disabled=false}}
 let theta=0,phi=0,start
 function drawView(){
 let frame=a.createImageData(600,320),buf=new Float32Array(600*320).fill(Infinity),co=Math.cos(theta),si=Math.sin(theta),cp=Math.cos(phi),sp=Math.sin(phi)
 let shift=slider.value/100
 for(let [x,y,z,s] of points){
 let u=x*co-z*si-shift,t=z*co+x*si,d=t*cp+y*sp
 if(d<=.01)continue
 let X=Math.round(300+245*u/d),Y=Math.round(160-245*(y*cp-t*sp)/d)
 if(X<0||X>=600||Y<0||Y>=320)continue
 for(let j=Math.max(0,Y-3);j<=Math.min(319,Y+3);j++)for(let i=Math.max(0,X-3);i<=Math.min(599,X+3);i++){
 let p=j*600+i;if(d>=buf[p])continue;buf[p]=d
 frame.data[4*p]=rgb[s];frame.data[4*p+1]=rgb[s+1];frame.data[4*p+2]=rgb[s+2];frame.data[4*p+3]=255
 }}
 a.putImageData(frame,0,0)}
 el.onpointerdown=e=>{start=[theta,phi,e.clientX,e.clientY];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(start){theta=start[0]+(start[2]-e.clientX)*.009;phi=Math.min(pi/2,Math.max(-pi/2,start[1]+(e.clientY-start[3])*.009));drawView()}}
 el.onpointerup=el.onpointercancel=()=>start=null;slider.oninput=drawView;drawView()
}
id('sphere').onclick=()=>reconstruct(false)
id('sweep').onclick=()=>reconstruct(true)
})()
