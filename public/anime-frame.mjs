export function frame(c,keys,t,level,art,bg,visible=true){
 const i=Math.min(11,Math.floor(t/5)),a=keys[i],b=keys[Math.min(11,i+1)]
 const f=(1-Math.cos(Math.PI*(t/5-i)))/2
 const mix=k=>a[k]+(b[k]-a[k])*f
 function oval(x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
 }
 c.save()
 const z=mix('zoom')
 c.translate(480,270);c.scale(z,z);c.translate(-480+mix('pan'),-270)
 const sky=c.createLinearGradient(0,0,0,540)
 sky.addColorStop(0,a.sky);sky.addColorStop(1,'#fff0c4')
 c.fillStyle=sky;c.fillRect(-300,-200,1600,1000)
 oval(730,124,65,65,'#fff5ce')
 for(let j=-1;j<7;j++){
  oval(190*j,430,205,100+70*Math.sin(j*5),'#537c89')
  oval(220*j,525,250,120+45*Math.sin(j*3),'#214551')
 }
 if(bg)c.drawImage(bg,0,0,960,540)
 if(visible){
 c.save();c.translate(mix('x'),mix('y')+3*Math.sin(t*5))
 const ink='#17243f',skin='#ffcb99'
 function bone(x,y,angle,len,width,color){
  c.translate(x,y);c.rotate(angle);c.lineWidth=width;c.lineCap='round';c.strokeStyle=color
  c.beginPath();c.moveTo(0,0);c.lineTo(0,len);c.stroke();c.translate(0,len)
 }
 for(const d of [-1,1]){
  c.save();bone(14*d,68,d*(.12+.35*Math.sin(t*6)*Math.min(1,Math.abs(b.x-a.x)/70)),64,23,ink)
  oval(0,1,18,10,'#151a2d');c.restore()
 }
 oval(0,37,39,55,'#f26142')
 for(const d of [-1,1]){
  c.save();bone(d*29,10,d*(.4+mix(d===1?'left':'right')*.01745),42,22,'#f26142')
  bone(0,0,d*(.35+.2*Math.sin(t*4)),32,16,skin);oval(0,0,11,11,skin);c.restore()
 }
 oval(0,-54,64,65,ink);oval(0,-48,55,54,skin)
 for(let j=-2;j<=2;j++)oval(j*20,-90+Math.abs(j)*6,21,20,ink)
 for(const d of [-1,1]){oval(d*21,-47,6,t%3<.13?1:10,ink);oval(d*32,-30,9,4,'#ef9b80')}
 oval(0,-22,10,1+level*10,'#812e44')
 c.restore()
 }
 if(art)c.drawImage(art,0,0,960,540)
 c.restore()
}
export function amplitude(samples,t){
 let sum=0
 for(let i=Math.floor(t*24000),j=0;j<1200;j++)sum+=Math.abs(samples[i+j]||0)
 return Math.min(1,sum/1200000)
}
