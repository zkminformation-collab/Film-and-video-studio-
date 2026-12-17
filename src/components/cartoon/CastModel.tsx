import {analyseVoice,timedVoice,type VoiceTrack} from './voiceTrack';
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

export default function CastModel({role,id,shape,audioUrl,initialMotion,sceneMode=false}:{shape?:import('./bodyShape').Measurements;role:'hero'|'heroine';id:number;audioUrl?:string;initialMotion?:MotionChoice;sceneMode?:boolean}) {
  const [full,setFull]=useState(sceneMode);
  const rigRef=useRef<ReturnType<typeof motionRig>|null>(null);
  const voice=useRef<VoiceTrack|null>(null);
  const timed=useRef<VoiceTrack|null>(null);
  const audio=useRef<HTMLAudioElement>(null);
  const [src,setSrc]=useState(audioUrl);
  const [voiceState,setVoiceState]=useState('');
  const [timing,setTiming]=useState(false);
  useEffect(()=>{
    if(!src||!full)return;
    let closed=false;
    const abort=new AbortController();
    voice.current=null;
    setVoiceState('ಧ್ವನಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…');
    (async()=>{
      const res=await fetch(src,{signal:abort.signal});
      if(!res.ok)throw Error();
      const bytes=await res.arrayBuffer();
      if(bytes.byteLength>16*1024*1024)throw Error();
      const ctx=new OfflineAudioContext(1,1,24000);
      const decoded=await ctx.decodeAudioData(bytes);
      if(closed)return;
      voice.current=analyseVoice(decoded.getChannelData(0),decoded.sampleRate);
      setVoiceState('ಧ್ವನಿ ಆಧಾರಿತ ತುಟಿ ಚಲನೆ · ಅಂದಾಜು');
    })().catch(()=>{if(!closed)setVoiceState('ಧ್ವನಿ ವಿಶ್ಲೇಷಣೆ ವಿಫಲವಾಗಿದೆ. WAV ಅಥವಾ MP3 ಬಳಸಿ.')});
    return ()=>{closed=true;abort.abort()};
  },[src,full]);
  useEffect(()=>()=>{if(src?.startsWith('blob:'))URL.revokeObjectURL(src)},[src]);
  const [choice,setChoice]=useState<MotionChoice>(initialMotion||{id:sceneMode?'talk-0-5':'walk-0-5'});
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
    buildBust(role,id,shape?.face).then(group=>{
      if(closed){release(group);return}
      const rig=full?motionRig(group,shape):null;
      rigRef.current=rig;
      const subject=rig?.root||group;
      model.current=subject;
      setReady(true);
      const scene=new T.Scene();
      scene.background=new T.Color(0x20283a);
      const camera=new T.PerspectiveCamera(32,1,.01,15);
      const size=Math.max(shape?.height?1.1:1,subject.scale.y);
      camera.position.set(0,full ? .87*size:.005,full?3.5*Math.max(.8,size):.76);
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
      controls.target.set(0,full ? 0.86*size:-.018,0);controls.minDistance=.33;controls.maxDistance=full?7:1.2;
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
          elapsed+=Math.min(clock.getDelta(),.05);
          const track=timed.current||voice.current;
          const t=track&&audio.current?audio.current.currentTime:elapsed;
          rig.pose(current.current,t,track?.sample(t));
        }
        controls.update(Math.min(clock.getDelta(),.05));webgl.render(scene,camera);
      });
    }).catch(()=>{if(!closed)setError(model.current?'WebGL ಲಭ್ಯವಿಲ್ಲ. GLB ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.':'ಚಿತ್ರಗಳು ಲೋಡ್ ಆಗಿಲ್ಲ. ಪುನಃ ತೆರೆಯಿರಿ.')});
    return ()=>{
      closed=true;observer?.disconnect();renderer?.setAnimationLoop(null);
      orbit.current?.dispose();orbit.current=null;
      if(model.current)release(model.current);
      model.current=null;rigRef.current=null;
      renderer?.dispose();renderer?.domElement.remove();
    };
  },[role,id,full,shape?.height,shape?.weight,shape?.bodyType,JSON.stringify(shape?.face)]);
  async function download(){
    const group=model.current;if(!group)return;
    setSaving(true);
    try {
      const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
      const track=timed.current||voice.current;
      if(full&&src&&!track)throw Error();
      const duration=voice.current?.duration||track?.duration||4;
      const animations=rigRef.current?[rigRef.current.clip(current.current,track||undefined,duration)]:[];
      const binary=await new GLTFExporter().parseAsync(group,{binary:true,animations});
      if(!(binary instanceof ArrayBuffer)) throw Error();
      const url=URL.createObjectURL(new Blob([binary],{type:'model/gltf-binary'}));
      const link=document.createElement('a');link.href=url;link.download='ZKMAP-'+role+'-'+id+(full?'-rigged':'')+'.glb';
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
      {full?<button type="button" className="rounded-lg border px-3 py-2" onClick={()=>{audio.current?.pause();paused.current=!pause;setPause(!pause)}}>{pause?'Play motion':'Pause motion'}</button>:null}
      <button type="button" className="rounded-lg bg-violet-600 px-3 py-2 disabled:opacity-50" disabled={!ready||saving||Boolean(full&&src&&!timing&&!voice.current)} onClick={download}>{saving?'…':full?'↓ Rigged GLB':'↓ GLB'}</button>
    </div>
    {full&&<><MotionPicker choice={choice} action="walk" preview onApply={v=>{setChoice(v);current.current=resolveMotion(v,'walk')}}/>
      <label className="block text-left">Lip Sync · WAV / MP3
        <input type="file" className="block w-full my-2" accept="audio/*" onChange={e=>{
          const file=e.target.files?.[0];if(!file)return;
          if(file.size>16*1024*1024){setError('Audio limit: 16 MB');return}
          voice.current=null;timed.current=null;setTiming(false);setError('');setSrc(URL.createObjectURL(file));
        }}/>
      </label>
      {src&&<>
        <audio controls ref={audio} className="w-full" src={src} onPlay={()=>{paused.current=false;setPause(false)}}/>
        <p>{timing?'Timed mouth cues':voiceState}</p>
        <label className="block text-left">ನಿಖರ ಸಮಯ ಹೊಂದಿಸಲು · mouthCues JSON
          <input type="file" accept=".json" className="block w-full my-2" onChange={async e=>{
            const file=e.target.files?.[0];if(!file)return;
            try{if(file.size>2e6)throw Error();const track=timedVoice(JSON.parse(await file.text()));
              timed.current=track;setTiming(true);setError('');
            }catch{setError('Check mouthCues JSON times and A–H or X values.')}
          }}/>
        </label>
        {timing&&<button type="button" onClick={()=>{timed.current=null;setTiming(false)}}>Use audio estimate</button>}
      </>}
      <p>GLBಯಲ್ಲಿ ದೇಹ ಮತ್ತು ತುಟಿ ಚಲನೆ ಉಳಿಯುತ್ತದೆ. ಆಡಿಯೋ ಪ್ರತ್ಯೇಕ.</p></>}
    <p className="leading-relaxed">ತಿರುಗಿಸಲು ಎಳೆಯಿರಿ. ಎರಡು ಬೆರಳುಗಳಿಂದ ಝೂಮ್ ಮಾಡಿ. ಚಿತ್ರಗಳಿಂದ ಅಂದಾಜಿಸಿದ ತಲೆ ಮತ್ತು ಭುಜಗಳ ಮಾದರಿ.</p>
  </div>;
}
