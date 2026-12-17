import React,{useState} from 'react';
import {groups,type Face} from '../../../shared/faceDesign.ts';
import type {Cast} from './IndianCast';
const Model=React.lazy(()=>import('./CastModel'));
export function FaceEditor({initial={},cast}:{initial?:Face;cast?:Cast}){
  const [face,set]=useState(initial);
  const [preview,show]=useState<{role:keyof Cast;face:Face}>();
  const [section,choose]=useState(0);
  function change(k:string,v:string|number){
    const next={...face};
    if(v)next[k]=v;else delete next[k];
    set(next);
  }
  return <details className="sm:col-span-2 min-w-0 rounded-lg border p-3">
    <summary className="cursor-pointer font-semibold">ಮುಖದ ವಿನ್ಯಾಸ · Face Creation</summary>
    <input type="hidden" name="faceSettings" value={JSON.stringify(face)}/>
    <select aria-label="ಮುಖದ ಭಾಗ" className="my-3 w-full rounded p-2 text-black bg-white" value={section} onChange={e=>choose(+e.target.value)}>
      {groups.map(([name,items],i)=><option key={name} value={i}>{i+1}. {name}{items.some(([k])=>face[k])?' ✓':''}</option>)}
    </select>
    {groups[section][1].map(([key,label,kind])=><div key={key} className="flex gap-2 items-center my-2">
      <label className="flex-1 min-w-0">{label}
        {typeof kind==='number'?<>
          <output className="ml-2">{face[key]||0}</output>
          <input className="block w-full" type="range" min={kind?0:-100} max={100} value={face[key]||0} onChange={e=>change(key,+e.target.value)}/>
        </>:typeof kind==='string'?<input type="color" className="ml-3" value={face[key]||kind} onChange={e=>change(key,e.target.value)}/>:
        <select className="block bg-white text-black p-2 rounded w-full" value={face[key]||''} onChange={e=>change(key,e.target.value)}>
          <option value="">ಮೂಲ ವಿನ್ಯಾಸ</option>{kind.map(v=><option key={v}>{v}</option>)}
        </select>}
      </label>
      <button type="button" disabled={!face[key]} className="underline disabled:opacity-40" onClick={()=>change(key,0)}>Reset</button>
    </div>)}
    <div className="flex gap-3 flex-wrap my-3">
      <button type="button" className="bg-violet-700 text-white rounded-lg px-3 py-2" onClick={e=>{
        const data=new FormData(e.currentTarget.form!);
        show({role:data.get('role')==='Heroine'||(data.get('role')==='Supporting'&&data.get('gender')==='Female')?'heroine':'hero',face});
      }}>360° Preview / Refresh</button>
      <button type="button" onClick={()=>{set({});show(undefined)}}>ಎಲ್ಲ ಮರುಹೊಂದಿಸಿ</button>
    </div>
    <p className="text-xs">ಆಯ್ದ 3D ಮಾದರಿಯ ಮೇಲೆ ಬದಲಾವಣೆ ಕಾಣುತ್ತದೆ. ಮೂಲ ಚಿತ್ರದಲ್ಲಿನ ಗಡ್ಡ ಅಥವಾ ಗುರುತುಗಳು ಉಳಿಯಬಹುದು. ಬದಲಾವಣೆ ನೋಡಲು Refresh ಒತ್ತಿ.</p>
    {preview&&<React.Suspense fallback={<p>Loading…</p>}>
      <Model role={preview.role} id={cast?.[preview.role]||1} shape={{face:preview.face}}/>
    </React.Suspense>}
  </details>
}