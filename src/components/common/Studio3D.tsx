import React, {useState} from 'react';
import {House, ScrollText, Users, Mountain, Orbit, Mic, Sparkles, Clapperboard, Film, Library, FolderOpen, Download, Settings, ArrowRight} from 'lucide-react';
import type {StudioModule} from '../../types';
import type {Sidebar as OriginalSidebar} from './Sidebar';
import type {StudioDashboard as OriginalDashboard} from '../dashboard/StudioDashboard';


export const studioMenu = [
  ['dashboard','Home',House],
  ['script','Story Creator',ScrollText],
  ['character','3D Characters',Users],
  ['backgrounds','3D Backgrounds',Mountain],
  ['animation','Animation',Orbit],
  ['ai_voice','Voice & Audio',Mic],
  ['vfx','SFX & VFX',Sparkles],
  ['ai_wizard','3D Video Creator',Clapperboard],
  ['editor','Video Editor',Film],
  ['media','Media Library',Library],
  ['cartoon_creator','My Projects',FolderOpen],
  ['export','Downloads',Download],
  ['settings','Settings',Settings],
] as const;

export function Sidebar({activeModule, theme, collapsed, onSelectModule}:React.ComponentProps<typeof OriginalSidebar>) {
  return <nav aria-label="3D Studio" className={'shrink-0 overflow-y-auto border-r border-slate-500/20 p-2 space-y-1 '+(collapsed?'w-14 ':'w-14 sm:w-52 ')+(theme==='elevenlabs'?'bg-white text-slate-800':'bg-slate-950 text-slate-200')}>
    {studioMenu.map(([id,label,Icon])=><button type="button" key={id} title={label} aria-label={label}
      aria-current={activeModule===id?'page':undefined}
      onClick={()=>onSelectModule(id)}
      className={'flex items-center gap-3 w-full rounded-xl p-2.5 text-sm font-medium '+(activeModule===id?'bg-indigo-600 text-white':'hover:bg-indigo-400/15')}>
      <Icon size={19} className="shrink-0"/>{!collapsed && <span className="hidden sm:inline">{label}</span>}
    </button>)}
  </nav>
}

export function StudioDashboard({onNavigate,onStartStoryVideo,theme,activeFilm,onOpenPricing}:React.ComponentProps<typeof OriginalDashboard> & {onOpenPricing? : ()=>void}) {
  const [premise,setPremise]=useState('');
  const [visualStyle,setVisualStyle]=useState<'Realistic 3D'|'3D Stylized Cartoon'|'3D Stylized Family Cartoon'>('Realistic 3D');
  const [minutes,setMinutes]=useState(1);
  const [short,setShort]=useState(false);

  const light=theme==='elevenlabs';
  return <div className={'flex-1 overflow-y-auto px-4 py-8 md:p-10 '+(light?'bg-slate-50 text-slate-900':'bg-slate-950 text-slate-100')}>
    <div className="max-w-4xl mx-auto space-y-7">
      <section className="rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 p-5 md:p-8 text-white shadow-lg">
        <p className="text-xs tracking-widest text-indigo-200 font-semibold">ZKMAP STUDIO · 3D ANIMATION</p>
        <h1 className="text-2xl md:text-3xl font-semibold my-4">ನಿಮ್ಮ 3D ಕಥೆಯನ್ನು ಪ್ರಾರಂಭಿಸಿ</h1>
        <textarea aria-label="Story idea" value={premise} onChange={e=>setPremise(e.target.value)} placeholder="ಕಥೆ, ಪಾತ್ರಗಳು ಮತ್ತು ಸ್ಥಳವನ್ನು ವಿವರಿಸಿ…" className="w-full bg-white/10 rounded-xl border border-white/25 p-4 placeholder:text-slate-300" rows={3}/>
        <div className="mt-4 flex flex-wrap gap-3 items-center">
          <select aria-label="Visual Style" className="max-w-full bg-slate-800 rounded-lg p-2" value={visualStyle} onChange={e=>setVisualStyle(e.target.value as typeof visualStyle)}>
            <option>Realistic 3D</option><option>3D Stylized Cartoon</option><option>3D Stylized Family Cartoon</option>
          </select>
          <select aria-label="Format" className="bg-slate-800 rounded-lg p-2" value={short?'short':'film'} onChange={e=>setShort(e.target.value==='short')}>
            <option value="film">3D Film · 16:9</option><option value="short">3D Short · 9:16</option>
          </select>
          <select aria-label="Duration" className="bg-slate-800 rounded-lg p-2" value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>
            {[1,5,10,20,30,60].map(n=><option key={n} value={n}>{n} ನಿಮಿಷ</option>)}
          </select>
          <button className="flex items-center gap-2 bg-white text-indigo-950 px-4 py-2 rounded-lg font-semibold" onClick={()=>onStartStoryVideo('ai_wizard',{premise,short,durationMinutes:minutes,visualStyle})}>Continue <ArrowRight size={16}/></button>
        </div>
      </section>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {studioMenu.slice(1).map(([id,label,Icon])=><button key={id} onClick={()=>onNavigate(id)} className={'flex flex-col items-start text-left gap-3 rounded-2xl border border-slate-400/25 hover:border-indigo-400 p-4 '+(light?'bg-white':'bg-slate-900')}>
          <Icon size={22} className={light?'text-indigo-600':'text-indigo-300'}/><span className="font-semibold text-sm">{label}</span>
        </button>)}
      </div>
      <div className="flex flex-wrap gap-4 text-sm border-t border-slate-400/25 pt-4">
        <button onClick={()=>onNavigate('films')}>{activeFilm.title}</button>
        <button onClick={()=>onNavigate('audio')}>Music &amp; SFX</button>
        <button onClick={()=>onNavigate('capability_hub')}>Production Capabilities</button>
        <button onClick={()=>onNavigate('credit_wallet')}>Credits &amp; Plans</button>
        {onOpenPricing && <button onClick={onOpenPricing}>Admin pricing</button>}
      </div>
    </div>
  </div>
}
