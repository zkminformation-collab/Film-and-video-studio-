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
  return <div className="w-full space-y-3">
    <video ref={player} controls playsInline src={url} className="w-full max-h-[55vh] rounded-xl"
      onLoadedMetadata={e=>setDuration(e.currentTarget.duration)}/>
    {active && <details className="rounded-xl border border-slate-500/40 p-3">
      <summary className="cursor-pointer font-medium">ಮುಖದ ಸ್ಥಿರತೆ ಪರಿಶೀಲಿಸಿ</summary>
      <p className="my-2 text-xs">ಮೂಲ ಚಿತ್ರ ಮತ್ತು ವಿಡಿಯೋದಲ್ಲಿ ಮುಖ, ಕೂದಲು, ಉಡುಪು ಹೋಲಿಸಿ. ಇದು ಕೈಯಾರೆ ಪರಿಶೀಲಿಸುವ ಆಯ್ಕೆ.</p>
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
