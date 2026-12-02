import { useCallback, useEffect, useState, type FormEvent } from 'react';

type Project = {
  id:string; title:string; description:string; dialogue:string; job_id?:string; state?:string; stage?:number;
  pause_requested?:boolean; attempts?:number; errors:{stage:number; message:string; created_at:string}[];
};
const stages = ['ಕಥೆ / Story','ಚಿತ್ರ / Image','ಧ್ವನಿ / Audio','ಚಲನೆ / Motion','ತುಟಿ ಹೊಂದಾಣಿಕೆ / Lip Sync','ರೆಂಡರ್ / Render','ಮುನ್ನೋಟ / Preview'];
const labels: Record<string,string> = {
  Pending:'ಬಾಕಿ / Pending', Running:'ನಡೆಯುತ್ತಿದೆ / Running', Done:'ಸಿದ್ಧ / Done', Failed:'ವಿಫಲ / Failed',
  Paused:'ವಿರಾಮ / Paused', Skipped:'ಅನ್ವಯಿಸುವುದಿಲ್ಲ / Skipped',
};
const field = 'block w-full rounded border border-slate-600 bg-transparent p-2';
const button = 'rounded border border-slate-500 px-3 py-1 disabled:opacity-50';
const base = '/api/scene-pipeline';

export function SingleSceneStudio({ projectFetch }: {projectFetch: (url:string, init?:RequestInit)=>Promise<Response>}) {
  const [open,setOpen] = useState(false);
  const [projects,setProjects] = useState<Project[]>([]);
  const [selected,setSelected] = useState('');
  const [title,setTitle] = useState('');
  const [description,setDescription] = useState('');
  const [dialogue,setDialogue] = useState('');
  const [image,setImage] = useState<File>();
  const [preview,setPreview] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [refreshError,setRefreshError] = useState('');
  const [workerOnline,setWorkerOnline] = useState(false);
  const project = projects.find(item=>item.id===selected) ?? projects[0];

  const api = useCallback(async (path:string, body?:object) => {
    const response = await projectFetch(base+path, body === undefined ? undefined : {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    });
    const data = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(data.error || 'HTTP '+response.status);
    return data;
  },[projectFetch]);

  const refresh = useCallback(async () => {
    try {
      const data = await api('/projects');
      setProjects(data.projects);
      setWorkerOnline(data.workerOnline);
      setRefreshError('');
    } catch (err) { setRefreshError(err instanceof Error ? err.message : 'Request failed.'); }
  },[api]);

  useEffect(()=>{
    if (!open) return;
    void refresh();
    const timer = window.setInterval(()=>void refresh(),3000);
    return ()=>window.clearInterval(timer);
  },[open,refresh]);
  useEffect(()=>setPreview(''),[project?.id,project?.job_id]);

  async function run(task:()=>Promise<void>) {
    setBusy(true); setError('');
    try { await task(); } catch (err) { setError(err instanceof Error ? err.message : 'Request failed.'); }
    finally { setBusy(false); }
  }

  function save(event:FormEvent) {
    event.preventDefault();
    void run(async()=>{
      if (!image || image.size>2*1024*1024) throw new Error('ಚಿತ್ರ 2 MB ಒಳಗಿರಲಿ. / Choose an image up to 2 MB.');
      const dataUrl = await new Promise<string>((resolve,reject)=>{
        const reader = new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(new Error('Could not read the image.'));
        reader.readAsDataURL(image);
      });
      const {id} = await api('/projects',{title,description,dialogue,image:dataUrl,name:image.name,mime:image.type});
      setSelected(id);
      await refresh();
    });
  }

  function action(name:string) {
    if (!project) return;
    void run(async()=>{ await api('/projects/'+project.id+'/'+name,{}); await refresh(); });
  }

  function output(kind:string) {
    if (!project) return;
    void run(async()=>{
      const {url} = await api('/projects/'+project.id+'/output/'+kind);
      if (kind==='preview') setPreview(url);
      else window.location.assign(url);
    });
  }

  function stageStatus(index:number) {
    if (index===4) return 'Skipped';
    if (project?.state==='Done' || (project?.stage ?? 0)>index) return 'Done';
    if (project?.stage===index) {
      if (project.state==='Running') return 'Running';
      if (project.pause_requested) return 'Paused';
      return project.state || 'Pending';
    }
    return 'Pending';
  }

  return <details className="rounded-xl border border-slate-600 p-4" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">ಒಂದು ದೃಶ್ಯ ಮತ್ತು ಉತ್ಪಾದನಾ ಟ್ರ್ಯಾಕರ್ / One Scene &amp; Production Tracker</summary>
    {open && <div className="mt-4 grid gap-4 md:grid-cols-2 text-sm">
      <form onSubmit={save} className="space-y-2">
        <label className="block">ಹೆಸರು / Project title<input required maxLength={120} className={field} value={title} onChange={event=>setTitle(event.target.value)} /></label>
        <label className="block">ಪಾತ್ರದ ಚಿತ್ರ / Character reference<input required type="file" accept="image/png,image/jpeg,image/webp" className={field} onChange={event=>setImage(event.target.files?.[0])} /></label>
        <label className="block">ದೃಶ್ಯದ ವಿವರಣೆ / Scene description<textarea required maxLength={1000} className={field} value={description} onChange={event=>setDescription(event.target.value)} /></label>
        <label className="block">ಐದು ಸೆಕೆಂಡಿನ ಕನ್ನಡ ಸಂಭಾಷಣೆ / Kannada dialogue for five seconds<textarea required maxLength={160} className={field} value={dialogue} onChange={event=>setDialogue(event.target.value)} /></label>
        <button disabled={busy} className={button}>ಪ್ರಾಜೆಕ್ಟ್ ಉಳಿಸಿ / Save Project</button>
      </form>
      <section className="space-y-2">
        {refreshError ? <p role="alert">{refreshError}</p> :
          <p role="status">{workerOnline ? 'ವರ್ಕರ್ ಸಂಪರ್ಕದಲ್ಲಿದೆ / Worker online' : 'ವರ್ಕರ್ ಲಭ್ಯವಿಲ್ಲ / Worker offline'}</p>}
        {error && <p role="alert" className="text-red-500">{error}</p>}
        {project && <>
          <label className="block">ಉಳಿಸಿದ ಪ್ರಾಜೆಕ್ಟ್ / Saved project
            <select className={field} value={project.id} onChange={event=>setSelected(event.target.value)}>
              {projects.map(item=><option key={item.id} value={item.id} className="text-black">{item.title}</option>)}
            </select>
          </label>
          <p>{project.description}</p><p>{project.dialogue}</p>
          <dl className="grid grid-cols-2 gap-1">{stages.map((label,index)=><div className="contents" key={label}><dt>{label}</dt><dd>{labels[stageStatus(index)]}</dd></div>)}</dl>
          <div className="flex flex-wrap gap-2">
            {!project.job_id && <button disabled={busy || !workerOnline} className={button} onClick={()=>action('generate')}>ರಚಿಸಿ / Generate</button>}
            {['Pending','Running'].includes(project.state || '') && <button disabled={busy} className={button} onClick={()=>action(project.pause_requested?'resume':'pause')}>{project.pause_requested?'ಮುಂದುವರಿಸಿ / Resume':'ವಿರಾಮ / Pause after current work'}</button>}
            {(project.state==='Failed'||project.state==='Done') && <button disabled={busy || !workerOnline} className={button} onClick={()=>action('regenerate')}>ಮರುರಚಿಸಿ / Regenerate Scene</button>}
            {project.state==='Done' && [['preview','ಮುನ್ನೋಟ / Preview'],['video','MP4 ಡೌನ್‌ಲೋಡ್ / Download'],['srt','SRT ಡೌನ್‌ಲೋಡ್ / Download']].map(([kind,label])=>
              <button key={kind} disabled={busy} className={button} onClick={()=>output(kind)}>{label}</button>)}
          </div>
          {project.errors.length>0 && <details><summary>ದೋಷ ದಾಖಲೆ / Error Log</summary><ul>{project.errors.map((item,index)=><li key={index}>{stages[item.stage]} · {item.message}</li>)}</ul></details>}
          {preview && <video controls playsInline src={preview} className="w-full" />}
        </>}
      </section>
    </div>}
  </details>;
}
