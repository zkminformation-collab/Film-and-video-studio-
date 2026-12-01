import { useEffect, useState, type FormEvent } from 'react';
import { auth } from '../../lib/firebase';

import { videoEffectLooks, videoEffectLevels, videoEffectPresetCount, videoEffectPresetNumber } from '../../data/videoEffectPresets';

const uploadLimit = 12 * 1024 * 1024;

export function CartoonVideoConverter() {
  const [look, setLook] = useState(0);
  const [strength, setStrength] = useState(100);
  const [contrast, setContrast] = useState(51);
  const preset = videoEffectPresetNumber(look, strength, contrast);
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<Blob>();
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!result) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(result);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  async function convert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    setError('');
    setResult(undefined);
    if (file.size > uploadLimit) {
      setError('Choose an MP4 up to 12 MB.');
      return;
    }
    if (!auth.currentUser) {
      setError('Sign in to convert your video.');
      return;
    }

    setBusy(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/cartoon-effect?preset=' + preset, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'video/mp4' },
        body: file,
      });
      if (!response.ok) {
        const details = await response.json().catch(() => ({}));
        throw new Error(details.error || 'Conversion failed. Try again.');
      }
      if (!response.headers.get('content-type')?.startsWith('video/mp4')) {
        throw new Error('The converter did not return an MP4.');
      }
      setResult(await response.blob());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={convert} className="space-y-2 rounded-md border border-slate-700 p-3 text-sm">
      <label className="block">
        <span className="block font-medium">Apply FFmpeg VFX to your video</span>
        <input type="file" accept="video/mp4,.mp4" disabled={busy} className="mt-1 w-full"
          onChange={(event) => {
            setFile(event.currentTarget.files?.[0]);
            setResult(undefined);
            setError('');
          }} />
      </label>
      <fieldset disabled={busy} onChange={() => { setResult(undefined); setError(''); }} className="grid gap-2">
        <legend className="font-medium">{videoEffectPresetCount.toLocaleString()} FFmpeg VFX presets</legend>
        <label className="flex flex-wrap items-center gap-2">Effect
          <select value={look} onChange={event => setLook(Number(event.target.value))}
            className="rounded border border-slate-600 bg-slate-950 p-1">
            {videoEffectLooks.map((name, index) => <option key={name} value={index}>{name}</option>)}
          </select>
        </label>
        <label className="flex flex-wrap items-center gap-2">Strength {strength}
          <input type="range" min="1" max={videoEffectLevels} value={strength}
            onChange={event => setStrength(Number(event.target.value))} />
        </label>
        <label className="flex flex-wrap items-center gap-2">Contrast {contrast}
          <input type="range" min="1" max={videoEffectLevels} value={contrast}
            onChange={event => setContrast(Number(event.target.value))} />
        </label>
        <p className="text-xs text-slate-300">Preset {preset.toLocaleString()}</p>
      </fieldset>
      <p className="text-xs text-slate-300">MP4 up to 12 MB. Converts the first 15 seconds.</p>
      <button type="submit" disabled={!file || busy}
        className="rounded border border-cyan-400/40 px-2 py-1 text-cyan-200 disabled:opacity-50">
        {busy ? 'Converting…' : 'Generate VFX MP4'}
      </button>
      {busy && <p role="status">Applying the video effect…</p>}
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {preview && <>
        <video src={preview} controls playsInline className="max-h-64 w-full rounded bg-slate-950"
          aria-label="VFX MP4 preview" />
        <a href={preview} download={`vfx-preset-${preset}.mp4`} className="text-cyan-300 underline">Download VFX MP4</a>
      </>}
    </form>
  );
}
