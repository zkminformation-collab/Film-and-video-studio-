import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Lock,
  Music,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { StudioTheme } from '../../types';
import { useAuth } from '../../context/AuthContext';

type HumanLoopStageId =
  | 'story_script'
  | 'image_assets'
  | 'audio_voice'
  | 'elements_vfx'
  | 'qa_export';

type StageApprovalStatus = 'locked' | 'in_review' | 'approved';

interface HumanLoopShot {
  id: string;
  shotNumber: number;
  title: string;
  dialogueKn: string;
  subtitleEn: string;
  emotion: 'happy' | 'curious' | 'fear' | 'adventure' | 'emotional';
  background: string;
  lighting: 'day' | 'night' | 'sunset' | 'golden_hour';
  cameraAngle: 'Wide Shot' | 'Medium Shot' | 'Close-up';
  requiredProps: string[];
  propsVerified: boolean;
  imageUrl: string;
  imageReady: boolean;
  voiceProfile: 'child' | 'elder' | 'hero' | 'narrator';
  bgmMood: string;
  sfxCue: string;
  sfxTimestampSec: number;
  pauseAfterSec: number;
  royaltyFreeVerified: boolean;
  vfxEffect: 'none' | 'fire' | 'rain' | 'lightning' | 'magic_sparkles' | 'smoke' | 'camera_shake';
  motionReady: boolean;
  durationSec: number;
}

interface HumanLoopCharacter {
  id: string;
  name: string;
  role: string;
  voiceProfile: string;
  styleSheetPrompt: string;
  consistencySeed: number;
}

interface HumanLoopProject {
  id: string;
  title: string;
  premise: string;
  stageStatus: Record<HumanLoopStageId, StageApprovalStatus>;
  characters: HumanLoopCharacter[];
  shots: HumanLoopShot[];
  proxyPreviewReady: boolean;
  finalApproved: boolean;
}

interface QaCheckItem {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
}

interface ExportPackageSpec {
  youtubeFull: {
    resolution: string;
    aspectRatio: string;
    format: string;
    thumbnailSize: string;
    title: string;
    tags: string[];
    srtContent: string;
  };
  youtubeShorts: {
    resolution: string;
    aspectRatio: string;
    format: string;
    hashtags: string[];
  };
  ottWebsite: {
    hlsRenditions: string[];
    format: string;
    posterRatio: string;
    bannerRatio: string;
    vttKannada: string;
    vttEnglish: string;
    metadataJson: string;
  };
}

const STAGES: Array<{ id: HumanLoopStageId; num: number; labelKn: string; labelEn: string }> = [
  { id: 'story_script', num: 1, labelKn: 'ಕಥೆ ಮತ್ತು ದೃಶ್ಯ', labelEn: 'Story & Script' },
  { id: 'image_assets', num: 2, labelKn: 'ಚಿತ್ರ ಮತ್ತು ಅಂಶ', labelEn: 'Image & Assets' },
  { id: 'audio_voice', num: 3, labelKn: 'ಕನ್ನಡ ಆಡಿಯೋ', labelEn: 'Audio & Voice' },
  { id: 'elements_vfx', num: 4, labelKn: 'VFX ಮತ್ತು ಚಲನೆ', labelEn: 'Props, VFX & Motion' },
  { id: 'qa_export', num: 5, labelKn: 'QA, ಒಪ್ಪಿಗೆ & ರಫ್ತು', labelEn: 'QA, Approve & Export' },
];

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const HumanLoopStudio: React.FC<{ theme: StudioTheme }> = ({ theme }) => {
  const { firebaseUser, openAuthModal } = useAuth();
  const isLight = theme === 'elevenlabs';

  const [projects, setProjects] = useState<HumanLoopProject[]>([]);
  const [activeProject, setActiveProject] = useState<HumanLoopProject | null>(null);
  const [activeStage, setActiveStage] = useState<HumanLoopStageId>('story_script');
  const [title, setTitle] = useState('ಮಾಯಾ ದೀಪದ ಕಾಡು');
  const [premise, setPremise] = useState('ಕಾಡಿನಲ್ಲಿ ಮಗು ಒಂದು ಮಾಯಾ ದೀಪವನ್ನು ಕಂಡುಹಿಡಿಯುತ್ತದೆ.');
  const [shotCount, setShotCount] = useState(6);
  const [qaChecks, setQaChecks] = useState<QaCheckItem[]>([]);
  const [exportPkg, setExportPkg] = useState<ExportPackageSpec | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const authFetch = async (url: string, options: RequestInit = {}) => {
    if (!firebaseUser) throw new Error('Sign in required.');
    const token = await firebaseUser.getIdToken();
    return fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
  };

  useEffect(() => {
    if (!firebaseUser) return;
    authFetch('/api/human-loop-studio')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.projects)) {
          setProjects(data.projects);
          if (data.projects[0]) setActiveProject(data.projects[0]);
        }
      })
      .catch(() => {});
  }, [firebaseUser]);

  useEffect(() => {
    if (!firebaseUser || !activeProject) return;
    authFetch(`/api/human-loop-studio/${activeProject.id}/qa`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.checks)) setQaChecks(data.checks);
      })
      .catch(() => {});

    if (activeProject.finalApproved) {
      authFetch(`/api/human-loop-studio/${activeProject.id}/export-package`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.exportPackage) setExportPkg(data.exportPackage);
        })
        .catch(() => {});
    } else {
      setExportPkg(null);
    }
  }, [firebaseUser, activeProject]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthModal();
      return;
    }
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await authFetch('/api/human-loop-studio', {
        method: 'POST',
        body: JSON.stringify({ title, premise, shotCount }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        setProjects((prev) => [data.project, ...prev]);
        setActiveProject(data.project);
        setActiveStage('story_script');
        setStatusMsg('ಹೊಸ 5-ಹಂತಗಳ ಸ್ಟುಡಿಯೋ ಪ್ರಾಜೆಕ್ಟ್ ಸಿದ್ಧವಾಗಿದೆ.');
      } else {
        setStatusMsg(data.error || 'Failed to create project.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePatchShot = async (shotId: string, patch: Partial<HumanLoopShot>) => {
    if (!activeProject) return;
    const res = await authFetch(`/api/human-loop-studio/${activeProject.id}/shots/${shotId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.project) setActiveProject(data.project);
  };

  const handleRegenerateShotImage = async (shotId: string) => {
    if (!activeProject) return;
    const res = await authFetch(
      `/api/human-loop-studio/${activeProject.id}/shots/${shotId}/regenerate-image`,
      { method: 'POST' },
    );
    const data = await res.json();
    if (res.ok && data.project) {
      setActiveProject(data.project);
      setStatusMsg(`ದೃಶ್ಯ ಚಿತ್ರವನ್ನು ಮರು-ರಚಿಸಲಾಗಿದೆ (${shotId}).`);
    }
  };

  const handleGenerateProxy = async () => {
    if (!activeProject) return;
    const res = await authFetch(`/api/human-loop-studio/${activeProject.id}/proxy-preview`, {
      method: 'POST',
    });
    const data = await res.json();
    if (res.ok && data.project) {
      setActiveProject(data.project);
      setStatusMsg('480p Proxy Preview ಸಿದ್ಧವಾಗಿದೆ! ಈಗ ಅಂತಿಮ ಒಪ್ಪಿಗೆ ನೀಡಬಹುದು.');
    } else {
      setStatusMsg(data.error || 'Proxy preview failed.');
    }
  };

  const handleApproveStage = async (stage: HumanLoopStageId) => {
    if (!activeProject) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await authFetch(`/api/human-loop-studio/${activeProject.id}/stages/${stage}/approve`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok && data.project) {
        setActiveProject(data.project);
        const idx = STAGES.findIndex((s) => s.id === stage);
        if (STAGES[idx + 1]) setActiveStage(STAGES[idx + 1].id);
        setStatusMsg(
          stage === 'qa_export'
            ? 'ಅಂತಿಮ ಒಪ್ಪಿಗೆ ಪೂರ್ಣಗೊಂಡಿದೆ! YouTube ಮತ್ತು OTT ಪ್ಯಾಕೇಜ್‌ಗಳು ಡೌನ್‌ಲೋಡ್‌ಗೆ ಸಿದ್ಧವಾಗಿವೆ.'
            : `ಹಂತ ${idx + 1} ಅನುಮೋದಿಸಲಾಗಿದೆ. ಮುಂದಿನ ಹಂತ ಅನ್‌ಲಾಕ್ ಆಗಿದೆ.`,
        );
      } else {
        setStatusMsg(data.error || 'Stage approval blocked.');
      }
    } finally {
      setBusy(false);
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
            <Sparkles className="w-4 h-4" />
            Human-in-the-Loop 5-Stage Studio
          </div>
          <h1 className="text-2xl font-bold mt-1">ಮಾನವ-ನಿಯಂತ್ರಿತ AI ಕಾರ್ಟೂನ್ ಸ್ಟುಡಿಯೋ</h1>
          <p className="text-xs text-neutral-500 mt-1">
            ಪ್ರತಿ ಹಂತವೂ ಪರಿಶೀಲನೆ ಮತ್ತು ಒಪ್ಪಿಗೆಯ (Approval Gate) ನಂತರವೇ ಮುಂದಿನ ಹಂತಕ್ಕೆ ಸಾಗುತ್ತದೆ.
          </p>
        </div>

        {!firebaseUser && (
          <button
            type="button"
            onClick={openAuthModal}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Sign In to Save &amp; Approve
          </button>
        )}
      </div>

      {/* Create New 5-Stage Project */}
      <form
        onSubmit={handleCreateProject}
        className={`rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end ${
          isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
        }`}
      >
        <div>
          <label className="text-[11px] font-semibold block mb-1">ಪ್ರಾಜೆಕ್ಟ್ ಶೀರ್ಷಿಕೆ / Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
          />
        </div>
        <div className="md:col-span-2">
          <label className="text-[11px] font-semibold block mb-1">ಕಥೆಯ ವಿಷಯ / Story Premise (ಕನ್ನಡ)</label>
          <input
            value={premise}
            onChange={(e) => setPremise(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={shotCount}
            onChange={(e) => setShotCount(Number(e.target.value))}
            className="px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
          >
            <option value={6}>6 Shots</option>
            <option value={8}>8 Shots</option>
            <option value={12}>12 Shots</option>
          </select>
          <button
            type="submit"
            disabled={busy}
            className="flex-1 px-4 py-2 rounded-xl text-xs font-semibold bg-neutral-900 text-white dark:bg-white dark:text-black"
          >
            + Start Pipeline
          </button>
        </div>
      </form>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl text-xs font-medium bg-indigo-500/10 border border-indigo-500/30 text-indigo-500">
          {statusMsg}
        </div>
      )}

      {projects.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveProject(p)}
              className={`px-3 py-1.5 rounded-xl text-xs border ${
                activeProject?.id === p.id
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'border-neutral-300 dark:border-slate-700'
              }`}
            >
              {p.title}
            </button>
          ))}
        </div>
      )}

      {activeProject && (
        <div className="space-y-5">
          {/* 5-Stage Approval Stepper */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {STAGES.map((st) => {
              const stStatus = activeProject.stageStatus[st.id];
              const isLocked = stStatus === 'locked';
              const isApproved = stStatus === 'approved';
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setActiveStage(st.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    activeStage === st.id
                      ? 'ring-2 ring-indigo-500 border-indigo-500'
                      : isLight
                      ? 'bg-white border-neutral-200'
                      : 'bg-slate-900 border-slate-800'
                  } ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>ಹಂತ {st.num}</span>
                    {isLocked && <Lock className="w-3.5 h-3.5 text-neutral-400" />}
                    {isApproved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                  </div>
                  <div className="font-semibold text-xs mt-1">{st.labelKn}</div>
                  <div className="text-[10px] text-neutral-500">{st.labelEn}</div>
                </button>
              );
            })}
          </div>

          {/* Stage 1: Story & Script */}
          {activeStage === 'story_script' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Film className="w-4 h-4" /> ಹಂತ 1: ಕಥೆ ಮತ್ತು ದೃಶ್ಯ ವಿಭಜನೆ ({activeProject.shots.length} Shots)
                </h2>
                <button
                  type="button"
                  onClick={() => handleApproveStage('story_script')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Approve Stage 1 &amp; Unlock Images
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeProject.shots.map((shot) => (
                  <div
                    key={shot.id}
                    className={`p-4 rounded-xl border space-y-2 ${
                      isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                    }`}
                  >
                    <div className="flex justify-between text-xs font-bold">
                      <span>{shot.title}</span>
                      <span className="text-neutral-500">{shot.emotion}</span>
                    </div>
                    <textarea
                      rows={2}
                      value={shot.dialogueKn}
                      onChange={(e) => handlePatchShot(shot.id, { dialogueKn: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
                    />
                    <input
                      value={shot.background}
                      onChange={(e) => handlePatchShot(shot.id, { background: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage 2: Image & Scene Assets */}
          {activeStage === 'image_assets' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" /> ಹಂತ 2: ಪಾತ್ರ ಶೀಟ್ ಮತ್ತು ದೃಶ್ಯ ಚಿತ್ರಗಳು
                </h2>
                <button
                  type="button"
                  onClick={() => handleApproveStage('image_assets')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Approve Stage 2 &amp; Unlock Audio
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeProject.shots.map((shot) => (
                  <div
                    key={shot.id}
                    className={`rounded-xl border overflow-hidden ${
                      isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                    }`}
                  >
                    <img src={shot.imageUrl} alt={shot.title} className="w-full aspect-video object-cover" />
                    <div className="p-3 space-y-2 text-xs">
                      <div className="font-bold">{shot.title} — {shot.lighting} / {shot.cameraAngle}</div>
                      <button
                        type="button"
                        onClick={() => handleRegenerateShotImage(shot.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 hover:bg-neutral-100 dark:hover:bg-slate-800"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Regenerate Shot Image
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage 3: Audio & Voice */}
          {activeStage === 'audio_voice' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Music className="w-4 h-4" /> ಹಂತ 3: ಕನ್ನಡ ಧ್ವನಿ (kn-IN), BGM &amp; SFX (Pause &gt;= 0.4s)
                </h2>
                <button
                  type="button"
                  onClick={() => handleApproveStage('audio_voice')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Approve Stage 3 &amp; Unlock VFX
                </button>
              </div>
              <div className="space-y-2">
                {activeProject.shots.map((shot) => (
                  <div
                    key={shot.id}
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                      isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                    }`}
                  >
                    <div className="font-semibold">{shot.title}: {shot.voiceProfile} • BGM: {shot.bgmMood} • SFX: {shot.sfxCue} ({shot.sfxTimestampSec}s)</div>
                    <label className="inline-flex items-center gap-2">
                      <span>Pause (s):</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={shot.pauseAfterSec}
                        onChange={(e) => handlePatchShot(shot.id, { pauseAfterSec: Number(e.target.value) })}
                        className="w-16 px-2 py-1 rounded-lg border border-neutral-300 dark:border-slate-700 bg-transparent"
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage 4: Scene Elements & VFX */}
          {activeStage === 'elements_vfx' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Wand2 className="w-4 h-4" /> ಹಂತ 4: ದೃಶ್ಯದ ವಸ್ತುಗಳು (Props), VFX ಮತ್ತು GPU ಚಲನೆ
                </h2>
                <button
                  type="button"
                  onClick={() => handleApproveStage('elements_vfx')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Approve Stage 4 &amp; Unlock QA Gate
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeProject.shots.map((shot) => (
                  <div
                    key={shot.id}
                    className={`p-4 rounded-xl border space-y-2 text-xs ${
                      isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                    }`}
                  >
                    <div className="font-bold">{shot.title} — Props: {shot.requiredProps.join(', ')}</div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={shot.propsVerified}
                          onChange={(e) => handlePatchShot(shot.id, { propsVerified: e.target.checked })}
                        />
                        Props Verified (AI Vision)
                      </label>
                      <select
                        value={shot.vfxEffect}
                        onChange={(e) =>
                          handlePatchShot(shot.id, { vfxEffect: e.target.value as HumanLoopShot['vfxEffect'] })
                        }
                        className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-slate-700 bg-transparent"
                      >
                        <option value="none">No VFX</option>
                        <option value="magic_sparkles">Magic Sparkles</option>
                        <option value="rain">Rain Overlay</option>
                        <option value="fire">Fire</option>
                        <option value="lightning">Lightning</option>
                        <option value="smoke">Smoke</option>
                        <option value="camera_shake">Camera Shake</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage 5: Pre-Render QA, 480p Proxy Preview, Approve & Export */}
          {activeStage === 'qa_export' && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                }`}
              >
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" /> ಹಂತ 5: Pre-Render QA Gate &amp; ಅಂತಿಮ ಒಪ್ಪಿಗೆ
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {qaChecks.map((chk) => (
                    <div
                      key={chk.key}
                      className={`p-3 rounded-xl border text-xs ${
                        chk.passed
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-rose-500/40 bg-rose-500/10'
                      }`}
                    >
                      <div className="font-bold">{chk.passed ? 'PASS' : 'FAIL'} — {chk.label}</div>
                      <div className="text-[11px] opacity-80 mt-0.5">{chk.detail}</div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleGenerateProxy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-500 text-indigo-500 hover:bg-indigo-500/10"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {activeProject.proxyPreviewReady ? '480p Proxy Preview Ready ✓' : 'Generate 480p Proxy Preview'}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleApproveStage('qa_export')}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Approve &amp; Render Final
                  </button>
                </div>
                {activeProject.proxyPreviewReady && (
                  <div className="pt-3 border-t border-neutral-200 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-indigo-500">
                      480p Draft Proxy Preview (854x480)
                    </div>
                    <video
                      src="/assets/cartoon-samples/forest-fireflies.mp4"
                      poster={activeProject.shots[0]?.imageUrl}
                      controls
                      playsInline
                      className="w-full max-w-xl aspect-video rounded-xl bg-black border border-neutral-800"
                    />
                    <div className="text-xs text-neutral-500">
                      {activeProject.shots[0]?.dialogueKn}
                    </div>
                  </div>
                )}
              </div>

              {exportPkg && (
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
                  }`}
                >
                  <h3 className="font-bold text-sm">YouTube &amp; OTT Export Packages Ready</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl border border-neutral-200 dark:border-slate-800 space-y-2">
                      <div className="font-bold">YouTube Full ({exportPkg.youtubeFull.resolution})</div>
                      <div>{exportPkg.youtubeFull.format} • Thumb {exportPkg.youtubeFull.thumbnailSize}</div>
                      <button
                        type="button"
                        onClick={() => downloadTextFile(`${activeProject.id}-youtube.srt`, exportPkg.youtubeFull.srtContent)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-black"
                      >
                        <Download className="w-3.5 h-3.5" /> Download .SRT
                      </button>
                    </div>

                    <div className="p-3 rounded-xl border border-neutral-200 dark:border-slate-800 space-y-2">
                      <div className="font-bold">YouTube Shorts ({exportPkg.youtubeShorts.resolution})</div>
                      <div>{exportPkg.youtubeShorts.format}</div>
                      <div className="text-[11px] text-neutral-500">{exportPkg.youtubeShorts.hashtags.join(' ')}</div>
                    </div>

                    <div className="p-3 rounded-xl border border-neutral-200 dark:border-slate-800 space-y-2">
                      <div className="font-bold">OTT Website ({exportPkg.ottWebsite.format})</div>
                      <div>{exportPkg.ottWebsite.hlsRenditions.join(' / ')}</div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadTextFile(`${activeProject.id}-kn.vtt`, exportPkg.ottWebsite.vttKannada)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-slate-700"
                        >
                          <Download className="w-3 h-3" /> kn.vtt
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadTextFile(`${activeProject.id}-en.vtt`, exportPkg.ottWebsite.vttEnglish)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-slate-700"
                        >
                          <Download className="w-3 h-3" /> en.vtt
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadTextFile(`${activeProject.id}-metadata.json`, exportPkg.ottWebsite.metadataJson, 'application/json')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-slate-700"
                        >
                          <Download className="w-3 h-3" /> metadata.json
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
