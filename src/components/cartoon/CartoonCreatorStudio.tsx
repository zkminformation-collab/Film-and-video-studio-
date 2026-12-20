import { BloggerDraftPanel } from './BloggerDraftPanel';
import {ProfileModel} from './ProfileModel';
import {leadShapes} from './bodyShape';
import {CharacterEditor} from './CharacterEditor';
import {CastClip} from './CastClip';
import {ScenePerformance} from './ScenePerformance';
import {MotionPicker} from './MotionPicker';
import type {MotionChoice} from '../../data/characterMotions';
import { IndianCast, CastSummary, type Cast } from './IndianCast';
import { LongFilmPlanner } from './LongFilmPlanner';
import { SingleSceneStudio } from './SingleSceneStudio';
import { SceneProductionTracker } from './SceneProductionTracker';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  Layers,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
  AlertTriangle,
  Link2,
} from 'lucide-react';
import { StudioModule, StudioTheme, type StoryVideoTimeline } from '../../types';
import { useStudioAi } from '../../context/StudioAiContext';
import { useAuth } from '../../context/AuthContext';
import type { User } from 'firebase/auth';
import { requestCartoonProject, downloadCartoonProjectMp4 } from '../../utils/cartoonProjectApi';
import { soundFx } from '../../utils/audioSynth';
import { handleImageError } from '../../utils/imageUtils';
import {
  Az23PipelineMonitor,
  AzStepState,
  GenerationJobItem,
  RenderExportSettings,
} from './Az23PipelineMonitor';

export type StepStatus =
  | 'complete'
  | 'pending'
  | 'in_progress'
  | 'failed'
  | 'waiting_confirmation'
  | 'locked';

import { CartoonStoryPlanner } from './CartoonStoryPlanner';
import { STORY_EFFECTS, type CartoonStoryPlan, type CartoonStoryProduction, type CartoonStoryScene } from '../../data/cartoonStoryPlan';

const REALISTIC = 'Realistic 3D';
const showLegacyCreationTools = false;

export type ProjectCategory = 'Cartoon Film' | 'Manhwa Animation' | 'Short Cartoon Video';

interface CartoonCharacter {
  profile?: import('../../../shared/characterProfile').Profile;
  id: string;
  name: string;
  role: string;
  appearancePrompt: string;
  consistencySeed: number;
  voiceStyle: string;
  avatarUrl: string;
}

interface CartoonSceneItem {
  id: string;
  sceneNumber: number;
  orderIndex: number;
  title: string;
  description: string;
  framing: 'Wide Shot' | 'Medium Shot' | 'Close-up' | 'Over-the-shoulder' | 'Establishing';
  characterIds: string[];
  characterSeedUsed: number;
  storyImageUrl: string;
  imageStatus: 'pending' | 'ready' | 'failed';
  videoClipStatus: 'pending' | 'ready' | 'failed' | 'corrupted';
  dialogueText: string;
  dialogueAudioStatus: 'pending' | 'ready' | 'missing';
  musicSfxPreset: string;
  musicSfxStatus: 'pending' | 'ready';
  vfxPreset: string;
  vfxStatus: 'pending' | 'ready';
  syncOffsetMs: number;
  syncStatus: 'pending' | 'synced' | 'out_of_sync';
  subtitleText: string;
  subtitleStatus: 'pending' | 'ready' | 'missing';
  durationSec: number;
  lastError?: string;
  production?: CartoonStoryScene;
  originalImageUrl?: string;
  imageProvider?: string;
  motionChoice?: MotionChoice;
  videoClipUrl?: string;
  dialogueAudioUrl?: string;
  soundtrackUrl?: string;
}

interface QualityIssueItem {
  id: string;
  sceneNumber?: number;
  category: string;
  severity: 'error' | 'warning';
  problem: string;
  suggestedFix: string;
  status: 'open' | 'fixed_verified' | 'ignored';
  verifiedAfterFix?: boolean;
  verifiedAt?: string;
}

interface StepStateEntry {
  stepNumber: number;
  key: string;
  label: string;
  phase: 'setup' | 'visual' | 'audio_vfx' | 'preview_edit' | 'approval_export';
  status: StepStatus;
  note?: string;
}

interface ReferenceImageAsset {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  sourceType: 'upload' | 'manhwa_url';
  addedAt: string;
}

interface CartoonFilmProject {
  id: string;
  name: string;
  projectType: ProjectCategory;
  animationStyle: string;
  leadCast?: Cast;
  aspectRatio: '16:9' | '9:16';
  language: string;
  thumbnailUrl: string;
  chapterUrl?: string;
  chapters?: string[];
  storyPlan?: CartoonStoryPlan;
  storyProduction?: CartoonStoryProduction;
  referenceImages?: ReferenceImageAsset[];
  storyPrompt: string;
  fullStory: string;
  characters: CartoonCharacter[];
  scenes: CartoonSceneItem[];
  storyboardGenerated: boolean;
  previewGenerated: boolean;
  previewStatus:
    | 'not_ready'
    | 'preview_ready_editing_required'
    | 'edited_ready_for_approval'
    | 'approved';
  timelineAdded: boolean;
  editingCompleted: boolean;
  watchedFinalPreview: boolean;
  finalApprovalConfirmed: boolean;
  qualityIssues: QualityIssueItem[];
  lastQualityCheckAt?: string;
  renderJob: {
    status: 'locked' | 'pending' | 'rendering' | 'completed' | 'failed';
    progress: number;
    verified: boolean;
    fileName?: string;
    fileSizeBytes?: number;
    durationSec?: number;
    errorMessage?: string;
    renderedAt?: string;
  };
  stepStates: StepStateEntry[];
  movieTitle?: string;
  durationMinutes?: number;
  resolution?: '1280x720' | '1920x1080' | '3840x2160';
  frameRate?: 24 | 25 | 30 | 60;
  approvalChecklist?: Record<string, boolean>;
  renderSettings?: RenderExportSettings;
  azSteps?: AzStepState[];
  azProgress?: number;
  generationJobs?: GenerationJobItem[];
  overallProgress: number;
  currentStepNumber: number;
  updatedAt: string;
  createdAt: string;
}

export interface StoryVideoLaunch {
  visualStyle?: 'Realistic 3D'|'3D Stylized Cartoon'|'3D Stylized Family Cartoon';
  premise: string;
  short: boolean;
  durationMinutes?: number;
  resolution?: '1280x720' | '1920x1080' | '3840x2160';
}

interface CartoonCreatorStudioProps {
  theme: StudioTheme;
  onNavigate: (module: StudioModule) => void;
  filmMaker?: boolean;
  launch?: StoryVideoLaunch;
  resumeProjectId?: string;
  onOpenStoryTimeline: (timeline: StoryVideoTimeline) => void;
}

const QUALITY_CHECK_RULES = [
  'Missing or duplicate scenes',
  'Character appearance changing between scenes',
  'Incorrect dialogue or missing audio',
  'Audio & video synchronization',
  'Black or corrupted video frames',
  'Missing images or media files',
  'Incorrect scene order',
  'Missing subtitles',
  'Video rendering errors',
];

export const CartoonCreatorStudio: React.FC<CartoonCreatorStudioProps> = (props) => {
  const { authReady, firebaseUser, studioMediaReady, openAuthModal } = useAuth();
  if (!authReady) return <p role="status" className="p-6">Loading studio session…</p>;
  if (!firebaseUser?.emailVerified) {
    return (
      <section className="space-y-3 p-6">
        <h2 className="font-bold">{props.filmMaker ? '3D Video Creator' : 'Cartoon Creator'}</h2>
        <p className="text-sm">Sign in with a verified Studio account to access your projects.</p>
        <button type="button" onClick={() => openAuthModal()} className="rounded-lg bg-amber-500 px-4 py-2 font-semibold text-slate-950">
          Sign in
        </button>
      </section>
    );
  }
  if (!studioMediaReady) return <p role="status" className="p-6">Opening project media session…</p>;
  return <CartoonCreatorWorkspace key={firebaseUser.uid} {...props} user={firebaseUser} />;
};

const CartoonCreatorWorkspace: React.FC<CartoonCreatorStudioProps & { user: User }> = ({
  theme,
  onNavigate,
  filmMaker,
  launch,
  resumeProjectId,
  onOpenStoryTimeline,
  user,
}) => {
  const projectFetch = useCallback((url: string, init?: RequestInit) => requestCartoonProject(user, url, init), [user]);
  const { isAdmin } = useAuth();
  const { addAssetToTimeline, addAudioClip, addQueueItem } = useStudioAi();
  const isLight = theme === 'elevenlabs';

  const [projects, setProjects] = useState<CartoonFilmProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(resumeProjectId || null);
  const [workspaceView, setWorkspaceView] = useState<'dashboard' | 'az23' | 'workflow' | 'quality'>(resumeProjectId ? 'workflow' : 'dashboard');
  const [activeStepNumber, setActiveStepNumber] = useState<number>(resumeProjectId ? 14 : 1);
  const [selectedSceneNumber, setSelectedSceneNumber] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Create new project inline drawer
  const [showNewForm, setShowNewForm] = useState(!resumeProjectId && Boolean(filmMaker || launch));
  const [newName, setNewName] = useState<string>('');
  const [newPremise, setNewPremise] = useState(launch?.premise || '');
  const [leadCast, setLeadCast] = useState<Cast>({});
  const [castNotes, setCastNotes] = useState('');
  const [newLanguage, setNewLanguage] = useState('Kannada');
  const [newType, setNewType] = useState<ProjectCategory>(launch?.short ? 'Short Cartoon Video' : 'Cartoon Film');
  const [newStyle, setNewStyle] = useState<string>(launch?.visualStyle ?? (filmMaker ? REALISTIC : '3D Stylized Cartoon'));
  const [newAspect, setNewAspect] = useState<'16:9' | '9:16'>(launch?.short ? '9:16' : '16:9');
  const [newDuration, setNewDuration] = useState<number>(launch?.durationMinutes || (launch?.short ? 1 : 20));
  const [newResolution, setNewResolution] = useState<'1280x720' | '1920x1080' | '3840x2160'>(
    launch?.resolution || '1920x1080',
  );

  // Editable prompt & manual scene editor fields
  const [storyDraft, setStoryDraft] = useState<{ projectId: string; premise: string }>();
  const [editingSceneNum, setEditingSceneNum] = useState<number | null>(null);
  const [sceneEditTitle, setSceneEditTitle] = useState<string>('');
  const [sceneEditDesc, setSceneEditDesc] = useState<string>('');
  const [sceneEditDialogue, setSceneEditDialogue] = useState<string>('');
  const [sceneEditVfx, setSceneEditVfx] = useState<string>('');
  const [sceneEditFraming, setSceneEditFraming] =
    useState<CartoonSceneItem['framing']>('Wide Shot');

  // Preview playback & approval gate
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);
  const [previewSceneIdx, setPreviewSceneIdx] = useState<number>(0);
  const [watchedAllScenesInSession, setWatchedAllScenesInSession] = useState<boolean>(false);
  const [chapterTitle, setChapterTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Reference image upload & Manhwa URL import state
  const [chapterUrlDraft, setChapterUrlDraft] = useState<string>('');
  const [isDraggingAssets, setIsDraggingAssets] = useState<boolean>(false);
  const assetPickerRef = useRef<HTMLInputElement | null>(null);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0] || null;
  const promptDraft = storyDraft?.projectId === activeProject?.id && storyDraft
    ? storyDraft.premise : activeProject?.storyPrompt || '';

  const showToast = (type: 'success' | 'error' | 'info', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice((cur) => (cur?.text === text ? null : cur)), 5500);
  };

  const fetchProjects = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await projectFetch('/api/cartoon-projects');
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not load cartoon film projects.');
      if (Array.isArray(data.projects)) {
        setProjects(data.projects);
        setSelectedProjectId((prev) => data.projects.some((p: CartoonFilmProject) => p.id === prev)
          ? prev : data.projects[0]?.id || null);
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Could not load cartoon film projects.');
    } finally {
      setIsLoading(false);
    }
  }, [projectFetch]);

  useEffect(() => {
    void fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (activeProject) {
      setChapterUrlDraft(activeProject.chapterUrl || '');
      setChapterTitle('');
      setWatchedAllScenesInSession(false);
      setIsPreviewPlaying(false);
      setPreviewSceneIdx(0);
    }
  }, [activeProject?.id]);

  const handleRunAzStep = async (azStepNumber: number) => {
    if (!activeProject) return;
    setBusyAction(`az-${azStepNumber}`);
    try {
      const res = await projectFetch(
        `/api/cartoon-projects/${encodeURIComponent(activeProject.id)}/az-step`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ azStepNumber, storyPrompt: promptDraft }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Step ${azStepNumber} could not complete.`);
      }
      if (data.project) {
        setProjects((prev) => prev.map((p) => (p.id === data.project.id ? data.project : p)));
      }
      showToast(
        'success',
        `Step ${String(azStepNumber).padStart(2, '0')} completed & synced to Unified Asset Library.`
      );
    } catch (err: any) {
      showToast('error', err?.message || `Step ${azStepNumber} failed.`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateProjectMeta = async (patch: Record<string, any>) => {
    if (!activeProject) return;
    setBusyAction('meta-save');
    try {
      const res = await projectFetch(
        `/api/cartoon-projects/${encodeURIComponent(activeProject.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not save project settings.');
      }
      if (data.project) {
        setProjects((prev) => prev.map((p) => (p.id === data.project.id ? data.project : p)));
      }
      if (patch.newChapterTitle) setChapterTitle('');
      showToast('success', patch.newChapterTitle ? 'Chapter added.' : 'Project settings saved.');
    } catch (err: any) {
      showToast('error', err?.message || 'Could not update project.');
    } finally {
      setBusyAction(null);
    }
  };

  const previewScene = activeProject?.scenes[previewSceneIdx];

  useEffect(() => {
    if (!isPreviewPlaying || !previewScene || activeStepNumber !== 12) return;

    const speech = window.speechSynthesis;
    const text = previewScene.dialogueText?.trim();
    let speechFinished = !speech || !text;
    let sceneTimeElapsed = false;
    const advance = () => {
      if (!speechFinished || !sceneTimeElapsed) return;
      if (previewSceneIdx + 1 >= (activeProject?.scenes.length ?? 0)) {
        setIsPreviewPlaying(false);
        setWatchedAllScenesInSession(true);
        setPreviewSceneIdx(0);
      } else {
        setPreviewSceneIdx(previewSceneIdx + 1);
      }
    };
    const timer = window.setTimeout(() => {
      sceneTimeElapsed = true;
      advance();
    }, Math.max(2, previewScene.durationSec || 3) * 1000);

    let disposed = false;
    let soundtrack: HTMLAudioElement | undefined;
    if (previewScene.soundtrackUrl) {
      soundtrack = new Audio(previewScene.soundtrackUrl);
      soundtrack.volume = 0.22;
      void soundtrack.play().catch(() => {
        if (!disposed) showToast('error', 'Music or sound effects could not play for this scene.');
      });
    }

    let audio: HTMLAudioElement | undefined;
    let utterance: SpeechSynthesisUtterance | undefined;
    if (previewScene.dialogueAudioUrl) {
      speechFinished = false;
      audio = new Audio(previewScene.dialogueAudioUrl);
      audio.onended = () => {
        speechFinished = true;
        advance();
      };
      const audioUnavailable = () => {
        if (disposed) return;
        showToast('error', 'Preview dialogue did not play. Check Step 8 audio and try Play again.');
        setIsPreviewPlaying(false);
      };
      audio.onerror = audioUnavailable;
      void audio.play().catch(audioUnavailable);
    } else if (speech && text) {
      const languageCodes: Record<string, string> = {
        Kannada: 'kn-IN', English: 'en-US', Hindi: 'hi-IN', Tamil: 'ta-IN', Telugu: 'te-IN',
      };
      utterance = new SpeechSynthesisUtterance(text);
      const language = activeProject?.language || 'Kannada';
      utterance.lang = languageCodes[language] || language;
      utterance.onend = () => {
        speechFinished = true;
        advance();
      };
      utterance.onerror = () => {
        showToast('error', 'Preview voice unavailable for this browser or language.');
        setIsPreviewPlaying(false);
      };
      speech.speak(utterance);
    } else if (text) {
      showToast('error', 'Preview voice is unavailable in this browser.');
      setIsPreviewPlaying(false);
    }

    return () => {
      disposed = true;
      soundtrack?.pause();
      window.clearTimeout(timer);
      if (audio) {
        audio.pause();
        audio.onended = null;
        audio.onerror = null;
      }
      if (utterance) {
        utterance.onend = null;
        utterance.onerror = null;
        speech.cancel();
      }
    };
  }, [isPreviewPlaying, previewScene, previewSceneIdx, activeProject?.scenes.length, activeProject?.language, activeStepNumber]);

  const replaceProjectInState = (updated: CartoonFilmProject) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      return exists ? prev.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...prev];
    });
    setSelectedProjectId(updated.id);
  };

  const handleStoryPlannerRequest = async (suffix: string, payload?: Record<string, unknown>) => {
    if (!activeProject) return;
    setBusyAction('story-plan');
    try {
      const response = await projectFetch('/api/cartoon-projects/' + encodeURIComponent(activeProject.id) + '/story-plan' + suffix, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {}),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not update the story plan.');
      replaceProjectInState(data.project);
      if (!suffix) setStoryDraft(undefined);
      if (suffix) setActiveStepNumber(5);
      showToast('success', suffix ? 'Episode or chapter production opened.' : 'Story and scene production plan saved.');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Could not update the story plan.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSceneProductionAsset = async (
    projectId: string, sceneNumber: number, action: 'image' | 'video' | 'dialogue-audio' | 'soundtrack' | 'update',
    payload: File | { cartoonEffect: string } | { motionChoice: MotionChoice },
  ) => {
    setBusyAction('scene-media-' + sceneNumber);
    try {
      let data: Record<string, unknown>;
      if (payload instanceof File) {
        if (!payload.size || payload.size > 10 * 1024 * 1024) throw new Error('Choose a file up to 10 MB.');
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = reader.onabort = () => reject(new Error('Could not read the media file.'));
          reader.readAsDataURL(payload);
        });
        data = { name: payload.name, mimeType: payload.type, dataUrl };
      } else {
        data = payload;
      }
      const response = await projectFetch('/api/cartoon-projects/' + encodeURIComponent(projectId) + '/scenes/' + sceneNumber + '/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not save scene media.');
      replaceProjectInState(result.project);
      const message = action === 'update' ? 'Saved. Run Step 7 to render the updated clip.'
        : action === 'image' ? 'Scene image uploaded and cartoonized.'
        : action === 'video' ? 'MP4 clip added to this scene.'
        : action === 'soundtrack' ? 'Scene music or sound effect saved.' : 'Scene dialogue saved.';
      showToast('success', message);
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Could not save scene media.');
    } finally {
      setBusyAction(null);
    }
  };

  const createIntent = useRef({ body: '', requestId: '' });
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const premise = newStyle === REALISTIC && castNotes.trim()
      ? 'Consistent cast: ' + castNotes.trim().replace(/\s+/g, ' ') + '\n' + newPremise.trim()
      : newPremise.trim();
    if (premise.length > 3800) {
      showToast('error', 'Keep the story and cast together within 3800 characters.');
      return;
    }
    if (newStyle === REALISTIC && !newPremise.trim()) {
      showToast('error', 'Realistic 3Dಗೆ ಕಥೆ ಮತ್ತು ಪಾತ್ರಗಳ ವಿವರ ಬರೆಯಿರಿ.');
      return;
    }
    const derivedName = premise
      ? premise.replace(/\s+/g, ' ').replace(/[.!?].*$/s, '').slice(0, 70).trim()
      : 'Untitled Story';
    const name = newName.trim() || derivedName || 'Untitled Story';
    setBusyAction('creating');
    soundFx.playScannerBeep();
    try {
      const body = JSON.stringify({ name, projectType: newType, animationStyle: newStyle,
        leadCast: newStyle === REALISTIC ? leadCast : undefined,
        aspectRatio: newAspect, language: newLanguage, storyPrompt: premise,
        durationMinutes: newDuration, resolution: newResolution });
      if (createIntent.current.body !== body) {
        createIntent.current = { body, requestId: crypto.randomUUID() };
      }
      const res = await projectFetch('/api/cartoon-projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': createIntent.current.requestId },
        body,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Creation failed');
      replaceProjectInState(data.project);
      createIntent.current = { body: '', requestId: '' };
      setShowNewForm(false);
      setNewName('');
      setNewPremise('');
      setCastNotes(''); setLeadCast({});
      setWorkspaceView('workflow');
      setActiveStepNumber(3);
      showToast('success', `Created "${data.project.name}". Ready to generate full story.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Could not create project.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteProject = async (id: string) => {
    setBusyAction(`del-${id}`);
    try {
      const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (Array.isArray(data.projects)) {
        setProjects(data.projects);
        if (selectedProjectId === id) {
          setSelectedProjectId(data.projects[0]?.id || null);
        }
      }
      setConfirmDeleteId(null);
      showToast('info', 'Project deleted.');
    } catch {
      showToast('error', 'Could not delete project.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadReferenceImages = async (projectId: string, fileList: FileList | null) => {
    const rawFiles = Array.from(fileList || []);
    if (rawFiles.length === 0) return;

    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const maxBytes = 10 * 1024 * 1024;
    const validFiles: File[] = [];
    let skippedType = 0;
    let skippedSize = 0;

    for (const f of rawFiles) {
      if (!allowed.has(f.type) && !/\.(?:jpe?g|png|webp)$/i.test(f.name)) {
        skippedType++;
        continue;
      }
      if (f.size > maxBytes) {
        skippedSize++;
        continue;
      }
      validFiles.push(f);
    }

    if (validFiles.length === 0) {
      showToast(
        'error',
        skippedSize > 0
          ? 'Files exceeded the 10 MB limit per image.'
          : 'Only JPG, PNG, and WebP images are supported.'
      );
      return;
    }

    setBusyAction('upload-assets');
    soundFx.playScannerBeep();
    try {
      const encoded = await Promise.all(
        validFiles.map(
          (file) =>
            new Promise<{
              name: string;
              mimeType: string;
              sizeBytes: number;
              dataUrl: string;
              sourceType: 'upload';
            }>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  name: file.name,
                  mimeType: file.type,
                  sizeBytes: file.size,
                  dataUrl: String(reader.result || ''),
                  sourceType: 'upload',
                });
              reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
              reader.readAsDataURL(file);
            })
        )
      );

      const errors: string[] = [];
      let saved = 0;
      for (const asset of encoded) {
        try {
          const response = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(projectId)}/assets`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ assets: [asset] }),
          });
          const data = await response.json();
          if (!response.ok || !data.success) throw new Error(data.error || 'Upload failed');
          replaceProjectInState(data.project);
          saved += 1;
        } catch (error) {
          errors.push(asset.name + ': ' + (error instanceof Error ? error.message : 'Upload failed.'));
        }
      }
      if (errors.length) throw new Error(saved + ' image(s) saved. ' + errors.join(' '));

      const skippedNotes: string[] = [];
      if (skippedSize > 0) skippedNotes.push(`${skippedSize} exceeded 10 MB`);
      if (skippedType > 0) skippedNotes.push(`${skippedType} unsupported format`);
      showToast(
        'success',
        `${validFiles.length} reference image(s) saved to project${
          skippedNotes.length ? ` (${skippedNotes.join(', ')} skipped)` : ''
        }.`
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Could not upload reference images.');
    } finally {
      setBusyAction(null);
      if (assetPickerRef.current) assetPickerRef.current.value = '';
    }
  };

  const handleRemoveReferenceAsset = async (projectId: string, assetId: string) => {
    setBusyAction(`del-asset-${assetId}`);
    try {
      const res = await projectFetch(
        `/api/cartoon-projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(assetId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Remove failed');
      replaceProjectInState(data.project);
      showToast('info', 'Reference image removed.');
    } catch (err: any) {
      showToast('error', err?.message || 'Could not remove image.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportManhwaChapterUrl = async (projectId: string) => {
    const cleanUrl = chapterUrlDraft.trim();
    if (!cleanUrl) {
      showToast('error', 'Paste a Manhwa chapter URL first.');
      return;
    }
    setBusyAction('manhwa-import');
    soundFx.playScannerBeep();
    try {
      const res = await projectFetch(
        `/api/cartoon-projects/${encodeURIComponent(projectId)}/manhwa-import`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chapterUrl: cleanUrl }),
        }
      );
      const data = await res.json();
      if (data.project) replaceProjectInState(data.project);
      if (data.success && (data.importedCount || 0) > 0) {
        showToast('success', `Imported ${data.importedCount} panel image(s) from chapter URL.`);
      } else {
        showToast(
          'info',
          data.message ||
            'Chapter URL saved. Some sites block automated fetching—upload your JPG/PNG/WebP panels directly if needed.'
        );
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Chapter URL import failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunStep = async (
    projectId: string,
    stepNumber: number,
    extra?: { sceneNumber?: number; restartFailedOnly?: boolean; regenerateDialogue?: boolean }
  ) => {
    if (stepNumber === 7 && activeStepNumber !== 7) {
      setActiveStepNumber(7);
      return;
    }
    setBusyAction(`step-${stepNumber}`);
    soundFx.playScannerBeep();
    try {
      const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(projectId)}/run-step`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stepNumber,
          storyPrompt: promptDraft,
          sceneNumber: extra?.sceneNumber,
          restartFailedOnly: extra?.restartFailedOnly,
          regenerateDialogue: extra?.regenerateDialogue,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Step execution failed');
      replaceProjectInState(data.project);
      const failed = data.project.storyProduction && [6, 7, 8].includes(stepNumber)
        && data.project.scenes.some((scene: CartoonSceneItem) =>
          (!extra?.sceneNumber || scene.sceneNumber === extra.sceneNumber) &&
          (stepNumber === 6 ? scene.imageStatus === 'failed'
            : stepNumber === 7 ? scene.videoClipStatus === 'failed'
            : scene.dialogueAudioStatus === 'missing'));
      addQueueItem({
        tool: 'AI Cartoon Creator',
        prompt: `${data.project.name} · Step ${stepNumber}`,
        provider: 'ZKMAP Studio Pipeline',
        status: failed ? 'Failed' : 'Completed',
        progress: 100,
      });
      if (stepNumber === 12) {
        setPreviewSceneIdx(0);
        setIsPreviewPlaying(true);
        showToast('info', 'Status: Preview Ready — Editing Required before final approval.');
      } else {
        showToast(failed ? 'error' : 'success', failed ? 'Some media could not be made. See the scene errors below.' : `Step ${stepNumber} updated cleanly.`);
      }
      return !failed;
    } catch (err: any) {
      showToast('error', err?.message || 'Could not execute step.');
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handleWanMotion = async (projectId: string, sceneNumber: number) => {
    const route = `/api/cartoon-projects/${encodeURIComponent(projectId)}/scenes/${sceneNumber}/wan-motion`;
    setBusyAction(`wan-motion-${sceneNumber}`);
    showToast('info', `Scene ${sceneNumber}: Generating a 5-second Wan GPU clip…`);
    try {
      const submitted = await projectFetch(route, { method: 'POST' });
      const job = await submitted.json();
      if (submitted.status !== 202 || !job.id) throw new Error(job.error || 'Could not start the Wan worker.');

      for (;;) {
        await new Promise(resolve => setTimeout(resolve, 5_000));
        const response = await projectFetch(`${route}/${encodeURIComponent(job.id)}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load Wan progress.');
        if (result.status === 'running') continue;
        if (result.project) replaceProjectInState(result.project);
        if (result.status !== 'ready') throw new Error(result.error || 'Wan generation failed.');
        showToast('success', `Scene ${sceneNumber}: Wan clip ready. Worker runtime: ${Math.round(result.workerSeconds)}s.`);
        break;
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Could not generate the Wan scene.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestartFailedSteps = async (project: CartoonFilmProject) => {
    const failedSteps = project.stepStates.filter((s) => s.status === 'failed');
    if (failedSteps.length === 0) {
      showToast('info', 'No failed steps found on this project.');
      return;
    }
    setBusyAction(`restart-${project.id}`);
    soundFx.playSlateBeep();
    try {
      let latest = project;
      for (const st of failedSteps) {
        if (st.stepNumber === 14) continue;
        const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(project.id)}/run-step`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stepNumber: st.stepNumber, restartFailedOnly: true }),
        });
        const data = await res.json();
        if (res.ok && data.project) latest = data.project;
      }
      // Run quality check after restarting failed steps
      const qcRes = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(project.id)}/quality-check`, {
        method: 'POST',
      });
      const qcData = await qcRes.json();
      if (qcRes.ok && qcData.project) latest = qcData.project;

      replaceProjectInState(latest);
      setSelectedProjectId(latest.id);
      setWorkspaceView('workflow');
      setActiveStepNumber(latest.currentStepNumber);
      showToast('success', `Restarted failed steps for "${latest.name}" and verified results.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to restart steps.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunQualityCheck = async (projectId: string) => {
    setBusyAction('quality-check');
    soundFx.playScannerBeep();
    try {
      const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(projectId)}/quality-check`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Quality check failed');
      replaceProjectInState(data.project);
      if (data.openErrorsCount === 0) {
        showToast('success', 'AI Quality Checker passed all 9 checks with 0 open problems.');
      } else {
        showToast(
          'info',
          `AI Quality Checker found ${data.openErrorsCount} issue(s) requiring attention.`
        );
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Quality check failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResolveQualityIssue = async (
    projectId: string,
    issue: QualityIssueItem,
    action: 'auto_fix' | 'retry' | 'ignore' | 'manual_verified'
  ) => {
    setBusyAction(`issue-${issue.id}`);
    soundFx.playScannerBeep();
    try {
      const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(projectId)}/quality-fix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueId: issue.id, action }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Fix failed');
      replaceProjectInState(data.project);
      soundFx.playCinematicImpact();
      showToast(data.verifiedFixed ? 'success' : 'info', data.verificationNote);
    } catch (err: any) {
      showToast('error', err?.message || 'Could not resolve issue.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenManualEdit = (project: CartoonFilmProject, issue?: QualityIssueItem) => {
    const targetNum = issue?.sceneNumber || selectedSceneNumber || 1;
    const scene = project.scenes.find((s) => s.sceneNumber === targetNum) || project.scenes[0];
    if (!scene) return;
    setSelectedSceneNumber(scene.sceneNumber);
    setEditingSceneNum(scene.sceneNumber);
    setSceneEditTitle(scene.title);
    setSceneEditDesc(scene.description);
    setSceneEditDialogue(scene.dialogueText);
    setSceneEditVfx(scene.vfxPreset);
    setSceneEditFraming(scene.framing);
    setWorkspaceView('workflow');
    setActiveStepNumber(14);
  };

  const handleSaveSceneEdit = async (projectId: string, sceneNumber: number, regenerate = false) => {
    setBusyAction(`scene-${sceneNumber}`);
    try {
      const res = await projectFetch(
        `/api/cartoon-projects/${encodeURIComponent(projectId)}/scenes/${sceneNumber}/update`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: sceneEditTitle,
            description: sceneEditDesc,
            dialogueText: sceneEditDialogue,
            subtitleText: sceneEditDialogue,
            vfxPreset: sceneEditVfx,
            framing: sceneEditFraming,
            regenerate,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Scene update failed');
      replaceProjectInState(data.project);
      setEditingSceneNum(null);
      showToast('success', `Scene ${sceneNumber} saved and re-verified.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to update scene.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReorderScene = async (
    projectId: string,
    sceneNumber: number,
    moveDirection: 'up' | 'down'
  ) => {
    setBusyAction(`reorder-${sceneNumber}`);
    try {
      const res = await projectFetch(
        `/api/cartoon-projects/${encodeURIComponent(projectId)}/scenes/${sceneNumber}/update`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ moveDirection }),
        }
      );
      const data = await res.json();
      if (res.ok && data.project) replaceProjectInState(data.project);
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddToTimeline = async (project: CartoonFilmProject, openEditorAfter = false) => {
    setBusyAction('timeline-sync');
    soundFx.playCinematicImpact();
    try {
      const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(project.id)}/run-step`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stepNumber: 13 }),
      });
      const data = await res.json();
      if (!res.ok || !data.project) throw new Error(data.error || 'Failed to sync project to editing timeline.');
      replaceProjectInState(data.project);

      if (project.storyProduction) {
        if (openEditorAfter) {
          const clips: StoryVideoTimeline['clips'] = [];
          let start = 0;
          for (const scene of project.scenes) {
            const duration = scene.durationSec;
            const id = scene.id;
            const name = `Scene ${scene.sceneNumber} · ${scene.title}`;
            clips.push({ id, name, start, duration, trackId: 'v1', type: 'video', color: '#8b5cf6', assetUrl: scene.videoClipUrl });
            if (scene.dialogueAudioUrl) clips.push({ id: id + '-voice', name: name + ' · Dialogue', start, duration,
              trackId: 'a1', type: 'audio', color: '#38bdf8', assetUrl: scene.dialogueAudioUrl });
            if (scene.soundtrackUrl) clips.push({ id: id + '-sfx', name: name + ' · Music & SFX', start, duration,
              trackId: 'a2', type: 'audio', color: '#10b981', assetUrl: scene.soundtrackUrl, volume: 0.22 });
            start += duration;
          }
          onOpenStoryTimeline({ projectId: project.id, title: project.name, aspectRatio: project.aspectRatio, clips });
        } else {
          setActiveStepNumber(14);
          showToast('success', 'Scenes and audio are ready in the timeline.');
        }
        return;
      }

      let audioStart = 0;
      for (const sc of project.scenes) {
        addAssetToTimeline({
          id: `cartoon-${project.id}-s${sc.sceneNumber}`,
          name: `${project.name} · Sc ${sc.sceneNumber}: ${sc.title}`,
          category: sc.videoClipUrl ? 'video' : 'animation',
          subcategory: project.projectType,
          source: sc.videoClipUrl ? 'rendered' : 'ai_generated',
          format: 'MP4',
          mediaUrl: sc.videoClipUrl,
          resolution: project.aspectRatio === '9:16' ? '720x1280' : '1280x720',
          duration: '00:' + String(sc.durationSec).padStart(2, '0'),
          durationSeconds: sc.durationSec,
          size: '4.2 MB',
          thumbnail: sc.storyImageUrl,
          description: sc.description,
          tags: [project.projectType, sc.framing],
          license: {
            type: 'AI Studio Creative License',
            commercialUse: true,
            attribution: 'ZKMAP STUDIO',
            certificateId: `CERT-${project.id}-S${sc.sceneNumber}`,
            verified: true,
          },
          specs: {
            codec: 'H.264',
            fps: 24,
            aspect: project.aspectRatio,
          },
          isFavorite: false,
          addedAt: new Date().toISOString(),
          usageCount: 1,
        });
        if (sc.dialogueText) {
          addAudioClip({
            id: `cartoon-vo-${project.id}-s${sc.sceneNumber}-${Date.now()}`,
            trackRole: 'voice',
            name: `Sc ${sc.sceneNumber} Dialogue`,
            startSec: audioStart,
            sourceUrl: sc.dialogueAudioUrl,
            durationSec: sc.durationSec,
            color: '#38bdf8',
            dialogueText: sc.dialogueText,
            language: project.language === 'Kannada' ? 'kn-IN' : project.language,
          });
        }
        audioStart += sc.durationSec;
      }

      if (openEditorAfter) {
        onNavigate('editor');
      } else {
        setActiveStepNumber(14);
        showToast('success', 'All scenes & voice tracks added to the Editing Timeline (Step 13 Complete).');
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to sync project to editing timeline.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveFinalVideo = async (project: CartoonFilmProject) => {
    setBusyAction('approve');
    soundFx.playCinematicImpact();
    try {
      const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(project.id)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          watchedFinalPreview: project.watchedFinalPreview || watchedAllScenesInSession,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Approval check failed');
      replaceProjectInState(data.project);
      setActiveStepNumber(16);
      showToast('success', 'Final video confirmed! Step 16 (Render Final MP4) is now unlocked.');
    } catch (err: any) {
      showToast('error', err?.message || 'Could not confirm final approval.');
    } finally {
      setBusyAction(null);
    }
  };

  const downloadFinalMp4 = async (projectId: string, filename?: string) => {
    setBusyAction('download-mp4');
    try {
      await downloadCartoonProjectMp4(user, `/api/cartoon-projects/${encodeURIComponent(projectId)}/download-mp4`, filename);
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Could not download the final MP4.');
    } finally {
      setBusyAction(null);
    }
  };

  const downloadFinalSrt = async (project: CartoonFilmProject) => {
    setBusyAction('download-srt');
    try {
      const title = project.renderJob.fileName?.replace(/\.mp4$/i, '') || project.name;
      await downloadCartoonProjectMp4(user, `/api/cartoon-projects/${encodeURIComponent(project.id)}/download-srt`, title + '.srt');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Could not download subtitles.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRenderFinalMp4 = async (project: CartoonFilmProject) => {
    setBusyAction('render-mp4');
    soundFx.playSlateBeep();
    try {
      const res = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(project.id)}/render`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Final MP4 render failed');
      replaceProjectInState(data.project);
      if (data.cancelled) {
        showToast('info', 'Render cancelled.');
        return;
      }
      setActiveStepNumber(17);
      soundFx.playCinematicImpact();
      showToast('success', 'Final MP4 rendered & verified! Download Final MP4 is now ready.');
    } catch (err: any) {
      if (err?.project) replaceProjectInState(err.project);
      showToast('error', err?.message || 'Final MP4 rendering error.');
    } finally {
      setBusyAction(null);
    }
  };

  const renderStepStatusLabel = (status: StepStatus) => {
    switch (status) {
      case 'complete':
        return { text: 'Complete', cls: 'text-emerald-600 dark:text-emerald-400', Icon: CheckCircle2 };
      case 'failed':
        return { text: 'Failed', cls: 'text-rose-600 dark:text-rose-400', Icon: AlertTriangle };
      case 'waiting_confirmation':
        return { text: 'Waiting for confirmation', cls: 'text-amber-600 dark:text-amber-400', Icon: Eye };
      case 'in_progress':
        return { text: 'Running', cls: 'text-sky-600 dark:text-sky-400', Icon: RefreshCw };
      case 'locked':
        return { text: 'Locked', cls: isLight ? 'text-neutral-400' : 'text-slate-500', Icon: Lock };
      default:
        return { text: 'Pending', cls: isLight ? 'text-neutral-500' : 'text-slate-400', Icon: Clock };
    }
  };

  const buildDashboardSummaryRows = (p: CartoonFilmProject) => {
    const step = (n: number) => p.stepStates.find((s) => s.stepNumber === n);
    const failedVideoCount = p.scenes.filter(
      (s) => s.videoClipStatus === 'failed' || s.videoClipStatus === 'corrupted'
    ).length;

    return [
      {
        task: 'Story generation',
        stepNum: 3,
        label: step(3)?.status === 'complete' ? 'Complete' : 'Pending',
        tone: step(3)?.status === 'complete' ? 'ok' : 'pending',
      },
      {
        task: 'Character generation',
        stepNum: 4,
        label: step(4)?.status === 'complete' ? 'Complete' : 'Pending',
        tone: step(4)?.status === 'complete' ? 'ok' : 'pending',
      },
      {
        task: 'Story images',
        stepNum: 6,
        label: step(6)?.status === 'complete' ? 'Complete' : step(6)?.status === 'failed' ? 'Failed' : 'Pending',
        tone: step(6)?.status === 'complete' ? 'ok' : step(6)?.status === 'failed' ? 'fail' : 'pending',
      },
      {
        task: 'Cartoon video',
        stepNum: 7,
        label:
          failedVideoCount > 0
            ? `${failedVideoCount} scenes failed`
            : step(7)?.status === 'complete'
            ? 'Complete'
            : 'Pending',
        tone: failedVideoCount > 0 ? 'warn' : step(7)?.status === 'complete' ? 'ok' : 'pending',
      },
      {
        task: 'Audio generation',
        stepNum: 8,
        label:
          step(8)?.status === 'failed'
            ? 'Missing audio'
            : step(8)?.status === 'complete'
            ? 'Complete'
            : 'Pending',
        tone: step(8)?.status === 'failed' ? 'fail' : step(8)?.status === 'complete' ? 'ok' : 'pending',
      },
      {
        task: 'VFX',
        stepNum: 10,
        label: step(10)?.status === 'complete' ? 'Complete' : 'Pending',
        tone: step(10)?.status === 'complete' ? 'ok' : 'pending',
      },
      {
        task: 'Editing',
        stepNum: 14,
        label:
          step(14)?.status === 'complete'
            ? 'Complete'
            : step(14)?.status === 'failed'
            ? 'Fix Mistakes'
            : step(12)?.status === 'complete'
            ? 'Editing Required'
            : 'Pending',
        tone:
          step(14)?.status === 'complete'
            ? 'ok'
            : step(14)?.status === 'failed'
            ? 'fail'
            : 'pending',
      },
      {
        task: 'Final export',
        stepNum: 17,
        label:
          step(17)?.status === 'complete'
            ? 'Ready (MP4 Verified)'
            : step(15)?.status === 'waiting_confirmation'
            ? 'Waiting Approval'
            : 'Locked',
        tone:
          step(17)?.status === 'complete'
            ? 'ok'
            : step(15)?.status === 'waiting_confirmation'
            ? 'warn'
            : 'locked',
      },
    ];
  };

  const cardSurface = isLight
    ? 'bg-white border-neutral-200 text-neutral-950'
    : 'bg-[#0d111c] border-slate-800 text-slate-100';
  const mutedSurface = isLight
    ? 'bg-[#FAFAFB] border-neutral-200 text-neutral-800'
    : 'bg-slate-900/70 border-slate-800 text-slate-200';
  const inputCls = isLight
    ? 'bg-white border border-neutral-300 text-neutral-950 focus:border-neutral-900'
    : 'bg-slate-950 border border-slate-700 text-white focus:border-slate-400';

  const openIssues = activeProject?.qualityIssues.filter((q) => q.status === 'open') || [];
  const needsStoryProduction = Boolean(activeProject && !activeProject.storyProduction &&
    (activeProject.storyPlan || !activeProject.fullStory));
  const displayedStep = needsStoryProduction && activeStepNumber > 3 ? 3 : activeStepNumber;
  const fixedVerifiedIssues =
    activeProject?.qualityIssues.filter((q) => q.status === 'fixed_verified') || [];

  return (
    <div
      className={`flex-1 overflow-y-auto px-6 py-6 md:px-10 ${
        isLight ? 'bg-white text-neutral-950' : 'bg-[#090b11] text-slate-100'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Top Studio Header Bar */}
        <div
          className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b ${
            isLight ? 'border-neutral-200' : 'border-slate-800'
          }`}
        >
          <div className="space-y-1">
            <div
              className={`flex items-center gap-2 text-xs ${
                isLight ? 'text-neutral-500' : 'text-slate-400'
              }`}
            >
              <span>ZKMAP STUDIO</span>
              <span aria-hidden="true">·</span>
              <span>17-Step Creation Workflow</span>
              <span aria-hidden="true">·</span>
              <span>AI Quality Checker &amp; Approval Gate</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              {filmMaker ? '3D Video Creator' : 'AI Cartoon Film Creator'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sub-view Switcher */}
            <div
              className={`flex items-center gap-1 p-1 rounded-xl border ${
                isLight ? 'bg-neutral-100 border-neutral-200' : 'bg-slate-900 border-slate-800'
              }`}
            >
              {[
                { id: 'dashboard', label: `All Projects (${projects.length})` },
                { id: 'az23', label: '23-Step A–Z Pipeline & Jobs' },
                { id: 'workflow', label: 'Step-by-Step Studio' },
                {
                  id: 'quality',
                  label: `AI Quality Checker${openIssues.length > 0 ? ` (${openIssues.length})` : ''}`,
                },
              ].filter(t => t.id !== 'az23' || !needsStoryProduction).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setWorkspaceView(t.id as 'dashboard' | 'az23' | 'workflow' | 'quality')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    workspaceView === t.id
                      ? isLight
                        ? 'bg-white text-neutral-950 shadow-sm'
                        : 'bg-white text-black'
                      : isLight
                      ? 'text-neutral-600 hover:text-neutral-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowNewForm((v) => !v)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                isLight
                  ? 'bg-neutral-950 text-white hover:bg-black'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Project</span>
            </button>
          </div>
        </div>

        {/* Toast Notification */}
        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              notice.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                : notice.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
            }`}
          >
            <span className="font-medium">{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-1 opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Inline New Project Creation Form */}
        {showNewForm && (
          <form onSubmit={handleCreateProject} className={`p-5 rounded-2xl border space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Create a Story Video Project</h2>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <fieldset className="min-w-0">
              <legend className="mb-2 text-xs font-semibold">Visual Style · ದೃಶ್ಯ ಶೈಲಿ</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[REALISTIC,'3D Stylized Cartoon','3D Stylized Family Cartoon'].map(style=>
                  <button key={style} type="button" aria-pressed={newStyle===style} onClick={()=>setNewStyle(style)}
                    className={'rounded-xl border py-3 px-2 text-sm font-semibold '+(newStyle===style?'bg-violet-700 border-violet-700 text-white':'border-slate-400/50')}>
                    {newStyle===style?'✓ ':''}{style}
                  </button>)}
              </div>
            </fieldset>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="md:col-span-2 space-y-1">
                <label htmlFor="new-cartoon-project-name" className="font-medium opacity-75">Story Title</label>
                <input
                  type="text"
                  id="new-cartoon-project-name"
                  maxLength={120}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Story title (AI can create this)"
                  className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium opacity-75">Project Category</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as ProjectCategory)}
                  className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}
                >
                  <option value="Cartoon Film">{newStyle===REALISTIC?"Realistic 3D Film":"Cartoon Film"}</option>

                  <option value="Short Cartoon Video">{newStyle===REALISTIC?"Realistic 3D Short":"Short Cartoon Video"}</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-medium opacity-75">Aspect Ratio</label>
                <select
                  value={newAspect}
                  onChange={(e) => setNewAspect(e.target.value as '16:9' | '9:16')}
                  className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}
                >
                  <option value="16:9">Landscape 16:9</option>
                  <option value="9:16">Vertical 9:16</option>
                </select>
              </div>
            </div>
            {showLegacyCreationTools && <>
            <div className={`rounded-xl border p-3 text-xs ${mutedSurface}`}>
              <button type="button" className={`rounded-lg border px-3 py-2 font-semibold ${cardSurface}`}
                onClick={() => {
                  setNewType('Manhwa Animation');
                  setNewStyle('2D Cel Manhwa + Motion Parallax');
                  setNewLanguage('Kannada');
                  setNewAspect('16:9');
                  setNewName(title => title.trim() ? title : 'ನೀಲ ಕಣದ ರಹಸ್ಯ');
                  setNewPremise(premise => premise.trim() ? premise :
                    'ಸಮುದ್ರ ತೀರದ ಸಂಶೋಧನಾ ಕೇಂದ್ರದಲ್ಲಿ ಯುವ ತಂತ್ರಜ್ಞೆ ತಾರಾಗೆ ನೀಲಿ ಬೆಳಕು ಹೊರಸೂಸುವ ಅಪರಿಚಿತ ಬೀಜ ಸಿಗುತ್ತದೆ. ಅದು ಯಂತ್ರಗಳ ಸದ್ದು ನಿಲ್ಲಿಸಿದಾಗ, ಅದರ ಮೂಲ ಹುಡುಕಲು ತಾರಾ ಹಳೆಯ ದೀಪಸ್ತಂಭಕ್ಕೆ ಹೋಗುತ್ತಾಳೆ. ಕನ್ನಡ Manhwa explainer ರೂಪದಲ್ಲಿ ನಿರೂಪಿಸಿ. ಆರಂಭದಲ್ಲೇ ಕುತೂಹಲ ಹುಟ್ಟಿಸುವ ಪ್ರಶ್ನೆ ಕೇಳಿ. ಪ್ರತಿ ದೃಶ್ಯಕ್ಕೆ ಚಿಕ್ಕ ನಿರೂಪಣೆ, ಕಾಮಿಕ್ ಪ್ಯಾನೆಲ್‌ನಂತಹ ಫ್ರೇಮಿಂಗ್, ನಿಧಾನ ಕ್ಯಾಮೆರಾ ಚಲನೆ ಮತ್ತು ಸೂಕ್ತ ಹಿನ್ನೆಲೆ ಧ್ವನಿ ಸೂಚಿಸಿ.');
                }}>Use Kannada Manhwa Explainer preset</button>
              <p className="mt-2 opacity-75">2D comic panels, camera motion and Kannada narration · 16:9</p>
            </div>
            <div className={`rounded-xl border p-3 text-xs ${mutedSurface}`}>
              <button type="button" className={`rounded-lg border px-3 py-2 font-semibold ${cardSurface}`}
                onClick={() => {
                  setNewType('Short Cartoon Video');
                  setNewStyle('2D Cel-Shaded Cartoon');
                  setNewLanguage('Kannada');
                  setNewAspect('16:9');
                  setNewName(title => title.trim() ? title : 'ಪುಟ್ಟ ಮೊಲದ ಜಾತ್ರೆ');
                  setNewPremise(premise => premise.trim() ? premise :
                    'ಬಣ್ಣದ ಹಳ್ಳಿ ಜಾತ್ರೆಯಲ್ಲಿ ಪುಟ್ಟ ಮೊಲ ಡೋಲು ಬಾರಿಸುತ್ತದೆ. ಆನೆ ತಾಳಕ್ಕೆ ಕುಣಿಯುತ್ತದೆ, ಗುಬ್ಬಿ ಹಾಡುತ್ತದೆ. ಕೊನೆಯಲ್ಲಿ ಎಲ್ಲರೂ ಕೈತಟ್ಟಿ ಕುಣಿಯುತ್ತಾರೆ. ಮಕ್ಕಳಿಗಾಗಿ ಸರಳ ಕನ್ನಡ ಪದ್ಯ ಬರೆಯಿರಿ. ಪ್ರತಿ ದೃಶ್ಯದಲ್ಲಿ ಒಂದು ಚಿಕ್ಕ ಪ್ರಾಸದ ಸಾಲು ಮತ್ತು ಅದಕ್ಕೆ ತಕ್ಕ ದೃಶ್ಯ ಕ್ರಿಯೆ ಇರಲಿ. ಡೋಲು, ಚಪ್ಪಾಳೆ, ಸರಳ ಹಿನ್ನೆಲೆ ಸಂಗೀತ ಮತ್ತು ಮೃದುವಾದ ಕ್ಯಾಮೆರಾ ಚಲನೆಯ ಸೂಚನೆ ನೀಡಿ. ಎಲ್ಲ ದೃಶ್ಯಗಳಲ್ಲೂ ಪಾತ್ರಗಳ ರೂಪ ಒಂದೇ ಇರಲಿ.');
                }}>Use Kannada Nursery Rhyme preset</button>
              <p className="mt-2 opacity-75">Colorful 2D cartoon · Kannada rhyme narration · 16:9</p>
            </div>
                  </>}
            <details><summary className="cursor-pointer text-xs">Cartoon presets · ಕಾರ್ಟೂನ್ ಶೈಲಿಗೆ ಬದಲಿಸಿ</summary>
            <div className={`rounded-xl border p-3 text-xs ${mutedSurface}`}>
              <button type="button" className={`rounded-lg border px-3 py-2 font-semibold ${cardSurface}`}
                onClick={() => {
                  setNewType('Short Cartoon Video');
                  setNewStyle('3D Stylized Cartoon');
                  setNewLanguage('Kannada');
                  setNewAspect('9:16');
                  setNewName(title => title.trim() ? title : 'ಚಿನ್ನದ ಬಾಗಿಲಿನ ಗುಟ್ಟು');
                  setNewPremise(premise => premise.trim() ? premise :
                    'ಹಿಮಚಿರತೆ ತಂದೆ ಅರುಣ ಮತ್ತು ಮರಿ ಮಿಂಚು ಬೆಟ್ಟದ ಅರಮನೆಯ ಚಿನ್ನದ ಬಾಗಿಲಿಗೆ ಬರುತ್ತಾರೆ. ಮೊದಲ ಶಾಟ್‌ನಲ್ಲಿ ಬಾಗಿಲಿನ ರತ್ನ ಬೆಳಗಿದಾಗ ಮಿಂಚು ಆಶ್ಚರ್ಯಪಡುತ್ತದೆ. ಮಧ್ಯದ ಶಾಟ್‌ನಲ್ಲಿ ಅರುಣ ಒಂದು ಸುಳಿವು ತೋರಿಸುತ್ತಾನೆ. ಕೊನೆಯಲ್ಲಿ ಮಿಂಚು ಸರಿಯಾದ ಗುರುತನ್ನು ಮುಟ್ಟಿದಾಗ ಬಾಗಿಲು ತೆರೆದು ನಕ್ಷತ್ರದ ಬೆಳಕು ಒಳಗೆ ಹರಡುತ್ತದೆ. 9:16 ಕನ್ನಡ 3D ಕಾರ್ಟೂನ್ ಶಾರ್ಟ್. ಮೂರು ಚಿಕ್ಕ ಶಾಟ್‌ಗಳು, ಸ್ಥಿರ ಪಾತ್ರ ವಿನ್ಯಾಸ, ವಿವರವಾದ ತುಪ್ಪಳ, ಚಿನ್ನದ ಬೆಳಕು, ಕ್ಯಾಮೆರಾ ಪುಶ್-ಇನ್, ಮುಖದ ಭಾವನೆಗಳ ಕ್ಲೋಸ್-ಅಪ್, ಮೃದುವಾದ ಘಂಟೆ ಮತ್ತು ಆಶ್ಚರ್ಯದ ಧ್ವನಿ ಪರಿಣಾಮ. ಮಾತು ಮತ್ತು ಉಪಶೀರ್ಷಿಕೆ ಸರಳ ಕನ್ನಡದಲ್ಲಿರಲಿ.');
                }}>Use Kannada 3D Animal Shorts preset</button>
              <p className="mt-2 opacity-75">Cinematic animal characters · Kannada voice · Vertical 9:16</p>
            </div>
            <div className={`rounded-xl border p-3 text-xs ${mutedSurface}`}>
              <button type="button" className={`rounded-lg border px-3 py-2 font-semibold ${cardSurface}`}
                onClick={() => {
                  setNewType('Cartoon Film');
                  setNewStyle('3D Stylized Family Cartoon');
                  setNewLanguage('Kannada + English');
                  setNewAspect('16:9');
                  setNewName(title => title.trim() ? title : 'ಮರಳಿನ ನಕ್ಷತ್ರ ಮತ್ತು ಮನೆಯ ಬೆಳಕು');
                  setNewPremise(premise => premise.trim() ? premise :
                    'ಕನ್ನಡ ಮತ್ತು English bilingual family cartoon film, duration 12–15 minutes. A loving family moves to a quiet village and discovers that a forgotten observatory has been darkening the village stars. Hero: curious 10-year-old Mira. Supporting characters: father Arun, mother Nila, grandfather Ravi, and a small mechanical starbird. Create 12 chapters with 3 production scenes in each chapter. Each scene must include a 5-second image prompt, screenplay action, Kannada and English dialogue, character continuity, camera framing, music/SFX direction, and subtitle text. Act 1 establishes the family and mystery. Act 2 sends Mira and Arun to the observatory. Act 3 reveals a lonely inventor and a failed machine. Act 4 repairs the machine through teamwork and ends with a warm family celebration. Keep every character appearance consistent, use child-safe action, avoid fear, violence and text inside AI frames. Master format 16:9 1080p/24fps, derive a 9:16 Short vertical edit after approval. Include 16:9 opening and closing titles, clean 9:16 mobile-safe framing, 48 kHz stereo narration, and a 3-second end card.');
                }}>Use 12-minute Kannada + English Family Film preset</button>
              <p className="mt-2 opacity-75">3D family animation · 12 chapters · Master 16:9 · Vertical 9:16 derivation</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <a href="/assets/family-film-production/character-bible.json" download className="underline text-amber-300">Download Character Bible</a>
                  <a href="/assets/family-film-production/sfx-catalog.json" download className="underline text-amber-300">Download SFX Catalog Target</a>
                  <a href="/assets/family-film-production/subtitles.srt" download className="underline text-amber-300">Download Bilingual SRT</a>
                </div>
            </div>
            </details>
            {newStyle === REALISTIC && <IndianCast value={leadCast} onChange={setLeadCast} />}
            {newStyle === REALISTIC && <CastClip key={JSON.stringify([leadCast,newAspect])} cast={leadCast} action={newPremise||'walk'} aspect={newAspect}/>}
            {newStyle === REALISTIC && <label className="block text-xs space-y-2">
              <span>Hero / Heroine · ಪಾತ್ರಗಳ ಹೆಸರು, ಮುಖ, ಕೂದಲು ಮತ್ತು ಉಡುಪು (optional)</span>
              <textarea rows={2} value={castNotes} maxLength={500} onChange={e => setCastNotes(e.target.value)}
                className={`w-full rounded-lg px-3 py-2 ${inputCls}`} placeholder="ಆರ್ಯ, 28 ವರ್ಷ, ಕಪ್ಪು ಕೂದಲು, ಹಸಿರು ಅಂಗಿ" />
            </label>}
            {newStyle === REALISTIC && <p className="text-xs leading-relaxed">
              Realistic 3D · ಹೀರೋ ಅಥವಾ ಹೀರೋಯಿನ್ ಆಯ್ಕೆ ಮಾಡಿದರೆ 3–30 ಸೆಕೆಂಡಿನ MP4 ತಯಾರಿಸಬಹುದು. ಕಥೆಯ ದೃಶ್ಯಗಳಿಗೆ AI ಸೇವೆ ಅಥವಾ ನಿಮ್ಮ ಚಿತ್ರ ಮತ್ತು MP4 ಬಳಸಬಹುದು.
            </p>}
            <label className="block space-y-1 text-xs font-medium">
              <span>Story idea, setting and characters</span>
              <textarea rows={4} maxLength={3800} value={newPremise} onChange={event => setNewPremise(event.target.value)}
                placeholder="Describe what happens in your story"
                className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`} />
            </label>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">

              <label className="space-y-1">
                <span className="font-medium opacity-75">Story and Voice Language</span>
                <select value={newLanguage} onChange={event => setNewLanguage(event.target.value)}
                  className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}>
                  <option value="Kannada">Kannada (ಕನ್ನಡ)</option>
                  <option value="English">English</option>
                  <option value="Kannada + English">Kannada + English</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium opacity-75">Target Duration</span>
                <select value={newDuration} onChange={event => setNewDuration(Number(event.target.value))}
                  className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}>
                  <option value={1}>1 minute</option>
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                  <option value={20}>20 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium opacity-75">Resolution</span>
                <select value={newResolution} onChange={event => setNewResolution(event.target.value as typeof newResolution)}
                  className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}>
                  <option value="1280x720">720p</option>
                  <option value="1920x1080">1080p</option>
                  <option value="3840x2160">4K</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'creating'}
                className={`px-5 py-2 rounded-lg text-xs font-semibold ${
                  isLight ? 'bg-neutral-950 text-white' : 'bg-amber-500 text-slate-950'
                }`}
              >
                {busyAction === 'creating' ? 'Writing story and scenes...' : 'Create Real Story & Enter Workflow'}
              </button>
            </div>
          </form>
        )}

        <SingleSceneStudio projectFetch={projectFetch} />
        <LongFilmPlanner />
        {/* VIEW 1: MULTI-PROJECT DASHBOARD */}
        {workspaceView === 'dashboard' && (
          <div className="space-y-6">
            {isLoading ? (
              <div className={`p-10 text-center text-xs rounded-2xl border ${cardSurface}`}>
                Loading studio projects...
              </div>
            ) : projects.length === 0 ? (
              <div className={`p-12 text-center rounded-2xl border space-y-3 ${cardSurface}`}>
                <p className="text-sm font-semibold">No AI Cartoon Projects Yet</p>
                <p className="text-xs opacity-70 max-w-md mx-auto">
                  Create your first step-by-step 3D cartoon film or short cartoon video with built-in mistake detection and final approval controls.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewForm(true)}
                  className="px-4 py-2 rounded-xl bg-neutral-950 text-white text-xs font-semibold"
                >
                  Create First Project
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {projects.map((proj) => {
                  const completedCount = proj.stepStates.filter((s) => s.status === 'complete').length;
                  const pendingCount = proj.stepStates.filter(
                    (s) => s.status === 'pending' || s.status === 'waiting_confirmation'
                  ).length;
                  const failedSteps = proj.stepStates.filter((s) => s.status === 'failed');
                  const projectOpenErrors = proj.qualityIssues.filter((q) => q.status === 'open');
                  const currentStepDef = proj.stepStates.find(
                    (s) => s.stepNumber === proj.currentStepNumber
                  );
                  const summaryRows = buildDashboardSummaryRows(proj);

                  return (
                    <div
                      key={proj.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 ${cardSurface}`}
                    >
                      <div className="space-y-4">
                        {/* Top Project Identity & Thumbnail */}
                        <div className="flex items-start gap-4">
                          <img
                            src={proj.thumbnailUrl}
                            alt={proj.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleImageError(e, proj.name)}
                            className="w-28 h-20 rounded-xl object-cover shrink-0 border border-neutral-200 dark:border-slate-700"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <h2 className="text-base font-bold truncate">{proj.name}</h2>
                              {confirmDeleteId === proj.id ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteProject(proj.id)}
                                    className="px-2 py-1 text-[11px] font-semibold bg-rose-600 text-white rounded"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 text-[11px] rounded border border-neutral-300 dark:border-slate-700"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(proj.id)}
                                  className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:text-rose-600 shrink-0"
                                  title="Delete project"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div
                              className={`text-xs flex flex-wrap items-center gap-1.5 ${
                                isLight ? 'text-neutral-500' : 'text-slate-400'
                              }`}
                            >
                              <span>{proj.projectType}</span>
                              <span aria-hidden="true">·</span>
                              <span>{proj.animationStyle}</span>
                              <span aria-hidden="true">·</span>
                              <span>{proj.aspectRatio}</span>
                            </div>

                            <div className="pt-1 space-y-1">
                              <div className="flex items-center justify-between text-xs tabular-nums">
                                <span className="font-medium">
                                  Current: Step {proj.currentStepNumber} — {currentStepDef?.label}
                                </span>
                                <span className="font-mono-cinema font-bold">{proj.overallProgress}%</span>
                              </div>
                              <div
                                className={`h-2 rounded-full overflow-hidden ${
                                  isLight ? 'bg-neutral-200' : 'bg-slate-800'
                                }`}
                              >
                                <div
                                  className={`h-full transition-all ${
                                    failedSteps.length > 0
                                      ? 'bg-amber-500'
                                      : proj.finalApprovalConfirmed
                                      ? 'bg-emerald-500'
                                      : 'bg-sky-500'
                                  }`}
                                  style={{ width: `${proj.overallProgress}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Step & Error Counts Summary */}
                        <div className="grid grid-cols-4 gap-2 text-xs tabular-nums pt-1">
                          <div className={`p-2.5 rounded-xl border ${mutedSurface}`}>
                            <div className="text-[11px] opacity-70">Completed</div>
                            <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                              {completedCount}/17
                            </div>
                          </div>
                          <div className={`p-2.5 rounded-xl border ${mutedSurface}`}>
                            <div className="text-[11px] opacity-70">Pending</div>
                            <div className="text-base font-bold">{pendingCount}</div>
                          </div>
                          <div className={`p-2.5 rounded-xl border ${mutedSurface}`}>
                            <div className="text-[11px] opacity-70">Failed Steps</div>
                            <div
                              className={`text-base font-bold ${
                                failedSteps.length > 0 ? 'text-rose-600 dark:text-rose-400' : ''
                              }`}
                            >
                              {failedSteps.length}
                            </div>
                          </div>
                          <div className={`p-2.5 rounded-xl border ${mutedSurface}`}>
                            <div className="text-[11px] opacity-70">Errors to Fix</div>
                            <div
                              className={`text-base font-bold ${
                                projectOpenErrors.length > 0 ? 'text-amber-600 dark:text-amber-400' : ''
                              }`}
                            >
                              {projectOpenErrors.length}
                            </div>
                          </div>
                        </div>

                        {/* Task Status Table (Matches Prompt Section 2) */}
                        <div className={`rounded-xl border overflow-hidden ${mutedSurface}`}>
                          <table className="w-full text-xs">
                            <thead>
                              <tr
                                className={`border-b text-left ${
                                  isLight ? 'border-neutral-200 text-neutral-500' : 'border-slate-800 text-slate-400'
                                }`}
                              >
                                <th className="py-2 px-3 font-medium">Task</th>
                                <th className="py-2 px-3 font-medium text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200/70 dark:divide-slate-800">
                              {summaryRows.map((row) => (
                                <tr
                                  key={row.task}
                                  onClick={() => {
                                    setSelectedProjectId(proj.id);
                                    setActiveStepNumber(row.stepNum);
                                    setWorkspaceView('workflow');
                                  }}
                                  className="cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                                >
                                  <td className="py-2 px-3 font-medium">{row.task}</td>
                                  <td className="py-2 px-3 text-right font-mono-cinema">
                                    <span
                                      className={
                                        row.tone === 'ok'
                                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                          : row.tone === 'warn'
                                          ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                          : row.tone === 'fail'
                                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                          : row.tone === 'locked'
                                          ? 'opacity-50'
                                          : 'opacity-80'
                                      }
                                    >
                                      {row.label}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(proj.id);
                            setActiveStepNumber(!proj.storyProduction && (proj.storyPlan || !proj.fullStory) ? 3 : proj.currentStepNumber);
                            setWorkspaceView('workflow');
                          }}
                          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                            isLight
                              ? 'bg-neutral-950 text-white hover:bg-black'
                              : 'bg-white text-black hover:bg-slate-200'
                          }`}
                        >
                          <span>Continue Project</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>

                        {failedSteps.length > 0 && (
                          <button
                            type="button"
                            disabled={busyAction === `restart-${proj.id}`}
                            onClick={() => void handleRestartFailedSteps(proj)}
                            className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>
                              {busyAction === `restart-${proj.id}` ? 'Restarting...' : 'Restart Failed Step'}
                            </span>
                          </button>
                        )}

                        {projectOpenErrors.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProjectId(proj.id);
                              setWorkspaceView('quality');
                            }}
                            className="py-2.5 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold whitespace-nowrap"
                          >
                            Fix {projectOpenErrors.length} Errors
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VIEW 1B: PHASE 1 — 23-STEP A–Z WORKFLOW PIPELINE & GENERATION JOB MONITOR */}
        {workspaceView === 'az23' && activeProject && !needsStoryProduction && (
          <Az23PipelineMonitor
            theme={theme}
            project={activeProject}
            busyAction={busyAction}
            onRunAzStep={handleRunAzStep}
            onUpdateProjectMeta={handleUpdateProjectMeta}
            onJumpToWorkflowStep={(legacyStep) => {
              setActiveStepNumber(legacyStep);
              setWorkspaceView('workflow');
            }}
            onDownloadMp4={(projectId) => void downloadFinalMp4(projectId, activeProject.renderJob.fileName)}
          />
        )}

        {/* VIEW 2: STEP-BY-STEP 17-STAGE WORKFLOW WORKSPACE */}
        {workspaceView === 'workflow' && activeProject && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-12"><SceneProductionTracker scenes={activeProject.scenes} /></div>
            {/* Left Column: Project Switcher & All 17 Steps */}
            <aside className={`lg:col-span-4 rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setWorkspaceView('dashboard')}
                    className="inline-flex items-center gap-1 font-medium opacity-75 hover:opacity-100"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All Projects</span>
                  </button>
                  <span className="font-mono-cinema font-bold tabular-nums">
                    {activeProject.overallProgress}% Done
                  </span>
                </div>

                <select
                  value={activeProject.id}
                  onChange={(e) => {
                    const target = projects.find((p) => p.id === e.target.value);
                    if (target) {
                      setSelectedProjectId(target.id);
                      setActiveStepNumber(target.currentStepNumber);
                    }
                  }}
                  aria-label="Switch cartoon project"
                  className={`w-full rounded-xl px-3 py-2 text-xs font-semibold outline-none ${inputCls}`}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.overallProgress}%)
                    </option>
                  ))}
                </select>
              </div>

              <section className="space-y-2 text-xs">
                <h3 className="font-semibold">Chapters</h3>
                <ul className="list-disc space-y-1 pl-5">
                  {(activeProject.chapters ?? ['Chapter 1']).map((title, index) => (
                    <li key={index} className="break-words">{title}</li>
                  ))}
                </ul>
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (chapterTitle.trim() && !busyAction) {
                      void handleUpdateProjectMeta({ newChapterTitle: chapterTitle.trim() });
                    }
                  }}
                >
                  <input
                    aria-label="New chapter title"
                    placeholder="New chapter title"
                    value={chapterTitle}
                    maxLength={120}
                    onChange={(event) => setChapterTitle(event.target.value)}
                    className={`min-w-0 flex-1 rounded-lg px-3 py-2 ${inputCls}`}
                  />
                  <button type="submit" disabled={!chapterTitle.trim() || Boolean(busyAction)}
                    className="rounded-lg border border-current px-3 py-2 font-semibold disabled:opacity-50">
                    Add Chapter
                  </button>
                </form>
              </section>

              {/* Complete 17-Step Checklist */}
              <div className="space-y-1 max-h-[640px] overflow-y-auto pr-1">
                {activeProject.stepStates.map((st) => {
                  const meta = renderStepStatusLabel(st.status);
                  const Icon = meta.Icon;
                  const isActive = displayedStep === st.stepNumber;

                  return (
                    <button
                      key={st.stepNumber}
                      type="button"
                      disabled={needsStoryProduction && st.stepNumber > 3}
                      onClick={() => setActiveStepNumber(st.stepNumber)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 transition-colors disabled:opacity-50 ${
                        isActive
                          ? isLight
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-slate-800 text-white border-slate-600'
                          : isLight
                          ? 'bg-[#FAFAFB] border-neutral-200/80 hover:bg-neutral-100 text-neutral-900'
                          : 'bg-slate-900/50 border-slate-800 hover:bg-slate-900 text-slate-200'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold truncate">
                          {st.stepNumber}. {st.label}
                        </div>
                        {st.note && (
                          <div
                            className={`text-[11px] truncate ${
                              isActive ? 'opacity-80' : 'opacity-60'
                            }`}
                          >
                            {st.note}
                          </div>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                          isActive && st.status === 'pending' ? 'text-white/80' : meta.cls
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{meta.text}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Main Column: Active Step Execution & Preview/Editing/Approval Controls */}
            <div className="lg:col-span-8 space-y-5">
              {/* Post-Preview Mandatory Warning Banner whenever Preview is ready and Editing/Approval isn't finished */}
              {activeProject.previewStatus === 'preview_ready_editing_required' && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                        Status: Preview Ready — Editing Required
                      </div>
                      <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
                        Preview is not final confirmation. Add to Editing Timeline, fix any detected mistakes, and run Quality Check before Final Approval unlocks.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleAddToTimeline(activeProject, false)}
                      className="px-3 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Add to Editing Timeline</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddToTimeline(activeProject, true)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${cardSurface}`}
                    >
                      Edit Video
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('ai_voice')}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${cardSurface}`}
                    >
                      Edit Audio
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('vfx')}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${cardSurface}`}
                    >
                      Edit VFX
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleRunStep(activeProject.id, 7, { sceneNumber: selectedSceneNumber })
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${cardSurface}`}
                    >
                      Regenerate Scene {selectedSceneNumber}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleRunQualityCheck(activeProject.id);
                        setWorkspaceView('quality');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Run Quality Check
                    </button>
                  </div>
                </div>
              )}

              {/* Active Step Card */}
              <div className={`rounded-2xl border p-6 space-y-6 ${cardSurface}`}>
                {(() => {
                  const stepMeta = activeProject.stepStates.find(
                    (s) => s.stepNumber === displayedStep
                  );
                  const statusUi = stepMeta ? renderStepStatusLabel(stepMeta.status) : null;
                  return (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 dark:border-slate-800 pb-4">
                      <div>
                        <div className="text-xs opacity-60">
                          Step {displayedStep} of 17 · {activeProject.name}
                        </div>
                        <h2 className="text-lg font-bold">{stepMeta?.label}</h2>
                        <CastSummary cast={activeProject.leadCast} />
                      </div>
                      {statusUi && (
                        <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusUi.cls}`}>
                          <statusUi.Icon className="w-4 h-4" />
                          <span>{statusUi.text}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* STEPS 1 - 2: Project Setup, Story Prompt & Reference Assets */}
                {activeStepNumber <= 2 && (
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold">Story Prompt</label>
                      <textarea
                        rows={4}
                        value={promptDraft}
                        onChange={event => setStoryDraft({ projectId: activeProject.id, premise: event.target.value })}
                        maxLength={3800}
                        className={`w-full rounded-xl p-3 text-sm outline-none ${inputCls}`}
                      />
                    </div>

                    {/* Reference Images Upload & Manhwa Chapter URL Importer */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className={`lg:col-span-5 p-4 rounded-xl border space-y-3 ${mutedSurface}`}>
                        <div className="text-xs font-bold">Reference Images &amp; Chapter Import</div>
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingAssets(true);
                          }}
                          onDragLeave={() => setIsDraggingAssets(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDraggingAssets(false);
                            void handleUploadReferenceImages(activeProject.id, e.dataTransfer.files);
                          }}
                          className={`rounded-xl border border-dashed p-5 text-center space-y-2 transition-colors ${
                            isDraggingAssets
                              ? 'border-amber-500 bg-amber-500/10'
                              : isLight
                              ? 'border-neutral-300 bg-white'
                              : 'border-slate-700 bg-slate-950/60'
                          }`}
                        >
                          <Upload className="w-6 h-6 mx-auto opacity-70" />
                          <div className="text-xs font-semibold">Drag &amp; drop images here</div>
                          <button
                            type="button"
                            disabled={busyAction === 'upload-assets'}
                            onClick={() => assetPickerRef.current?.click()}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                              isLight ? 'bg-neutral-950 text-white' : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {busyAction === 'upload-assets' ? 'Uploading...' : 'Choose Images'}
                          </button>
                          <input
                            ref={assetPickerRef}
                            type="file"
                            hidden
                            multiple
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) =>
                              void handleUploadReferenceImages(activeProject.id, e.target.files)
                            }
                          />
                          <div className="text-[11px] opacity-65">
                            JPG, PNG, WebP · maximum 10 MB each
                          </div>
                        </div>

                        {showLegacyCreationTools && <>
                        <div className="space-y-1.5 pt-1">
                          <label className="text-xs font-medium flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Paste Manhwa chapter link</span>
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="url"
                              value={chapterUrlDraft}
                              onChange={(e) => setChapterUrlDraft(e.target.value)}
                              placeholder="https://example.com/chapter/1"
                              className={`flex-1 min-w-0 rounded-lg px-3 py-1.5 text-xs outline-none ${inputCls}`}
                            />
                            <button
                              type="button"
                              disabled={busyAction === 'manhwa-import'}
                              onClick={() => void handleImportManhwaChapterUrl(activeProject.id)}
                              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 text-xs font-semibold shrink-0"
                            >
                              {busyAction === 'manhwa-import' ? 'Loading...' : 'Load'}
                            </button>
                          </div>
                          <p className="text-[11px] opacity-65 leading-relaxed">
                            Only import chapters you own or have permission to use. Some sites block automated access.
                          </p>
                        </div>
                  </>}
                      </div>

                      <div className={`lg:col-span-7 p-4 rounded-xl border space-y-3 ${mutedSurface}`}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold">
                            Image Gallery ({(activeProject.referenceImages || []).length})
                          </span>
                          <span className="opacity-65">Saved on server</span>
                        </div>
                        {(activeProject.referenceImages || []).length === 0 ? (
                          <div className="h-44 rounded-xl border border-dashed border-neutral-300 dark:border-slate-700 flex items-center justify-center text-xs opacity-65 px-4 text-center">
                            Your uploaded reference images or imported chapter panels will appear here and feed directly into storyboard &amp; MP4 rendering.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                            {(activeProject.referenceImages || []).map((asset) => (
                              <div
                                key={asset.id}
                                className={`relative rounded-lg overflow-hidden border ${cardSurface}`}
                              >
                                <img
                                  src={asset.url}
                                  alt={asset.name}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => handleImageError(e, asset.name)}
                                  className="w-full h-24 object-cover"
                                />
                                <button
                                  type="button"
                                  disabled={busyAction === `del-asset-${asset.id}`}
                                  onClick={() =>
                                    void handleRemoveReferenceAsset(activeProject.id, asset.id)
                                  }
                                  title="Remove image"
                                  className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center text-xs hover:bg-rose-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                                <div className="px-2 py-1 text-[11px] truncate opacity-85">
                                  {asset.name}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {showLegacyCreationTools && <>
                      <button
                        type="button"
                        onClick={() => onNavigate('manhwa_studio')}
                        className="text-xs font-medium underline opacity-75 hover:opacity-100"
                      >
                        Open dedicated Manhwa Motion Studio
                      </button>
                  </>}
                      <button
                        type="button"
                        disabled={busyAction === 'step-3'}
                        onClick={() => setActiveStepNumber(3)}
                        className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                          isLight ? 'bg-neutral-950 text-white' : 'bg-amber-500 text-slate-950'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Open Story &amp; Episode Planner (Step 3)</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: Generate Full Story */}
                {displayedStep === 3 && (
                  <div className="space-y-4">
                    {activeProject.storyProduction ? (
                      <div className={`p-4 rounded-xl border text-xs whitespace-pre-line leading-relaxed ${mutedSurface}`}>
                        {activeProject.storyProduction.storyTitle} · {activeProject.storyProduction.unit.title}
                        {'\n\n'}{activeProject.fullStory}
                      </div>
                    ) : (
                      <CartoonStoryPlanner key={activeProject.id}
                        title={activeProject.movieTitle || activeProject.name}
                        premise={promptDraft} plan={activeProject.storyPlan}
                        defaultCount={
                          activeProject.projectType === 'Short Cartoon Video'
                            ? 1
                            : /12 chapters/i.test(activeProject.storyPrompt)
                              ? 12
                              : 3
                        }
                        inputClassName={inputCls} disabled={Boolean(busyAction)}
                        onGenerate={input => handleStoryPlannerRequest('', input)}
                        onOpen={number => handleStoryPlannerRequest('/' + number + '/production')} />
                    )}
                    {!activeProject.storyPlan && !activeProject.storyProduction && activeProject.fullStory && (
                      <details className={`rounded-xl border p-3 text-xs ${mutedSurface}`}>
                        <summary className="cursor-pointer font-semibold">Saved story draft</summary>
                        <p className="mt-2 whitespace-pre-wrap">{activeProject.fullStory}</p>
                      </details>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {((!activeProject.storyPlan && activeProject.fullStory) || activeProject.storyProduction) && (
                        <>
                      <button
                        type="button"
                        onClick={() => void handleRunStep(activeProject.id, 3)}
                        disabled={busyAction === 'step-3'}
                        className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 text-xs font-semibold"
                      >
                        {busyAction === 'step-3' ? 'Generating Story...' : 'Regenerate Full Story'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await handleRunStep(activeProject.id, 4);
                          setActiveStepNumber(4);
                        }}
                        className={`px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                          isLight ? 'bg-neutral-950 text-white' : 'bg-white text-black'
                        }`}
                      >
                        <span>Continue to Step 4 · Generate Characters</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* STEP 4: Generate Characters */}
                {displayedStep === 4 && (
                  <div className="space-y-4">
                    <p className="text-xs">Step 7 MP4ಗೆ ಮೊದಲು ಉಳಿಸಿದ Hero ಮತ್ತು Heroine ಪಾತ್ರಗಳ ದೇಹದ ಅಳತೆಗಳು ಅನ್ವಯಿಸುತ್ತವೆ. ಹಿಂದಿನ ಕ್ಲಿಪ್ ಬದಲಿಸಲು ಮತ್ತೆ ರೆಂಡರ್ ಮಾಡಿ.</p>
                    <CharacterEditor leads={activeProject.leadCast} key={activeProject.id} cast={activeProject.characters} save={async body=>{
                      const res=await projectFetch('/api/cartoon-projects/'+encodeURIComponent(activeProject.id)+'/character-profile',{
                        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
                      });
                      const data=await res.json();
                      if(!res.ok||!data.success)throw Error(data.error||'Save failed');
                      replaceProjectInState(data.project);
                      showToast('success','ಪಾತ್ರದ ಮಾಹಿತಿ ಉಳಿಸಲಾಗಿದೆ');
                    }}/>
                    {activeProject.characters.length === 0 ? (
                      <div className={`p-6 rounded-xl border text-center text-xs space-y-3 ${mutedSurface}`}>
                        <p>ಮೇಲೆ ಪಾತ್ರ ಸೇರಿಸಿ ಅಥವಾ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ರಚಿಸಿ.</p>
                        <button
                          type="button"
                          onClick={() => void handleRunStep(activeProject.id, 4)}
                          className="px-4 py-2 rounded-lg bg-neutral-950 text-white font-semibold"
                        >
                          Generate Characters
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {activeProject.characters.map((ch) => (
                          <div key={ch.id} className={`p-4 rounded-xl border flex gap-3.5 ${mutedSurface}`}>
                            {ch.avatarUrl ? <img
                              src={ch.avatarUrl}
                              alt={ch.name}
                              referrerPolicy="no-referrer"
                              onError={(e) => handleImageError(e, ch.name)}
                              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-neutral-200 dark:border-slate-700"
                            /> : <span className="grid place-items-center rounded-xl bg-violet-700 text-white h-16 w-16 shrink-0">{ch.name.slice(0,1)}</span>}
                            <div className="min-w-0 flex-1 space-y-1 text-xs">
                              <div className="font-bold truncate">{ch.name}</div>
                              <div className="opacity-70">
                                {ch.role} · Seed #{ch.consistencySeed}
                              </div>
                              <p className="opacity-80 line-clamp-2">{ch.appearancePrompt}</p>
                              {ch.profile&&<ProfileModel profile={ch.profile} cast={activeProject.leadCast}/>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await handleRunStep(activeProject.id, 5);
                          setActiveStepNumber(5);
                        }}
                        className={`px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                          isLight ? 'bg-neutral-950 text-white' : 'bg-white text-black'
                        }`}
                      >
                        <span>Continue to Step 5 · Generate Storyboard</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEPS 5 - 7: Storyboard, Story Images & Cartoon Video Clips */}
                {(displayedStep === 5 || displayedStep === 6 || displayedStep === 7) && (
                  <div className="space-y-4">
                    {displayedStep === 7 && activeProject.scenes.length > 0 && (
                      <section aria-labelledby="pre-production-board" className={`rounded-2xl border p-4 ${mutedSurface}`}>
                        <h3 id="pre-production-board" className="font-bold">Scene locations &amp; shot plan</h3>
                        <p className="mt-1 text-xs opacity-75">Review the setting, framing and audio for each shot before generating video clips.</p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          {activeProject.scenes.map(scene => (
                            <article key={scene.id} className={`overflow-hidden rounded-xl border text-xs ${cardSurface}`}>
                              {scene.storyImageUrl && scene.imageStatus === 'ready' && (
                                <img src={scene.storyImageUrl} alt="" loading="lazy" className="aspect-video w-full bg-black object-contain" />
                              )}
                              <div className="space-y-2 p-3">
                                <h4 className="text-sm font-semibold">{scene.sceneNumber}. {scene.title}</h4>
                                <dl className="space-y-2">
                                  <div><dt className="font-semibold">Location &amp; set layout</dt>
                                    <dd className="whitespace-pre-wrap break-words">{scene.production?.location || scene.description || 'Add a scene description in Step 5.'}</dd></div>
                                  <div><dt className="font-semibold">Camera &amp; action · {scene.durationSec}s</dt>
                                    <dd className="whitespace-pre-wrap break-words">{scene.framing}{scene.production?.action ? ' · ' + scene.production.action : ''}</dd></div>
                                  {scene.production && <>
                                    <div><dt className="font-semibold">Motion &amp; VFX</dt><dd>{scene.production.effectsDirection}</dd></div>
                                    <div><dt className="font-semibold">Audio direction</dt><dd>{scene.production.audioDirection}</dd></div>
                                  </>}
                                </dl>
                                {scene.production?.imagePrompt && (
                                  <details>
                                    <summary className="cursor-pointer font-semibold">Lighting, palette &amp; opening frame</summary>
                                    <p className="mt-1 break-words">{scene.production.imagePrompt}</p>
                                  </details>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      </section>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs opacity-75">
                        <strong>{activeProject.animationStyle}</strong>
                        {activeProject.animationStyle === REALISTIC
                          ? <p>Step 6 · Generate or upload scene images. Step 7 · Generate motion or upload MP4.</p>
                          : <button type="button" disabled={Boolean(busyAction)}
                              className="block mt-2 rounded-lg bg-violet-700 text-white px-3 py-2 font-semibold"
                              onClick={() => {
                                setNewStyle(REALISTIC);
                                setCastNotes(''); setLeadCast({});
                                setNewName((activeProject.name.slice(0, 100) + ' · Realistic 3D'));
                                setNewPremise((activeProject.storyPrompt || activeProject.fullStory || activeProject.name).slice(0, 3800));
                                setNewType(activeProject.projectType === 'Short Cartoon Video' ? 'Short Cartoon Video' : 'Cartoon Film');
                                setNewLanguage(activeProject.language);
                                setNewAspect(activeProject.aspectRatio);
                                setShowNewForm(true);
                                requestAnimationFrame(() => document.getElementById('new-cartoon-project-name')?.scrollIntoView({block: 'center'}));
                              }}>Realistic 3D · ಇದೇ ಕಥೆಯಿಂದ ಹೊಸ ಪ್ರಾಜೆಕ್ಟ್</button>}
                      </div>
                        {activeProject.storyProduction && activeStepNumber === 7 && (
                          <p className="text-xs opacity-75">
                            {activeProject.projectType === 'Short Cartoon Video' && activeProject.aspectRatio === '9:16' &&
                              activeProject.animationStyle === '3D Stylized Cartoon' &&
                              'These shorts require moving video for each shot. Generate AI character motion or upload an existing moving clip. '}
                            Upload an MP4 (up to 10 MB per scene) from <a className="underline" href="https://github.com/FlashML-org/FreeVideo" target="_blank" rel="noreferrer">FreeVideo</a> or another editor. Add dialogue and sound in Steps 8–9.
                          </p>
                        )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleRunStep(activeProject.id, activeStepNumber)}
                          disabled={busyAction === `step-${activeStepNumber}`}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                            isLight ? 'bg-neutral-950 text-white' : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {busyAction === `step-${activeStepNumber}`
                            ? 'Running...'
                            : activeStepNumber === 5
                            ? 'Generate / Refresh Storyboard'
                            : activeStepNumber === 6
                            ? activeProject.animationStyle === REALISTIC ? 'Generate Realistic 3D Images' : activeProject.storyProduction ? 'Generate & Cartoonize Images' : 'Generate All Story Images'
                            : activeProject.animationStyle === REALISTIC || (activeProject.projectType === 'Short Cartoon Video' && activeProject.aspectRatio === '9:16' &&
                              activeProject.animationStyle === '3D Stylized Cartoon')
                              ? 'Generate Character Motion' : 'Convert All to Cartoon Video'}
                        </button>
                        {activeStepNumber === 7 && (
                          <button
                            type="button"
                            onClick={() => setActiveStepNumber(8)}
                            className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 text-xs font-semibold"
                          >
                            Next: Dialogue Audio (Step 8)
                          </button>
                        )}
                      </div>
                    </div>

                    {activeProject.scenes.length === 0 ? (
                      <div className={`p-8 rounded-xl border text-center text-xs space-y-3 ${mutedSurface}`}>
                        <p>No storyboard scenes generated yet.</p>
                        <button
                          type="button"
                          onClick={() => void handleRunStep(activeProject.id, 5)}
                          className="px-4 py-2 rounded-lg bg-neutral-950 text-white font-semibold"
                        >
                          Generate Storyboard Scenes
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {activeProject.scenes.map((sc, sIdx) => {
                          const hasClipFail =
                            sc.videoClipStatus === 'failed' || sc.videoClipStatus === 'corrupted';
                          let wanUnavailableReason: string | undefined;
                          if (!isAdmin) {
                            wanUnavailableReason = 'Wan GPU generation requires a Studio administrator.';
                          } else if (!activeProject.storyProduction || !sc.production) {
                            wanUnavailableReason = 'Create a production plan for this scene to use Wan GPU.';
                          } else if (sc.imageStatus !== 'ready') {
                            wanUnavailableReason = 'Prepare or upload the scene image below before using Wan GPU.';
                          }
                          const wanReasonId = `wan-unavailable-${sc.sceneNumber}`;
                          return (
                            <div
                              key={sc.id}
                              className={`rounded-xl border p-3.5 space-y-3 ${
                                hasClipFail
                                  ? 'border-rose-500/50 bg-rose-500/5'
                                  : mutedSurface
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold">
                                  Scene {sc.sceneNumber} · {sc.title}
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={sIdx === 0}
                                    onClick={() =>
                                      void handleReorderScene(activeProject.id, sc.sceneNumber, 'up')
                                    }
                                    className="p-1 rounded hover:bg-black/10 disabled:opacity-30"
                                    title="Move earlier"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={sIdx === activeProject.scenes.length - 1}
                                    onClick={() =>
                                      void handleReorderScene(activeProject.id, sc.sceneNumber, 'down')
                                    }
                                    className="p-1 rounded hover:bg-black/10 disabled:opacity-30"
                                    title="Move later"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              {sc.videoClipUrl && activeStepNumber === 7 ? (
                                <video src={sc.videoClipUrl} poster={sc.storyImageUrl || undefined} controls playsInline preload="metadata"
                                  className="w-full h-36 rounded-lg bg-black object-contain" />
                              ) : sc.storyImageUrl ? (
                              <img
                                src={sc.storyImageUrl}
                                alt={sc.title}
                                referrerPolicy="no-referrer"
                                onError={e => {
                                  if (activeProject.animationStyle === REALISTIC) {
                                    e.currentTarget.alt = 'Image unavailable · Retry Step 6';
                                  } else handleImageError(e, sc.title);
                                }}
                                className="w-full h-36 rounded-lg bg-black object-contain border border-neutral-200 dark:border-slate-700"
                              />
                              ) : (
                                <p className="rounded-lg border border-slate-500/30 px-3 py-5 text-xs">{sc.imageStatus === 'failed' ? 'Image failed · Retry Step 6' : 'Story image pending'}</p>
                              )}

                              <div className="text-xs space-y-1">
                                <div className="opacity-70">
                                  {sc.framing} · {sc.durationSec}s · Image: {sc.imageStatus} · Clip:{' '}
                                  <span
                                    className={
                                      hasClipFail
                                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                        : sc.videoClipStatus === 'ready'
                                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                        : ''
                                    }
                                  >
                                    {sc.videoClipStatus}
                                  </span>
                                </div>
                                <p className="line-clamp-2 opacity-85">{sc.description}</p>
                                {sc.production && (
                                  <details>
                                    <summary className="cursor-pointer font-semibold">Scene production instructions</summary>
                                    <p className="mt-2">Image: {sc.production.imagePrompt}</p>
                                    <p className="mt-1">Audio: {sc.production.audioDirection}</p>
                                    <p className="mt-1">Effects: {sc.production.effectsDirection}</p>
                                    {sc.imageProvider && <p className="mt-1">Image source: {sc.imageProvider}</p>}
                                  </details>
                                )}
                                {sc.lastError && (
                                  <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                                    Error: {sc.lastError}
                                  </div>
                                )}
                              </div>

                              {sc.production && activeStepNumber===7 && activeProject.animationStyle===REALISTIC && activeProject.leadCast && (
                                <CastClip shapes={leadShapes(activeProject.characters)} key={JSON.stringify([leadShapes(activeProject.characters),activeProject.id,sc.id,activeProject.leadCast,activeProject.aspectRatio,sc.motionChoice,sc.durationSec,sc.videoClipUrl])}
                                  cast={activeProject.leadCast} action={sc.production.action} choice={sc.motionChoice} duration={sc.durationSec}
                                  aspect={activeProject.aspectRatio} busy={Boolean(busyAction)} existing={!!sc.videoClipUrl}
                                  onUse={file=>handleSceneProductionAsset(activeProject.id,sc.sceneNumber,'video',file)}/>
                              )}
                              {sc.production && activeStepNumber === 7 && sc.imageProvider !== 'Uploaded video frame' && (
                                <MotionPicker key={sc.id} choice={sc.motionChoice} action={sc.production.action} dialogue={sc.dialogueText}
                                  busy={Boolean(busyAction)} hasClip={Boolean(sc.videoClipUrl)}
                                  onApply={motionChoice=>void handleSceneProductionAsset(activeProject.id,sc.sceneNumber,'update',{motionChoice})}/>
                              )}
                              {sc.production && activeStepNumber === 7 && (
                                <div className="space-y-2">
                                <label className="block text-xs font-semibold">Upload MP4 for scene {sc.sceneNumber}
                                  <input type="file" accept="video/mp4,.mp4" disabled={Boolean(busyAction)}
                                    className="mt-1 block w-full text-xs"
                                    onChange={event => {
                                      const file = event.currentTarget.files?.[0];
                                      event.currentTarget.value = '';
                                      if (file) void handleSceneProductionAsset(activeProject.id, sc.sceneNumber, 'video', file);
                                    }} />
                                </label>
                                <label className="block text-xs font-semibold">Video effect
                                  <select value={sc.production.effect} disabled={Boolean(busyAction)}
                                    className={`ml-2 rounded-lg p-1.5 ${inputCls}`}
                                    onChange={event => void handleSceneProductionAsset(activeProject.id, sc.sceneNumber, 'update', { cartoonEffect: event.target.value })}>
                                    {Object.entries(STORY_EFFECTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                                  </select>
                                </label>
                                </div>
                              )}
                              {sc.production && (activeStepNumber === 6 || sc.imageStatus !== 'ready') && (
                                <label className="block text-xs font-semibold">Upload image for scene {sc.sceneNumber}
                                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(busyAction)}
                                    className="mt-1 block w-full text-xs"
                                    onChange={event => {
                                      const file = event.currentTarget.files?.[0];
                                      event.currentTarget.value = '';
                                      if (file) void handleSceneProductionAsset(activeProject.id, sc.sceneNumber, 'image', file);
                                    }} />
                                </label>
                              )}
                              <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={Boolean(busyAction)}
                                  onClick={() =>
                                    void handleRunStep(activeProject.id, sc.production && sc.imageStatus !== 'ready' ? 6 : 7, {
                                      sceneNumber: sc.sceneNumber,
                                    })
                                  }
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                                    hasClipFail
                                      ? 'bg-rose-600 text-white hover:bg-rose-700'
                                      : 'border border-neutral-300 dark:border-slate-700'
                                  }`}
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>{sc.production && sc.imageStatus !== 'ready' ? sc.imageStatus === 'failed' ? 'Retry Scene Image' : 'Prepare Scene Image' : hasClipFail ? 'Retry Scene Clip' : sc.videoClipStatus === 'ready' ? 'Regenerate Clip' : 'Generate Clip'}</span>
                                </button>
                                {activeStepNumber === 7 && (
                                  <div className="space-y-1">
                                    <button type="button"
                                      disabled={Boolean(busyAction || wanUnavailableReason)}
                                      aria-describedby={wanUnavailableReason ? wanReasonId : undefined}
                                      onClick={() => void handleWanMotion(activeProject.id, sc.sceneNumber)}
                                      className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-60">
                                      {busyAction === `wan-motion-${sc.sceneNumber}` ? 'Wan GPU is running…' : 'Generate Wan GPU Clip (5s)'}
                                    </button>
                                    {wanUnavailableReason && (
                                      <p id={wanReasonId} className="text-xs">{wanUnavailableReason}</p>
                                    )}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSceneNumber(sc.sceneNumber);
                                    handleOpenManualEdit(activeProject);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit Scene</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* STEPS 8 - 11: Dialogue Audio, Music/SFX, VFX, A/V Sync */}
                {displayedStep >= 8 && displayedStep <= 11 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs opacity-75">
                        Generate per-scene dialogue voice, layer music &amp; SFX, apply animation VFX shaders, and lock 0ms A/V sync.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleRunStep(activeProject.id, activeStepNumber)}
                          disabled={busyAction === `step-${activeStepNumber}`}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                            isLight ? 'bg-neutral-950 text-white' : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {activeStepNumber === 8
                            ? 'Generate All Dialogue Audio'
                            : activeStepNumber === 9
                            ? 'Apply Music & SFX Layer'
                            : activeStepNumber === 10
                            ? 'Apply Animation & VFX'
                            : 'Synchronize Video, Voice & Audio'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveStepNumber(activeStepNumber === 11 ? 12 : activeStepNumber + 1)}
                          className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-slate-700 text-xs font-semibold"
                        >
                          Next Step
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {activeProject.scenes.map((sc) => (
                        <div
                          key={sc.id}
                          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${mutedSurface}`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="font-bold">
                              Scene {sc.sceneNumber}: {sc.title}
                            </div>
                            <div className="opacity-80 truncate">
                              Dialogue: &ldquo;{sc.dialogueText || 'No dialogue'}&rdquo;
                            </div>
                            {activeProject.leadCast && (activeStepNumber===8||activeStepNumber===11) && (
                              <ScenePerformance shapes={leadShapes(activeProject.characters)} cast={activeProject.leadCast} video={sc.videoClipUrl} audio={sc.dialogueAudioUrl}
                                choice={sc.motionChoice} action={sc.production?.action||sc.description} dialogue={sc.dialogueText}/>
                            )}
                            {sc.dialogueAudioUrl && <audio controls preload="metadata" src={sc.dialogueAudioUrl} className="max-w-full" />}
                            {sc.production && (activeStepNumber === 8 || activeStepNumber === 9) && (
                              <label className="block text-xs font-semibold">
                                {activeStepNumber === 8 ? 'Upload recorded dialogue' : 'Upload music or sound effect (optional)'}
                                <input type="file" accept=".wav,.mp3,.m4a,.ogg" disabled={Boolean(busyAction)}
                                  className="mt-1 block w-full text-xs"
                                  onChange={event => {
                                    const file = event.currentTarget.files?.[0];
                                    event.currentTarget.value = '';
                                    if (file) void handleSceneProductionAsset(activeProject.id, sc.sceneNumber,
                                      activeStepNumber === 8 ? 'dialogue-audio' : 'soundtrack', file);
                                  }} />
                              </label>
                            )}
                            {activeStepNumber === 9 && sc.soundtrackUrl &&
                              <audio controls preload="metadata" src={sc.soundtrackUrl} className="max-w-full" />}
                            {activeStepNumber === 8 && sc.lastError && <p className="text-rose-500">{sc.lastError}</p>}
                            <div className="opacity-70 flex flex-wrap gap-2">
                              <span>
                                Audio:{' '}
                                <strong
                                  className={
                                    sc.dialogueAudioStatus === 'missing'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }
                                >
                                  {sc.dialogueAudioStatus}
                                </strong>
                              </span>
                              <span>· Music: {sc.musicSfxStatus}</span>
                              <span>· VFX: {sc.vfxStatus}</span>
                              <span>
                                · Sync:{' '}
                                <strong
                                  className={
                                    sc.syncStatus === 'out_of_sync'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : ''
                                  }
                                >
                                  {sc.syncStatus} ({sc.syncOffsetMs}ms)
                                </strong>
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void handleRunStep(activeProject.id, activeStepNumber, {
                                  sceneNumber: sc.sceneNumber,
                                  regenerateDialogue: activeStepNumber === 8,
                                })
                              }
                              disabled={Boolean(busyAction)}
                              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 font-semibold"
                            >
                              {activeStepNumber === 8 ? 'Regenerate Dialogue' : 'Process Scene'} {sc.sceneNumber}
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate('ai_voice')}
                              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 font-medium"
                            >
                              Voice Studio
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 12: Preview Complete Film (Preview Is NOT Final Confirmation!) */}
                {displayedStep === 12 && (
                  <div className="space-y-4">
                    {activeProject.scenes.length > 0 && (
                      <div className="rounded-2xl overflow-hidden border border-neutral-800 bg-black text-white">
                        <div className="relative h-72 sm:h-80 flex items-center justify-center">
                          {previewScene?.videoClipUrl ? (
                            <video key={previewScene.videoClipUrl + String(isPreviewPlaying)} src={previewScene.videoClipUrl} poster={previewScene.storyImageUrl || undefined}
                              autoPlay={isPreviewPlaying} muted playsInline preload="metadata" className="w-full h-full object-contain" />
                          ) : previewScene?.storyImageUrl ? (
                          <img
                            src={previewScene.storyImageUrl}
                            alt="Film Preview Frame"
                            referrerPolicy="no-referrer"
                            className="w-full h-full bg-black object-contain"
                          />
                          ) : <p className="p-6 text-sm text-white">Scene image pending · Step 6</p>}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />
                          <div className="absolute top-3 left-3 text-xs font-mono-cinema bg-black/70 px-2.5 py-1 rounded">
                            Scene {previewSceneIdx + 1}/{activeProject.scenes.length} ·{' '}
                            {activeProject.scenes[previewSceneIdx]?.framing}
                          </div>
                          <div className="absolute bottom-4 inset-x-4 text-center space-y-1">
                            <p className="text-sm font-medium bg-black/70 inline-block px-3 py-1.5 rounded-lg">
                              {activeProject.scenes[previewSceneIdx]?.subtitleText ||
                                activeProject.scenes[previewSceneIdx]?.dialogueText}
                            </p>
                          </div>
                        </div>
                        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-neutral-950 border-t border-neutral-800 text-xs">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyAction === 'step-12'}
                              onClick={() => {
                                if (!activeProject.previewGenerated) {
                                  void handleRunStep(activeProject.id, 12);
                                  return;
                                }
                                setIsPreviewPlaying((v) => !v);
                                soundFx.playScannerBeep();
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-white text-black font-semibold flex items-center gap-1.5"
                            >
                              {isPreviewPlaying ? (
                                <>
                                  <Pause className="w-3.5 h-3.5" />
                                  <span>Pause</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5" />
                                  <span>Play Preview</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === 'step-12'}
                              onClick={() => void handleRunStep(activeProject.id, 12)}
                              className="px-3.5 py-1.5 rounded-lg border border-neutral-700 hover:bg-neutral-800 font-semibold"
                            >
                              Generate / Refresh Full Preview
                            </button>
                          </div>
                          <span className="font-mono-cinema text-neutral-400">
                            {activeProject.previewGenerated
                              ? 'Status: Preview Ready — Editing Required'
                              : 'Preview Not Generated Yet'}
                          </span>
                        </div>
                      </div>
                    )}

                    {previewScene && (
                      <section aria-label="Production storyboard" className={`rounded-2xl border p-4 space-y-4 ${mutedSurface}`}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="font-bold">Production storyboard</h3>
                          <div className="flex flex-wrap gap-2 text-xs">
                            <button type="button" disabled={Boolean(busyAction) || isPreviewPlaying}
                              className={`rounded-lg border px-3 py-2 font-semibold ${cardSurface}`}
                              onClick={() => void handleRunStep(activeProject.id, 8)}>Generate dialogue audio</button>

                          </div>
                        </div>
                        <div className="grid gap-4 md:grid-cols-2 text-xs">
                          <div>
                            <h4 className="mb-2 font-semibold">Character references</h4>
                            {activeProject.characters.length ? (
                              <ul className="grid gap-2 sm:grid-cols-2">
                                {activeProject.characters.map(character => (
                                  <li key={character.id} className="flex items-start gap-2">
                                    {character.avatarUrl && <img src={character.avatarUrl} alt="" loading="lazy"
                                      className="h-14 w-14 rounded-lg object-cover" />}
                                    <div><p className="font-semibold">{character.name}</p><p className="opacity-75">{character.role}</p></div>
                                  </li>
                                ))}
                              </ul>
                            ) : <p className="opacity-75">Add character references in Step 4.</p>}
                          </div>
                          <div>
                            <h4 className="mb-2 font-semibold">Scene setting &amp; visual direction</h4>
                            <p>{previewScene.production?.location || previewScene.description}</p>
                            <p className="mt-1 opacity-75">{previewScene.production?.effectsDirection || previewScene.vfxPreset}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-label="Storyboard shots">
                          {activeProject.scenes.map((scene, index) => (
                            <button key={scene.id} type="button" aria-pressed={previewSceneIdx === index}
                              onClick={() => { setIsPreviewPlaying(false); setPreviewSceneIdx(index); }}
                              className={`overflow-hidden rounded-lg border text-left text-xs ${previewSceneIdx === index ? 'ring-2 ring-cyan-500' : ''} ${cardSurface}`}>
                              {scene.storyImageUrl && <img src={scene.storyImageUrl} alt="" loading="lazy"
                                className="aspect-video w-full bg-black object-contain" />}
                              <span className="block p-2">{scene.sceneNumber}. {scene.title} · {scene.durationSec}s</span>
                            </button>
                          ))}
                        </div>
                        <div className="grid gap-3 md:grid-cols-2 text-xs" key={previewScene.id}>
                          <div>
                            <h4 className="mb-1 font-semibold">Dialogue · Scene {previewScene.sceneNumber}</h4>
                            {previewScene.dialogueAudioUrl ? <audio controls preload="none" className="w-full"
                              aria-label="Scene dialogue" src={previewScene.dialogueAudioUrl} />
                              : <p className="opacity-75">Dialogue audio has not been generated for this scene.</p>}
                            {previewScene.production && <label className="mt-2 block font-semibold">Upload recorded dialogue
                              <input type="file" accept=".wav,.mp3,.m4a,.ogg" disabled={Boolean(busyAction) || isPreviewPlaying}
                                className="mt-1 block w-full"
                                onChange={event => {
                                  const file = event.currentTarget.files?.[0];
                                  event.currentTarget.value = '';
                                  if (file) void handleSceneProductionAsset(activeProject.id, previewScene.sceneNumber, 'dialogue-audio', file);
                                }} />
                            </label>}
                            {previewScene.dialogueText && <p className="mt-1">{previewScene.dialogueText}</p>}
                          </div>
                          <div>
                            <h4 className="mb-1 font-semibold">Music &amp; sound effects</h4>
                            {previewScene.soundtrackUrl ? <audio controls preload="none" className="w-full"
                              aria-label="Scene music and sound effects" src={previewScene.soundtrackUrl} />
                              : <p className="opacity-75">Music and sound effects have not been generated for this scene.</p>}
                            {previewScene.production && <label className="mt-2 block font-semibold">Upload music or sound effects
                              <input type="file" accept=".wav,.mp3,.m4a,.ogg" disabled={Boolean(busyAction) || isPreviewPlaying}
                                className="mt-1 block w-full"
                                onChange={event => {
                                  const file = event.currentTarget.files?.[0];
                                  event.currentTarget.value = '';
                                  if (file) void handleSceneProductionAsset(activeProject.id, previewScene.sceneNumber, 'soundtrack', file);
                                }} />
                            </label>}
                            {previewScene.production?.audioDirection && <p className="mt-1">{previewScene.production.audioDirection}</p>}
                          </div>
                        </div>
                      </section>
                    )}

                    {/* All 6 Post-Preview Required Buttons */}
                    <div className={`p-4 rounded-xl border space-y-3 ${mutedSurface}`}>
                      <div className="text-xs font-bold">
                        Post-Preview Editing &amp; Verification Actions
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleAddToTimeline(activeProject, false)}
                          className="px-3.5 py-2 rounded-lg bg-neutral-950 text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Add to Editing Timeline</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAddToTimeline(activeProject, true)}
                          className={`px-3.5 py-2 rounded-lg border text-xs font-semibold ${cardSurface}`}
                        >
                          Edit Video
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('audio')}
                          className={`px-3.5 py-2 rounded-lg border text-xs font-semibold ${cardSurface}`}
                        >
                          Edit Audio
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('vfx')}
                          className={`px-3.5 py-2 rounded-lg border text-xs font-semibold ${cardSurface}`}
                        >
                          Edit VFX
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleRunStep(activeProject.id, 7, { sceneNumber: selectedSceneNumber })
                          }
                          className={`px-3.5 py-2 rounded-lg border text-xs font-semibold ${cardSurface}`}
                        >
                          Regenerate Scene
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void handleRunQualityCheck(activeProject.id);
                            setWorkspaceView('quality');
                          }}
                          className="px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                        >
                          Run Quality Check
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEPS 13 - 14: Timeline Sync + Edit and Fix Mistakes */}
                {(displayedStep === 13 || displayedStep === 14) && (
                  <div className="space-y-4">
                    <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${mutedSurface}`}>
                      <div className="space-y-1 text-xs">
                        <div className="font-bold">Step 13 · Editing Timeline Connection</div>
                        <div className="opacity-75">
                          {activeProject.timelineAdded
                            ? 'Scenes, voice tracks, and subtitles are synchronized in the Timeline Editor.'
                            : 'Push all cartoon scenes and dialogue audio into the multi-track Timeline Editor.'}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleAddToTimeline(activeProject, false)}
                          className="px-3.5 py-2 rounded-lg bg-neutral-950 text-white text-xs font-semibold"
                        >
                          {activeProject.timelineAdded ? 'Re-Sync Timeline' : 'Add to Editing Timeline'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAddToTimeline(activeProject, true)}
                          className={`px-3.5 py-2 rounded-lg border text-xs font-semibold ${cardSurface}`}
                        >
                          Open Video Editor
                        </button>
                      </div>
                    </div>

                    {/* Inline Manual Scene Editor */}
                    <div className={`p-4 rounded-xl border space-y-3 ${mutedSurface}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold">Step 14 · Edit Scenes &amp; Fix Mistakes</div>
                        <div className="flex items-center gap-2">
                          <select
                            value={editingSceneNum ?? selectedSceneNumber}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              setSelectedSceneNumber(num);
                              const sc = activeProject.scenes.find((s) => s.sceneNumber === num);
                              if (sc) {
                                setEditingSceneNum(num);
                                setSceneEditTitle(sc.title);
                                setSceneEditDesc(sc.description);
                                setSceneEditDialogue(sc.dialogueText);
                                setSceneEditVfx(sc.vfxPreset);
                                setSceneEditFraming(sc.framing);
                              }
                            }}
                            className={`rounded-lg px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                          >
                            {activeProject.scenes.map((sc) => (
                              <option key={sc.id} value={sc.sceneNumber}>
                                Scene {sc.sceneNumber}: {sc.title}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleRunQualityCheck(activeProject.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                          >
                            Run Quality Check
                          </button>
                        </div>
                      </div>

                      {editingSceneNum !== null && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2">
                          <div className="space-y-1">
                            <label className="font-medium opacity-75">Scene Title</label>
                            <input
                              type="text"
                              value={sceneEditTitle}
                              onChange={(e) => setSceneEditTitle(e.target.value)}
                              className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="font-medium opacity-75">Framing</label>
                            <select
                              value={sceneEditFraming}
                              onChange={(e) =>
                                setSceneEditFraming(e.target.value as CartoonSceneItem['framing'])
                              }
                              className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}
                            >
                              <option value="Wide Shot">Wide Shot</option>
                              <option value="Medium Shot">Medium Shot</option>
                              <option value="Close-up">Close-up</option>
                              <option value="Over-the-shoulder">Over-the-shoulder</option>
                              <option value="Establishing">Establishing</option>
                            </select>
                          </div>
                          <div className="md:col-span-2 space-y-1">
                            <label className="font-medium opacity-75">Dialogue &amp; Subtitles</label>
                            <input
                              type="text"
                              value={sceneEditDialogue}
                              onChange={(e) => setSceneEditDialogue(e.target.value)}
                              className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}
                            />
                          </div>
                          <div className="md:col-span-2 space-y-1">
                            <label className="font-medium opacity-75">Action Description</label>
                            <textarea
                              rows={2}
                              value={sceneEditDesc}
                              onChange={(e) => setSceneEditDesc(e.target.value)}
                              className={`w-full rounded-lg px-3 py-2 outline-none ${inputCls}`}
                            />
                          </div>
                          <div className="md:col-span-2 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleSaveSceneEdit(activeProject.id, editingSceneNum, false)
                              }
                              className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-slate-700 font-semibold"
                            >
                              Save Manual Edits
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleSaveSceneEdit(activeProject.id, editingSceneNum, true)
                              }
                              className="px-4 py-2 rounded-lg bg-neutral-950 text-white font-semibold"
                            >
                              Save &amp; Regenerate Scene
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Open Quality Issues inside Editing Step */}
                      {openIssues.length > 0 ? (
                        <div className="space-y-2 pt-2">
                          <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                            Errors Requiring Correction ({openIssues.length})
                          </div>
                          {openIssues.map((iss) => (
                            <div
                              key={iss.id}
                              className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-0.5">
                                <div className="font-semibold">Problem: {iss.problem}</div>
                                <div className="opacity-80">Suggested fix: {iss.suggestedFix}</div>
                              </div>
                              <div className="flex flex-wrap gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleResolveQualityIssue(activeProject.id, iss, 'auto_fix')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                                >
                                  Fix Automatically
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleResolveQualityIssue(activeProject.id, iss, 'retry')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 font-semibold"
                                >
                                  Retry
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenManualEdit(activeProject, iss)}
                                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-slate-700 font-medium"
                                >
                                  Edit Manually
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleResolveQualityIssue(activeProject.id, iss, 'ignore')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg opacity-70 hover:opacity-100"
                                >
                                  Ignore
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                            All quality checks passed. Ready to complete Editing &amp; unlock Final Approval.
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!(await handleRunStep(activeProject.id, 14))) return;
                              setActiveStepNumber(activeProject.previewGenerated ? 15 : 12);
                            }}
                            className={`px-5 py-2 rounded-xl text-xs font-semibold ${
                              isLight ? 'bg-neutral-950 text-white' : 'bg-emerald-500 text-slate-950'
                            }`}
                          >
                            Mark Editing Complete &amp; Proceed to Final Approval
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* STEPS 15 - 17: Final Approval -> Render Final MP4 -> Verify -> Download MP4 */}
                {displayedStep >= 15 && (
                  <div className="space-y-5">
                    {(!activeProject.previewGenerated ||
                      !activeProject.timelineAdded ||
                      !activeProject.editingCompleted ||
                      openIssues.some((q) => q.severity === 'error')) && (
                      <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs space-y-2">
                        <div className="font-bold flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                          <Lock className="w-4 h-4" />
                          <span>Final Approval &amp; MP4 Export Are Locked</span>
                        </div>
                        <p className="opacity-85">
                          Complete the remaining prerequisite to unlock Final Approval.
                        </p>
                        <button
                          type="button"
                          className="rounded-lg border border-current px-3 py-1.5 font-semibold"
                          onClick={() => setActiveStepNumber(
                            !activeProject.previewGenerated ? 12 : !activeProject.timelineAdded ? 13 : 14
                          )}
                        >
                          {!activeProject.previewGenerated
                            ? 'Go to Step 12 · Film Preview'
                            : !activeProject.timelineAdded
                            ? 'Go to Step 13 · Editing Timeline'
                            : 'Go to Step 14 · Quality Checks'}
                        </button>
                      </div>
                    )}

                    {/* 5-Stage Final Approval Checklist */}
                    <div className={`p-5 rounded-xl border space-y-4 ${mutedSurface}`}>
                      <h3 className="text-sm font-bold">
                        Final Approval &amp; Export Verification Sequence
                      </h3>

                      <div className="space-y-3 text-xs">
                        {/* 1. Watch Final Preview */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-slate-800">
                          <div>
                            <div className="font-semibold">1. Watch the final preview</div>
                            <div className="opacity-70">
                              Confirm pacing, dialogue sync, and transitions across all {activeProject.scenes.length} scenes.
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction === 'step-12' || activeProject.scenes.length === 0}
                            onClick={() => {
                              setWatchedAllScenesInSession(false);
                              setActiveStepNumber(12);
                              setPreviewSceneIdx(0);
                              if (!activeProject.previewGenerated) {
                                void handleRunStep(activeProject.id, 12);
                                return;
                              }
                              setIsPreviewPlaying(true);
                            }}
                            className={`px-3.5 py-1.5 rounded-lg border font-semibold shrink-0 ${cardSurface}`}
                          >
                            {watchedAllScenesInSession || activeProject.watchedFinalPreview
                              ? 'Preview Watched'
                              : 'Watch Final Preview'}
                          </button>
                        </div>

                        {/* 2. Confirm the Video */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-slate-800">
                          <div>
                            <div className="font-semibold">2. Confirm the video (Final Approval)</div>
                            <div className="opacity-70">
                              Explicit manual confirmation required before final MP4 render starts.
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={
                              activeProject.finalApprovalConfirmed ||
                              busyAction === 'approve' ||
                              !activeProject.editingCompleted
                            }
                            onClick={() => void handleApproveFinalVideo(activeProject)}
                            className={`px-4 py-2 rounded-lg font-semibold shrink-0 disabled:opacity-45 ${
                              activeProject.finalApprovalConfirmed
                                ? 'bg-emerald-600 text-white'
                                : 'bg-neutral-950 text-white hover:bg-black'
                            }`}
                          >
                            {activeProject.finalApprovalConfirmed
                              ? 'Confirmed & Approved'
                              : busyAction === 'approve'
                              ? 'Confirming...'
                              : 'Confirm Final Video'}
                          </button>
                        </div>

                        {/* 3 & 4. Render Final MP4 + Verify Exported File */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-slate-800">
                          <div>
                            <div className="font-semibold">
                              3 &amp; 4. Render final MP4 &amp; verify exported file
                            </div>
                            <div className="opacity-70">
                              {activeProject.renderJob.verified
                                ? `Verified MP4: ${activeProject.renderJob.fileName} (${Math.round(
                                    (activeProject.renderJob.fileSizeBytes || 0) / 1024
                                  )} KB · ${activeProject.renderJob.durationSec}s)`
                                : 'Encodes H.264/AAC MP4 on server and verifies streams before enabling download.'}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!activeProject.finalApprovalConfirmed || busyAction === 'render-mp4'}
                            onClick={() => void handleRenderFinalMp4(activeProject)}
                            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0 disabled:opacity-45"
                          >
                            {busyAction === 'render-mp4'
                              ? 'Rendering & Verifying MP4...'
                              : activeProject.renderJob.verified
                              ? 'Re-Render Final MP4'
                              : 'Render Final MP4'}
                          </button>
                        </div>

                        {busyAction === 'render-mp4' && (
                          <button type="button" className="rounded-lg border px-3 py-2"
                            onClick={async () => {
                              try {
                                const response = await projectFetch(`/api/cartoon-projects/${encodeURIComponent(activeProject.id)}/render/cancel`, { method: 'POST' });
                                if (!response.ok) throw new Error('No active render to cancel.');
                                showToast('info', 'Cancellation requested.');
                              } catch (error) {
                                showToast('error', error instanceof Error ? error.message : 'Could not cancel render.');
                              }
                            }}>Cancel Render</button>
                        )}

                        {/* 5. Download Final MP4 */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold">5. Download Final MP4</div>
                            <div className="opacity-70">
                              Available strictly after approval, render, and file verification pass.
                            </div>
                          </div>
                          {activeProject.renderJob.verified ? (
                            <div className="flex flex-wrap gap-2">
                            <button type="button"
                              onClick={() => void downloadFinalMp4(activeProject.id, activeProject.renderJob.fileName)}
                              disabled={busyAction === 'download-mp4'}
                              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{busyAction === 'download-mp4' ? 'Downloading…' : 'Download Final MP4'}</span>
                            </button>
                            <button type="button" disabled={Boolean(busyAction)}
                              className="rounded-lg border px-4 py-2 font-semibold"
                              onClick={() => void downloadFinalSrt(activeProject)}>Download SRT</button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 opacity-50 font-semibold">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Locked</span>
                            </span>
                          )}
                        </div>
                        {activeProject.renderJob.verified && (
                          <BloggerDraftPanel key={activeProject.id} filmTitle={activeProject.name} />
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: AI QUALITY CHECKER & AUTOMATIC ERROR FIXING */}
        {workspaceView === 'quality' && activeProject && (
          <div className="space-y-6">
            <div className={`rounded-2xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardSurface}`}>
              <div className="space-y-1">
                <div className="text-xs opacity-70">
                  {activeProject.name} · 9-Point Automated Film Integrity Check
                </div>
                <h2 className="text-lg font-bold">AI Quality Checker &amp; Mistake Fixer</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRunQualityCheck(activeProject.id)}
                  disabled={busyAction === 'quality-check'}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                    isLight ? 'bg-neutral-950 text-white' : 'bg-amber-500 text-slate-950'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {busyAction === 'quality-check' ? 'Inspecting Project...' : 'Run Full Quality Check'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceView('workflow')}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold ${cardSurface}`}
                >
                  Back to Workflow
                </button>
              </div>
            </div>

            {/* 9 Quality Rules Coverage Grid */}
            <div className={`rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
              <h3 className="text-xs font-bold uppercase tracking-wide opacity-70">
                9 Automated Inspection Checks
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {QUALITY_CHECK_RULES.map((rule) => (
                  <div key={rule} className={`p-3 rounded-xl border flex items-center gap-2 ${mutedSurface}`}>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{rule}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Open Problems Requiring Fix */}
            <div className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <span>Detected Problems ({openIssues.length})</span>
                </h3>
                {fixedVerifiedIssues.length > 0 && (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                    {fixedVerifiedIssues.length} fixed &amp; verified
                  </span>
                )}
              </div>

              {openIssues.length === 0 ? (
                <div className={`p-8 rounded-xl border text-center text-xs space-y-2 ${mutedSurface}`}>
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="font-semibold text-sm">All Quality Checks Passed</p>
                  <p className="opacity-70">
                    No open scene, audio, continuity, subtitle, sync, or render errors remain in this project.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {openIssues.map((iss) => (
                    <div
                      key={iss.id}
                      className={`p-4 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${mutedSurface}`}
                    >
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-sm text-rose-600 dark:text-rose-400">
                          Problem: {iss.problem}
                        </div>
                        <div className="opacity-85">
                          Suggested fix: {iss.suggestedFix}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                        <button
                          type="button"
                          disabled={busyAction === `issue-${iss.id}`}
                          onClick={() =>
                            void handleResolveQualityIssue(activeProject.id, iss, 'auto_fix')
                          }
                          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Fix Automatically</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === `issue-${iss.id}`}
                          onClick={() =>
                            void handleResolveQualityIssue(activeProject.id, iss, 'retry')
                          }
                          className={`px-3.5 py-2 rounded-lg border font-semibold ${cardSurface}`}
                        >
                          Retry
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenManualEdit(activeProject, iss)}
                          className={`px-3.5 py-2 rounded-lg border font-semibold ${cardSurface}`}
                        >
                          Edit Manually
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveQualityIssue(activeProject.id, iss, 'ignore')
                          }
                          className="px-3 py-2 rounded-lg opacity-70 hover:opacity-100 font-medium"
                        >
                          Ignore
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Verified Fixes Audit Section */}
              {fixedVerifiedIssues.length > 0 && (
                <div className="pt-4 border-t border-neutral-200 dark:border-slate-800 space-y-2">
                  <h4 className="text-xs font-bold opacity-70">Verified Fixes History</h4>
                  <div className="space-y-1.5">
                    {fixedVerifiedIssues.map((fixed) => (
                      <div
                        key={fixed.id}
                        className="text-xs flex items-center justify-between gap-2 py-1.5 px-3 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      >
                        <span>Verified Fixed: {fixed.problem}</span>
                        <span className="font-mono-cinema text-[11px]">
                          {fixed.verifiedAt ? new Date(fixed.verifiedAt).toLocaleTimeString() : 'Verified'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
