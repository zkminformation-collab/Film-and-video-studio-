// A deterministic five-second RGBA layer and mono 24 kHz effects bus.
export const W=384,H=216,rate=24000
export const visuals=['fire','smoke','blast','lightning','arrows','rain','dust']
export const sounds=['fire','blast','thunder','arrows','hooves','battle','rain','wind','river']
export function validateFX(value){
 if(value==null)return null
 const {visual,sound,level}=value
 if(!Number.isInteger(level)||level<0||level>100||!Array.isArray(visual)||!Array.isArray(sound)||
   visual.length>visuals.length||sound.length>sounds.length||visual.some(x=>!visuals.includes(x))||sound.some(x=>!sounds.includes(x)))throw Error('Invalid effects')
 return {visual:[...new Set(visual)],sound:[...new Set(sound)],level}
}
export function inferFX(scene,level=50){
 const text=[scene.action,scene.environment?.cue].join(' ')
 const visual=new Set(),sound=new Set()
 for(const [pattern,v,s] of [
  [/ಬೆಂಕಿ|ಜ್ವಾಲೆ|firelight|flame/i,'fire','fire'],[/ಹೊಗೆ|smoke/i,'smoke',''],
  [/ಸ್ಫೋಟ|explosion/i,'blast','blast'],[/ಮಿಂಚು|ಗುಡುಗು|lightning|storm/i,'lightning','thunder'],
  [/ಬಾಣ|arrow/i,'arrows','arrows'],[/ಮಳೆ|\brain\b|storm/i,'rain','rain'],
  [/ಧೂಳ|dust/i,'dust','wind'],[/ಗಾಳಿ|wind/i,'','wind'],[/ನದಿ|river/i,'','river'],
  [/ಕುದುರೆ|ರಥ|horses?|chariot/i,'','hooves'],[/ಯುದ್ಧ|ಗದೆ|ಕತ್ತಿ|battlefield|sword/i,'','battle']
 ])if(pattern.test(text)){if(v)visual.add(v);if(s)sound.add(s)}
 return {visual:[...visual],sound:[...sound],level}
}
function rng(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const {sin,cos,exp,PI}=Math
export function layer(fx,t){
 const buf=new Uint8ClampedArray(W*H*4),random=rng(1387)
 function pixel(x,y,r,g,b,a){
  x=Math.floor(x);y=Math.floor(y)
  if(x<0||x>=W||y<0||y>=H||a<=0)return
  const i=(y*W+x)*4,k=Math.min(1,a),old=buf[i+3]/255*(1-k),total=k+old
  buf[i]=(r*k+buf[i]*old)/total;buf[i+1]=(g*k+buf[i+1]*old)/total;buf[i+2]=(b*k+buf[i+2]*old)/total;buf[i+3]=total*255
 }
 function haze(x,y,w,h,r,g,b,a){
  for(let j=Math.max(0,Math.floor(y-h));j<=Math.min(H-1,y+h);j++)
   for(let i=Math.max(0,Math.floor(x-w));i<=Math.min(W-1,x+w);i++){
    const f=1-((i-x)/w)**2-((j-y)/h)**2
    if(f>0)pixel(i,j,r,g,b,a*f*f)
   }
 }
 function streak(x,y,dx,dy,r,g,b,a){
  const length=Math.max(1,Math.ceil(Math.hypot(dx,dy)))
  for(let j=0;j<=length;j++)pixel(x+dx*j/length,y+dy*j/length,r,g,b,a)
 }
 const has=x=>fx.visual.includes(x)
 if(has('dust')||has('smoke')){
  const smoke=has('smoke')
  for(let i=0;i<35;i++){
   const u=(t*.19+random())%1
   const x=smoke?45+u*70+random()*47+11*sin(7*u):((random()*550+t*58)%550)-80
   haze(x,smoke?225-u*176:190+random()*30-u*50,46+45*u,30+40*u,smoke?53:215,smoke?54:162,smoke?60:98,.14*sin(u*PI))
  }
 }
 if(has('rain'))for(let i=0;i<610;i++){
  const z=random(),y=(random()*240+t*(146+225*z))%240
  streak((random()*450-y*.23+450)%450,y,-1-z,4+6*z,200,225,249,.12+.35*z)
 }
 if(has('fire')){
  for(let i=0;i<130;i++){
   const u=(random()+t*(.8+random()))%1
   const x=random()*W+sin(u*5+i)*8
   haze(x,H+6-u*(20+random()*40),8+10*(1-u),12+12*u,255,65+148*(1-u),8,(1-u)*.75)
  }
  for(let i=0;i<95;i++){
   const u=(random()+t*.54)%1
   streak(random()*W+u*38+4*sin(u*10),H-u*110,1,-1,255,170,47,.9*(1-u))
  }
 }
 if(has('blast')){
  const u=t-1.5
  if(u>=0){
   haze(282,143,130,119,255,198,99,.93*exp(-4*u))
   for(let i=0;i<60;i++){
    const a=random()*PI*2,l=random()*55*(1-exp(-5*u))
    haze(282+cos(a)*l,143+sin(a)*l-27*u,15+u*16,16+u*22,65+190*exp(-2*u),56+108*exp(-3*u),48,.68*exp(-1.15*u))
   }
   for(let i=0;i<110;i++){
    const a=random()*PI*2,v=50+random()*220
    streak(282+v*u*cos(a),143+v*u*sin(a)+88*u*u,7*cos(a),7*sin(a),255,185,57,exp(-2*u))
   }
  }
 }
 if(has('lightning')){
  const u=t-1
  if(u>=0&&u<.48){
   const strength=exp(-7*u)
   haze(140,25,350,330,182,215,255,.68*strength)
   let x=150
   for(let y=0;y<150;y+=5){
    const dx=(random()-.55)*19
    haze(x,y,16,17,110,167,255,.42*strength)
    streak(x,y,dx,5,255,255,255,strength)
    if(y%25===0)streak(x,y,dx+18,16,219,235,255,.65*strength)
    x+=dx
   }
  }
 }
 if(has('arrows'))for(let i=0;i<11;i++){
  const u=t-.45-i*.33
  if(u<0||u>1.1)continue
  const x=455*u-12,y=40+i*11+100*u*(u-.72),dy=100*(2*u-.72)/455
  streak(x,y,-48,-48*dy,64,39,23,.95);streak(x,y-1,-34,-34*dy,249,197,118,.68)
  for(const k of [-1,1]){streak(x,y,-7,-7*dy+k*3,201,207,221,1);streak(x-36,y-36*dy,-12,-12*dy+k*3,202,89,43,.97)}
 }
 return buf
}
export function bus(fx,voiceSeconds=0){
 const out=new Int16Array(rate*5),rand=rng(4721),active=new Set(fx.sound)
 let low=0,mid=0,slow=0
 for(let i=0;i<out.length;i++){
  const t=i/rate,n=rand()*2-1
  low+=.026*(n-low);mid+=.23*(n-mid);slow+=.009*(n-slow)
  let sample=0
  if(active.has('wind'))sample+=low*(.65+.35*sin(4*t))
  if(active.has('river'))sample+=mid*(.28+.06*cos(7*t))
  if(active.has('rain'))sample+=.1*n+.17*mid+(rand()<.002?.24:0)
  if(active.has('fire'))sample+=.42*low+(rand()<.004?n*.55:0)
  for(const [type,start] of [['blast',1.5],['thunder',1.32]]){
   const u=t-start
   if(active.has(type)&&u>=0)sample+=exp(-u*(type==='blast'?2.7:1.4))*(slow*3.6+low+exp(-u*18)*(.52*n+.48*sin(2*PI*(92*u-60*u*u))))
  }
  if(active.has('hooves'))for(const offset of [0,.116,.288,.365]){
   const u=(t+.62-offset)%.62
   sample+=exp(-38*u)*(.33*sin(2*PI*(132-83*offset)*u)+.43*mid)
  }
  if(active.has('battle')){
   const u=(t+.48)%.81
   sample+=.32*low+exp(-u*12)*(.13*sin(8880*u)+.105*sin(14734*u)+.29*mid)
  }
  if(active.has('arrows')&&t>.45&&t<4.82){
   const u=(t-.45)%.33
   sample+=exp(-((u-.16)**2)*182)*(.12*sin(2*PI*(1450*u-1310*u*u))+.29*mid)
  }
  const duck=voiceSeconds>0?.24+.76*Math.min(1,Math.max(0,(t-voiceSeconds)/.3)):1
  out[i]=Math.round(29000*Math.tanh(sample)*duck*fx.level/100*Math.min(1,t*35,(5-t)*35))
 }
 return out
}
