import * as T from 'three'

// Rasterize the same projected, posed mesh as the WebGL path; larger assets
// use their base colour if an embedded texture cannot be read.
export function cpuRenderer(canvas){
 const ctx=canvas.getContext('2d',{alpha:false})
 const maps=new WeakMap(),v=new T.Vector3(),mvp=new T.Matrix4(),view=new T.Matrix4(),normal=new T.Matrix3(),n=new T.Vector3()
 const light=new T.Vector3(-.43,.63,.67).normalize(),color=new T.Color()
 let pixels,depth,back,vertices=new Float32Array(0),last=0
 function setSize(w,h){
  w=Math.max(1,Math.floor(w));h=Math.max(1,Math.floor(h))
  if(back&&canvas.width===w&&canvas.height===h)return
  canvas.width=w;canvas.height=h
  const sky=ctx.createRadialGradient(w*.46,h*.35,0,w*.46,h*.4,w*.7)
  sky.addColorStop(0,'#304d65');sky.addColorStop(1,'#091321')
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h)
  back=ctx.getImageData(0,0,w,h);pixels=ctx.createImageData(w,h);depth=new Float32Array(w*h)
 }
 function texture(map){
  if(!map?.image)return
  if(maps.has(map))return maps.get(map)
  let im
  try{
   const c=document.createElement('canvas'),s=Math.min(1,1024/Math.max(map.image.width,map.image.height))
   c.width=Math.max(1,Math.round(map.image.width*s));c.height=Math.max(1,Math.round(map.image.height*s))
   const b=c.getContext('2d');b.drawImage(map.image,0,0,c.width,c.height)
   im=b.getImageData(0,0,c.width,c.height)
  }catch{}
  maps.set(map,im);return im
 }
 function mesh(obj,w,h){
  const geo=obj.geometry,attr=geo.attributes,count=attr.position?.count
  if(!count||!obj.getVertexPosition)return
  const mat=Array.isArray(obj.material)?obj.material[0]:obj.material
  if(!mat?.visible)return
  const tex=attr.uv&&texture(mat.map),p=pixels.data,indices=geo.index?.array
  const len=indices?.length||count
  if(vertices.length<count*6)vertices=new Float32Array(count*6)
  const a=vertices
  view.multiplyMatrices(currentCamera.matrixWorldInverse,obj.matrixWorld)
  normal.getNormalMatrix(view);mvp.multiplyMatrices(currentCamera.projectionMatrix,view)
  color.copy(mat.color||white).convertLinearToSRGB()
  const red=color.r,green=color.g,blue=color.b
  for(let i=0;i<count;i++){
   obj.getVertexPosition(i,v)
   const e=mvp.elements,d=e[3]*v.x+e[7]*v.y+e[11]*v.z+e[15],k=i*6
   if(d<=.02){a[k+2]=0;continue}
   v.applyMatrix4(mvp)
   a[k]=(1+v.x)*w*.5;a[k+1]=(1-v.y)*h*.5;a[k+2]=1/d
   if(attr.normal){
    n.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal)
    a[k+3]=.56+.49*Math.max(0,n.dot(light))+.17*Math.pow(1-Math.abs(n.z),3)
   }else a[k+3]=.94
   if(tex){a[k+4]=attr.uv.getX(i)/d;a[k+5]=attr.uv.getY(i)/d}
  }
  for(let i=0;i<len-2;i+=3){
   const A=6*(indices?indices[i]:i),B=6*(indices?indices[i+1]:i+1),C=6*(indices?indices[i+2]:i+2)
   const z0=a[A+2],z1=a[B+2],z2=a[C+2]
   if(!z0||!z1||!z2)continue
   const x=a[A],y=a[A+1],bx=a[B]-x,by=a[B+1]-y,cx=a[C]-x,cy=a[C+1]-y,det=bx*cy-by*cx
   if(Math.abs(det)<.001)continue
   const x0=Math.max(0,Math.ceil(Math.min(x,a[B],a[C]))),x1=Math.min(w-1,Math.floor(Math.max(x,a[B],a[C])))
   const y0=Math.max(0,Math.ceil(Math.min(y,a[B+1],a[C+1]))),y1=Math.min(h-1,Math.floor(Math.max(y,a[B+1],a[C+1])))
   const inv=1/det
   for(let j=y0;j<=y1;j++)for(let l=x0;l<=x1;l++){
    const u=((l-x)*cy-(j-y)*cx)*inv,b=((j-y)*bx-(l-x)*by)*inv,r=1-u-b
    if(u<-.00001||b<-.00001||r<-.00001)continue
    const z=r*z0+u*z1+b*z2,idx=j*w+l
    if(z<=depth[idx])continue
    const s=a[A+3]*r+a[B+3]*u+a[C+3]*b
    let R=255,G=255,Bc=255
    if(tex){
     const tx=(a[A+4]*r+a[B+4]*u+a[C+4]*b)/z,ty=(a[A+5]*r+a[B+5]*u+a[C+5]*b)/z
     const offset=4*(Math.min(tex.width-1,Math.max(0,Math.floor(tx*tex.width)))+Math.min(tex.height-1,Math.max(0,Math.floor(ty*tex.height)))*tex.width)
     if(tex.data[offset+3]<Math.max(12,255*mat.alphaTest))continue
     R=tex.data[offset];G=tex.data[offset+1];Bc=tex.data[offset+2]
    }
    depth[idx]=z;p[4*idx]=R*red*s;p[4*idx+1]=G*green*s;p[4*idx+2]=Bc*blue*s
   }
  }
 }
 const white=new T.Color(0xffffff)
 let currentCamera
 function render(scene,camera){
  currentCamera=camera
  const w=canvas.width,h=canvas.height
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
  pixels.data.set(back.data);depth.fill(0)
  scene.traverseVisible(obj=>{if(obj.isMesh)mesh(obj,w,h)})
  ctx.putImageData(pixels,0,0)
 }
 return {setSize,render,setPixelRatio(){},setAnimationLoop(fn){
  function frame(t){requestAnimationFrame(frame);if(t-last>=40){last=t;fn(t)}}
  requestAnimationFrame(frame)
 }}
}
