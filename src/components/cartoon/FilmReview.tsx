import {scanCast,type CheckRow} from '../../utils/scanCast';
import type {Verdict} from '../../utils/castCheck';
import React,{useEffect,useRef,useState} from 'react';

export type ReviewFilm={
  id:string;
  castIds?:Partial<Record<'hero'|'heroine',string>>;
  referenceImages?:Array<{id:string;url:string}>;
  scenes:Array<{sceneNumber:number;orderIndex:number;durationSec:number}>;
};

export function FilmReview({film,url}:{film:ReviewFilm;url:string}) {
  const player=useRef<HTMLVideoElement>(null);
  const [index,setIndex]=useState(0);
  const [duration,setDuration]=useState(0);
  const scenes=[...film.scenes].sort((a,b)=>a.orderIndex-b.orderIndex);
  const start=scenes.slice(0,index).reduce((sum,sc)=>sum+sc.durationSec,0);
  const active=scenes[index];
  const roles=(['hero','heroine'] as const).map(role=>({role,
    image:film.referenceImages?.find(item=>item.id===film.castIds?.[role])?.url}));
  const selected=roles.filter(r=>!!r.image);
  const [rows,setRows]=useState<CheckRow[]>([]);
  const [phase,setPhase]=useState('running');
  const [retry,setRetry]=useState(0);
  const task=useRef<AbortController|null>(null);
  const scanKey=JSON.stringify([selected.map(r=>r.image),scenes.map(s=>[s.sceneNumber,s.durationSec])]);
  useEffect(()=>{
    setRows([]);
    if(!selected.length || !scenes.length)return;
    const controller=new AbortController();
    task.current=controller;
    setPhase('running');
    void scanCast(url,selected.map(r=>r.image!),scenes,controller.signal,setRows).then(()=>{
      if(!controller.signal.aborted)setPhase('done');
    }).catch(()=>{if(!controller.signal.aborted)setPhase('error');});
    return ()=>controller.abort();
  },[url,scanKey,retry]);
  const labels:Record<Verdict,string>={
    similar:'ಹೋಲಿಕೆ ಇದೆ',review:'ವ್ಯತ್ಯಾಸ ಕಂಡಿದೆ',uncertain:'ಹೋಲಿಕೆ ಅಸ್ಪಷ್ಟ',absent:'ಮುಖ ಪತ್ತೆಯಾಗಿಲ್ಲ',reference:'ಮೂಲ ಚಿತ್ರದಲ್ಲಿ ಒಂದೇ ಸ್ಪಷ್ಟ ಮುಖ ಬೇಕು'
  };
  const flagged=rows.filter(row=>row.results.some(r=>r!=='similar'));
  const jump=(row:CheckRow)=>{
    setIndex(scenes.findIndex(scene=>scene.sceneNumber===row.scene));
    const video=player.current;
    if(video){video.pause();video.currentTime=row.time;video.scrollIntoView({block:'nearest'});}
  };
  const entry=(row:CheckRow)=><button key={row.time} type="button" onClick={()=>jump(row)}
      className="w-full text-left rounded-lg bg-amber-500/10 p-2">
      ದೃಶ್ಯ {row.scene} · {['ಆರಂಭ','ಮಧ್ಯ','ಕೊನೆ'][row.point]} · {row.time.toFixed(1)} s
      {row.results.map((result,i)=><span key={i} className="block text-xs">{selected[i]?.role==='hero'?'ಹೀರೋ':'ಹೀರೋಯಿನ್'} · {labels[result]}</span>)}
    </button>;
  return <div className="w-full space-y-3">
    <video ref={player} controls playsInline src={url} className="w-full max-h-[55vh] rounded-xl"
      onLoadedMetadata={e=>setDuration(e.currentTarget.duration)}/>
    {!!active && <section className="rounded-xl border border-slate-500/40 p-3 text-sm space-y-2">
      <h3 className="font-semibold">ಪಾತ್ರಗಳ ಮುಖದ ಸ್ವಯಂ ಪರಿಶೀಲನೆ</h3>
      {!selected.length ? <p>ಹೋಲಿಸಲು ಹೀರೋ ಅಥವಾ ಹೀರೋಯಿನ್ ಚಿತ್ರ ಆಯ್ಕೆ ಮಾಡಿಲ್ಲ.</p> : <>
        <p role="status">{phase==='running'?'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…':phase==='done'?'ಮಾದರಿ ಪರಿಶೀಲನೆ ಪೂರ್ಣ':phase==='error'?'ಪರಿಶೀಲನೆ ಪೂರ್ಣವಾಗಿಲ್ಲ. ಚಿತ್ರ ಮತ್ತು ವಿಡಿಯೋ ಪರಿಶೀಲಿಸಿ.':'ಪರಿಶೀಲನೆ ನಿಲ್ಲಿಸಲಾಗಿದೆ'} · {rows.length}/{scenes.length*3} ಫ್ರೇಮ್‌ಗಳು</p>
        <p className="text-xs opacity-80">ದೃಶ್ಯಕ್ಕೆ ಮೂರು ಫ್ರೇಮ್‌ಗಳಲ್ಲಿ ಮುಖದ ನೋಟ ಹೋಲಿಸಲಾಗುತ್ತದೆ. ಬೆಳಕು, ಕೋನ, ಮುಖಭಾವ ಅಥವಾ ಪಾತ್ರ ಕಾಣಿಸದಿರುವುದು ಫಲಿತಾಂಶ ಬದಲಿಸಬಹುದು.</p>
        {phase==='running' ? <button type="button" className="underline" onClick={()=>{task.current?.abort();setPhase('stopped');}}>ನಿಲ್ಲಿಸಿ</button>
         : <button type="button" className="underline" onClick={()=>setRetry(n=>n+1)}>ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ</button>}
        {rows.length>0 && <p>ಹೋಲಿಕೆ ಕಂಡ ಫ್ರೇಮ್‌ಗಳು {rows.length-flagged.length} · ಪರಿಶೀಲಿಸಬೇಕಾದವು {flagged.length}</p>}
        <div className="max-h-60 overflow-y-auto space-y-1">{flagged.slice(0,100).map(entry)}</div>
        {flagged.length>100 && <p>ಮೊದಲ 100 ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ಉಳಿದವುಗಳಿಗೆ ಕೆಳಗೆ ದೃಶ್ಯ ಆರಿಸಿ.</p>}
      </>}
    </section>}
    {active && <details className="rounded-xl border border-slate-500/40 p-3">
      <summary className="cursor-pointer font-medium">ಮುಖದ ಸ್ಥಿರತೆ ಪರಿಶೀಲಿಸಿ</summary>
      <p className="my-2 text-xs">ಮೂಲ ಚಿತ್ರ ಮತ್ತು ವಿಡಿಯೋದಲ್ಲಿ ಮುಖ, ಕೂದಲು, ಉಡುಪು ಹೋಲಿಸಿ. ಕೆಳಗಿನ ಸಮಯ ಆಯ್ಕೆ ಮಾಡಿ.</p>
      <div className="flex flex-wrap gap-4">
        {roles.map(({role,image})=>image && <figure key={role}>
          <img className="h-32 w-28 object-contain" alt={role} src={image}/>
          <figcaption>{role==='hero'?'ಹೀರೋ':'ಹೀರೋಯಿನ್'}</figcaption>
        </figure>)}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <select aria-label="ದೃಶ್ಯ" className="bg-slate-800 text-white rounded-lg p-2" value={index} onChange={e=>setIndex(+e.target.value)}>
          {scenes.map((sc,i)=><option key={sc.sceneNumber} value={i}>ದೃಶ್ಯ {sc.sceneNumber}</option>)}
        </select>
        {['ಆರಂಭ','ಮಧ್ಯ','ಕೊನೆ'].map((label,i)=><button key={label} type="button" disabled={!duration}
          className="rounded-lg border px-3 py-2" onClick={()=>{
            const video=player.current;
            if(!video)return;
            video.pause();
            video.currentTime=Math.min(Math.max(0,duration-0.05),start+active.durationSec*[0.12,0.5,0.88][i]);
          }}>{label}</button>)}
      </div>
      {rows.filter(row=>row.scene===active.sceneNumber).map(entry)}
    </details>}
  </div>;
}

export function OpenFilmReview({film,request}:{film:ReviewFilm;request:(url:string,init?:RequestInit)=>Promise<Response>}) {
  const [open,setOpen]=useState(false);
  const [url,setUrl]=useState('');
  const [error,setError]=useState(false);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    let source='';
    void (async()=>{
      try {
        const result=await request('/api/cartoon-projects/'+encodeURIComponent(film.id)+'/download-mp4',{signal:controller.signal});
        if(!result.ok)throw Error();
        const blob=await result.blob();
        if(controller.signal.aborted)return;
        source=URL.createObjectURL(blob);
        setUrl(source);
      }catch{if(!controller.signal.aborted)setError(true);}
    })();
    return ()=>{controller.abort();if(source)URL.revokeObjectURL(source);};
  },[open,film.id,request]);
  return <div className="w-full">
    <button type="button" className="underline p-2" onClick={()=>{setUrl('');setError(false);setOpen(!open);}}>
      {open?'ಮುಚ್ಚಿ':'ವಿಡಿಯೋ ಮತ್ತು ಪಾತ್ರಗಳ ಮುಖ ಪರಿಶೀಲಿಸಿ'}
    </button>
    {open && (error?<p role="alert">ವಿಡಿಯೋ ತೆರೆಯಲಾಗಲಿಲ್ಲ.</p>:url?<FilmReview film={film} url={url}/>:<p>ವಿಡಿಯೋ ತೆರೆಯಲಾಗುತ್ತಿದೆ…</p>)}
  </div>;
}
