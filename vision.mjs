const models=new Map()
export async function model(path){
 if(!models.has(path))models.set(path,(async()=>{
  const ort=globalThis.ort
  ort.env.wasm.numThreads=1
  ort.env.wasm.wasmPaths=new URL('/cinema/',location.href).href
  const r=await fetch('https://huggingface.co/'+path,{credentials:'omit',referrerPolicy:'no-referrer'})
  if(!r.ok)throw Error('AI ಮಾದರಿ ಡೌನ್‌ಲೋಡ್ ವಿಫಲ')
  return ort.InferenceSession.create(await r.arrayBuffer(),{executionProviders:['wasm']})
 })().catch(e=>{models.delete(path);throw e}))
 return models.get(path)
}
export function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d',{willReadFrequently:true})
}
export function detectionBoxes(logits,boxes){
 const n=boxes.length/4,k=logits.length/n,out=[]
 for(let i=0;i<n;i++){
  const row=logits.subarray(i*k,(i+1)*k)
  const peak=Math.max(...row),id=row.indexOf(peak)
  if(id===k-1||!id)continue
  let sum=0
  for(const l of row)sum+=Math.exp(l-peak)
  if(1/sum<.52)continue
  const [cx,cy,w,h]=boxes.subarray(i*4,i*4+4)
  out.push({id,x:cx-w/2,y:cy-h/2,w,h,score:1/sum})
 }
 return out.sort((a,b)=>b.score-a.score)
}
export async function detect(image){
 const s=await model('Xenova/yolos-tiny/resolve/main/onnx/model_quantized.onnx')
 const W=512,H=512,n=W*H,ctx=surface(W,H)
 ctx.drawImage(image,0,0,W,H)
 const rgba=ctx.getImageData(0,0,W,H).data,data=new Float32Array(n*3)
 for(let i=0;i<n;i++)for(let j=0;j<3;j++)data[n*j+i]=(rgba[4*i+j]/255-[.485,.456,.406][j])/[.229,.224,.225][j]
 const x=new globalThis.ort.Tensor('float32',data,[1,3,H,W])
 const res=await s.run({[s.inputNames[0]]:x})
 try{return detectionBoxes(res.logits.data,res.pred_boxes.data)}
 finally{x.dispose();for(const t of Object.values(res))t.dispose()}
}
export function gray(p){
 const a=new Uint8Array(p.length/4)
 for(let i=0;i<a.length;i++)a[i]=(p[i*4]*77+p[i*4+1]*150+p[i*4+2]*29)>>8
 return a
}
export function motion(a,b,w,h){
 let diff=0
 for(let i=0;i<a.length;i++)diff+=Math.abs(a[i]-b[i])
 const cut=diff/a.length>46,vectors=[]
 if(!cut)for(let y=10;y<h-10;y+=10)for(let x=10;x<w-10;x+=10){
  let best=Infinity,dx=0,dy=0,lo=255,hi=0
  for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
   const v=a[(y+j)*w+x+i];lo=Math.min(lo,v);hi=Math.max(hi,v)
  }
  if(hi-lo<18)continue
  for(let v=-5;v<=5;v++)for(let u=-5;u<=5;u++){
   let cost=Math.abs(u)+Math.abs(v)
   for(let j=-3;j<=3;j+=2)for(let i=-3;i<=3;i+=2)cost+=Math.abs(a[(y+j)*w+x+i]-b[(y+j+v)*w+x+i+u])
   if(cost<best){best=cost;dx=u;dy=v}
  }
  if(best<500)vectors.push({x,y,dx,dy})
 }
 const median=k=>vectors.length?vectors.map(v=>v[k]).sort((x,y)=>x-y)[vectors.length>>1]:0
 return {cut,vectors,dx:median('dx'),dy:median('dy'),diff:diff/a.length}
}
export function follow(point,flow){
 if(flow.cut||!point)return null
 const local=flow.vectors.filter(v=>Math.hypot(v.x-point.x,v.y-point.y)<21)
 if(!local.length)return null
 const avg=k=>local.reduce((s,v)=>s+v[k],0)/local.length
 return {x:point.x+avg('dx'),y:point.y+avg('dy')}
}
export function depthImage(depth){
 const {W,H,data}=depth,ctx=surface(W,H),p=ctx.createImageData(W,H)
 for(let i=0;i<data.length;i++){p.data.fill(data[i],i*4,i*4+3);p.data[i*4+3]=255}
 ctx.putImageData(p,0,0);return ctx.canvas
}
export function foreground(src,depth,threshold){
 const {width:w,height:h}=src,ctx=surface(w,h),mask=surface(depth.W,depth.H),m=mask.createImageData(depth.W,depth.H)
 for(let i=0;i<depth.data.length;i++)m.data[4*i+3]=(depth.data[i]-threshold+12)*10.6
 mask.putImageData(m,0,0)
 ctx.drawImage(src,0,0);ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask.canvas,0,0,w,h)
 ctx.globalCompositeOperation='destination-over';ctx.fillStyle='black';ctx.fillRect(0,0,w,h)
 return ctx.canvas
}
export async function upscale(src){
 const s=await model('onnxmodelzoo/super-resolution-10/resolve/main/super-resolution-10.onnx')
 const {width:w,height:h}=src,out=surface(2*w,2*h),tile=surface(224,224),high=surface(672,672)
 for(let y=0;y<h;y+=208)for(let x=0;x<w;x+=208){
  tile.clearRect(0,0,224,224);tile.drawImage(src,8-x,8-y)
  const lum=gray(tile.getImageData(0,0,224,224).data)
  const t=new globalThis.ort.Tensor('float32',Float32Array.from(lum,v=>v/255),[1,1,224,224])
  const res=await s.run({[s.inputNames[0]]:t}),r=res[s.outputNames[0]]
  try{
   if(r.data.length!==672*672)throw Error('Upscale dimensions')
   high.drawImage(tile.canvas,0,0,672,672)
   const img=high.getImageData(0,0,672,672),base=gray(img.data)
   for(let i=0;i<base.length;i++){
    const d=r.data[i]*255-base[i]
    for(let j=0;j<3;j++)img.data[i*4+j]+=d
   }
   high.putImageData(img,0,0)
   out.drawImage(high.canvas,24,24,624,624,x*2,y*2,416,416)
  }finally{t.dispose();r.dispose()}
 }
 return out.canvas
}
