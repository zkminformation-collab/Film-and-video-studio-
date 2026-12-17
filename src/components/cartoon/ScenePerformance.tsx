import {AutoFace} from './AutoFace';
import React,{useState,useRef} from 'react';
import type {Cast} from './IndianCast';
import {resolveMotion,type MotionChoice} from '../../data/characterMotions';
const Model=React.lazy(()=>import('./CastModel'));
export function ScenePerformance({cast,shapes,video,audio,choice,action,dialogue}:{shapes?:import('./bodyShape').Shapes;cast:Cast;video?:string;audio?:string;choice?:MotionChoice;action:string;dialogue:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [open,setOpen]=useState(false);
  const [role,setRole]=useState<keyof Cast>(cast.hero?'hero':'heroine');
  const id=cast[role];
  if(!id)return null;
  return <>
    <button type="button" className="my-2 rounded-lg bg-violet-700 px-3 py-2 text-white" onClick={()=>{setOpen(true);dialog.current?.showModal()}}>
      3D · Lip Sync / Face Check
    </button>
    <dialog ref={dialog} onClose={()=>setOpen(false)} className="m-auto w-[94vw] max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl p-4 text-white bg-slate-950 backdrop:bg-black/70">
      <div className="flex justify-between mb-2"><strong>Scene performance</strong>
        <button type="button" className="px-3" onClick={()=>dialog.current?.close()}>✕</button></div>
      {open&&<>
        <div className="flex gap-2">
          {(['hero','heroine'] as const).map(r=>cast[r]&&<button type="button" key={r} aria-pressed={role===r}
            className={'px-3 py-2 rounded '+(role===r?'bg-violet-700':'bg-slate-800')} onClick={()=>setRole(r)}>{r} #{cast[r]}</button>)}
        </div>
        {video&&<Compare key={video+role+id} role={role} id={id} video={video}/>}
        <React.Suspense fallback={<p>Loading…</p>}>
          <Model key={role+id} sceneMode shape={shapes?.[role]} role={role} id={id} audioUrl={audio} initialMotion={{id:resolveMotion(choice,action,dialogue).id}}/>
        </React.Suspense>
        <p>3D ಪೂರ್ವವೀಕ್ಷಣೆ. ಮೂಲ MP4 ಬದಲಾಗುವುದಿಲ್ಲ.</p>
      </>}
    </dialog>
  </>;
}
function Compare({role,id,video}:{role:keyof Cast;id:number;video:string}){
  const ref=useRef<HTMLVideoElement>(null);
  const [ready,setReady]=useState(false);
  const [failed,setFailed]=useState(false);
  const cell=(id-1)%25;
  return <section className="my-3 space-y-2">
    <p>Face Check · ಮೂಲ ಮುಖದೊಂದಿಗೆ ಕ್ಲಿಪ್ ಹೋಲಿಸಿ</p>
    <div className="flex items-center gap-2">
      <div role="img" aria-label={role+' '+id} className="w-1/4 aspect-square rounded-lg"
        style={{backgroundImage:'url(/cast/'+role+Math.ceil(id/25)+'.webp)',backgroundSize:'504% 504%',
        backgroundPosition:(.5+cell%5*24.75)+'% '+(.5+Math.floor(cell/5)*24.75)+'%'}}/>
      <video key={video} playsInline controls preload="metadata" className="min-w-0 flex-1 max-h-48" ref={ref}
        onLoadedMetadata={()=>setReady(true)} onError={()=>setFailed(true)} src={video}/>
    </div>
    {ready&&!failed&&<AutoFace auto role={role} id={id} video={video} seek={time=>{
      if(ref.current){ref.current.pause();ref.current.currentTime=time}
    }}/>}
    {failed?<p>ಕ್ಲಿಪ್ ಲಭ್ಯವಿಲ್ಲ.</p>:<div className="flex flex-wrap gap-1">
      {[0,.25,.5,.75,1].map(t=><button type="button" key={t} disabled={!ready} className="border rounded px-2 py-1" onClick={()=>{
        const v=ref.current;if(!v||!Number.isFinite(v.duration))return;
        v.pause();v.currentTime=Math.max(0,Math.min(v.duration-.04,v.duration*t));
      }}>{t*100}%</button>)}
    </div>}
  </section>;
}
