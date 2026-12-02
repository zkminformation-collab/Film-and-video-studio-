import { useState } from 'react';

export function LongFilmPlanner() {
  const [minutes, setMinutes] = useState('10');
  const [quality, setQuality] = useState('1080');
  const length = Number(minutes);
  const valid = Number.isInteger(length) && length >= 1 && length <= 180;
  const bitrate = quality === '720' ? 5 : quality === '2160' ? 35 : 8;
  const gigabytes = (bitrate + 0.192) * length * 60 / 8000;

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
      <p className="mt-1 text-xs opacity-80">ಸ್ಥಳೀಯ FFmpeg worker ಸಿದ್ಧ ಕ್ಲಿಪ್‌ಗಳನ್ನು ಜೋಡಿಸುತ್ತದೆ. / The local FFmpeg worker joins completed clips.</p>
    </details>
  );
}
