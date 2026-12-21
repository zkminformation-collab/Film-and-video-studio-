export function layout(w,h,W,H,mode,zoom=1,swap=false){
 const pair=mode==='sbs'||mode==='half',top=mode==='tb'
 const sw=w/(pair?2:1),sh=h/(top?2:1),pw=W/2,aspect=sw/sh*(mode==='half'?2:1)
 const dw=Math.min(pw,H*aspect)*zoom,dh=dw/aspect
 return [0,1].map(i=>{
  const j=swap?1-i:i
  return [pair?j*sw:0,top?j*sh:0,sw,sh,i*pw+(pw-dw)/2,(H-dh)/2,dw,dh]
 })
}
export function paintFlat(ctx,w,h,mode,zoom,swap,draw){
 const {width:W,height:H}=ctx.canvas
 ctx.fillStyle='black';ctx.fillRect(0,0,W,H)
 layout(w,h,W,H,mode,zoom,swap).forEach((args,i)=>{
  ctx.save();ctx.beginPath();ctx.rect(i*W/2,0,W/2,H);ctx.clip()
  try{draw(ctx,...args)}finally{ctx.restore()}
 })
}
