import {FilmReview,type ReviewFilm} from './FilmReview';
import React,{useEffect,useState} from 'react';

type Status={phase:string;progress:number;error?:string};
export function QuickFilmPanel({film,id,title,description,minutes,aspect,request,back,children,busy}:{
  film:ReviewFilm;id:string;title:string;description:string;minutes:number;aspect:string;
  request:(url:string,init?:RequestInit)=>Promise<Response>;back:()=>void;children:React.ReactNode;busy:boolean;
}) {
  const [state,setState]=useState<Status>({phase:'loading',progress:0});
  const [url,setUrl]=useState('');
  const [warning,setWarning]=useState('');
  const [retry,setRetry]=useState(0);
  const endpoint='/api/cartoon-projects/'+encodeURIComponent(id);
  const running=!['idle','ready','failed'].includes(state.phase);
  useEffect(()=>{
    if(!running)return;
    let stopped=false;
    let timer:number;
    async function poll(){
      try {
        const res=await request(endpoint+'/quick-film');
        if(!res.ok)throw Error();
        const data=await res.json();
        if(stopped)return;
        setWarning('');
        setState(data);
        if(['idle','failed','ready'].includes(data.phase))return;
      } catch {
        if(stopped)return;
        setWarning('ಸಂಪರ್ಕಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ…');
      }
      timer=window.setTimeout(poll,4000);
    }
    void poll();
    return ()=>{stopped=true;window.clearTimeout(timer);};
  },[endpoint,request,running,retry]);
  useEffect(()=>{
    if(state.phase!=='ready')return;
    let stopped=false;
    let source='';
    const controller=new AbortController();
    void (async()=>{
      try {
        const res=await request(endpoint+'/download-mp4',{signal:controller.signal});
        if(!res.ok)throw Error();
        const blob=await res.blob();
        if(stopped)return;
        source=URL.createObjectURL(blob);
        setUrl(source);
      } catch {if(!stopped)setWarning('ವಿಡಿಯೋ ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.');}
    })();
    return ()=>{stopped=true;controller.abort();if(source)URL.revokeObjectURL(source);};
  },[state.phase,endpoint,request,retry]);
  const [starting,setStarting]=useState(false);
  async function begin(){
    setStarting(true);setWarning('');
    try{
      const res=await request(endpoint+'/quick-film',{method:'POST'});
      const data=await res.json();
      if(!res.ok)setState({phase:'failed',progress:0,error:data.error});
      else setState(data);
    }catch{setState({phase:'loading',progress:0});}
    finally{setStarting(false);}
  }
  return <div className="flex-1 overflow-y-auto p-5 bg-slate-950 text-slate-100">
    <section className="max-w-2xl mx-auto rounded-2xl border border-slate-700 p-5 space-y-5">
      <h2 className="text-xl font-bold break-words">{title}</h2>
      <p className="text-sm text-slate-300">2D · {aspect} · {minutes} ನಿಮಿಷ</p>
      {warning && <p role="alert">{warning}</p>}
      {running || starting ? <div role="status" className="space-y-3">
        <p>{state.phase==='loading'&&!starting?'ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…':'ವಿಡಿಯೋ ತಯಾರಾಗುತ್ತಿದೆ…'}</p>
        <progress className="w-full accent-amber-400" value={state.progress||undefined} max={100}/>
        {!!state.progress && <p>ಅಂದಾಜು {state.progress}%</p>}
      </div> : state.phase==='ready' ? <>
        <p>ವಿಡಿಯೋ ಸಿದ್ಧವಾಗಿದೆ</p>
        {url ? <><FilmReview film={film} url={url}/>
        <a href={url} download={title+'.mp4'} className="inline-block rounded-xl bg-amber-400 text-black p-3">MP4 ಡೌನ್‌ಲೋಡ್</a></>
        : warning ? <button onClick={()=>{setWarning('');setRetry(n=>n+1);}}>ಮತ್ತೆ ತೆರೆಯಿರಿ</button> : <p>ವಿಡಿಯೋ ತೆರೆಯಲಾಗುತ್ತಿದೆ…</p>}
      </> : <>
        <p className="text-sm">{description}</p>
        {children}
        {state.error && <p role="alert" className="text-amber-300">{state.error}</p>}
        <button disabled={busy} onClick={begin} className="bg-amber-400 rounded-xl text-black p-3 font-semibold disabled:opacity-50">ವಿಡಿಯೋ ತಯಾರಿಸಿ</button>
      </>}
      {(!running || warning) && !starting && <button disabled={busy} className="block underline text-sm" onClick={back}>ಪ್ರಾಜೆಕ್ಟ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ</button>}
    </section>
  </div>;
}
