export function layout(w,h,W,H,mode,zoom=1,swap=false,format='sbs'){
 const pair=mode==='sbs'||mode==='half',top=mode==='tb'
 const sw=w/(pair?2:1),sh=h/(top?2:1),pw=(format==="normal"||format==="tb")?W:W/2,ph=format==="tb"?H/2:H,aspect=sw/sh*(mode==='half'?2:1)
 const dw=Math.min(pw,ph*aspect)*zoom,dh=dw/aspect
 return (format==="normal"?[0]:[0,1]).map(i=>{
  const j=swap?1-i:i
  return [pair?j*sw:0,top?j*sh:0,sw,sh,(format==="tb"?0:i*pw)+(pw-dw)/2,(format==="tb"?i*ph:0)+(ph-dh)/2,dw,dh]
 })
}
export function paintFlat(ctx,w,h,mode,zoom,swap,draw,format){
 const {width:W,height:H}=ctx.canvas
 ctx.fillStyle='black';ctx.fillRect(0,0,W,H)
 layout(w,h,W,H,mode,zoom,swap,format).forEach((args,i)=>{
  ctx.save();ctx.beginPath();ctx.rect(...(format==='tb'?[0,i*H/2,W,H/2]:format==='normal'?[0,0,W,H]:[i*W/2,0,W/2,H]));ctx.clip()
  try{draw(ctx,...args)}finally{ctx.restore()}
 })
}
