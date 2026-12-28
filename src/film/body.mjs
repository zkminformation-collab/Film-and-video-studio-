import * as T from 'three'

// Metres, Y up, looking towards +Z. Segment lengths stay constant.
export function createBody(){
 const root=new T.Group(), pelvis=new T.Group(), torso=new T.Group()
 root.add(pelvis);pelvis.add(torso)
 const finish=new T.MeshStandardMaterial({color:0x73c6c4,roughness:.42,metalness:.28})
 const trim=new T.MeshStandardMaterial({color:0xf4bd71,roughness:.5})
 const dark=new T.MeshStandardMaterial({color:0x23364c,roughness:.55})
 const sphere=new T.SphereGeometry(1,24,18)
 function oval(parent,x,y,z,w,h,d,mat=finish){
  const obj=new T.Mesh(sphere,mat)
  obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);return obj
 }
 function joint(parent,x,y,z,r){
  const node=new T.Group();parent.add(node);node.position.set(x,y,z)
  oval(node,0,0,0,r,r,r,dark);return node
 }
 oval(pelvis,0,.025,0,.177,.112,.12,dark)
 oval(torso,0,.19,0,.144,.18,.097)
 oval(torso,0,.36,0,.207,.168,.134)
 oval(torso,0,.39,.12,.048,.042,.012,trim)
 const neck=joint(torso,0,.535,0,.064)
 oval(neck,0,.139,0,.099,.134,.112,trim)
 oval(neck,0,.148,.068,.096,.044,.057,dark)
 const mouth=oval(neck,0,.096,.107,.032,.003,.008,dark)
 function speak(amount,spread){
  mouth.scale.set(.032*(1+.28*spread),.003+amount*.016,.008)
  mouth.position.y=.096-amount*.008
 }
 const limbs=[-1,1].map(side=>{
  const hip=joint(pelvis,.098*side,0,0,.071)
  oval(hip,0,-.19,0,.083,.202,.089)
  const knee=joint(hip,0,-.43,0,.061)
  oval(knee,0,-.205,-.015,.058,.184,.066)
  const ankle=joint(knee,0,-.43,0,.044)
  oval(ankle,0,-.031,.055,.061,.049,.136,dark)
  const shoulder=joint(torso,side*.215,.416,0,.069)
  oval(shoulder,0,-.146,0,.055,.152,.06)
  const elbow=joint(shoulder,0,-.308,0,.043)
  oval(elbow,0,-.126,0,.048,.124,.047)
  oval(elbow,0,-.322,0,.044,.081,.048,trim)
  return {side,hip,knee,ankle,shoulder,elbow}
 })
 function pose(mode,seconds){
  const run=mode==='run', gait=run||mode==='walk',guard=mode==='guard',strike=mode==='strike'
  const phase=seconds*Math.PI*2*(run?1.48:gait?.89:.62)
  const reach=strike?Math.pow((1-Math.cos(phase))*.5,3):0
  const crouch=guard||strike
  const depth=gait?(run?.777:.817)+(run?.057:.023)*Math.cos(2*phase):crouch?.716:.847+.003*Math.sin(phase)
  pelvis.position.set(gait?.026*Math.cos(phase):0,depth+.08,reach*.105)
  torso.rotation.set(run?.25:crouch?.15:.013*Math.cos(phase),crouch?.42-reach*.85:.105*Math.sin(phase)*(gait?1:.2),0)
  neck.rotation.set(-torso.rotation.x*.68,-torso.rotation.y*.65,0)
  for(const {side,hip,knee,ankle,shoulder,elbow} of limbs){
   const swing=side*Math.sin(phase)
   const lift=gait?Math.max(0,-side*Math.cos(phase))**2*(run?.27:.115):0
   const z=gait?(run?.36:.25)*swing-(run?lift*.58:0):crouch?side*.24-reach*.105:0
   const y=depth-lift
   const bend=Math.acos(Math.min(1,Math.hypot(y,z)/.86))
   hip.rotation.x=-Math.atan2(z,y)-bend
   knee.rotation.x=2*bend
   ankle.rotation.x=-hip.rotation.x-knee.rotation.x+lift*1.6
   shoulder.rotation.z=.105*side
   shoulder.rotation.x=gait?(run?.92:.53)*swing+(run?.48:.12):crouch?-.43:.05
   elbow.rotation.x=run?-1.35:gait?-.39:crouch?-2.04:-.18
   if(side===-1&&strike){shoulder.rotation.x-=1.13*reach;elbow.rotation.x+=1.84*reach}
  }
 }
 pose('idle',0)
 return {root,pose,limbs,speak}
}
