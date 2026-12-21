const roleLogic=(()=>{
 function merge(rows){
  const out=[]
  for(const [a,b] of rows.slice().sort((x,y)=>x[0]-y[0])){
   if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a)continue
   if(out.length&&a<=out.at(-1)[1]+.001)out.at(-1)[1]=Math.max(out.at(-1)[1],b)
   else out.push([a,b])
  }
  return out
 }
 function next(rows,t){
  const row=rows.find(([a,b])=>t<b)
  return row?Math.max(t,row[0]):null
 }
 // Compare a small RGB reference against candidate patches in the original frame.
 function patch(p,w,h,x,y,r){
  const out=[]
  for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
   const q=4*(Math.max(0,Math.min(h-1,Math.round(y+j*r/3)))*w+Math.max(0,Math.min(w-1,Math.round(x+i*r/3))))
   out.push(p[q],p[q+1],p[q+2])
  }
  return out
 }
 function match(p,w,h,ref){
  let best=Infinity,point
  for(const r of [ref.r,Math.round(ref.r*.78),Math.round(ref.r*1.25)]){
   const step=Math.max(2,Math.round(r/3))
   for(let y=r;y<h-r;y+=step)for(let x=r;x<w-r;x+=step){
    let d=0,k=0
    for(let j=-3;j<=3&&d<best;j++)for(let i=-3;i<=3;i++){
     const q=4*(Math.round(y+j*r/3)*w+Math.round(x+i*r/3))
     for(let c=0;c<3;c++)d+=Math.abs(ref.data[k++]-p[q+c])
    }
    if(d<best){best=d;point={x,y,r,error:d/147}}
   }
  }
  return point
 }
 function path(points,t){
  if(!points.length)return null
  const i=points.findIndex(p=>p.t>=t)
  if(i<0)return points.at(-1)
  if(i===0)return points[0]
  const a=points[i-1],b=points[i],f=(t-a.t)/(b.t-a.t)
  return {yaw:a.yaw+((b.yaw-a.yaw+3*Math.PI)%(2*Math.PI)-Math.PI)*f,pitch:a.pitch+(b.pitch-a.pitch)*f}
 }
 return {merge,next,match,patch,path}
})()
