
const $=s=>document.querySelector(s),id=s=>$('#'+s),v=$('video'),c=$('canvas'),panel=$('aside'),role=id('role'),mode=id('mode'),files={},controls={}
let timer,dual=true,yaw=0,pitch=0,base=null,latest=null,active=-1,duration=0,waiting=false
function note(m){id('msg').textContent=m;clearTimeout(timer);timer=setTimeout(()=>id('msg').textContent='',3500)}
function get(k){try{return localStorage.getItem('zk.'+k)}catch{}}
function set(k,s){try{localStorage.setItem('zk.'+k,s)}catch{}}
for(let i=0;i<20;i++)role.add(new Option(['ನಾಯಕ','ನಾಯಕಿ'][i]||'ಪಾತ್ರ '+(i+1),i))
for(const [key,name,min,max,d] of [['zoom','Zoom %',50,250,100],['sep','ಪರದೆ ಅಂತರ %',-25,25,0],['y','ಎತ್ತರ %',-30,30,0],['tilt','ಬಲ ಪರದೆ ಎತ್ತರ %',-15,15,0],['lens','Lens correction',-30,60,0],['light','ಬೆಳಕು %',20,160,100],['fov','180° / 360° FOV',60,120,90]]){
let l=document.createElement('label'),r=document.createElement('input'),t=document.createElement('span')
l.append(t,r);id('ranges').append(l);r.type='range';r.min=min;r.max=max;r.value=get(key)??d;r.defaultValue=d
r.oninput=()=>{controls[key]=+r.value;t.textContent=name+'   '+r.value;set(key,r.value)};r.oninput()}
for(let k of ['swap','gyro']){id(k).checked=get(k)==='true';id(k).onchange=()=>{set(k,id(k).checked);base=null;if(k==='gyro'&&!latest)note('ಸೆನ್ಸರ್ ಲಭ್ಯವಿಲ್ಲದಿದ್ದರೆ ಬೆರಳಿನಿಂದ ತಿರುಗಿಸಿ')}}
id('reset').onclick=()=>{$('#ranges').querySelectorAll('input').forEach(r=>{r.value=r.defaultValue;r.oninput()});for(let k of ['swap','gyro','grid','mask']){id(k).checked=false;set(k,false)}}
id('cfg').onclick=()=>{studio.hidden=true;panel.hidden=!panel.hidden};id('done').onclick=()=>panel.hidden=true
id('vr').onclick=()=>{dual=!dual;id('vr').classList.toggle('on',dual);id('vr').textContent=dual?'VR • ON':'VR • OFF'}
id('center').onclick=()=>{yaw=pitch=0;base=null}
window.pose=(a,b)=>{latest=[a,b];if(!base)base=latest}
function clean(){if(busy||active<0)return;panel.hidden=studio.hidden=true;document.body.classList.toggle('clean')}
id('hide').onclick=()=>{clean();if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{})}
let start
c.onpointerdown=e=>{start=[e.clientX,e.clientY,yaw,pitch];c.setPointerCapture(e.pointerId)}
c.onpointermove=e=>{if(!start||mode.selectedIndex<3)return;yaw=start[2]+(start[0]-e.clientX)*.006;if(mode.selectedIndex>=6)yaw=Math.max(-Math.PI/2,Math.min(Math.PI/2,yaw));pitch=start[3]+(e.clientY-start[1])*.006}
c.onpointerup=e=>{if(start&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<8)clean();start=null}
c.onpointercancel=()=>start=null
function run(){v.play().catch(()=>note('▶ ಒತ್ತಿ ಅಥವಾ ಬೇರೆ ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ'))}
function load(i,file){
if(waiting)return
let old=active,ts=v.currentTime||0,go=old<0||!v.paused,src=file?URL.createObjectURL(file):files[i]
waiting=true;v.pause()
function fail(){waiting=false;if(file)URL.revokeObjectURL(src);note('ವಿಡಿಯೋ ತೆರೆಯಲಾಗಿಲ್ಲ ಅಥವಾ ಅವಧಿ ಹೊಂದಿಲ್ಲ');v.onerror=v.onloadedmetadata=null;if(old>=0){role.value=old;v.src=files[old];v.currentTime=ts;if(go)run()}}
v.onerror=fail
v.onloadedmetadata=()=>{
if(!isFinite(v.duration)||!v.videoWidth||(Object.keys(files).some(k=>+k!==i)&&Math.abs(v.duration-duration)>.5))return fail()
waiting=false;v.onerror=()=>note('ವಿಡಿಯೋ ದೋಷ');v.onloadedmetadata=null
if(file&&files[i])URL.revokeObjectURL(files[i]);files[i]=src;active=i;role.value=i;role.options[i].text=role.options[i].text.replace(' ✓','')+' ✓'
duration=v.duration;id('seek').max=duration;v.currentTime=ts<duration?ts:0;v.playbackRate=parseFloat(id('speed').value);$('section').hidden=true;if(go)run()}
v.src=src}
$('input[type=file]').onchange=e=>{if(e.target.files.length)load(+role.value,e.target.files[0]);e.target.value=''}
role.onchange=()=>{if(waiting){role.value=active;return}if(files[role.value])load(+role.value);else note('ಈ ಪಾತ್ರಕ್ಕೆ + ವಿಡಿಯೋ ಒತ್ತಿ. ಈಗಿನ ದೃಶ್ಯ ಬದಲಾಗಿಲ್ಲ.')}
id('play').onclick=()=>active<0?note('ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ'):v.paused?run():v.pause()
for(let k of ['mask','auto']){id(k).checked=get(k)===null?k==='auto':get(k)==='true';id(k).onchange=()=>set(k,id(k).checked)}
let autoTimer
v.addEventListener('playing',()=>{
clearTimeout(autoTimer)
if(dual&&id('auto').checked&&!busy)autoTimer=setTimeout(()=>{
 if(!busy&&dual&&!v.paused&&panel.hidden&&studio.hidden&&id('auto').checked)document.body.classList.add('clean')
},2400)})
document.addEventListener('pointerdown',()=>clearTimeout(autoTimer),true)
document.addEventListener('keydown',e=>{if(busy||active<0||e.target.tagName==='INPUT')return
if(['MediaPlayPause',' '].includes(e.key)){e.preventDefault();id('play').click()}
if(e.key==='Escape')document.body.classList.remove('clean')})
v.addEventListener('ended',()=>document.body.classList.remove('clean'))
v.onplay=()=>id('play').textContent='Ⅱ';v.onpause=()=>id('play').textContent='▶'
id('speed').onchange=e=>v.playbackRate=parseFloat(e.target.value)
id('seek').oninput=e=>v.currentTime=+e.target.value
id('back').onclick=()=>v.currentTime=Math.max(0,v.currentTime-10)
id('next').onclick=()=>v.currentTime=Math.min(duration,v.currentTime+10)
v.ontimeupdate=()=>{let t=Math.floor(v.currentTime);id('clock').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');id('seek').value=v.currentTime}
const g=c.getContext('webgl',{alpha:false,antialias:false})
if(!g){$('section').hidden=true;v.controls=true;v.style='position:fixed;top:20%;width:100%;height:60%;opacity:1;z-index:1';note('WebGL ಇಲ್ಲ • ಸಾಮಾನ್ಯ ಪ್ಲೇಯರ್')}
else{
const p=g.createProgram()
function shader(type,s){let a=g.createShader(type);g.shaderSource(a,s);g.compileShader(a);if(!g.getShaderParameter(a,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(a));g.attachShader(p,a)}
shader(g.VERTEX_SHADER,'attribute vec2 pos; varying vec2 uv; void main(){uv=pos;gl_Position=vec4(pos,0.,1.);}')
shader(g.FRAGMENT_SHADER,`precision highp float;
varying vec2 uv;uniform sampler2D tex;uniform vec4 A,B,C,D;
void main(){
float eye=A.x>0.5?step(0.,uv.x):0.;
vec2 q=uv;if(A.x>0.5)q.x=2.*q.x+1.-2.*eye-(eye*2.-1.)*B.x;
q.y-=B.y+eye*B.z;
if(D.w>0.5 && A.x>0.5 && length(q*vec2(A.y,1.))>0.99){gl_FragColor=vec4(0.,0.,0.,1.);return;}
if(D.y>0.5&&(abs(q.x)<.006||abs(q.y)<.006||abs(length(q*vec2(A.y,1.))-.42)<.006)){gl_FragColor=vec4(.2,1.,.8,1.);return;}
q*=1.+B.w*dot(q,q);q/=A.w;
vec2 t;
if(C.x>2.5){
vec3 r=normalize(vec3(q*vec2(A.y,1.)*C.w,1.));
r.yz=mat2(cos(C.z),-sin(C.z),sin(C.z),cos(C.z))*r.yz;
float lon=mod(atan(r.x,r.z)+C.y+3.14159265,6.2831853)-3.14159265;
bool hemi=C.x>5.5;
if(hemi&&abs(lon)>1.57079633){gl_FragColor=vec4(0.,0.,0.,1.);return;}
t=vec2(.5+lon/(hemi?3.14159265:6.2831853),.5-asin(clamp(r.y,-1.,1.))/3.14159265);
}else{
t=.5+.5*q*vec2(max(1.,A.y/A.z),-max(1.,A.z/A.y));
if(any(lessThan(t,vec2(0.)))||any(greaterThan(t,vec2(1.)))){gl_FragColor=vec4(0.,0.,0.,1.);return;}}
if(D.x>.5)eye=1.-eye;
if(mod(C.x,3.)==1.)t.x=(eye+t.x)*.5;
if(mod(C.x,3.)==2.)t.y=(eye+t.y)*.5;
gl_FragColor=vec4(texture2D(tex,t).rgb*D.z,1.);}`)
g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));g.useProgram(p)
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW)
const a=g.getAttribLocation(p,'pos');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0)
g.bindTexture(g.TEXTURE_2D,g.createTexture());for(let k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE)
g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([7,13,27,255]))
const [A,B,C,D]=[...'ABCD'].map(k=>g.getUniformLocation(p,k))
let prev=-1
v.onloadeddata=()=>prev=-1
c.onwebglcontextlost=e=>{e.preventDefault();v.pause();note('WebGL ನಿಂತಿದೆ')};c.onwebglcontextrestored=()=>location.reload()
function draw(){
requestAnimationFrame(draw)
let scale=Math.min(devicePixelRatio,1920/innerWidth),w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
if(c.width!==w||c.height!==h){c.width=w;c.height=h;g.viewport(0,0,w,h)}
if(v.readyState>=2&&prev!==v.currentTime){prev=v.currentTime;g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,v)}
let m=mode.selectedIndex,z=controls,track=id('gyro').checked&&base
g.uniform4f(A,+dual,w/h/(dual?2:1),(v.videoWidth/v.videoHeight||1)*[1,.5,2][m%3],z.zoom/100)
g.uniform4f(B,z.sep/100,z.y/100,z.tilt/100,z.lens/100)
g.uniform4f(C,m===9?1:m,yaw+(track?latest[0]-base[0]:0),Math.max(-1.57,Math.min(1.57,pitch+(track?latest[1]-base[1]:0))),Math.tan(z.fov*Math.PI/360))
g.uniform4f(D,+id('swap').checked,+id('grid').checked,z.light/100,+id("mask").checked);g.drawArrays(g.TRIANGLES,0,3)}
draw()}
