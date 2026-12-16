import {motionRig} from './motionRig';
import {MotionPicker} from './MotionPicker';
import {resolveMotion,type MotionChoice} from '../../data/characterMotions';
import React, {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildBust} from './castBust';

function release(group:T.Group) {
  group.traverse(o=>{
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
}

export default function CastModel({role,id}:{role:'hero'|'heroine';id:number}) {
  const [full,setFull]=useState(false);
  const [choice,setChoice]=useState<MotionChoice>({id:'walk-0-5'});
  const current=useRef(resolveMotion(choice,''));
  const paused=useRef(false);
  const [pause,setPause]=useState(false);
  const host=useRef<HTMLDivElement>(null);
  const model=useRef<T.Group|null>(null);
  const orbit=useRef<OrbitControls|null>(null);
  const [auto,setAuto]=useState(false);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    const el=host.current!;
    setReady(false);setError('');setAuto(false);
    let closed=false,renderer:T.WebGLRenderer|undefined,observer:ResizeObserver|undefined;
    buildBust(role,id).then(group=>{
      if(closed){release(group);return}
      const rig=full?motionRig(group):null;
      const subject=rig?.root||group;
      model.current=subject;
      setReady(true);
      const scene=new T.Scene();
      scene.background=new T.Color(0x20283a);
      const camera=new T.PerspectiveCamera(32,1,.01,5);
      camera.position.set(0,full ? 0.87:.005,full?3.5:.76);
      scene.add(subject,new T.HemisphereLight(0xfffaff,0xe7e3ef,2.2));
      const key=new T.DirectionalLight(0xfff3dc,1.35);
      key.position.set(2,3,4);
      const rim=new T.DirectionalLight(0xbadfff,1.8);
      rim.position.set(-2,2,-3);scene.add(key,rim);
      const webgl=new T.WebGLRenderer({antialias:true});
      renderer=webgl;
      webgl.setPixelRatio(Math.min(devicePixelRatio,2));
      el.appendChild(webgl.domElement);
      const controls=new OrbitControls(camera,webgl.domElement);
      orbit.current=controls;
      controls.enablePan=false;controls.enableDamping=true;
      controls.target.set(0,full ? 0.86:-.018,0);controls.minDistance=.33;controls.maxDistance=full?4.5:1.2;
      controls.minPolarAngle=.25;controls.maxPolarAngle=Math.PI-.25;
      controls.autoRotateSpeed=2.5;controls.update();controls.saveState();
      controls.addEventListener('start',()=>{controls.autoRotate=false;setAuto(false)});
      const resize=()=>{const s=Math.max(1,el.clientWidth);webgl.setSize(s,s)};
      observer=new ResizeObserver(resize);observer.observe(el);resize();
      const clock=new T.Timer();
      let elapsed=0;
      webgl.setAnimationLoop(time=>{
        clock.update(time);
        if(rig&&!paused.current){
          elapsed+=Math.min(clock.getDelta(),.05);rig.pose(current.current,elapsed);
        }
        controls.update(Math.min(clock.getDelta(),.05));webgl.render(scene,camera);
      });
    }).catch(()=>{if(!closed)setError(model.current?'WebGL ಲಭ್ಯವಿಲ್ಲ. GLB ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.':'ಚಿತ್ರಗಳು ಲೋಡ್ ಆಗಿಲ್ಲ. ಪುನಃ ತೆರೆಯಿರಿ.')});
    return ()=>{
      closed=true;observer?.disconnect();renderer?.setAnimationLoop(null);
      orbit.current?.dispose();orbit.current=null;
      if(model.current)release(model.current);
      model.current=null;
      renderer?.dispose();renderer?.domElement.remove();
    };
  },[role,id,full]);
  async function download(){
    const group=model.current;if(!group)return;
    setSaving(true);
    try {
      const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
      const binary=await new GLTFExporter().parseAsync(group,{binary:true});
      if(!(binary instanceof ArrayBuffer)) throw Error();
      const url=URL.createObjectURL(new Blob([binary],{type:'model/gltf-binary'}));
      const link=document.createElement('a');link.href=url;link.download='ZKMAP-'+role+'-'+id+'.glb';
      link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch {setError('GLB export failed. Retry.')} finally {setSaving(false)}
  }
  return <div className="text-center text-xs space-y-3">
    <button type="button" className="rounded-lg px-3 py-2 bg-violet-700" disabled={saving}
      onClick={()=>{paused.current=false;setPause(false);setFull(!full)}}>{full?'← Portrait':'Motion · 1,000'}</button>
    <div ref={host} className="mx-auto w-full max-w-80 rounded-xl overflow-hidden" aria-label="3D portrait"/>
    {!ready&&!error&&<p>3D ಮಾದರಿ ತಯಾರಾಗುತ್ತಿದೆ…</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="flex flex-wrap justify-center gap-2">
      <button type="button" disabled={!ready} className="rounded-lg border px-3 py-2" onClick={()=>{
        if(orbit.current){orbit.current.autoRotate=!auto;setAuto(!auto)}
      }}>{auto?'Pause':'Auto 360°'}</button>
      <button type="button" className="rounded-lg border px-3 py-2" onClick={()=>{
        if(orbit.current){orbit.current.autoRotate=false;setAuto(false);orbit.current.reset()}
      }}>Reset</button>
      {full?<button type="button" className="rounded-lg border px-3 py-2" onClick={()=>{paused.current=!pause;setPause(!pause)}}>{pause?'Play motion':'Pause motion'}</button>:
      <button type="button" className="rounded-lg bg-violet-600 px-3 py-2 disabled:opacity-50" disabled={!ready||saving} onClick={download}>{saving?'…':'↓ GLB'}</button>}
    </div>
    {full&&<><MotionPicker choice={choice} action="walk" preview onApply={v=>{setChoice(v);current.current=resolveMotion(v,'walk')}}/>
      <p>ಸರಳ ದೇಹದ ಚಲನೆಯ ಮಾದರಿ. ದೃಶ್ಯದ ಅಂತಿಮ ಫಲಿತಾಂಶ ಬದಲಾಗಬಹುದು.</p></>}
    <p className="leading-relaxed">ತಿರುಗಿಸಲು ಎಳೆಯಿರಿ. ಎರಡು ಬೆರಳುಗಳಿಂದ ಝೂಮ್ ಮಾಡಿ. ಚಿತ್ರಗಳಿಂದ ಅಂದಾಜಿಸಿದ ತಲೆ ಮತ್ತು ಭುಜಗಳ ಮಾದರಿ.</p>
  </div>;
}
