import React,{useState} from 'react';
import {groups,motions,resolveMotion,type MotionChoice} from '../../data/characterMotions';
const storage='zkmap.motion.presets.v1';
function saved():MotionChoice[]{
  try{
    const rows=JSON.parse(localStorage.getItem(storage)||'[]');
    return Array.isArray(rows)?rows.filter(r=>typeof r?.custom==='string'&&motions.some(m=>m.id===r.id)):[];
  }catch{return []}
}
export function MotionPicker({choice,action,dialogue='',busy,onApply,preview=false,hasClip=false}:{
  choice?:MotionChoice;action:string;dialogue?:string;busy?:boolean;preview?:boolean;hasClip?:boolean;
  onApply:(choice:MotionChoice)=>void
}){
  const selected=resolveMotion(choice,action,dialogue);
  const [group,setGroup]=useState(selected.group);
  const [id,setId]=useState(choice?.id||'auto');
  const [custom,setCustom]=useState(choice?.custom||'');
  const [library,setLibrary]=useState<MotionChoice[]>([]);
  const [error,setError]=useState('');
  const auto=resolveMotion(undefined,action,dialogue);
  function pick(next:string,notes=custom){
    setId(next);setCustom(notes);
    if(preview)onApply({id:next});
  }
  const options=motions.filter(m=>m.group===group);
  const changed=id!==(choice?.id||'auto')||custom.trim()!==(choice?.custom||'');
  return <details className="my-2 rounded-xl border border-slate-500/40 p-3 text-xs text-left"
    onToggle={e=>{if(e.currentTarget.open)setLibrary(saved())}}>
    <summary className="cursor-pointer font-semibold">Motion · {(!choice||choice.id==='auto')?'Auto · ':''}{selected.label}</summary>
    <div className="mt-3 grid gap-2">
      <span>{motions.length} ಆಯ್ಕೆಗಳು · {preview?'3D ಚಲನೆಯ ಅಂದಾಜು':'AI ದೃಶ್ಯ ಸೂಚನೆ'}</span>
      <select aria-label="Motion group" className="w-full min-w-0 rounded bg-slate-800 text-white p-2" value={group}
        onChange={e=>{setGroup(e.target.value);pick(motions.find(m=>m.group===e.target.value)!.id,'')}}>
        {groups.map(([key,name])=><option key={key} value={key}>{name} · {motions.filter(m=>m.group===key).length}</option>)}
      </select>
      <select aria-label="Motion" className="w-full min-w-0 rounded bg-slate-800 text-white p-2" value={id} onChange={e=>pick(e.target.value)}>
        <option value="auto">Auto · {auto.label}</option>
        {options.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      {!preview&&<>
        {library.length>0&&<select aria-label="Saved motions" className="w-full min-w-0 rounded bg-slate-800 text-white p-2" value=""
          onChange={e=>{if(e.target.value==='')return;const item=library[Number(e.target.value)];setGroup(resolveMotion(item,'').group);pick(item.id,item.custom)}}>
          <option value="">ನನ್ನ ಚಲನೆಗಳು · {library.length}</option>
          {library.map((m,i)=><option key={i} value={i}>{m.custom}</option>)}
        </select>}
        <textarea aria-label="Custom movement" className="rounded bg-slate-800 text-white p-2" rows={2} maxLength={400} value={custom}
          placeholder="ಹೆಚ್ಚುವರಿ ಚಲನೆ ಬರೆಯಿರಿ" onChange={e=>setCustom(e.target.value)}/>
        <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!custom.trim()} onClick={()=>{
          const item={id:resolveMotion({id},action,dialogue).id,custom:custom.trim()};
          const rows=saved();
          if(!rows.some(m=>m.id===item.id&&m.custom===item.custom))rows.push(item);
          try{localStorage.setItem(storage,JSON.stringify(rows));setLibrary(rows);setError('')}catch{setError('Device storage unavailable.')}
        }}>+ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿ</button>
        {error&&<p role="alert">{error}</p>}
        {changed&&hasClip&&<p>ಬದಲಿಸಿದರೆ ಈಗಿನ ಕ್ಲಿಪ್ ಬದಲು ಹೊಸ ಕ್ಲಿಪ್ ತಯಾರಿಸಬೇಕು.</p>}
        <button type="button" className="rounded bg-violet-700 text-white p-2 disabled:opacity-40" disabled={busy||!changed}
          onClick={()=>onApply({id,custom:custom.trim()||undefined})}>Apply · Step 7</button>
      </>}
    </div>
  </details>;
}
