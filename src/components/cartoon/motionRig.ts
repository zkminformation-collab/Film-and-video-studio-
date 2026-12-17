import {buildBody} from './skinnedBody.ts';
import type {Mouth,VoiceTrack} from './voiceTrack.ts';
import * as T from 'three';
import type {Motion} from '../../data/characterMotions';

export function motionRig(bust:T.Group,shape?:import("./bodyShape.ts").Measurements) {
  const {root,hips,body,chest,neck,limbs,joints}=buildBody(bust,shape);
  const face=bust.getObjectByName('Portrait') as T.Mesh<T.BufferGeometry>;
  const mouthY=face.userData.mouthY??-.015;
  const attr=face.geometry.getAttribute('position') as T.BufferAttribute;
  // Only lower-face deltas are animated. The portrait texture and rest mesh remain immutable.
  const targets=['JawOpen','Round','Wide','Smile'].map(name=>{
    const delta=new T.Float32BufferAttribute(new Float32Array(attr.count*3),3);
    delta.name=name;
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i),y=attr.getY(i);
      if(attr.getZ(i)<.04||Math.abs(x)>.037||y>mouthY+.024)continue;
      const w=Math.exp(-((x/.022)**2)-(((y-mouthY+.001)/.023)**2));
      if(name==='JawOpen')delta.setY(i,w*.007*Math.tanh((y-mouthY)*185));
      if(name==='JawOpen'&&face.userData.tongue){
        const u=face.geometry.getAttribute('uv');
        const influence=Math.exp(-(((u.getY(i)-.217)/.013)**2)-(((u.getX(i)-.5)/.025)**2));
        delta.setZ(i,.008*face.userData.tongue*influence);
        delta.setY(i,delta.getY(i)+.003*face.userData.tongue*influence);
      }
      if(name==='Round')delta.setXYZ(i,-w*x*.44,0,w*.005);
      if(name==='Wide')delta.setX(i,w*x*.36);
      if(name==='Smile')delta.setY(i,w*.009*Math.abs(x)/.019);
    }
    return delta;
  });
  face.geometry.morphAttributes.position=targets;
  face.geometry.morphTargetsRelative=true;
  face.updateMorphTargets();
  function pose(m:Motion,t:number,voice?:Mouth){
    const g=m.group,v=m.variant,k=m.strength,phase=t*m.speed*(4.3+v*.16);
    const wave=Math.sin(phase),beat=Math.cos(phase),pulse=.5-.5*beat;
    const walking=g==='walk',running=g==='run',dance=g==='dance',sit=g==='sit';
    const speak=g==='talk'||g==='lips',faceOnly=g==='face';
    const swing=k*wave;
    const seated=!sit?0:[pulse,1-pulse,1,1,1-pulse,1,1,1,1-pulse,pulse][v];
    const bounce=running ? 0.068:walking ? 0.024:dance ? 0.038:0;
    hips.position.y=.865+bounce*k*beat*beat-.406*seated;
    hips.rotation.y=dance ? 0.19*swing:0;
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
    chest.rotation.y=.08*swing*(walking||running?1:.4);
    for(const {s,arm,elbow,hand,fingers,leg,knee,foot} of limbs){
      hand.rotation.x=-.07+.08*swing;
      hand.rotation.z=g==='hands' ? .28*swing:0;
      fingers.forEach((finger,i)=>{
        finger.rotation.x=-(running ? .97:g==='hands' ? .10:.31)+.07*swing;
        finger.rotation.z=i===0?-s*.50:0;
      });
      const a=s*wave, swingLeg=(running ? 0.94:walking ? 0.49:dance ? 0.29:0)*k;
      leg.rotation.set(-swingLeg*a-1.5*seated,0,s*(dance ? 0.16*pulse:.02));
      knee.rotation.x=1.5*seated+(running?1.36:walking ? 0.54:dance ? 0.5:0)*k*Math.max(0,-s*beat);
      foot.rotation.x=-leg.rotation.x-knee.rotation.x;
      arm.position.y=.158+(g==='body'&&v===8 ? 0.055*pulse*k:0);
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
    const weights=face.morphTargetInfluences!;
    weights[0]=voice?.open??Math.min(1,mouth*k);
    weights[1]=voice?.round??0;
    weights[2]=voice?.wide??0;
    weights[3]=smile*k;
  }
  function clip(m:Motion,voice?:VoiceTrack,duration=voice?.duration||4){
    const n=Math.max(2,Math.ceil(duration*30));
    const times=Array.from({length:n+1},(_,i)=>duration*i/n);
    const rotations=joints.map(()=>[] as number[]);
    const position:number[]=[],visemes:number[]=[];
    const shoulders=limbs.map(()=>[] as number[]);
    for(const t of times){
      pose(m,t,voice?.sample(t));
      joints.forEach((j,i)=>rotations[i].push(...j.quaternion.toArray()));
      position.push(...hips.position.toArray());
      limbs.forEach(({arm},i)=>shoulders[i].push(...arm.position.toArray()));
      visemes.push(...face.morphTargetInfluences!);
    }
    return new T.AnimationClip(m.id,duration,[
      new T.VectorKeyframeTrack('Hips.position',times,position),
      ...limbs.map(({arm},i)=>new T.VectorKeyframeTrack(arm.name+'.position',times,shoulders[i])),
      ...joints.map((j,i)=>new T.QuaternionKeyframeTrack(j.name+'.quaternion',times,rotations[i])),
      new T.NumberKeyframeTrack('Portrait.morphTargetInfluences',times,visemes)
    ]);
  }
  return {root,pose,clip};
}
