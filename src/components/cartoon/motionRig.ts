import * as T from 'three';
import type {Motion} from '../../data/characterMotions';

// A jointed preview mannequin. The original portrait remains the export asset.
export function motionRig(bust:T.Group) {
  const root=new T.Group(),body=new T.Group(),neck=new T.Group();
  root.add(body);body.add(neck);neck.add(bust);
  const shirt=(bust.getObjectByName('Shoulders') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material.color;
  const skin=(bust.getObjectByName('Neck') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material.color;
  const pants=0x344058;
  function joint(parent:T.Object3D,x:number,y:number,z=0) {
    const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
  }
  function form(parent:T.Group,shade:T.ColorRepresentation,y:number,w:number,h:number,d:number,z=0){
    const mesh=new T.Mesh(new T.SphereGeometry(1,18,14),new T.MeshStandardMaterial({color:shade,roughness:.85}));
    mesh.position.set(0,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
  }
  neck.position.y=.565;bust.position.y=.07;
  form(body,shirt,.245,.193,.29,.126);
  form(root,pants,.01,.172,.125,.116);
  const limbs=[-1,1].map(s=>{
    const arm=joint(body,s*.177,.458);
    form(arm,shirt,-.125,.063,.192,.066);
    const elbow=joint(arm,0,-.283);
    form(elbow,skin,-.115,.045,.15,.048);
    form(elbow,skin,-.295,.04,.092,.035);
    const leg=joint(root,s*.091,0);
    form(leg,pants,-.188,.085,.26,.092);
    const knee=joint(leg,0,-.414);
    form(knee,pants,-.183,.063,.234,.069);
    const foot=joint(knee,0,-.389);
    form(foot,0x202530,-.022,.065,.055,.136,.061);
    return {s,arm,elbow,leg,knee,foot};
  });
  const face=bust.getObjectByName('Portrait') as T.Mesh<T.BufferGeometry>;
  const attr=face.geometry.getAttribute('position') as T.BufferAttribute;
  const base=attr.array.slice();
  const lips:number[]=[];
  for(let i=0;i<attr.count;i++){
    if(attr.getZ(i)>.04 && Math.abs(attr.getX(i))<.037 && attr.getY(i)<.012)lips.push(i);
  }
  function pose(m:Motion,t:number){
    const g=m.group,v=m.variant,k=m.strength,phase=t*m.speed*(4.3+v*.16);
    const wave=Math.sin(phase),beat=Math.cos(phase),pulse=.5-.5*beat;
    const walking=g==='walk',running=g==='run',dance=g==='dance',sit=g==='sit';
    const speak=g==='talk'||g==='lips',faceOnly=g==='face';
    const swing=k*wave;
    const seated=!sit?0:[pulse,1-pulse,1,1,1-pulse,1,1,1,1-pulse,pulse][v];
    const bounce=running ? 0.068:walking ? 0.024:dance ? 0.038:0;
    root.position.y=.865+bounce*k*beat*beat-.406*seated;
    root.rotation.y=dance ? 0.19*swing:0;
    body.rotation.set((running ? 0.23:walking ? 0.04:0)+.09*seated,0,0);
    neck.rotation.set(.025*swing,.035*Math.sin(phase*.5),0);
    if(speak||faceOnly){
      neck.rotation.x+=.09*swing;
      neck.rotation.y+=.15*Math.sin(phase*.52+v)*k;
      neck.rotation.z=.065*beat*k;
    }
    if(g==='body'){
      body.rotation.x=[0,0,0,-.1,.65,-.12,0,0,0,.035][v]*pulse*k;
      body.rotation.y=(v===1?-1:v===2?1:0)*pulse*k;
      body.rotation.z=(v===6 ? 0.35:v===7?-.35:0)*pulse*k;
      neck.rotation.x+=(v===0 ? 0.35*swing:v===5?-.45*pulse*k:0);
    }
    if(sit){
      body.rotation.y=(v===5?-1:v===6?1:0)*pulse*k;
      if(v===3)body.rotation.x+=.36*pulse*k;
      if(v===7)neck.rotation.x+=.26*swing;
    }
    if(dance){body.rotation.z=.13*swing;body.rotation.y=.18*beat*k}
    for(const {s,arm,elbow,leg,knee,foot} of limbs){
      const a=s*wave, swingLeg=(running ? 0.94:walking ? 0.49:dance ? 0.29:0)*k;
      leg.rotation.set(-swingLeg*a-1.5*seated,0,s*(dance ? 0.16*pulse:.02));
      knee.rotation.x=1.5*seated+(running?1.36:walking ? 0.54:dance ? 0.5:0)*k*Math.max(0,-s*beat);
      foot.rotation.x=-leg.rotation.x-knee.rotation.x;
      arm.position.y=.458+(g==='body'&&v===8 ? 0.055*pulse*k:0);
      arm.rotation.set(a*swingLeg*.85,0,s*.125);
      elbow.rotation.set(running?-1.35:-.22,0,0);
      if(g==='hands'||dance){
        const lift=[1.52,.98,.44,2.2,.85,.6,1,1.16,.96,1.66][v];
        const active=dance||s===1||[2,3,6,9].includes(v);
        if(active){
          arm.rotation.x=-lift*(.58+.36*pulse*k);
          arm.rotation.z=s*(.32+.27*swing);
          elbow.rotation.x=-.65-.36*beat*k;
          if((!dance&&(v===2||v===6))||(dance&&v===3)){
            arm.rotation.set(-.85,0,0);elbow.rotation.set(-.85,0,-s*(.55+.055*wave*k));
          }
        }
      }else if(g==='daily'){
        arm.rotation.x=-.42-.34*beat*k;
        elbow.rotation.x=-(v===2||v===3?1.65:1.03)-.36*swing;
        arm.rotation.y=s*.35;body.rotation.x=.13+.11*swing;
      }else if(g==='talk'){
        elbow.rotation.x=-.79-.5*swing*s;arm.rotation.z=s*(.22+.095*beat);
      }else if(sit){arm.rotation.x=v===8?-2.5*pulse:-.55;elbow.rotation.x=-.72}
      else if(g==='body'&&v===3)arm.rotation.z=s*(.12+2.65*pulse);
    }
    const mouth=speak?(.6+.4*Math.sin(phase*2.8))*pulse:faceOnly?[.12,0,.95,.1,.25,.8,.08,.22,.04,.19][v]*pulse:0;
    const smile=faceOnly?[1,-1,0,-.5,.45,1,-.2,.18,-.8,.6][v]*pulse:0;
    for(const i of lips){
      const x=base[3*i],y=base[3*i+1],weight=Math.exp(-((x/.022)**2)-(((y+.016)/.029)**2));
      attr.setY(i,y+k*weight*(smile*.009*(Math.abs(x)/.019)-mouth*.009*Math.tanh((-y-.015)*150)));
    }
    attr.needsUpdate=true;
  }
  return {root,pose};
}
