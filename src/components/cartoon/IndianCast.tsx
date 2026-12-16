import React, { useState } from 'react';

const CastModel=React.lazy(()=>import('./CastModel'));

export type Cast = { hero?: number; heroine?: number };
const roles = ['hero', 'heroine'] as const;
const titles = { hero: 'ನಾಯಕ · Hero', heroine: 'ನಾಯಕಿ · Heroine' };
function Portrait({role, id, angle=0}: {role: keyof Cast; id: number; angle?:number}) {
  const cell = (id - 1) % 25;
  return <span role="img" aria-label={titles[role] + ' ' + id} className="block aspect-square w-full rounded-lg bg-neutral-500/20"
    style={{transform:angle===3?'scaleX(-1)':undefined,backgroundImage: 'url(/cast/' + role + Math.ceil(id / 25) + (angle===0?'':angle===2?'-back':'-side') + '.webp)',
      backgroundSize:'504% 504%', backgroundPosition: (0.5 + cell % 5 * 24.75) + '% ' + (0.5 + Math.floor(cell / 5) * 24.75) + '%'}} />;
}

function Turnaround({role,id}: {role:keyof Cast; id:number}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const start = React.useRef<number | null>(null);
  const [mode,setMode]=useState<'3d'|'photos'|null>(null);
  const [angle,setAngle] = useState(0);
  const [play,setPlay] = useState(false);
  const labels = ['ಮುಂಭಾಗ','ಬಲ','ಹಿಂಭಾಗ','ಎಡ'];
  React.useEffect(()=>{
    if (!play) return;
    const timer = window.setInterval(()=>setAngle(a=>(a+1)%4),1200);
    return ()=>window.clearInterval(timer);
  },[play]);
  const step = (delta:number) => {
    setPlay(false);
    setAngle(a=>(a+delta+4)%4);
  };
  return <>
    <button type="button" aria-label={titles[role]+' #'+id+' 360°'} className="mt-1 w-full rounded-lg bg-violet-700 text-white py-2 text-xs font-semibold"
      onClick={()=>{setAngle(0);setMode('3d');dialog.current?.showModal()}}>3D · 360°</button>
    <dialog ref={dialog} aria-label={titles[role]+' #'+id} onClose={()=>{setPlay(false);setMode(null)}}
      onKeyDown={e=>{if(mode==='photos'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}}}
      className="m-auto w-[92vw] max-w-sm rounded-2xl bg-slate-950 p-4 text-white backdrop:bg-black/70">
      <div className="flex items-center justify-between mb-3"><strong>{titles[role]} #{id}</strong>
        <button type="button" className="px-3 py-2" aria-label="Close" onClick={()=>dialog.current?.close()}>✕</button>
      </div>
      <div className="flex gap-2 mb-3 text-sm">
        <button type="button" className={'rounded-lg px-3 py-2 '+(mode==='3d'?'bg-violet-700':'bg-slate-800')} onClick={()=>{setPlay(false);setMode('3d')}}>3D Model</button>
        <button type="button" className={'rounded-lg px-3 py-2 '+(mode==='photos'?'bg-violet-700':'bg-slate-800')} onClick={()=>setMode('photos')}>ಚಿತ್ರಗಳು</button>
      </div>
      {mode==='3d' && <React.Suspense fallback={<p>Loading 3D…</p>}><CastModel key={role+id} role={role} id={id}/></React.Suspense>}
      {mode==='photos' && <>
      <div className="select-none cursor-grab mx-auto max-w-72" style={{touchAction:'pan-y'}}
        onPointerDown={e=>{start.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);setPlay(false)}}
        onPointerCancel={()=>{start.current=null}}
        onPointerUp={e=>{if(start.current!==null && Math.abs(e.clientX-start.current)>24)step(e.clientX<start.current?1:-1);start.current=null}}>
        <Portrait role={role} id={id} angle={angle}/>
      </div>
      <div className="grid grid-cols-4 my-3 gap-1">
        {labels.map((label,i)=><button key={i} type="button" aria-pressed={angle===i}
          className={'rounded-lg py-2 text-xs '+(angle===i?'bg-violet-700':'bg-slate-800')}
          onClick={()=>{setPlay(false);setAngle(i)}}>{i*90}°<br/>{label}</button>)}
      </div>
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous" className="px-4 py-2" onClick={()=>step(-1)}>←</button>
        <button type="button" className="rounded-lg border border-white/40 px-4 py-2 text-sm" onClick={()=>setPlay(!play)}>{play?'Ⅱ Pause':'▶ Auto 360°'}</button>
        <button type="button" aria-label="Next" className="px-4 py-2" onClick={()=>step(1)}>→</button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-300">ಸ್ವೈಪ್ ಮಾಡಿ · ನಾಲ್ಕು ಸ್ಥಿರ ಚಿತ್ರಗಳು. ಪಕ್ಕ ಮತ್ತು ಹಿಂಭಾಗ AI ಅಂದಾಜು. ಎಡಭಾಗ ಬಲದ ಪ್ರತಿಬಿಂಬ.</p>
      </>}
    </dialog>
  </>;
}

export function CastSummary({cast}: {cast?: Cast}) {
  if (!cast?.hero && !cast?.heroine) return null;
  return <div className="mt-2 flex flex-wrap gap-3">{roles.map(role => cast[role] &&
    <div key={role} className="w-24 text-center text-xs"><Portrait role={role} id={cast[role]!} />{titles[role]} #{cast[role]}<Turnaround role={role} id={cast[role]!}/></div>)}</div>;
}

export function IndianCast({value, onChange}: {value: Cast; onChange: (cast: Cast)=>void}) {
  const [open, setOpen] = useState<keyof Cast | null>('hero');
  const [page, setPage] = useState(0);
  return <section className="rounded-xl border border-slate-500/30 p-3 space-y-3">
    <h3 className="font-semibold text-sm">ಭಾರತೀಯ ಪಾತ್ರಗಳು · 100</h3>
    <div className="grid grid-cols-2 gap-3">{roles.map((role,i) => <div key={role}>
      <button type="button" aria-expanded={open===role} className={'w-full rounded-xl border p-2 text-xs font-semibold ' + (open===role?'border-violet-500':'border-slate-500/30')}
        onClick={()=>{setOpen(open===role?null:role);setPage((value[role]||1)>25?1:0)}}>
        {i+1}. {titles[role]} · {value[role] ? '#'+value[role] : '50'}
        <span className="block mx-auto mt-2 max-w-36">{value[role] ? <Portrait role={role} id={value[role]!}/> : <span className="block py-3">+ ಚಿತ್ರ ಆಯ್ಕೆ</span>}</span>
      </button>
      {value[role] && <Turnaround key={value[role]} role={role} id={value[role]!}/>}
      {value[role] && <button type="button" className="w-full py-2 text-xs underline" onClick={()=>onChange({...value,[role]:undefined})}>ಆಯ್ಕೆ ತೆಗೆಯಿರಿ</button>}
    </div>)}</div>
    {open && <>
      <div className="flex flex-wrap items-center gap-2 text-xs"><strong>{titles[open]}</strong>
        {[0,1].map(p=><button type="button" key={p} aria-pressed={p===page} className={'px-3 py-2 rounded-lg '+(page===p?'bg-violet-700 text-white':'border')} onClick={()=>setPage(p)}>{p?'26–50':'1–25'}</button>)}
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-96 overflow-y-auto">
        {Array.from({length:25},(_,i)=>page*25+i+1).map(id=><button key={open+id} type="button" aria-pressed={value[open]===id}
          className={'p-1 rounded-xl border-2 text-xs '+(value[open]===id?'border-violet-500':'border-transparent')}
          onClick={()=>{onChange({...value,[open]:id});setPage(0);setOpen(open==='hero'&&!value.heroine?'heroine':null)}}>
          <Portrait role={open} id={id}/>#{id} {value[open]===id?'✓':''}</button>)}
      </div>
    </>}
    <p className="text-xs opacity-80">ಆಯ್ಕೆ ಐಚ್ಛಿಕ. ದೃಶ್ಯ ತಯಾರಿಸುವಾಗ ಆಯ್ದ ಚಿತ್ರಗಳನ್ನು AIಗೆ ಮುಖದ ಮಾದರಿಯಾಗಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.</p>
  </section>;
}
