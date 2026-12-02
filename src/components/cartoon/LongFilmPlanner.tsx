import { useState } from 'react';

export function LongFilmPlanner() {
  const [minutes, setMinutes] = useState('10');
  const [quality, setQuality] = useState('1080');
  const [clips, setClips] = useState<string[]>([]);
  const [selectionError, setSelectionError] = useState('');
  const length = Number(minutes);
  const valid = Number.isInteger(length) && length >= 1 && length <= 180;
  const bitrate = quality === '720' ? 5 : quality === '2160' ? 35 : 8;
  const gigabytes = (bitrate + 0.192) * length * 60 / 8000;

  function addClips(files: FileList | null) {
    const names = Array.from(files ?? [], file => file.name);
    const next = [...clips, ...names];
    if (next.length > 2160 || names.some(name => !/^[^/\\\\:]+\.mp4$/i.test(name))) {
      setSelectionError('ಒಟ್ಟು 2,160 MP4 ಕ್ಲಿಪ್‌ಗಳವರೆಗೆ ಸೇರಿಸಿ. / Select up to 2,160 MP4 clips.');
      return;
    }
    if (new Set(next.map(name => name.toLowerCase())).size !== next.length) {
      setSelectionError('ಪ್ರತಿ ಕ್ಲಿಪ್‌ಗೆ ಬೇರೆ ಫೈಲ್ ಹೆಸರು ಬಳಸಿ. / Use a unique filename for each clip.');
      return;
    }
    setClips(next);
    setSelectionError('');
  }

  function moveClip(index: number, offset: number) {
    setClips(current => {
      const next = [...current];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }

  function downloadManifest() {
    const manifest = new Blob([JSON.stringify(clips, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(manifest);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'film-manifest.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <details className="rounded-xl border border-slate-600 p-4">
      <summary className="cursor-pointer font-semibold">ದೀರ್ಘ ವೀಡಿಯೊ ಯೋಜನೆ / Long Film Planning</summary>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        <label>ಅವಧಿ (ನಿಮಿಷ) / Duration (minutes)
          <input type="number" min="1" max="180" list="long-film-lengths" value={minutes}
            onChange={event => setMinutes(event.target.value)} className="ml-2 w-20 rounded border p-1 bg-transparent" />
          <datalist id="long-film-lengths">{[10, 30, 60, 120, 180].map(value => <option key={value} value={value} />)}</datalist>
        </label>
        <label>ರೆಸಲ್ಯೂಶನ್ / Resolution
          <select value={quality} onChange={event => setQuality(event.target.value)} className="ml-2 rounded border p-1 bg-transparent">
            <option value="720">720p</option><option value="1080">1080p</option><option value="2160">4K</option>
          </select>
        </label>
      </div>
      <p className="mt-3 text-sm" role="status">
        {valid
          ? Math.ceil(length * 60 / 5).toLocaleString('en-IN') + ' × 5s clips · ' + gigabytes.toFixed(2) + ' GB estimated final file'
          : '1–180 ಪೂರ್ಣ ನಿಮಿಷಗಳನ್ನು ನಮೂದಿಸಿ. / Enter 1–180 whole minutes.'}
      </p>
      <p className="mt-2 text-xs opacity-80">ಈ ಲೆಕ್ಕದಲ್ಲಿ ಮೂಲ ಕ್ಲಿಪ್‌ಗಳು, backup ಮತ್ತು AI ವೆಚ್ಚ ಸೇರಿಲ್ಲ. / Estimate excludes source clips, backups and AI charges.</p>
      <section className="mt-4 space-y-3 border-t border-slate-600 pt-4 text-sm">
        <label className="block font-medium">ಅನುಮೋದಿಸಿದ MP4 ಕ್ಲಿಪ್‌ಗಳು / Approved MP4 clips
          <input type="file" accept=".mp4,video/mp4" multiple className="mt-2 block max-w-full"
            onChange={event => { addClips(event.currentTarget.files); event.currentTarget.value = ''; }} />
        </label>
        {selectionError && <p role="alert">{selectionError}</p>}
        {clips.length > 0 && <>
          <ol className="max-h-56 list-decimal space-y-2 overflow-y-auto pl-6">
            {clips.map((clip, index) => <li key={clip}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="break-all">{clip}</span>
                <button type="button" aria-label={'Move up: ' + clip} disabled={index === 0} onClick={() => moveClip(index, -1)} className="rounded border px-2 disabled:opacity-40">↑</button>
                <button type="button" aria-label={'Move down: ' + clip} disabled={index === clips.length - 1} onClick={() => moveClip(index, 1)} className="rounded border px-2 disabled:opacity-40">↓</button>
                <button type="button" aria-label={'Remove: ' + clip} onClick={() => setClips(current => current.filter(name => name !== clip))} className="rounded border px-2">×</button>
              </div>
            </li>)}
          </ol>
          <button type="button" onClick={downloadManifest} className="rounded border px-3 py-1">ರೆಂಡರ್ ಪಟ್ಟಿ ಡೌನ್‌ಲೋಡ್ / Download render manifest</button>
          <p>JSON ಫೈಲ್ ಮತ್ತು MP4ಗಳನ್ನು ಒಂದೇ ಫೋಲ್ಡರ್‌ನಲ್ಲಿ ಉಳಿಸಿ. / Keep the JSON and MP4 files in the same folder.</p>
          <code className="block overflow-x-auto whitespace-nowrap">python workers/render_film.py "PATH/film-manifest.json" "PATH/film-output" --height {quality}</code>
        </>}
      </section>
    </details>
  );
}
