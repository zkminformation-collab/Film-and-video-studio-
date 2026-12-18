import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Lock,
  Search,
  Sparkles,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { StudioTheme } from '../../types';
import { useAuth } from '../../context/AuthContext';

const PerformancePreview = React.lazy(() => import('./Performance'));

interface StorageBudget {
  naive500MbPerCharacterTb: number;
  perCharacterJsonBytes: number;
  characterCount: number;
  dnaTotalGb: number;
  sharedPoolGb: number;
  totalProjectedGb: number;
  budgetLimitGb: number;
  within50GbLimit: boolean;
}

interface ExpressionOption {
  key: string;
  en: string;
  kn: string;
}

interface Realistic3DCharacterDna {
  shardPath: string;
  basicDetails: {
    characterId: string;
    characterName: string;
    gender: 'Male' | 'Female' | 'Other';
    age: number;
    heightCm: number;
    weightKg: number;
    bodyType: string;
    profession: string;
    personality: string;
    characterRole: string;
    language: string;
    characterStyle: string;
  };
  body: {
    baseMeshId: string;
    regions: string[];
  };
  skin: {
    textureQuality: '1K' | '2K' | '4K' | '8K';
    format: string;
  };
  costume: {
    category: string;
    colourHex: string;
    fabricTexture: string;
    clothPhysics: boolean;
  };
  expressions: {
    activeExpression: string;
    supportedExpressions: string[];
    blendshapes: Record<string, number>;
  };
  voice: {
    voiceType: string;
    kannadaTtsCode: string;
    lipSyncEnabled: boolean;
  };
  consistencyLock: Record<string, boolean | number>;
  rendering: {
    videoQuality: '720p HD' | '1080p Full HD' | '2K' | '4K Ultra HD' | '8K';
    fps: 24 | 25 | 30 | 60;
  };
}

function downloadDnaJson(dna: Realistic3DCharacterDna) {
  const blob = new Blob([JSON.stringify(dna, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${dna.basicDetails.characterId}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export const Realistic3DCharacterStudio: React.FC<{ theme: StudioTheme }> = ({ theme }) => {
  const { firebaseUser, openAuthModal } = useAuth();
  const isLight = theme === 'elevenlabs';

  const [budget, setBudget] = useState<StorageBudget | null>(null);
  const [expressions, setExpressions] = useState<ExpressionOption[]>([]);
  const [creationMenu, setCreationMenu] = useState<string[]>([]);
  const [costumeCategories, setCostumeCategories] = useState<Array<{ name: string; targetCount: number }>>([]);
  const [characters, setCharacters] = useState<Realistic3DCharacterDna[]>([]);
  const [selectedChar, setSelectedChar] = useState<Realistic3DCharacterDna | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [newName, setNewName] = useState('ಶೇರು ಸಿಂಹ – ನಾಯಕ');
  const [newGender, setNewGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [newAge, setNewAge] = useState(28);
  const [newProfession, setNewProfession] = useState('Actor / Hero');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    fetch('/api/3d-characters/meta')
      .then((r) => r.json())
      .then((data) => {
        if (data.storageBudget) setBudget(data.storageBudget);
        if (Array.isArray(data.expressions)) setExpressions(data.expressions);
        if (Array.isArray(data.creationMenu)) setCreationMenu(data.creationMenu);
        if (Array.isArray(data.costumeCategories)) setCostumeCategories(data.costumeCategories);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    fetch(`/api/3d-characters?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        const list: Realistic3DCharacterDna[] = Array.isArray(data.characters) ? data.characters : [];
        setCharacters(list);
        if (list.length > 0 && (!selectedChar || !list.some((c) => c.basicDetails.characterId === selectedChar.basicDetails.characterId))) {
          setSelectedChar(list[0]);
        }
      })
      .catch(() => {});
  }, [searchQuery]);

  const handleCreateCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthModal();
      return;
    }
    setStatusMsg('');
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/3d-characters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        characterName: newName,
        gender: newGender,
        age: newAge,
        profession: newProfession,
        role: 'Hero',
      }),
    });
    const data = await res.json();
    if (res.ok && data.character) {
      setCharacters((prev) => [data.character, ...prev]);
      setSelectedChar(data.character);
      setStatusMsg(`${data.character.basicDetails.characterId} Parametric DNA ರಚಿಸಲಾಗಿದೆ (${data.character.shardPath}).`);
    } else {
      setStatusMsg(data.error || 'Failed to create character DNA.');
    }
  };

  const handlePatchCharacter = async (patch: Record<string, unknown>) => {
    if (!selectedChar) return;
    if (!firebaseUser) {
      openAuthModal();
      return;
    }
    setStatusMsg('');
    const token = await firebaseUser.getIdToken();
    const res = await fetch(`/api/3d-characters/${selectedChar.basicDetails.characterId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.character) {
      setSelectedChar(data.character);
      setCharacters((prev) =>
        prev.map((c) => (c.basicDetails.characterId === data.character.basicDetails.characterId ? data.character : c)),
      );
      setStatusMsg('Character DNA updated.');
    } else {
      setStatusMsg(data.error || 'Update blocked by Consistency Lock.');
    }
  };

  return (
    <div
      className={`flex-1 overflow-y-auto p-6 space-y-6 font-kannada ${
        isLight ? 'bg-[#FAFAFB] text-neutral-900' : 'bg-[#090b11] text-slate-100'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-500">
            <UserCheck className="w-4 h-4" />
            ZKMAP Realistic 3D Character Creator
          </div>
          <h1 className="text-2xl font-bold mt-1">1,00,000 Realistic 3D Characters (&lt;50 GB Parametric DNA)</h1>
          <p className="text-xs text-neutral-500 mt-1">
            50 TB ಬದಲಿಗೆ ~36.64 GB ಒಳಗೆ: Lightweight JSON DNA + Shared Draco .glb + .ktx2 PBR + 52 Blendshapes + Kannada TTS Lip Sync
          </p>
        </div>

        {budget && (
          <div
            className={`px-4 py-2.5 rounded-2xl border text-xs flex items-center gap-3 ${
              isLight ? 'bg-white border-emerald-200' : 'bg-emerald-950/30 border-emerald-800'
            }`}
          >
            <HardDrive className="w-4 h-4 text-emerald-500" />
            <div>
              <div className="font-bold text-emerald-600 dark:text-emerald-400">
                1,00,000 Characters = {budget.totalProjectedGb} GB (&lt; {budget.budgetLimitGb} GB Limit)
              </div>
              <div className="text-[11px] text-neutral-500">
                DNA: {(budget.perCharacterJsonBytes / 1024).toFixed(1)} KB/char ({budget.dnaTotalGb} GB) + Shared Pool {budget.sharedPoolGb} GB (vs {budget.naive500MbPerCharacterTb} TB naive)
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Character DNA Form */}
      <form
        onSubmit={handleCreateCharacter}
        className={`rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end ${
          isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
        }`}
      >
        <div className="md:col-span-2">
          <label className="text-[11px] font-semibold block mb-1">ಪಾತ್ರದ ಹೆಸರು / Character Name</label>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold block mb-1">Gender &amp; Age</label>
          <div className="flex gap-2">
            <select
              value={newGender}
              onChange={(e) => setNewGender(e.target.value as 'Male' | 'Female' | 'Other')}
              className="flex-1 px-2 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
            <input
              type="number"
              min={0}
              max={100}
              value={newAge}
              onChange={(e) => setNewAge(Number(e.target.value))}
              className="w-16 px-2 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
            />
          </div>
        </div>
        <div>
          <label className="text-[11px] font-semibold block mb-1">Profession</label>
          <input
            value={newProfession}
            onChange={(e) => setNewProfession(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
        >
          + Create Character DNA
        </button>
      </form>

      {statusMsg && (
        <div className="px-4 py-2 rounded-xl text-xs font-medium bg-indigo-500/10 border border-indigo-500/30 text-indigo-500">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Starter & Library Characters List */}
        <div
          className={`rounded-2xl border p-4 space-y-3 ${
            isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-500" />
              Character Library ({characters.length})
            </h2>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ZKM001–ZKM020..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
            />
          </div>
          <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
            {characters.map((c) => (
              <button
                key={c.basicDetails.characterId}
                type="button"
                onClick={() => setSelectedChar(c)}
                className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all ${
                  selectedChar?.basicDetails.characterId === c.basicDetails.characterId
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : isLight
                    ? 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'
                    : 'bg-slate-900 border-slate-800 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{c.basicDetails.characterId} • {c.basicDetails.characterName}</span>
                  <span>{c.basicDetails.age}y</span>
                </div>
                <div className="text-[11px] opacity-80">
                  {c.basicDetails.profession} • {c.costume.category}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Character Inspector, Consistency Locks & 25 Expressions */}
        {selectedChar && (
          <div className="lg:col-span-2 space-y-4">
            <React.Suspense fallback="Loading…"><PerformancePreview key={selectedChar.basicDetails.characterId} /></React.Suspense>
            <div
              className={`rounded-2xl border p-5 space-y-4 ${
                isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-indigo-500">
                    {selectedChar.basicDetails.characterId} • {selectedChar.shardPath}
                  </div>
                  <h2 className="text-xl font-bold">{selectedChar.basicDetails.characterName}</h2>
                  <div className="text-xs text-neutral-500">
                    {selectedChar.basicDetails.gender} • Age {selectedChar.basicDetails.age} • Base Rig: {selectedChar.body.baseMeshId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadDnaJson(selectedChar)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-900 text-white dark:bg-white dark:text-black"
                >
                  <Download className="w-3.5 h-3.5" /> Export DNA (.json)
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold block">Active Expression (25)</span>
                  <select
                    value={selectedChar.expressions.activeExpression}
                    onChange={(e) => handlePatchCharacter({ activeExpression: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent"
                  >
                    {expressions.map((exp) => (
                      <option key={exp.key} value={exp.key}>
                        {exp.en} ({exp.kn})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold block">.ktx2 Skin Texture Quality</span>
                  <select
                    value={selectedChar.skin.textureQuality}
                    onChange={(e) => handlePatchCharacter({ textureQuality: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent"
                  >
                    <option value="1K">1K — Mobile Preview</option>
                    <option value="2K">2K — Website Preview</option>
                    <option value="4K">4K — High Quality Video</option>
                    <option value="8K">8K — Cinematic Close-up</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold block">Render Output Quality</span>
                  <select
                    value={selectedChar.rendering.videoQuality}
                    onChange={(e) => handlePatchCharacter({ videoQuality: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent"
                  >
                    <option value="720p HD">720p HD</option>
                    <option value="1080p Full HD">1080p Full HD</option>
                    <option value="2K">2K</option>
                    <option value="4K Ultra HD">4K Ultra HD</option>
                    <option value="8K">8K</option>
                  </select>
                </label>
              </div>

              {/* Character Consistency Locks */}
              <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-slate-800">
                <div className="text-xs font-bold flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Character Consistency Lock (Master Seed: {String(selectedChar.consistencyLock.masterSeed)})
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    52 Blendshapes • 19 Body Regions • 15 Rig Systems • {selectedChar.voice.kannadaTtsCode}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(selectedChar.consistencyLock)
                    .filter(([k]) => k !== 'masterSeed')
                    .map(([lockKey, enabled]) => (
                      <button
                        key={lockKey}
                        type="button"
                        onClick={() =>
                          handlePatchCharacter({
                            consistencyLock: { [lockKey]: !Boolean(enabled) },
                          })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                          enabled
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                            : 'bg-neutral-100 dark:bg-slate-900 border-neutral-300 dark:border-slate-700 text-neutral-500'
                        }`}
                      >
                        {enabled ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        {lockKey}
                      </button>
                    ))}
                </div>
              </div>
            </div>

            {/* 25-Item Menu & 12 Costume Categories Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className={`rounded-2xl border p-4 space-y-2 ${
                  isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                }`}
              >
                <div className="font-bold text-xs">25-Tool Character Creation Menu</div>
                <div className="flex flex-wrap gap-1.5">
                  {creationMenu.map((item, idx) => (
                    <span
                      key={item}
                      className="px-2 py-0.5 rounded-md text-[10px] bg-neutral-100 dark:bg-slate-900 border border-neutral-200 dark:border-slate-800"
                    >
                      {String(idx + 1).padStart(2, '0')}. {item}
                    </span>
                  ))}
                </div>
              </div>

              <div
                className={`rounded-2xl border p-4 space-y-2 ${
                  isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                }`}
              >
                <div className="font-bold text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  12 Costume &amp; Asset Categories (1,00,000 Target)
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {costumeCategories.map((cat) => (
                    <div key={cat.name} className="flex justify-between px-2 py-1 rounded bg-neutral-50 dark:bg-slate-900">
                      <span>{cat.name}</span>
                      <span className="font-mono text-neutral-500">{cat.targetCount.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
