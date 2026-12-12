import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
const ModelStill = lazy(()=>import('./ModelStill'));
type Item = [string,string,number?];
const groups = ['Studio','Sprites','Icons','UI','Vector','Audio','Motion','Models','FBX','Packs'];

export function KenneyPanel({add}: {add:(name:string,url:string,duration?:number)=>void}) {
  const [group,setGroup]=useState('Studio');
  const [query,setQuery]=useState('');
  const [rows,setRows]=useState<Item[]>([]);
  const [page,setPage]=useState(0);
  const [error,setError]=useState(false);
  const [selected,select]=useState<Item>();
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/studio-media/'+group+'.json',{signal:controller.signal})
      .then(r=>{if(!r.ok) throw Error(); return r.json()})
      .then(data=>{if(!controller.signal.aborted) setRows(data)})
      .catch(()=>{if(!controller.signal.aborted)setError(true)});
    return ()=>controller.abort();
  },[group]);
  const results=useMemo(()=>{
    const words=query.toLowerCase().trim().split(/\s+/);
    return rows.filter(([title])=>words.every(word=>title.toLowerCase().includes(word)));
  },[rows,query]);
  const model=group==='Motion'||group==='Models'||group==='FBX';
  return <section className="bg-black/25 p-3 rounded-lg border border-white/10 space-y-3 text-xs">
    <h3 className="font-semibold text-cyan-200">Studio &amp; Kenney · ಮಾಧ್ಯಮ</h3>
    <select aria-label="Asset category" className="w-full p-2 bg-slate-900 rounded" value={group} onChange={e=>{
      if (group===e.target.value) return;
      setGroup(e.target.value);setRows([]);setError(false);select(undefined);setPage(0);setQuery('');
    }}>{groups.map(g=><option key={g}>{g}</option>)}</select>
    <input className="w-full bg-white/5 p-2 rounded" placeholder="ಹುಡುಕಿ · Search" value={query}
      onChange={e=>{setQuery(e.target.value);setPage(0);select(undefined)}}/>
    {error ? 'Catalog unavailable. Reload to retry.' : !rows.length ? 'Loading…' :
      <div className="flex justify-between">
        <button disabled={!page} onClick={()=>{setPage(page-1);select(undefined)}}>‹ Prev</button>
        {results.length ? (page*12+1)+'–'+Math.min(page*12+12,results.length)+' / '+results.length : 'No results'}
        <button disabled={(page+1)*12>=results.length} onClick={()=>{setPage(page+1);select(undefined)}}>Next ›</button>
      </div>}
    {selected && <div className="rounded bg-white/5 p-2 break-all">
      {selected[0]}
      {model ? <Suspense fallback="Loading…"><ModelStill key={selected[1]} url={selected[1]} add={(img,duration)=>add(selected[0],img,duration)}/></Suspense>
        : <>{selected[2] ? <audio className="w-full" controls src={selected[1]}/> : <img className="h-32 mx-auto object-contain" src={selected[1]} alt={selected[0]}/>}
          <button className="py-2 text-cyan-300" onClick={()=>add(...selected)}>+ ಟೈಮ್‌ಲೈನ್‌ಗೆ ಸೇರಿಸಿ</button></>}
      <a className="block text-slate-300 underline" href={selected[1]} download>Download</a>
    </div>}
    <div className="grid grid-cols-2 gap-2">
      {results.slice(page*12,page*12+12).map(item=><button key={item[1]+item[0]} title={item[0]} className="rounded p-2 bg-white/5 hover:bg-cyan-900 min-w-0" onClick={()=>select(item)}>
        {!model && !item[2] && <img className="w-full h-14 object-contain" loading="lazy" src={item[1]} alt=""/>}
        <span className="block truncate">{item[0].split('/').pop()}</span>
        {item[2] && item[2].toFixed(2)+' s'}
      </button>)}
    </div>
  </section>
}
