let pending
async function init(){
 const ort=globalThis.ort
 if(!ort)throw Error('AI ಸಾಧನ ಲೋಡ್ ಆಗಿಲ್ಲ.')
 ort.env.wasm.numThreads=1
 ort.env.wasm.wasmPaths=new URL('/cinema/',location.href).href
 return ort.InferenceSession.create('/cinema/model.onnx',{executionProviders:['wasm']})
}
export function normalizeDepth(d,prev){
 let lo=Infinity,hi=-Infinity
 for(const v of d){if(!Number.isFinite(v))throw Error('Invalid depth');lo=Math.min(lo,v);hi=Math.max(hi,v)}
 const data=new Uint8Array(d.length)
 for(let i=0;i<d.length;i++){
  const x=hi>lo?255*(d[i]-lo)/(hi-lo):128
  data[i]=Math.round(prev?.length===data.length ? .75*x+.25*prev[i]:x)
 }
 return data
}
export function estimator(){
 let prev
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 return async(image,w,h,reset=false)=>{
  if(reset)prev=null
  const W=w>=h?252:140,H=w>=h?140:252,n=W*H
  canvas.width=W;canvas.height=H;ctx.drawImage(image,0,0,W,H)
  const rgb=ctx.getImageData(0,0,W,H).data,data=new Float32Array(n*3)
  for(let i=0;i<n;i++)for(let j=0;j<3;j++)data[n*j+i]=(rgb[4*i+j]/255-[.485,.456,.406][j])/[.229,.224,.225][j]
  pending??=init().catch(e=>{pending=null;throw e})
  const s=await pending
  const tensor=new globalThis.ort.Tensor('float32',data,[1,3,H,W])
  const result=await s.run({[s.inputNames[0]]:tensor})
  const depth=result[s.outputNames[0]]
  try{
   if(depth.data.length!==n)throw Error('Depth dimensions')
   prev=normalizeDepth(depth.data,prev)
   return {data:prev,W,H}
  }finally{depth.dispose();tensor.dispose()}
 }
}
