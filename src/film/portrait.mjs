// Calibrated to the two Studio portrait grids, in texture pixels.
export function portrait(buffer,d){
 const mesh=d.meshes?.[0],p=mesh?.primitives?.[0],female=d.nodes?.[0]?.name==='heroine-1'
 if(!female&&d.nodes?.[0]?.name!=='hero-1')return
 if(d.nodes[1]?.name!=='Portrait'||d.nodes[1].mesh!==0||!p||p.targets||mesh.primitives.length!==1||d.buffers.length!==1)return
 const a=d.accessors[p.attributes.TEXCOORD_0],n=11413
 if(a?.count!==n||a.componentType!==5126||a.type!=='VEC2'||d.accessors[p.attributes.POSITION].count!==n||d.accessors[p.indices].count!==67200)return
 const v=d.bufferViews[a.bufferView],h=new DataView(buffer),start=h.getUint32(12,true)+28
 if((v.byteStride||8)!==8||v.byteLength!==n*8||h.getUint32(start-4,true)!==0x004e4942)return
 const uv=new Float32Array(buffer,start+(v.byteOffset||0)+(a.byteOffset||0),2*n)
 const names=['jawOpen','mouthPucker','mouthSmileLeft','mouthSmileRight','browInnerUp','browDownLeft','browDownRight']
 const arrays=names.map(()=>new Float32Array(n*3))
 const bell=x=>Math.exp(-x*x)
 for(let i=0;i<n;i++){
  const u=uv[2*i],v=uv[2*i+1]
  if(!(Math.abs(u-i%113/112)<.0001&&Math.abs(v-(1-Math.floor(i/113)/100))<.0001))return
  const x=u*640-(female?335:331),y=v*320
  const r=x/51,dy=y-(female?69-6*r*r:59-2*r*r),lip=bell(r)*bell(dy/22),gap=Math.max(0,1-r*r)
  const j=i*3
  arrays[0][j+1]=gap*(dy>0?.002*bell(dy/20):-.012*bell(dy/38))
  arrays[0][j+2]=-.002*gap*bell((dy+15)/22)
  arrays[1][j]=-.013*r*lip;arrays[1][j+2]=.006*lip
  const side=x>=0?0:1,corner=bell((Math.abs(x)-43)/26)*bell(dy/17)
  arrays[2+side][j]=Math.sign(x)*corner*.003
  arrays[2+side][j+1]=corner*.005
  const brow=bell((y-(female?184:170))/13)
  arrays[4][j+1]=.006*brow*bell(x/53)
  arrays[5+side][j+1]=-.004*brow*bell((Math.abs(x)-32)/30)
 }
 const bin=new Uint8Array(buffer,start)
 let offset=bin.length
 p.targets=arrays.map(arr=>{
  const min=[0,0,0],max=[0,0,0]
  arr.forEach((x,i)=>{const k=i%3;min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x)})
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:offset,byteLength:arr.byteLength,target:34962})-1
  offset+=arr.byteLength
  return {POSITION:d.accessors.push({bufferView,componentType:5126,type:'VEC3',count:n,min,max})-1}
 })
 mesh.extras={...mesh.extras,targetNames:names};mesh.weights=names.map(()=>0)
 d.buffers[0].byteLength=offset
 const json=new TextEncoder().encode(JSON.stringify(d)),length=(json.length+3)&~3
 const out=new Uint8Array(28+length+offset),header=new DataView(out.buffer)
 ;[0x46546c67,2,out.length,length,0x4e4f534a].forEach((x,i)=>header.setUint32(i*4,x,true))
 out.fill(32,20,20+length);out.set(json,20)
 header.setUint32(20+length,offset,true);header.setUint32(24+length,0x004e4942,true)
 let pos=28+length
 for(const arr of [bin,...arrays]){out.set(new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength),pos);pos+=arr.byteLength}
 return out.buffer
}
