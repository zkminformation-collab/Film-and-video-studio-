// Relative inverse depth is unitless. The baseline scales a virtual camera pair.
export function calibrate(depth,auto,previous){
 const {data}=depth
 if(!auto)return {center:.5,gain:1}
 const bins=new Uint32Array(256)
 for(const d of data)bins[d]++
 function quantile(q){
  let n=0
  for(let i=0;i<256;i++){n+=bins[i];if(n>=data.length*q)return i/255}
 }
 const center=quantile(.5),gain=Math.min(1.25,1/Math.max(.8,quantile(.97)-quantile(.03)))
 return previous?{center:.85*previous.center+.15*center,gain:.85*previous.gain+.15*gain}:{center,gain}
}
export function stereoPair(src,w,h,depth,opt,cal){
 const {data,W,H}=depth
 const pair=new Uint8ClampedArray(8*w*h),pixels=new Uint32Array(pair.buffer)
 const original=new Uint32Array(src.buffer,src.byteOffset,w*h)
 const z=new Float32Array(w),dep=new Float32Array(w)
 const scale=w*opt.strength*opt.baseline/64*cal.gain
 const center=cal.center+opt.offset
 const step=Math.max(1,Math.ceil(w*.025))
 for(let y=0;y<h;y++){
  const fy=Math.max(0,Math.min(H-1,(y+.5)*H/h-.5)),row=Math.floor(fy)*W,next=Math.min((H-1)*W,row+W),ty=fy%1
  for(let x=0;x<w;x++){
   const fx=Math.max(0,Math.min(W-1,(x+.5)*W/w-.5)),a=Math.floor(fx),b=Math.min(W-1,a+1),tx=fx%1
   dep[x]=((data[row+a]*(1-tx)+data[row+b]*tx)*(1-ty)+(data[next+a]*(1-tx)+data[next+b]*tx)*ty)/255
  }
  for(let eye=0;eye<2;eye++){
   const base=(2*y+eye)*w,sign=(eye===0)!==opt.swap?1:-1
   z.fill(-1);pixels.fill(0xff000000,base,base+w)
   for(let x=0;x<w;x++){
    const d=dep[x],dst=x+sign*Math.max(-step,Math.min(step,Math.round(scale*(d-center))))
    if(dst<0||dst>=w||z[dst]>d)continue
    pixels[base+dst]=original[y*w+x];z[dst]=d
   }
   if(!opt.fill)continue
   // At a disocclusion extend the farther edge instead of smearing the foreground.
   for(let x=0;x<w;){
    if(z[x]>=0){x++;continue}
    const left=x-1
    while(x<w&&z[x]<0)x++
    const right=x
    if(left<0&&right===w)continue
    for(let i=left+1;i<right;i++){
     const pick=left<0?right:right===w?left:Math.abs(z[left]-z[right])<.03?(i-left<right-i?left:right):z[left]<z[right]?left:right
     pixels[base+i]=pixels[base+pick]
    }
   }
  }
 }
 return pair
}
export function renderStereo(target,source,opt,previous,eye='pair',project=null){
 const {width:W,height:H}=target.canvas
 const a=source.width/source.height
 const sphere=opt.projection!=='sbs'&&eye==='pair'
 const bound=sphere?Math.min(W/2,H):H
 const w=Math.max(2,Math.round(Math.min(W/2,bound*a)*(sphere?1:opt.zoom))),h=Math.max(2,Math.round(w/a))
 const temp=document.createElement('canvas');temp.width=w;temp.height=h
 const ctx=temp.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,w,h)
 const cal=calibrate(opt.depth,opt.auto,previous)
 const pixels=stereoPair(ctx.getImageData(0,0,w,h).data,w,h,opt.depth,opt,cal)
 temp.width=2*w;ctx.putImageData(new ImageData(pixels,2*w,h),0,0)
 if(sphere){
  project(temp,target,{...opt,mode:'sbs',format:opt.projection,swap:false,yaw:0,pitch:0})
  return cal
 }
 target.fillStyle='black';target.fillRect(0,0,W,H)
 const count=eye==='pair'?2:1
 for(let i=0;i<count;i++){
  const box=W/count,which=eye==='right'?1:i
  target.save();target.beginPath();target.rect(i*box,0,box,H);target.clip()
  target.drawImage(temp,which*w,0,w,h,i*box+(box-w)/2,(H-h)/2,w,h);target.restore()
 }
 return cal
}
