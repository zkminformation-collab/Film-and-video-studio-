import React, {useEffect, useRef, useState} from 'react';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

type Cue = {start:number,end:number,shape:string};
export function parseCues(raw:string):Cue[] {
  const rows=JSON.parse(raw);
  let last=0;
  if(!Array.isArray(rows)||!rows.length||rows.length>50000) throw Error();
  for(const c of rows){
    if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<last||c.end<=c.start||
       typeof c.shape!=='string'||!c.shape.trim()) throw Error();
    last=c.end;
  }
  return rows;
}
export function shapeAt(rows:Cue[],time:number){
  let left=0,right=rows.length;
  while(left<right){
    const mid=(left+right)>>>1;
    if(rows[mid].end<=time) left=mid+1;
    else right=mid;
  }
  const cue=rows[left];
  return cue && cue.start<=time ? cue.shape : '';
}
function useLocalUrl(file?:File){
  const [url,set]=useState<string>();
  useEffect(()=>{
    if(!file){set(undefined);return}
    const value=URL.createObjectURL(file);
    set(value);
    return ()=>URL.revokeObjectURL(value);
  },[file]);
  return url;
}
function dispose(root:T.Object3D){
  root.traverse(o=>{
    if(o instanceof T.SkinnedMesh)o.skeleton?.dispose();
    if(!(o instanceof T.Mesh))return;
    o.geometry.dispose();
    for(const m of [o.material].flat()){
      for(const v of Object.values(m))if(v instanceof T.Texture){
        v.image?.close?.();
        v.dispose();
      }
      m.dispose();
    }
  });
}
export default function Performance(){
  const [photo,P]=useState<File>(),[model,M]=useState<File>(),[voice,V]=useState<File>();
  const image=useLocalUrl(photo), sound=useLocalUrl(voice);
  const [raw,R]=useState(''),[status,S]=useState(''),[names,N]=useState<string[]>([]);
  const [clips,C]=useState<string[]>([]),[clip,K]=useState(0);
  const canvas=useRef<HTMLCanvasElement>(null),audio=useRef<HTMLAudioElement>(null);
  const index=useRef(0), cues=useRef<Cue[]>([]);
  const [error,E]=useState('');
  useEffect(()=>{
    cues.current=[];
    if(!raw.trim()){E('');return}
    try{
      const rows=parseCues(raw);
      const missing=rows.find(c=>!names.includes(c.shape));
      if(missing){E('ಮಾದರಿಯಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ — '+missing.shape);return}
      cues.current=rows;
      E('');
    }catch{E('JSON ಮತ್ತು ಸಮಯ ಪರಿಶೀಲಿಸಿ. ಸಮಯಗಳು ಒಂದರ ಮೇಲೊಂದು ಬರಬಾರದು.')}
  },[raw,names]);
  useEffect(()=>{
    N([]);C([]);K(0);index.current=0;
    if(!model){S('');return}
    let closed=false,cleanup=()=>{};
    S('Loading…');
    (async()=>{
      if(model.size>100*1024*1024)throw Error();
      const data=await model.arrayBuffer();
      if(closed)return;
      if(new DataView(data).getUint32(0,true)!==0x46546c67)throw Error();
      const manager=new T.LoadingManager();
      manager.setURLModifier(url=>{
        if(!url.startsWith('blob:')&&!url.startsWith('data:'))throw Error();
        return url;
      });
      const {scene:root,animations}=await new GLTFLoader(manager).parseAsync(data,'');
      if(closed){dispose(root);return}
      cleanup=()=>dispose(root);
      const scene=new T.Scene(), camera=new T.PerspectiveCamera(35,1,.01,100);
      const box=new T.Box3().setFromObject(root), size=box.getSize(new T.Vector3()).length();
      if(!size||!Number.isFinite(size))throw Error();
      const group=new T.Group();
      group.add(root);
      group.scale.setScalar(2/size);
      group.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-2/size);
      const light=new T.DirectionalLight(0xfff3e6,2);
      light.position.set(2,3,4);
      scene.add(group,light,new T.HemisphereLight(0xffffff,0x9999cc,1.7));
      camera.position.z=3.6;
      const el=canvas.current!;
      const renderer=new T.WebGLRenderer({canvas:el,alpha:true,antialias:true});
      const orbit=new OrbitControls(camera,el);
      const mixer=new T.AnimationMixer(root);
      cleanup=()=>{
        renderer.setAnimationLoop(null);orbit.dispose();mixer.stopAllAction();
        mixer.uncacheRoot(root);dispose(root);renderer.dispose();
      };
      const targets=new Map<string,Array<(value:number)=>void>>();
      let bones=0;
      root.traverse(o=>{
        if(o instanceof T.Bone)bones++;
        if(o instanceof T.Mesh && o.morphTargetInfluences){
          for(const [name,i] of Object.entries(o.morphTargetDictionary||{})){
            const list=targets.get(name)||[];
            list.push(value=>{o.morphTargetInfluences![i]=value});
            targets.set(name,list);
          }
        }
      });
      N([...targets.keys()]);C(animations.map((a,i)=>a.name||'Motion '+(i+1)));
      S(bones+' bones · '+animations.length+' motion clips');
      let active=-1,previous='',start=performance.now();
      renderer.setAnimationLoop(()=>{
        const width=el.clientWidth,height=el.clientHeight;
        if(!width||!height)return;
        if(el.width!==width||el.height!==height){
          renderer.setSize(width,height,false);
          camera.aspect=width/height;camera.updateProjectionMatrix();
        }
        if(active!==index.current){
          active=index.current;mixer.stopAllAction();
          if(animations[active])mixer.clipAction(animations[active]).play();
          start=performance.now();
        }
        const a=audio.current;
        const t=a?.src?a.currentTime:(performance.now()-start)/1000;
        targets.get(previous)?.forEach(set=>set(0));
        mixer.setTime(t);
        previous=a?.src&&!a.ended?shapeAt(cues.current,t):'';
        targets.get(previous)?.forEach(set=>set(1));
        renderer.render(scene,camera);
      });
    })().catch(()=>{if(!closed){cleanup();cleanup=()=>{};S('Embedded GLB (≤100 MB) ಮತ್ತು WebGL ಪರಿಶೀಲಿಸಿ')}});
    return ()=>{closed=true;cleanup()};
  },[model]);
  return <details className="rounded-xl border p-4 text-sm">
    <summary className="cursor-pointer font-bold">3D ಚಲನೆ ಮತ್ತು ಕನ್ನಡ Lip Sync ಪರೀಕ್ಷೆ</summary>
    <p className="my-3">ಫೋಟೋ ಹೋಲಿಕೆಗೆ ಮಾತ್ರ. ಸಿದ್ಧ GLB ಮತ್ತು ಅದರಲ್ಲಿರುವ ಚಲನೆ ಬಳಸಿ. ಆಯ್ಕೆಗಳು ಈ ಸಾಧನದಲ್ಲಿ ತಾತ್ಕಾಲಿಕ.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>ಫೋಟೋ<input className="block w-full" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>P(e.target.files?.[0])}/></label>
      <label>3D ಮಾದರಿ<input className="block w-full" type="file" accept=".glb" onChange={e=>M(e.target.files?.[0])}/></label>
      {image&&<img src={image} alt="Reference" className="h-72 w-full object-contain"/>}
      <canvas ref={canvas} className="h-72 w-full rounded-lg bg-slate-900" hidden={!model}/>
    </div>
    <p aria-live="polite">{status}</p>
    {!!clips.length&&<select aria-label="Motion" className="bg-slate-800 text-white" value={clip} onChange={e=>K(index.current=Number(e.target.value))}>
      {clips.map((name,i)=><option key={i} value={i}>{name}</option>)}</select>}
    <label className="block my-3">ಕನ್ನಡ ಧ್ವನಿ<input type="file" className="block w-full" accept="audio/*" onChange={e=>V(e.target.files?.[0])}/></label>
    <audio ref={audio} src={sound} controls className="w-full"/>
    <p className="break-words">ಮುಖದ ಆಕಾರಗಳು — {names.join(', ')||'ಲಭ್ಯವಿಲ್ಲ'}</p>
    <label>ತುಟಿ ಚಲನೆಯ ಸಮಯ (ಸೆಕೆಂಡುಗಳಲ್ಲಿ)
      <textarea className="block w-full bg-transparent border" value={raw} onChange={e=>R(e.target.value)}
        placeholder={'[{"start":0.1,"end":0.4,"shape":"jawOpen"}]'}/>
    </label>
    <p role="alert">{error}</p>
  </details>
}
