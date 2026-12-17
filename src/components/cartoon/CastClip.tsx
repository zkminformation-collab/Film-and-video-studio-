import {AutoFace} from './AutoFace';
import React,{useEffect,useRef,useState} from 'react';
import type {Cast} from './IndianCast';
import {MotionPicker} from './MotionPicker';
import {resolveMotion,type MotionChoice} from '../../data/characterMotions';

export function CastClip({cast,shapes,aspect,action,choice,duration,onUse,busy,existing}:{
  shapes?:import('./bodyShape').Shapes;cast:Cast;aspect:string;action:string;choice?:MotionChoice;duration?:number;
  onUse?:(file:File)=>Promise<void>;busy?:boolean;existing?:boolean;
}){
  const preview=useRef<HTMLVideoElement>(null);
  const [length,setLength]=useState(5);
  const [pick,setPick]=useState<MotionChoice>();
  const [speaker,setSpeaker]=useState<keyof Cast>(cast.hero?'hero':'heroine');
  const [audio,setAudio]=useState<File>();
  const [backdrop,setBackdrop]=useState<File>();
  const [progress,setProgress]=useState<number|null>(null);
  const [result,setResult]=useState<{file:File;url:string}>();
  const [valid,setValid]=useState(false);
  const [error,setError]=useState('');
  const running=useRef<AbortController|null>(null);
  const motion=resolveMotion(pick||choice,action);
  const seconds=duration??length;
  useEffect(()=>()=>{running.current?.abort()},[]);
  useEffect(()=>()=>{if(result)URL.revokeObjectURL(result.url)},[result]);
  useEffect(()=>{setResult(undefined);setValid(false)},[motion.id,seconds,backdrop,audio,speaker]);
  async function render(){
    if(running.current)return;
    const controller=new AbortController();running.current=controller;
    setProgress(0);setError('');setResult(undefined);setValid(false);
    try{
      const {renderCastClip}=await import('./renderCastClip');
      const file=await renderCastClip({cast,shapes,vertical:aspect==='9:16',motion,seconds,audio,backdrop,speaker,
        signal:controller.signal,progress:setProgress});
      if(!controller.signal.aborted)setResult({file,url:URL.createObjectURL(file)});
    }catch(e){
      if(!controller.signal.aborted)setError(e instanceof Error?e.message:'MP4 failed');
    }finally{running.current=null;setProgress(null)}
  }
  if(!cast.hero&&!cast.heroine)return null;
  return <details className="my-3 rounded-xl border border-violet-400/50 p-3 text-xs">
    <summary className="cursor-pointer font-semibold">3D ಪಾತ್ರಗಳಿಂದ MP4 · {seconds}s · {aspect}</summary>
    <p className="my-2 leading-relaxed">ಆಯ್ದ ಪಾತ್ರಗಳ 3D ಚಲನೆಯ ಕ್ಲಿಪ್ · 720p · 24 fps. ಈ ಸಾಧನದಲ್ಲೇ ತಯಾರಾಗುತ್ತದೆ. {onUse?'ಧ್ವನಿ Step 8ರಲ್ಲಿ ಪ್ರತ್ಯೇಕ.':'ಕಥೆಯ ಪೂರ್ಣ ವಿಡಿಯೋಗೆ ಕೆಳಗಿನ ಪ್ರಾಜೆಕ್ಟ್ ಆಯ್ಕೆ ಬಳಸಿ.'}</p>
    <fieldset disabled={progress!==null||busy} className="space-y-3 min-w-0">
      {!duration&&<label>ಅವಧಿ <select className="rounded bg-slate-800 text-white p-2" value={length} onChange={e=>setLength(Number(e.target.value))}>
        {[3,5,10,15,30].map(s=><option key={s} value={s}>{s} s</option>)}</select></label>}
      <MotionPicker preview action={action} choice={pick||choice} onApply={setPick}/>
      <label className="block">ಹಿನ್ನೆಲೆ ಚಿತ್ರ (optional)
        <input className="block w-full" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
          const f=e.target.files?.[0];setError('');
          if(f&&f.size>10*1024*1024){e.target.value='';setBackdrop(undefined);setError('Image limit: 10 MB')}else setBackdrop(f)
        }}/></label>
      {!onUse&&<>
        <label className="block">ಸಂಭಾಷಣೆ · ಮೊದಲ {seconds} ಸೆಕೆಂಡುಗಳು (optional)
          <input type="file" className="block w-full" accept="audio/*" onChange={e=>{
            const f=e.target.files?.[0];setError('');
            if(f&&f.size>16*1024*1024){e.target.value='';setAudio(undefined);setError('Audio limit: 16 MB')}else setAudio(f)
          }}/></label>
        {audio&&<label className="block">ಮಾತನಾಡುವ ಪಾತ್ರ <select className="rounded bg-slate-800 text-white p-2" value={speaker} onChange={e=>setSpeaker(e.target.value as keyof Cast)}>
          {cast.hero&&<option value="hero">Hero #{cast.hero}</option>}{cast.heroine&&<option value="heroine">Heroine #{cast.heroine}</option>}
        </select></label>}
      </>}
      <button type="button" className="bg-violet-700 text-white rounded-lg px-4 py-2 disabled:opacity-50" onClick={render}>Render 3D MP4</button>
    </fieldset>
    {progress!==null&&<div role="status" className="my-2">Rendering {progress}% <button type="button" className="underline" onClick={()=>running.current?.abort()}>Cancel</button></div>}
    {error&&<p role="alert" className="my-2 text-rose-500">{error}</p>}
    {result&&<>
      <video ref={preview} key={result.url} className="my-3 w-full max-h-80 bg-black" controls playsInline src={result.url} preload="auto"
        onLoadedData={e=>{if(Math.abs(e.currentTarget.duration-seconds)<.25)setValid(true);else setError('Check clip duration.')}} onError={()=>setError('Cannot decode MP4.')}/>
      {valid&&(['hero','heroine'] as const).map(role=>cast[role]&&
        <AutoFace key={result.url+role+cast[role]} role={role} id={cast[role]!} video={result.url}
          seek={time=>{if(preview.current){preview.current.pause();preview.current.currentTime=time}}}/>)}
      {valid&&<div className="flex flex-wrap gap-3 items-center">
        <a className="underline" download={result.file.name} href={result.url}>Download MP4</a>
        {onUse&&<button type="button" disabled={busy||result.file.size>10*1024*1024} className="rounded bg-teal-700 text-white px-3 py-2"
          onClick={()=>void onUse(result.file)}>{existing?'Replace scene clip':'Use in Step 7'}</button>}
        {onUse&&result.file.size>10*1024*1024&&<span>Upload limit: 10 MB</span>}
      </div>}
    </>}
  </details>
}
