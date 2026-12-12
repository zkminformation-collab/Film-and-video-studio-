import React, { useEffect, useRef, useState } from 'react';
import { AnimationMixer, Color, Group, LoadingManager, Box3, Vector3, WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export default function ModelStill({ url, add }: { url: string; add: (image: string, duration?:number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Loading…');
  const [modes,setModes] = useState<string[]>([]);
  const [mode,setMode] = useState('');
  const [seconds,setSeconds] = useState(5);
  const [speed,setSpeed] = useState(1);
  const [progress,setProgress] = useState<number|null>(null);
  const [error,setError] = useState('');
  const [playing,setPlaying] = useState(false);
  const [video,setVideo] = useState<{src:string,duration:number}>();
  const abort = useRef<AbortController|null>(null);
  const engine = useRef<{frame:(mode:string,time:number,speed:number)=>void; reset:()=>void}|null>(null);
  useEffect(() => {
    let disposed = false;
    const scene = new Scene();
    const camera = new PerspectiveCamera(36, 1, 0.01, 1000);
    let controls: OrbitControls | undefined;
    let renderer: WebGLRenderer | undefined;
    const draw = () => renderer?.render(scene, camera);
    function release() {
      scene.traverse(obj => {
        if (!(obj instanceof Mesh)) return;
        obj.geometry.dispose();
        for (const mat of [obj.material].flat()) {
          for (const value of Object.values(mat)) if (value instanceof Texture) value.dispose();
          mat.dispose();
        }
      });
    }
    async function load() {
      const manager = new LoadingManager();
      const ready = new Promise<void>(resolve => { manager.onLoad = resolve; });
      if (url.endsWith('.fbx')) {
        manager.setURLModifier(path => /\.png$/i.test(path)
          ? url.slice(0, url.lastIndexOf('/')+1)+'Textures/'+path.split(/[\\/]/).pop()
          : path);
      }
      const asset = url.endsWith('.fbx') ? await new FBXLoader(manager).loadAsync(url) : await new GLTFLoader(manager).loadAsync(url);
      const model = 'scene' in asset ? asset.scene : asset;
      const clips = asset.animations.filter(c=>c.duration>0 && !/targeting pose/i.test(c.name));
      await ready;
      scene.add(model);
      if (disposed) return release();
      const box = new Box3().setFromObject(model);
      const radius = box.getSize(new Vector3()).length()/2;
      if (!Number.isFinite(radius) || !radius) throw Error('Empty model');
      const center = box.getCenter(new Vector3());
      camera.near = radius/100;
      camera.far = radius*100;
      camera.position.copy(center).add(new Vector3(2.3,1.8,2.6).multiplyScalar(radius));
      camera.updateProjectionMatrix();
      renderer = new WebGLRenderer({ canvas: canvas.current!, alpha:true, antialias:true, preserveDrawingBuffer:true });
      renderer.setSize(1024,1024,false);
      const sun = new DirectionalLight(0xffffff, 2);
      sun.position.set(3,5,4);
      scene.add(sun, new HemisphereLight(0xffffff,0xbbccee,1.7));
      controls = new OrbitControls(camera,canvas.current!);
      controls.target.copy(center);
      controls.update();
      controls.addEventListener('change', draw);
      draw();
      const pivot = new Group();
      pivot.position.copy(center);
      scene.add(pivot);
      pivot.attach(model);
      const mixer = new AnimationMixer(model);
      const names = clips.map((c,i)=>String(i+1)+' · '+(c.name||'Motion'));
      const choices = [...names,'Orbit','Sway','Bounce'];
      setModes(choices);
      setMode(choices[0]);
      let lastMode = '';
      engine.current = {
        frame(name,time,rate) {
          controls!.enabled=false;
          scene.background=new Color(0x192637);
          const index=names.indexOf(name);
          if(lastMode!==name){
            mixer.stopAllAction();
            if(index>=0) mixer.clipAction(clips[index]).play();
            lastMode=name;
          }
          const angle=2*Math.PI*rate*time/5;
          pivot.rotation.y=name==='Orbit'?angle:name==='Sway'?Math.sin(angle)*0.85:0;
          const phase=(time*rate)%1;
          pivot.position.y=center.y+(name==='Bounce'?radius*0.42*4*phase*(1-phase):0);
          if(index>=0) mixer.setTime(time*rate);
          draw();
        },
        reset(){
          lastMode='';
          mixer.stopAllAction();
          pivot.rotation.y=0;
          pivot.position.copy(center);
          scene.background=null;
          controls!.enabled=true;
          draw();
        }
      };
      setStatus('');
    }
    load().catch(() => { if (!disposed) setStatus('Preview unavailable. Download the model or enable WebGL.'); });
    return () => { disposed=true; abort.current?.abort(); engine.current=null; controls?.dispose(); renderer?.dispose(); release(); };
  },[url]);
  useEffect(()=>{
    if(!playing || progress!==null) return;
    const start=performance.now();
    let id=0;
    const tick=(now:number)=>{
      engine.current?.frame(mode,((now-start)/1000)%seconds,speed);
      id=requestAnimationFrame(tick);
    };
    id=requestAnimationFrame(tick);
    return ()=>{cancelAnimationFrame(id); if(!abort.current)engine.current?.reset()};
  },[playing,mode,seconds,speed,progress!==null]);

  async function renderVideo(){
    const motion=engine.current;
    if(!motion||abort.current)return;
    const ctrl=new AbortController();
    abort.current=ctrl;
    setPlaying(false);setError('');setProgress(0);setVideo(undefined);
    try{
      const {encodeMotion}=await import('./encodeMotion');
      const blob=await encodeMotion(canvas.current!,seconds,t=>motion.frame(mode,t,speed),ctrl.signal,setProgress);
      const src=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(blob);
      });
      if(!ctrl.signal.aborted)setVideo({src,duration:seconds});
    } catch(e){
      if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Render failed');
    } finally {
      abort.current=null;
      if(engine.current){motion.reset();setProgress(null)}
    }
  }
  return <div className="space-y-2">
    <canvas className="w-full max-w-64 aspect-square mx-auto" ref={canvas}/>
    {status || <>
      <fieldset disabled={progress!==null} className="grid gap-2">
        <select className="bg-slate-800 p-2" aria-label="Movement" value={mode} onChange={e=>{setMode(e.target.value);setVideo(undefined)}}>
          {modes.map(m=><option key={m}>{m}</option>)}
        </select>
        <div className="flex gap-2">
          <select aria-label="Duration" className="bg-slate-800 p-2" value={seconds} onChange={e=>{setSeconds(+e.target.value);setVideo(undefined)}}>
            {[2,5,10,15].map(n=><option key={n} value={n}>{n} s</option>)}
          </select>
          <select aria-label="Speed" className="bg-slate-800 p-2" value={speed} onChange={e=>{setSpeed(+e.target.value);setVideo(undefined)}}>
            {[0.5,1,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}
          </select>
        </div>
        <button className="bg-slate-700 rounded p-2" onClick={()=>setPlaying(!playing)}>{playing?'Stop':'Preview motion'}</button>
        <button className="bg-cyan-800 rounded p-2" onClick={renderVideo}>Render MP4 · 24 fps</button>
        <button className="text-cyan-300" onClick={()=>add(canvas.current!.toDataURL('image/png'))}>+ Add current view as still</button>
      </fieldset>
      {progress!==null && <button onClick={()=>abort.current?.abort()}>{progress}% · Cancel</button>}
      {error && <p role="alert">{error}</p>}
      {video && <div className="space-y-2">
        <video className="w-full" controls playsInline src={video.src}/>
        <button className="text-cyan-300" onClick={()=>add(video.src,video.duration)}>+ Add video to timeline</button>
        <a className="block underline" download="ZKMAP-motion.mp4" href={video.src}>Download MP4</a>
      </div>}
    </>}
  </div>;
}
