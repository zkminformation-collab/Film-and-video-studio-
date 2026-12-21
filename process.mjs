import {surface,gray,motion,foreground,depthImage,upscale} from './vision.mjs'
import {estimator} from './depth.mjs'
export function processing(options){
 const tiny=surface(128,80),estimate=estimator()
 let last,ox=0,oy=0
 return async(src,t)=>{
  const w=src.videoWidth||src.width,h=src.videoHeight||src.height
  tiny.drawImage(src,0,0,128,80)
  const now=gray(tiny.getImageData(0,0,128,80).data)
  const flow=last?motion(last,now,128,80):{cut:true,dx:0,dy:0}
  last=now
  const base=surface(w,h)
  if(options.stable){
   ox=flow.cut?0:Math.max(-5,Math.min(5,ox*.82+flow.dx))
   oy=flow.cut?0:Math.max(-3,Math.min(3,oy*.82+flow.dy))
   base.drawImage(src,(-.05-ox/128)*w,(-.05-oy/80)*h,w*1.1,h*1.1)
  }else base.drawImage(src,0,0)
  let img=base.canvas,depth
  if(options.mask||options.map||options.stereo){
   depth=await estimate(img,w,h,flow.cut)
   if(options.mask)img=foreground(img,depth,options.threshold)
   if(options.map){base.drawImage(depthImage(depth),0,0,w,h);img=base.canvas}
  }
  if(options.expand){
   const x=surface(w,h)
   x.filter='blur('+Math.max(3,w/50)+'px)';x.drawImage(img,-w*.1,-h*.1,w*1.2,h*1.2)
   x.filter='none';x.drawImage(img,w*.1,h*.1,w*.8,h*.8);img=x.canvas
  }
  if(options.up)img=await upscale(img)
  if(options.expand&&options.stereo)depth=await estimate(img,img.width,img.height,true)
  return {img,depth,flow,t}
 }
}
export function cadence(VideoSample){
 let previous,oldTime
 return (src,sample,cut)=>{
  const t=sample.timestamp,dt=t-oldTime
  const frames=[]
  if(previous&&dt>0&&!cut){
   const mid=surface(src.width,src.height)
   mid.drawImage(previous,0,0);mid.globalAlpha=.5;mid.drawImage(src,0,0)
   frames.push(new VideoSample(mid.canvas,{timestamp:oldTime+dt/2,duration:dt/2}))
  }
  const copy=surface(src.width,src.height);copy.drawImage(src,0,0)
  previous=copy.canvas;oldTime=t
  frames.push(new VideoSample(src,{timestamp:t,duration:sample.duration/2}))
  return frames
 }
}
