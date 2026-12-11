import { useEffect, useRef, useState } from 'react';

const families = [
  { group: 'ವಸತಿ', name: 'ಹಳ್ಳಿ', unit: 'ಮನೆ', kinds: ['ಹೆಂಚಿನ ಮನೆ', 'ಮಣ್ಣಿನ ಮನೆ', 'ತಾರಸಿ ಮನೆ'], icons: [], counts: [5, 10, 20, 30] },
  { group: 'ಭೂದೃಶ್ಯ', name: 'ಗುಡ್ಡ', unit: 'ಗುಡ್ಡ', kinds: ['ಹಸಿರು ಗುಡ್ಡ', 'ಕಲ್ಲಿನ ಗುಡ್ಡ'], icons: ['🌄', '⛰️'], counts: [1, 2, 4] },
  { group: 'ಸಸ್ಯಗಳು', name: 'ತೋಟ / ಮರ', unit: 'ಮರ', kinds: ['ಅಗಲ ಎಲೆಯ ಮರ', 'ತೆಂಗಿನ ಮರ', 'ಸೂಜಿಯೆಲೆ ಮರ'], icons: ['🌳', '🌴', '🌲'], counts: [1, 5, 10, 20] },
  { group: 'ಸಸ್ಯಗಳು', name: 'ಗಿಡ ಮತ್ತು ಬಳ್ಳಿ', unit: 'ಗಿಡ', kinds: ['ಮೊಳಕೆ', 'ಎಲೆಬಳ್ಳಿ', 'ಹೂಗಿಡ', 'ಪೊದೆ'], icons: ['🌱', '🌿', '🌻', '🪴'], counts: [1, 3, 6, 12] },
  { group: 'ಸಸ್ಯಗಳ ಭಾಗಗಳು', name: 'ಎಲೆ ಮತ್ತು ಹೂವು', unit: 'ಅಂಶ', kinds: ['ಹಸಿರು ಎಲೆ', 'ಒಣ ಎಲೆ', 'ಮೊಗ್ಗು', 'ಹೂವು'], icons: ['🍃', '🍂', '🌷', '🌼'], counts: [1, 3, 8] },
  { group: 'ಫಲಗಳು', name: 'ಹಣ್ಣು', unit: 'ಹಣ್ಣು', kinds: ['ಮಾವು', 'ಬಾಳೆಗೊನೆ', 'ತೆಂಗಿನಕಾಯಿ', 'ದ್ರಾಕ್ಷಿಗೊಂಚಲು'], icons: ['🥭', '🍌', '🥥', '🍇'], counts: [1, 3, 6] },
  { group: 'ನೆಲ', name: 'ನೆಲದ ಅಂಶ', unit: 'ಅಂಶ', kinds: ['ಬಂಡೆ', 'ಹುಲ್ಲು', 'ಮೊಳಕೆ'], icons: ['🪨', '🌾', '🌱'], counts: [1, 5, 10] },
  { group: 'ಆಕಾಶ ಮತ್ತು ನೀರು', name: 'ಪ್ರಕೃತಿ', unit: 'ಅಂಶ', kinds: ['ಮೋಡ', 'ಮಳೆಮೋಡ', 'ಅಲೆ'], icons: ['☁️', '🌧️', '🌊'], counts: [1, 3, 5] },
  { group: 'ಜೀವಜಂತುಗಳು', name: 'ಪ್ರಾಣಿ ಮತ್ತು ಪಕ್ಷಿ', unit: 'ಜೀವಿ', kinds: ['ಹಕ್ಕಿ', 'ಚಿಟ್ಟೆ', 'ಜೇನುನೊಣ', 'ಅಳಿಲು'], icons: ['🐦', '🦋', '🐝', '🐿️'], counts: [1, 2, 5] },
  { group: 'ಪಾತ್ರಗಳು', name: 'ಮಾನವ ಪಾತ್ರ', unit: 'ಪಾತ್ರ', kinds: ['ಮಗು', 'ರೈತ', 'ಶಿಕ್ಷಕಿ', 'ಕಟ್ಟಡ ಕಾರ್ಮಿಕ'], icons: ['🧒', '👨‍🌾', '👩‍🏫', '👷'], counts: [1, 2, 5] },
  { group: 'ವಾಹನಗಳು', name: 'ಸಾರಿಗೆ', unit: 'ವಾಹನ', kinds: ['ಸೈಕಲ್', 'ಬೈಕ್', 'ಬಸ್', 'ಟ್ರ್ಯಾಕ್ಟರ್'], icons: ['🚲', '🏍️', '🚌', '🚜'], counts: [1, 2, 5] },
  { group: 'ವಸ್ತುಗಳು', name: 'ಕೈಯಲ್ಲಿ ಬಳಸುವ ವಸ್ತು', unit: 'ವಸ್ತು', kinds: ['ಬುಟ್ಟಿ', 'ಚೀಲ', 'ಪುಸ್ತಕ', 'ಸುತ್ತಿಗೆ'], icons: ['🧺', '🎒', '📘', '🔨'], counts: [1, 3, 5] },
];

export function ScenePictureLibrary() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [familyIndex, setFamily] = useState(0);
  const [kind, setKind] = useState(0);
  const [count, setCount] = useState(10);
  const family = families[familyIndex];
  const title = [family.name, family.kinds[kind], count + ' ' + family.unit].join(' · ');

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const columns = Math.ceil(Math.sqrt(count * 1.7));
    const rows = Math.ceil(count / columns);
    ctx.clearRect(0, 0, 960, 540);
    const village = familyIndex === 0;
    if (village) {
      const sky = ctx.createLinearGradient(0, 0, 0, 540);
      sky.addColorStop(0, '#98d5dc');
      sky.addColorStop(0.36, '#f7e9be');
      sky.addColorStop(0.37, '#9db781');
      sky.addColorStop(1, '#d4bf89');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#ffdd95';
      ctx.beginPath(); ctx.arc(790, 74, 34, 0, Math.PI * 2); ctx.fill();
    }
    const top = village ? 168 : 16;
    const cellWidth = 912 / columns;
    const cellHeight = (528 - top) / rows;
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.translate(24 + (i % columns + 0.5) * cellWidth, top + (Math.floor(i / columns) + 0.52) * cellHeight);
      const scale = Math.min(cellWidth / 100, cellHeight / 86);
      ctx.scale(scale, scale);
      if (village) {
        ctx.fillStyle = ['#ffe0a3', '#b97851', '#ecdac1'][kind];
        ctx.fillRect(-32, -8, 64, 38);
        ctx.fillStyle = ['#a84832', '#72513b', '#777e7f'][kind];
        ctx.beginPath();
        ctx.moveTo(-39,-7); ctx.lineTo(-30,kind === 2 ? -16 : -29);
        ctx.lineTo(23,kind === 2 ? -16 : -29); ctx.lineTo(38,-7); ctx.fill();
        ctx.fillStyle = '#55463b'; ctx.fillRect(-9, 5, 13, 25);
        ctx.fillStyle = '#557879'; ctx.fillRect(13, 3, 10, 10);
      } else {
        ctx.font = '56px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(family.icons[kind], 0, 0);
      }
      ctx.restore();
    }
  }, [family, familyIndex, kind, count]);

  return <details lang="kn" className="my-4 rounded-xl border border-slate-700 p-3">
    <summary className="cursor-pointer font-semibold">ದೃಶ್ಯದ ಚಿತ್ರಗಳು · ವಿಧ ಮತ್ತು ಸಂಖ್ಯೆ ಆಯ್ಕೆ</summary>
    <div className="mt-3 flex flex-wrap gap-3">
      <label>ವಿಭಾಗ <select className="bg-slate-900" value={familyIndex} onChange={e => {
        const index = Number(e.target.value);
        setFamily(index); setKind(0); setCount(families[index].counts[0]);
      }}>{families.map((f,i) => <option key={f.name} value={i}>{f.group} / {f.name}</option>)}</select></label>
      <label>ವಿಧ <select className="bg-slate-900" value={kind} onChange={e => setKind(Number(e.target.value))}>
        {family.kinds.map((k,i) => <option key={k} value={i}>{k}</option>)}</select></label>
      <label>ಸಂಖ್ಯೆ <select className="bg-slate-900" value={count} onChange={e => setCount(Number(e.target.value))}>
        {family.counts.map(n => <option key={n} value={n}>{n} {family.unit}</option>)}</select></label>
    </div>
    <canvas ref={canvas} width={960} height={540} aria-label={title} className="my-3 w-full max-w-xl rounded bg-slate-800" />
    <button type="button" className="underline text-cyan-300" onClick={() => {
      const surface = canvas.current;
      if (!surface) return;
      const link = document.createElement('a');
      link.href = surface.toDataURL('image/png');
      link.download = [family.name.replaceAll('/', '-'), family.kinds[kind], count].join('-') + '.png';
      link.click();
    }}>PNG ಉಳಿಸಿ · {title}</button>
  </details>;
}
