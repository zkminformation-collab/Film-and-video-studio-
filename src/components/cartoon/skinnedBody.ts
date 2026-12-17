import {proportions,type Measurements} from './bodyShape.ts';
import * as T from 'three';

// Bind in a neutral downward arm pose. Each ring blends the two adjacent joints.
type Ring=[number,number,number,number,number?];
export function buildBody(bust:T.Group,shape?:Measurements){
  const fit=proportions(shape);
  const shoulders=bust.getObjectByName('Shoulders')!;
  shoulders.scale.x=fit.chest;
  shoulders.scale.z=.52*fit.chest;
  const root=new T.Group();
  root.name='Performance';
  const joints:T.Bone[]=[];
  function bone(name:string,parent:T.Object3D,x:number,y:number,z=0){
    const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);joints.push(b);return b;
  }
  const hips=bone('Hips',root,0,.865);
  const body=bone('Spine',hips,0,0);
  const chest=bone('Chest',body,0,.30);
  const neck=bone('NeckJoint',chest,0,.265);
  const head=bone('Head',neck,0,.07);
  head.add(bust);
  const shirt=(bust.getObjectByName('Shoulders') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material.color;
  const skin=(bust.getObjectByName('Neck') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material.color;
  const legs=0x30394d;
  const female=bust.name.startsWith('heroine');
  const limbs=[-1,1].map(s=>{
    const side=s>0?'Left':'Right';
    const arm=bone(side+'Arm',chest,s*.177*fit.chest,.158);
    const elbow=bone(side+'ForeArm',arm,0,-.283);
    const hand=bone(side+'Hand',elbow,0,-.242);
    const fingers=Array.from({length:5},(_,i)=>bone(side+'Finger'+i,hand,i===0?-s*.024:0,i===0?-.022:-.075,(i-2)*.016));
    const leg=bone(side+'UpLeg',hips,s*.091*fit.hips,0);
    const knee=bone(side+'Leg',leg,0,-.414);
    const foot=bone(side+'Foot',knee,0,-.389);
    const toe=bone(side+'Toe',foot,0,-.035,.105);
    return {s,arm,elbow,hand,fingers,leg,knee,foot,toe};
  });
  root.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(joints);
  function loft(name:string,a:T.Bone,b:T.Bone,color:T.ColorRepresentation,rings:Ring[]){
    const geo=new T.BufferGeometry(),verts:number[]=[],weights:number[]=[],ids:number[]=[],faces:number[]=[];
    const off=a.getWorldPosition(new T.Vector3()),count=24;
    for(let j=0;j<rings.length;j++){
      const [y,w,d,t,z=0]=rings[j];
      const blend=Math.min(1,Math.max(0,(y-.11)/.23));
      const width=name==='Shirt'?fit.waist+(fit.chest-fit.waist)*blend:
        name==='Waist'?fit.hips:name.endsWith('Trousers')?fit.leg:
        name.includes('Arm')?fit.arm:1;
      const depth=name==='Shirt'||name==='Waist'?1+(width-1)*1.12:width;
      for(let i=0;i<count;i++){
        const theta=i*Math.PI*2/count;
        verts.push(off.x+w*width*Math.sin(theta),off.y+y,off.z+z+d*depth*Math.cos(theta));
        ids.push(joints.indexOf(a),joints.indexOf(b),0,0);weights.push(1-t,t,0,0);
        if(j){
          const k=(j-1)*count+i,l=(j-1)*count+(i+1)%count;
          faces.push(k,k+count,l,l,k+count,l+count);
        }
      }
    }
    geo.setIndex(faces);
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geo.computeVertexNormals();
    const mesh=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({color,roughness:.83}));
    mesh.name=name;mesh.frustumCulled=false;root.add(mesh);mesh.bind(skeleton,new T.Matrix4());
  }
  loft('Shirt',hips,chest,shirt,[[.494,0,0,1],[.469,.165,.09,1],[.427,.194,.112,1],[.369,.19,.124,.95],[.31,.179,.128,.8],[.216,female ? .141 : .165,.104,.5],[.118,.151,.106,.12],[.064,.165,.106,0],[.042,.17,.109,0],[.041,0,0,0]]);
  loft('Waist',hips,hips,legs,[[.117,0,0,0],[.093,.153,.10,0],[.022,.178,.115,0],[-.045,.166,.111,0],[-.097,.094,.07,0],[-.102,0,0,0]]);
  for(const {arm,elbow,hand,fingers,leg,knee,foot,toe} of limbs){
    loft(arm.name+'Sleeve',arm,elbow,shirt,[[.061,0,0,0],[.051,.042,.043,0],[.02,.06,.064,0],[-.045,.063,.068,0],[-.14,.054,.057,0],[-.183,.058,.059,0],[-.184,0,0,0]]);
    loft(arm.name+'Skin',arm,elbow,skin,[[-.135,0,0,0],[-.15,.05,.052,0],[-.22,.043,.047,.04],[-.26,.039,.041,.24],[-.282,.039,.041,.5],[-.304,.041,.044,.76],[-.349,.043,.046,.97],[-.392,.04,.042,1],[-.49,.026,.031,1],[-.529,.022,.03,1],[-.531,0,0,1]]);
    loft(hand.name+'Palm',elbow,hand,skin,[[-.22,0,0,0],[-.23,.021,.029,.25],[-.25,.022,.034,.6],[-.278,.021,.041,1],[-.319,.017,.036,1],[-.328,0,0,1]]);
    fingers.forEach((finger,i)=>{
      const len=[.062,.075,.085,.079,.06][i];
      loft(finger.name+'Skin',finger,finger,skin,[[.013,0,0,0],[.005,.009,.008,0],[-len*.6,.008,.007,0,.004],[-len+.006,.006,.006,0,.009],[-len,0,0,0,.01]]);
    });
    loft(leg.name+'Trousers',leg,knee,legs,[[.064,0,0,0],[.022,.08,.102,0],[-.068,.088,.11,0],[-.177,.084,.095,0],[-.292,.071,.082,0],[-.376,.062,.07,.15],[-.414,.06,.07,.5],[-.448,.059,.068,.82],[-.54,.064,.071,1,-.008],[-.67,.052,.057,1],[-.786,.049,.052,1],[-.79,0,0,1]]);
    loft(foot.name+'Shoe',foot,toe,0x29252a,[[.052,0,0,0],[.038,.048,.058,0],[.003,.056,.085,.05,.019],[-.021,.06,.125,.12,.056],[-.048,.062,.129,.18,.058],[-.056,0,0,.18,.058]]);
    loft(foot.name+'Sole',foot,toe,0x141921,[[-.047,0,0,.18],[-.048,.063,.131,.18,.058],[-.062,.063,.131,.18,.058],[-.063,0,0,.18,.058]]);
  }
  root.scale.setScalar(fit.scale);
  root.updateMatrixWorld(true);
  return {root,hips,body,chest,neck,limbs,joints};
}
