import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Box, Camera, CheckCircle2, Cpu, Database, FileText, ShieldCheck, Users, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

type HubState = {
  renders?: Array<{id:string;name:string;bytes:number;available:boolean;remainingDays:number|null;expiresAt:string|null}>;
  performanceCaptures: Array<Record<string, any>>;
  transcriptEdits: Array<Record<string, any>>;
  assetVersions: Array<Record<string, any>>;
  faceChecks: Array<Record<string, any>>;
  providerSwitches: Array<Record<string, any>>;
  workers: Array<Record<string, any>>;
  retentionItems: Array<Record<string, any>>;
  endToEndTests: Array<Record<string, any>>;
};

const emptyState: HubState = {
  performanceCaptures: [], transcriptEdits: [], assetVersions: [], faceChecks: [],
  providerSwitches: [], workers: [], retentionItems: [], endToEndTests: [],
};

const tabs = [
  { id: 'performance', label: 'Performance Capture', icon: Camera },
  { id: 'transcript', label: 'Kannada Text Editing', icon: FileText },
  { id: '3d', label: '3D Asset Sync', icon: Box },
  { id: 'face', label: 'Face Consistency', icon: ShieldCheck },
  { id: 'providers', label: 'AI Provider Switching', icon: Zap },
  { id: 'workers', label: 'CPU / GPU Workers', icon: Cpu },
  { id: 'storage', label: 'Storage Retention', icon: Database },
  { id: 'test', label: 'Story → Final MP4', icon: Activity },
] as const;

type TabId = typeof tabs[number]['id'];

function fileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export const CapabilityHub: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [tab, setTab] = useState<TabId>('performance');
  const [state, setState] = useState<HubState>(emptyState);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const [captureName, setCaptureName] = useState('Kannada scene performance');
  const [characterId, setCharacterId] = useState('anime-original-aoi-vale');
  const [consent, setConsent] = useState(false);
  const [captureFile, setCaptureFile] = useState<File | null>(null);

  const [transcript, setTranscript] = useState('ಆಕಾಶದ ಮಾಯೆ ಆರಂಭವಾಯಿತು। ಪಾತ್ರವು ಹಳ್ಳಿಯಿಂದ ಹೊರಟಿತು.');
  const [removalStart, setRemovalStart] = useState(0);
  const [removalEnd, setRemovalEnd] = useState(0);

  const [assetName, setAssetName] = useState('Sky Cartographer Airship');
  const [assetFile, setAssetFile] = useState<File | null>(null);

  const [faceCharacter, setFaceCharacter] = useState('anime-original-aoi-vale');
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [candidateFile, setCandidateFile] = useState<File | null>(null);

  const [primary, setPrimary] = useState('Gemini');
  const [secondary, setSecondary] = useState('OpenRouter');
  const [providerFailed, setProviderFailed] = useState(true);
  const [paidApproval, setPaidApproval] = useState(false);

  const [workerType, setWorkerType] = useState<'CPU' | 'GPU'>('CPU');
  const [workerTask, setWorkerTask] = useState('Generate story and subtitles');

  const [retentionName, setRetentionName] = useState('Rendered Kannada MP4');
  const [projectId, setProjectId] = useState('');

  const authHeaders = async () => {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (firebaseUser) headers.set('Authorization', 'Bearer ' + await firebaseUser.getIdToken());
    return headers;
  };

  const load = async () => {
    try {
      const headers = await authHeaders();
      const response = await fetch('/api/capability-hub', { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load Capability Hub.');
      setState(data.state);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not load Capability Hub.');
    }
  };

  useEffect(() => { if (firebaseUser) void load(); }, [firebaseUser]);

  const post = async (action: string, body: Record<string, unknown>) => {
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/capability-hub/' + action, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Capability action failed.');
      setState(previous=>({...data.state,renders:data.state.renders ?? previous.renders}));
      setNotice('Action completed successfully.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Capability action failed.');
    } finally {
      setBusy(false);
    }
  };

  const count = useMemo(() => ({
    performance: state.performanceCaptures.length,
    transcript: state.transcriptEdits.length,
    '3d': state.assetVersions.length,
    face: state.faceChecks.length,
    providers: state.providerSwitches.length,
    workers: state.workers.length,
    storage: state.renders?.length ?? 0,
    test: state.endToEndTests.length,
  }), [state]);

  const panelClass = 'rounded-2xl border border-slate-700 bg-slate-900/70 p-4 space-y-4';
  const inputClass = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-950 p-5 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-mono text-cyan-400">ZKMAP Production Capabilities</p>
            <h1 className="mt-1 text-2xl font-bold">Capability Hub</h1>
          </div>
          {notice && <p role="status" className="rounded-lg border border-cyan-700 bg-cyan-950/40 px-3 py-2 text-xs">{notice}</p>}
        </header>

        <nav className="grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="Capability sections">
          {tabs.map(item => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-xs font-semibold ${tab === item.id ? 'border-cyan-500 bg-cyan-500/10 text-cyan-300' : 'border-slate-800 bg-slate-900 text-slate-300'}`}>
                <Icon className="h-4 w-4 shrink-0" /><span>{item.label}</span>
                <span className="ml-auto rounded bg-slate-950 px-1.5 py-0.5 text-[10px]">{count[item.id]}</span>
              </button>
            );
          })}
        </nav>

        {tab === 'performance' && (
          <section className={panelClass}>
            <h2 className="font-bold">Character Performance Capture</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <input className={inputClass} value={captureName} onChange={e => setCaptureName(e.target.value)} placeholder="Capture name" />
              <input className={inputClass} value={characterId} onChange={e => setCharacterId(e.target.value)} placeholder="Character ID" />
              <label className="block text-xs">Recorded video/audio
                <input className="mt-1 block w-full text-xs" type="file" accept="video/*,audio/*" onChange={e => setCaptureFile(e.target.files?.[0] || null)} />
              </label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I confirm recorded performer consent.</label>
            </div>
            <button disabled={busy || !consent} onClick={async () => post('performance', {
              name: captureName, characterId, consent,
              dataUrl: captureFile ? await fileAsDataUrl(captureFile) : undefined,
            })} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40">Save Performance Capture</button>
            {state.performanceCaptures.map(item => <p key={String(item.id)} className="text-xs text-slate-300">{item.name} · {item.status}</p>)}
          </section>
        )}

        {tab === 'transcript' && (
          <section className={panelClass}>
            <h2 className="font-bold">Kannada Text-Based Video Editing</h2>
            <textarea className={inputClass} rows={5} value={transcript} onChange={e => setTranscript(e.target.value)} />
            <div className="grid gap-2 md:grid-cols-3">
              <input className={inputClass} type="number" min={0} value={removalStart} onChange={e => setRemovalStart(Number(e.target.value))} aria-label="Remove start" />
              <input className={inputClass} type="number" min={0} value={removalEnd} onChange={e => setRemovalEnd(Number(e.target.value))} aria-label="Remove end" />
              <button disabled={busy} onClick={() => post('transcript', { text: transcript, removals: removalEnd > removalStart ? [{ start: removalStart, end: removalEnd }] : [] })}
                className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950">Build Transcript Timeline</button>
            </div>
            {state.transcriptEdits.map(item => <div key={String(item.id)} className="rounded-lg border border-slate-800 p-3 text-xs">
              <p className="font-bold">{item.status}</p>
              <p className="mt-1 whitespace-pre-wrap">{item.editedText}</p>
              {(item.segments || []).slice(0, 5).map((segment: any) => <p key={segment.id} className="mt-1 text-slate-400">{segment.startSec}s–{segment.endSec}s · {segment.text}</p>)}
            </div>)}
          </section>
        )}

        {tab === '3d' && (
          <section className={panelClass}>
            <h2 className="font-bold">3D Asset Auto Sync</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <input className={inputClass} value={assetName} onChange={e => setAssetName(e.target.value)} />
              <input type="file" accept=".glb,.gltf,.obj,.fbx" onChange={e => setAssetFile(e.target.files?.[0] || null)} />
            </div>
            <button disabled={busy} onClick={async () => post('3d-sync', { name: assetName, dataUrl: assetFile ? await fileAsDataUrl(assetFile) : undefined })}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950">Sync and Version Asset</button>
            {state.assetVersions.map(item => <p key={String(item.id)} className="text-xs text-slate-300">{item.name} · v{item.version} · {String(item.checksum).slice(0, 12)} · {item.status}</p>)}
          </section>
        )}

        {tab === 'face' && (
          <section className={panelClass}>
            <h2 className="font-bold">Character Face Consistency</h2>
            <input className={inputClass} value={faceCharacter} onChange={e => setFaceCharacter(e.target.value)} />
            <div className="grid gap-3 md:grid-cols-2">
              <label className="text-xs">Approved reference<input type="file" accept="image/*" onChange={e => setReferenceFile(e.target.files?.[0] || null)} /></label>
              <label className="text-xs">Generated candidate<input type="file" accept="image/*" onChange={e => setCandidateFile(e.target.files?.[0] || null)} /></label>
            </div>
            <button disabled={busy || !referenceFile || !candidateFile} onClick={async () => post('face-consistency', {
              characterId: faceCharacter,
              referenceDataUrl: await fileAsDataUrl(referenceFile!), candidateDataUrl: await fileAsDataUrl(candidateFile!),
            })} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40">Check Consistency</button>
            {state.faceChecks.map(item => <p key={String(item.id)} className="text-xs">{item.characterId} · <b>{item.status}</b> · {item.result}</p>)}
          </section>
        )}

        {tab === 'providers' && (
          <section className={panelClass}>
            <h2 className="font-bold">AI Provider Auto Switching</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <input className={inputClass} value={primary} onChange={e => setPrimary(e.target.value)} />
              <input className={inputClass} value={secondary} onChange={e => setSecondary(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={providerFailed} onChange={e => setProviderFailed(e.target.checked)} /> Simulate primary provider failure</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={paidApproval} onChange={e => setPaidApproval(e.target.checked)} /> Explicit approval for paid fallback</label>
            <button disabled={busy} onClick={() => post('provider-switch', { primary, secondary, primaryFailed: providerFailed, paidFallbackApproved: paidApproval })}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950">Test Provider Fallback</button>
            {state.providerSwitches.map(item => <p key={String(item.id)} className="text-xs">{item.primary} → {item.secondary} · {item.status}</p>)}
          </section>
        )}

        {tab === 'workers' && (
          <section className={panelClass}>
            <h2 className="font-bold">Multiple CPU / GPU Worker Management</h2>
            <div className="grid gap-3 md:grid-cols-3">
              <select className={inputClass} value={workerType} onChange={e => setWorkerType(e.target.value as 'CPU' | 'GPU')}><option>CPU</option><option>GPU</option></select>
              <input className={inputClass} value={workerTask} onChange={e => setWorkerTask(e.target.value)} />
              <button disabled={busy} onClick={() => post('worker', { type: workerType, task: workerTask })} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950">Dispatch Test Job</button>
            </div>
            {state.workers.map(item => <p key={String(item.id)} className="text-xs">{item.type} · {item.task} · {item.status} · {item.progress}%</p>)}
          </section>
        )}

        {tab === 'storage' && (
          <section className={panelClass}>
            <h2 className="font-bold">ಸ್ಥಳೀಯ MP4 · 80 ದಿನಗಳ ಸಂಗ್ರಹಣೆ</h2>
            <button type="button" onClick={()=>void load()} className="underline">ಮರುಪರಿಶೀಲಿಸಿ</button>
            <p>{state.renders?.length ?? 0} ರೆಂಡರ್‌ಗಳು · {((state.renders??[]).reduce((n,item)=>n+item.bytes,0)/1048576).toFixed(2)} MiB</p>
            {state.renders?.map(row=><div key={row.id} className="rounded-lg border border-slate-700 p-3 text-sm">
              <div>{row.name} · {(row.bytes/1048576).toFixed(2)} MiB</div>
              <span className={!row.available || (row.remainingDays??81)<=10?'text-amber-300':'text-teal-300'}>
                {!row.available?'ಫೈಲ್ ಇಲ್ಲ ಅಥವಾ ಗಾತ್ರ ಬದಲಾಗಿದೆ':row.remainingDays===null?'ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ':row.remainingDays===0?'80 ದಿನಗಳು ಮುಗಿದಿವೆ':row.remainingDays+' ದಿನ ಬಾಕಿ'}
              </span>
              {row.expiresAt && <span> · {new Date(row.expiresAt).toLocaleDateString('kn-IN')}</span>}
            </div>)}
            <p>ಈ ಪಟ್ಟಿ ಫೈಲ್ ಅಳಿಸುವುದಿಲ್ಲ. ಕೆಳಗಿನ ಮಾದರಿ ದಾಖಲಾತಿಗಳು ಪ್ರತ್ಯೇಕವಾಗಿವೆ.</p>
            <div className="flex gap-2">
              <input className={inputClass} value={retentionName} onChange={e => setRetentionName(e.target.value)} />
              <button disabled={busy} onClick={() => post('retention', { action: 'add', name: retentionName })} className="shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950">Add 80-Day Item</button>
            </div>
            <button disabled={busy} onClick={() => post('retention', { action: 'purge' })} className="rounded-lg border border-amber-600 px-3 py-2 text-xs">Apply Notice / Purge Preview</button>
            {state.retentionItems.map(item => <div key={String(item.id)} className="flex items-center gap-3 text-xs">
              <span className="flex-1">{item.name} · {item.status || 'active'} · {item.permanentSave ? 'permanent' : `expires ${String(item.expiresAt).slice(0, 10)}`}</span>
              {!item.permanentSave && item.status !== 'deleted' && <button onClick={() => post('retention', { action: 'permanent', id: item.id })} className="rounded border border-slate-600 px-2 py-1">Permanent Save</button>}
            </div>)}
          </section>
        )}

        {tab === 'test' && (
          <section className={panelClass}>
            <h2 className="font-bold">Story → Final MP4 End-to-End Test</h2>
            <div className="flex gap-2">
              <input className={inputClass} value={projectId} onChange={e => setProjectId(e.target.value)} placeholder="Cartoon project ID (optional)" />
              <button disabled={busy} onClick={() => post('end-to-end-test', { projectId })} className="shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950">Run Test</button>
            </div>
            {state.endToEndTests.map(test => <div key={String(test.id)} className="rounded-lg border border-slate-800 p-3 text-xs">
              <p className="mb-2 font-bold">{test.status} · {test.passed ? 'PASSED' : 'NEEDS WORK'}</p>
              {(test.checks || []).map((check: any) => <p key={check.name} className={check.passed ? 'text-emerald-400' : 'text-rose-400'}>
                {check.passed ? 'PASS' : 'FAIL'} · {check.name}
              </p>)}
            </div>)}
          </section>
        )}

        <div className="rounded-xl border border-slate-800 p-3 text-xs text-slate-400">
          <Users className="mr-2 inline h-4 w-4" />All capability records are user-scoped and persisted in `.data/capability-hub.json`.
          <CheckCircle2 className="ml-3 mr-1 inline h-4 w-4 text-emerald-400" />No paid provider call is triggered from fallback testing.
        </div>
      </div>
    </div>
  );
};
