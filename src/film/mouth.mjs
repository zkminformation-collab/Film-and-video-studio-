// Match the moving upper and lower rows of the Studio portrait grid.
export function lipRows(female){
 const cols=[]
 for(let i=0;i<=112;i++){
  const r=(i*640/112-(female?335:331))/51
  if(Math.abs(r)>=1)continue
  const top=Math.floor(100-(female?69-6*r*r:59-2*r*r)/3.2)*113+i
  cols.push({top,r})
 }
 return cols
}
export const shades=[0x582d30,0xb89986,0x41191f,0x270f19,0x692936,0x55222c]
export function strip(cols,read,open,row,out){
 const a=Math.min(1,open*4)
 let j=0
 for(const [index,{top,r}] of cols.entries()){
  const u=read(top),v=read(top+113)
  const center=Math.max(0,1-r*r)
  const width=Math.min(1,center*1.6)*a
  const tooth=Math.min(.25,.0026/(.002+.014*open))*center
  const t=.5+width*([.01,.065,.065+tooth,.13+tooth,.70+.18*r*r,.92,.99][row]-.5)
  out[j++]=u.x+(v.x-u.x)*t
  let y=0,total=0
  for(let k=-2;k<=2;k++){
   if(!cols[index+k])continue;const id=cols[index+k].top
   const weight=3-Math.abs(k)
   y+=weight*(read(id).y*(1-t)+read(id+113).y*t)
   total+=weight
  }
  out[j++]=y/total
  out[j++]=u.z+(v.z-u.z)*t+.00072
 }
}
export function installMouth(T,scene,data){
 const female=data.nodes?.[0]?.name==='heroine-1'
 if(!female&&data.nodes?.[0]?.name!=='hero-1')return
 const face=scene.getObjectByName('Portrait')
 if(face?.geometry?.attributes.position.count!==11413||face.morphTargetDictionary?.jawOpen!==0||face.morphTargetDictionary?.mouthPucker!==1)return
 const cols=lipRows(female),n=cols.length
 const parts=shades.map(color=>{
  const g=new T.BufferGeometry(),ids=[]
  for(let i=1;i<n;i++)ids.push(i-1,i,n+i-1,i,n+i,n+i-1)
  g.setIndex(ids)
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3))
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
  m.frustumCulled=false;m.visible=false;face.add(m);return m
 })
 const points=Array.from({length:2*n},()=>new T.Vector3())
 return ()=>{
  const open=face.morphTargetInfluences[0]
  for(const m of parts)m.visible=open>.045
  if(open<=.045)return
  const cache=new Map()
  cols.forEach(({top},i)=>[top,top+113].forEach((k,j)=>cache.set(k,face.getVertexPosition(k,points[i*2+j]))))
  parts.forEach((m,k)=>{
   const p=m.geometry.attributes.position
   strip(cols,i=>cache.get(i),open,k,p.array)
   strip(cols,i=>cache.get(i),open,k+1,p.array.subarray(n*3))
   p.needsUpdate=true
  })
 }
}
