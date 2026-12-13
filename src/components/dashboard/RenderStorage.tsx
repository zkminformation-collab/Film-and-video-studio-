import React, {useEffect, useState} from 'react';
import {useAuth} from '../../context/AuthContext';
import {requestCartoonProject, downloadCartoonProjectMp4} from '../../utils/cartoonProjectApi';

type Video = {id:string; title:string; bytes:number; expiresAt:number; days:number; downloadable:boolean};
function size(n:number) {
  return n >= 1073741824 ? (n/1073741824).toFixed(2)+' GB' :
    n >= 1048576 ? (n/1048576).toFixed(1)+' MB' : Math.ceil(n/1024)+' KB';
}
const sum = (rows:Video[])=>size(rows.reduce((acc,v)=>acc+v.bytes,0));

export function RenderStorage({light}:{light:boolean}) {
  const {firebaseUser} = useAuth();
  if (!firebaseUser?.emailVerified) return <p className="text-sm opacity-80">ಅಂತಿಮ MP4ಗಳನ್ನು 80 ದಿನಗಳ ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. ವಿವರಗಳಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.</p>;
  return <StoragePanel key={firebaseUser.uid} user={firebaseUser} light={light}/>;
}

function StoragePanel({user,light}:{user:Parameters<typeof requestCartoonProject>[0]; light:boolean}) {
  const [rows,setRows] = useState<Video[]>();
  const [error,setError] = useState('');
  const [refresh,setRefresh] = useState(0);
  const [saving,setSaving] = useState('');
  useEffect(()=>{
    const controller = new AbortController();
    async function load() {
      try {
        const res = await requestCartoonProject(user,'/api/cartoon-projects?view=retention',{signal:controller.signal});
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!Array.isArray(data.videos)) throw Error();
        if (!controller.signal.aborted) {setRows(data.videos); setError('');}
      } catch {
        if (!controller.signal.aborted) setError('ವಿಡಿಯೋ ಸಂಗ್ರಹದ ಮಾಹಿತಿ ಸಿಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.');
      }
    }
    void load();
    const timer = window.setInterval(load, 300000);
    return ()=>{controller.abort();window.clearInterval(timer);};
  },[user,refresh]);

  const soon = rows?.filter(v=>v.days<=7) || [];
  return <section aria-label="Video storage" className={'rounded-2xl border p-5 space-y-4 '+(light?'bg-white text-neutral-900 border-neutral-200':'bg-neutral-950 text-neutral-100 border-neutral-800')}>
    <div className="flex justify-between gap-3 items-center">
      <h2 className="font-semibold">ವಿಡಿಯೋ ಸಂಗ್ರಹ · 80 ದಿನಗಳು</h2>
      <button type="button" className="text-sm underline" onClick={()=>setRefresh(n=>n+1)}>ನವೀಕರಿಸಿ</button>
    </div>
    <p className="text-sm opacity-80">ಸರ್ವರ್‌ನ ಅಂತಿಮ MP4ಗಳನ್ನು 80 ದಿನಗಳ ನಂತರ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಅಳಿಸಲಾಗುತ್ತದೆ. ಬೇಕಾದ ವಿಡಿಯೋಗಳನ್ನು ಮುಂಚಿತವಾಗಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ. ಮೂಲ ದೃಶ್ಯಗಳು ಉಳಿಯುತ್ತವೆ.</p>
    {error && <p role="alert">{error}</p>}
    {!rows && !error && <p role="status">ಮಾಹಿತಿ ಪಡೆಯಲಾಗುತ್ತಿದೆ…</p>}
    {rows && <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[[rows.length,'ಅಂತಿಮ ವಿಡಿಯೋಗಳು'],[sum(rows),'ಬಳಸಿದ ಜಾಗ'],[sum(soon),'7 ದಿನಗಳಲ್ಲಿ ಖಾಲಿಯಾಗುವ ಜಾಗ']].map(([value,label])=>
          <div key={label} className="rounded-xl bg-sky-500/10 p-3"><strong className="block text-xl">{value}</strong><span className="text-xs">{label}</span></div>)}
      </div>
      {rows.length === 0 && <p className="text-sm">ಇನ್ನೂ ಅಂತಿಮ MP4 ಇಲ್ಲ.</p>}
      <ul className="max-h-80 overflow-auto divide-y divide-neutral-500/30">
        {rows.map(v=><li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <div className="min-w-0 flex-1"><p className="break-all font-medium">{v.title}</p>
            <p className="opacity-80">{size(v.bytes)} · ಅಳಿಸುವ ದಿನ {new Date(v.expiresAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})} IST</p>
          </div>
          <span className={v.days<=7?'rounded bg-amber-400/20 p-2 font-semibold':''}>{v.days ? v.days+' ದಿನ ಬಾಕಿ' : 'ಅಳಿಸುವ ಅವಧಿ ಮುಗಿದಿದೆ'}</span>
          {v.downloadable && <button type="button" disabled={!!saving} className="rounded-lg bg-blue-700 text-white px-3 py-2" onClick={async()=>{
            setSaving(v.id);
            try {await downloadCartoonProjectMp4(user,'/api/cartoon-projects/'+v.id+'/download-mp4',v.title);}
            catch {setError('ಡೌನ್‌ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಮಾಹಿತಿ ನವೀಕರಿಸಿ.');}
            finally {setSaving('');}
          }}>{saving===v.id?'…':'Download'}</button>}
        </li>)}
      </ul>
    </>}
  </section>;
}
