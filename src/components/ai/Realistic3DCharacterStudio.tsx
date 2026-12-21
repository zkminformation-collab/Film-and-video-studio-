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

      <CharacterLightingStage />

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

function CharacterLightingStage() {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File>();
  const [message, setMessage] = useState('ZIP ಬಿಡಿಸಿ models ಫೋಲ್ಡರ್‌ನಿಂದ GLB ಆಯ್ಕೆ ಮಾಡಿ.');
  const [motion, setMotion] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [angle, setAngle] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [light, setLight] = useState(1);
  const options = React.useRef({playing, angle, zoom, light});
  useEffect(() => { options.current = {playing, angle, zoom, light}; }, [playing, angle, zoom, light]);
  useEffect(() => {
    if (!file || !canvas.current) return;
    const target = canvas.current;
    let stopped = false, frame = 0;
    const cleanup: Array<() => void> = [];
    const dispose = () => { cancelAnimationFrame(frame); cleanup.splice(0).reverse().forEach(fn => fn()); };
    setMessage('ಮಾದರಿ ತೆರೆಯುತ್ತಿದೆ…');
    setMotion(false);
    (async () => {
      if (!/\.glb$/i.test(file.name) || file.size > 64 * 1024 * 1024) throw Error();
      const [T, {GLTFLoader}, {RoomEnvironment}, bytes] = await Promise.all([
        import('three'), import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/environments/RoomEnvironment.js'), file.arrayBuffer()
      ]);
      if (stopped) return;
      const header = new DataView(bytes);
      if (header.getUint32(0,true)!==0x46546c67 || header.getUint32(4,true)!==2 ||
          header.getUint32(8,true)!==bytes.byteLength || header.getUint32(16,true)!==0x4e4f534a) throw Error();
      const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,header.getUint32(12,true))));
      if ([...(manifest.buffers || []), ...(manifest.images || [])].some(x => x.uri != null)) throw Error();
      const manager = new T.LoadingManager();
      manager.setURLModifier(url => { if (!url.startsWith('blob:')) throw Error(); return url; });
      const asset = await new GLTFLoader(manager).parseAsync(bytes, '');
      const model = asset.scene;
      cleanup.push(() => {
        const materials = new Set<import('three').Material>();
        const textures = new Set<import('three').Texture>();
        model.traverse(obj => {
          if (obj instanceof T.Mesh) {
            obj.geometry.dispose();
            for (const m of [obj.material].flat()) materials.add(m);
          }
          if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
        });
        materials.forEach(m => {
          Object.values(m).forEach(v => { if (v instanceof T.Texture) textures.add(v); });
          m.dispose();
        });
        textures.forEach(t => { t.dispose(); if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) t.image.close(); });
      });
      if (stopped) { dispose(); return; }
      const renderer = new T.WebGLRenderer({canvas: target, antialias: true});
      cleanup.push(() => renderer.dispose());
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      const scene = new T.Scene();
      scene.background = new T.Color(0x192230);
      const pmrem = new T.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      const env = pmrem.fromScene(room, .04);
      room.dispose(); pmrem.dispose();
      cleanup.push(() => env.dispose());
      scene.environment = env.texture;
      scene.environmentIntensity = .52;
      const key = new T.DirectionalLight(0xffebd7, 2.05);
      key.position.set(-3,4,4);
      const rim = new T.DirectionalLight(0xc9e4ff,2.2);
      rim.position.set(2,2,-3);
      scene.add(key,rim,new T.HemisphereLight(0xf4faff,0xbfa38a,.58));
      const pivot = new T.Group(), offset = new T.Group();
      const box = new T.Box3().setFromObject(model), size = box.getSize(new T.Vector3());
      if (box.isEmpty() || !(size.length()>0)) throw Error();
      offset.position.copy(box.getCenter(new T.Vector3())).negate();
      offset.add(model); pivot.add(offset);
      pivot.scale.setScalar(1.8 / Math.max(size.x,size.y,size.z));
      scene.add(pivot);
      const camera = new T.PerspectiveCamera(32,1,.01,50);
      const mixer = new T.AnimationMixer(model);
      if (asset.animations.length) mixer.clipAction(asset.animations[0]).play();
      cleanup.push(() => { mixer.stopAllAction(); mixer.uncacheRoot(model); });
      let previous = performance.now(), width = 0, height = 0, last = '';
      const draw = (now: number) => {
        if (stopped) return;
        const o = options.current, w = target.clientWidth || 320, h = target.clientHeight || 400;
        const dt = Math.max(0, Math.min(.06, (now-previous)/1000)); previous = now;
        const active = o.playing && asset.animations.length > 0;
        const signature = [w,h,o.zoom,o.light,o.angle].join('/');
        if (active || signature !== last) {
          last = signature;
          if (w!==width || h!==height) {
            renderer.setSize(w,h,false); width=w; height=h;
            camera.aspect=w/h; camera.updateProjectionMatrix();
          }
          if (active) mixer.update(dt);
          pivot.rotation.y=o.angle*Math.PI/180;
          const y=.73*(1-1/o.zoom);
          camera.position.set(0,y,3.65*Math.max(1,Math.max(size.x,size.z)/Math.max(size.x,size.y,size.z)/camera.aspect)/o.zoom);
          camera.lookAt(0,y,0);
          renderer.toneMappingExposure=o.light;
          renderer.render(scene,camera);
        }
        frame=requestAnimationFrame(draw);
      };
      draw(previous);
      setMotion(!!asset.animations.length);
      setMessage(file.name+' · '+(asset.animations.length ? 'ಚಲನೆ ಲಭ್ಯ' : 'ಸ್ಥಿರ ಮಾದರಿ'));
    })().catch(() => {
      dispose();
      if (!stopped) setMessage('ಮಾದರಿ ತೆರೆಯಲಿಲ್ಲ. WebGL ಹಾಗೂ 64 MB ಒಳಗಿನ ಸ್ವಯಂಪೂರ್ಣ GLB ಪರಿಶೀಲಿಸಿ.');
    });
    return () => { stopped=true; dispose(); };
  }, [file]);
  return (
    <section className="rounded-2xl border border-slate-600 p-4 space-y-3">
      <h2 className="font-bold">3D ಪಾತ್ರ ವೀಕ್ಷಣೆ · Studio lighting</h2>
      <p className="text-sm">GLB ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ತೆರೆಯುತ್ತದೆ. ಈ ವೀಕ್ಷಣೆ ಪಾತ್ರದ DNA ಬದಲಿಸುವುದಿಲ್ಲ.</p>
      <input className="max-w-full text-sm" type="file" accept=".glb" aria-label="GLB ಆಯ್ಕೆ"
        onChange={e => { const f=e.target.files?.[0]; if(f){ setAngle(0); setZoom(1); setFile(f); } e.target.value=''; }} />
      <p role="status" className="text-sm break-all">{message}</p>
      {file && <div className="grid gap-4 md:grid-cols-2">
        <canvas ref={canvas} key={file.name+file.lastModified} className="w-full rounded-xl" style={{height:'min(58vh,520px)'}} aria-label="3D ಪಾತ್ರ" />
        <div className="space-y-4 text-sm">
          <label className="block">ಕೋನ · {angle}°<input className="w-full" type="range" max="360" value={angle} onChange={e=>setAngle(+e.target.value)} /></label>
          <label className="block">ಹತ್ತಿರದಿಂದ ನೋಡಿ · {zoom}×<input className="w-full" type="range" min="1" max="4" step=".1" value={zoom} onChange={e=>setZoom(+e.target.value)} /></label>
          <label className="block">ಬೆಳಕು · {light}<input className="w-full" type="range" min=".4" max="2" step=".05" value={light} onChange={e=>setLight(+e.target.value)} /></label>
          {motion && <button type="button" className="rounded-lg bg-indigo-600 text-white px-4 py-2" onClick={()=>setPlaying(v=>!v)}>{playing?'ವಿರಾಮ':'ಚಲನೆ ಆರಂಭಿಸಿ'}</button>}
        </div>
      </div>}
    </section>
  );
}
