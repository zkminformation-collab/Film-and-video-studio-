type Scene = {
  id: string;
  sceneNumber: number;
  title: string;
  description: string;
  storyImageUrl: string;
  imageStatus: string;
  videoClipStatus: string;
  videoClipUrl?: string;
  dialogueAudioStatus: string;
  dialogueAudioUrl?: string;
  soundtrackUrl?: string;
  subtitleStatus: string;
  vfxStatus: string;
  lastError?: string;
};

const status = (state: string, available = true) =>
  ['failed', 'missing', 'corrupted'].includes(state) ? 'Error' : state === 'ready' && available ? 'Ready' : 'Pending';

export function SceneProductionTracker({ scenes }: { scenes: Scene[] }) {
  if (!scenes.length) return null;
  const normalize = (text: string) => (text || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const copies = new Map<string, number>();
  const rows = scenes.map(scene => {
    const description = normalize(scene.description);
    if (description) copies.set(description, (copies.get(description) || 0) + 1);
    return { scene, description, stages: [
      status(scene.imageStatus, Boolean(scene.storyImageUrl)),
      status(scene.videoClipStatus, Boolean(scene.videoClipUrl)),
      status(scene.dialogueAudioStatus, Boolean(scene.dialogueAudioUrl)),
      scene.soundtrackUrl ? 'Ready' : 'Pending',
      status(scene.vfxStatus), status(scene.subtitleStatus),
    ] };
  });
  const stages = rows.flatMap(row => row.stages);
  return (
    <details className="rounded-xl border border-slate-500/40 p-3 text-xs">
      <summary className="cursor-pointer font-semibold">
        Scene Production Tracker · {['Ready', 'Error', 'Pending'].map(state =>
          stages.filter(value => value === state).length + ' ' + state.toLowerCase()).join(' · ')}
      </summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr>{['Scene', 'Image', 'Clip', 'Dialogue', 'Soundtrack', 'VFX', 'Captions'].map(label =>
            <th key={label} scope="col" className="border-b border-slate-500/40 p-2">{label}</th>)}</tr></thead>
          <tbody>{rows.map(({ scene, description, stages: sceneStages }) => (
            <tr key={scene.id} className="border-b border-slate-500/25">
              <th scope="row" className="min-w-40 p-2 font-medium">
                {scene.sceneNumber}. {scene.title}
                {(copies.get(description) || 0) > 1 && <p className="text-amber-500">Repeated scene description</p>}
                {scene.lastError && <p className="mt-1 text-red-500">{scene.lastError}</p>}
              </th>
              {sceneStages.map((value, index) => <td key={index} className="p-2">{value}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </details>
  );
}
