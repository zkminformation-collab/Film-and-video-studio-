import React, { useState } from 'react';

export type Cast = { hero?: number; heroine?: number };
const roles = ['hero', 'heroine'] as const;
const titles = { hero: 'ನಾಯಕ · Hero', heroine: 'ನಾಯಕಿ · Heroine' };
function Portrait({role, id}: {role: keyof Cast; id: number}) {
  const cell = (id - 1) % 25;
  return <span role="img" aria-label={titles[role] + ' ' + id} className="block aspect-square w-full rounded-lg bg-neutral-500/20"
    style={{backgroundImage: 'url(/cast/' + role + Math.ceil(id / 25) + '.webp)',
      backgroundSize:'504% 504%', backgroundPosition: (0.5 + cell % 5 * 24.75) + '% ' + (0.5 + Math.floor(cell / 5) * 24.75) + '%'}} />;
}

export function CastSummary({cast}: {cast?: Cast}) {
  if (!cast?.hero && !cast?.heroine) return null;
  return <div className="mt-2 flex flex-wrap gap-3">{roles.map(role => cast[role] &&
    <div key={role} className="w-24 text-center text-xs"><Portrait role={role} id={cast[role]!} />{titles[role]} #{cast[role]}</div>)}</div>;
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
