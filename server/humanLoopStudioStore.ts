import { randomUUID } from 'node:crypto';

export type HumanLoopStageId =
  | 'story_script'
  | 'image_assets'
  | 'audio_voice'
  | 'elements_vfx'
  | 'qa_export';

export type StageApprovalStatus = 'locked' | 'in_review' | 'approved';

export const HUMAN_LOOP_STAGE_ORDER: HumanLoopStageId[] = [
  'story_script',
  'image_assets',
  'audio_voice',
  'elements_vfx',
  'qa_export',
];

export interface HumanLoopCharacter {
  id: string;
  name: string;
  role: string;
  voiceProfile: 'child' | 'elder' | 'hero' | 'narrator';
  styleSheetPrompt: string;
  consistencySeed: number;
}

export interface HumanLoopShot {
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
  imagePrompt: string;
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

export interface QaCheckItem {
  key: 'story_image_match' | 'pause_and_av_sync' | 'kannada_subtitles' | 'license_safety';
  label: string;
  passed: boolean;
  detail: string;
}

export interface ExportPackageSpec {
  youtubeFull: {
    resolution: '1920x1080';
    aspectRatio: '16:9';
    format: 'MP4 (H.264 + LUFS Audio)';
    thumbnailSize: '1280x720';
    subtitleFormat: '.srt';
    title: string;
    tags: string[];
    srtContent: string;
  };
  youtubeShorts: {
    resolution: '1080x1920';
    aspectRatio: '9:16';
    format: 'MP4 (Burn-in Kannada Subtitles)';
    hashtags: string[];
  };
  ottWebsite: {
    hlsRenditions: ['480p', '720p', '1080p'];
    format: 'HLS (.m3u8)';
    posterRatio: '2:3';
    bannerRatio: '16:9';
    vttKannada: string;
    vttEnglish: string;
    metadataJson: string;
  };
}

export interface HumanLoopProject {
  id: string;
  ownerUserId: string;
  title: string;
  premise: string;
  createdAt: string;
  stageStatus: Record<HumanLoopStageId, StageApprovalStatus>;
  characters: HumanLoopCharacter[];
  shots: HumanLoopShot[];
  proxyPreviewReady: boolean;
  finalApproved: boolean;
  finalApprovedAt?: string;
}

const projects = new Map<string, HumanLoopProject>();

function buildInitialShots(premise: string, count = 6): HumanLoopShot[] {
  const safeCount = Math.max(6, Math.min(12, count));
  const shots: HumanLoopShot[] = [];
  for (let i = 1; i <= safeCount; i++) {
    shots.push({
      id: `shot-${i}`,
      shotNumber: i,
      title: `ದೃಶ್ಯ ${i}`,
      dialogueKn:
        i === 1
          ? `ಒಂದು ಸುಂದರ ಕಾಡಿನಲ್ಲಿ ${premise.slice(0, 40) || 'ಕಥೆ'} ಆರಂಭವಾಯಿತು.`
          : `ದೃಶ್ಯ ${i}: ಪಾತ್ರಗಳು ತಮ್ಮ ಪ್ರಯಾಣವನ್ನು ಮುಂದುವರಿಸುತ್ತವೆ.`,
      subtitleEn:
        i === 1
          ? `In a vibrant forest, the journey of ${premise.slice(0, 40) || 'our story'} begins.`
          : `Scene ${i}: The characters continue their adventure.`,
      emotion: i === 1 ? 'curious' : i === safeCount ? 'happy' : 'adventure',
      background: i % 2 === 0 ? 'Moonlit Forest Clearing' : 'Sunlit Karnataka Village',
      lighting: i % 2 === 0 ? 'night' : 'day',
      cameraAngle: i === 1 ? 'Wide Shot' : i % 3 === 0 ? 'Close-up' : 'Medium Shot',
      requiredProps: i % 2 === 0 ? ['Lantern', 'Ancient Book'] : ['Magic Staff', 'Tree'],
      propsVerified: true,
      imagePrompt: `Kannada cartoon film shot ${i}, ${premise.slice(0, 60)}`,
      imageUrl:
        i % 2 === 0
          ? '/assets/images/cartoon_forest_bg_1794980040735.jpg'
          : '/assets/images/cartoon_adventure_thumb_1794924309261.jpg',
      imageReady: true,
      voiceProfile: i === 1 ? 'narrator' : i % 2 === 0 ? 'child' : 'hero',
      bgmMood: i % 2 === 0 ? 'Mystery Gentle Strings' : 'Cheerful Folk Flute',
      sfxCue: i % 2 === 0 ? 'Forest Crickets' : 'Footsteps on Grass',
      sfxTimestampSec: 1.5,
      pauseAfterSec: 0.5,
      royaltyFreeVerified: true,
      vfxEffect: i % 2 === 0 ? 'magic_sparkles' : 'none',
      motionReady: true,
      durationSec: 4,
    });
  }
  return shots;
}

export function createHumanLoopProject(input: {
  ownerUserId: string;
  title: string;
  premise: string;
  shotCount?: number;
}): HumanLoopProject {
  const id = randomUUID();
  const project: HumanLoopProject = {
    id,
    ownerUserId: input.ownerUserId,
    title: input.title.trim(),
    premise: input.premise.trim(),
    createdAt: new Date().toISOString(),
    stageStatus: {
      story_script: 'in_review',
      image_assets: 'locked',
      audio_voice: 'locked',
      elements_vfx: 'locked',
      qa_export: 'locked',
    },
    characters: [
      {
        id: 'char-hero',
        name: 'ಆರವ್ (Aarav)',
        role: 'Protagonist',
        voiceProfile: 'hero',
        styleSheetPrompt: '2D Pixar-inspired Kannada cartoon hero, warm palette, consistent outfit',
        consistencySeed: 40219,
      },
      {
        id: 'char-narrator',
        name: 'ಕಥೆಗಾರ (Narrator)',
        role: 'Storyteller',
        voiceProfile: 'narrator',
        styleSheetPrompt: 'Warm elder storyteller style reference',
        consistencySeed: 88310,
      },
    ],
    shots: buildInitialShots(input.premise, input.shotCount ?? 6),
    proxyPreviewReady: false,
    finalApproved: false,
  };
  projects.set(id, project);
  return project;
}

export function listHumanLoopProjects(ownerUserId: string, isAdmin: boolean): HumanLoopProject[] {
  return Array.from(projects.values()).filter((p) => isAdmin || p.ownerUserId === ownerUserId);
}

export function getHumanLoopProject(id: string): HumanLoopProject | null {
  return projects.get(id) || null;
}

export function updateHumanLoopShot(
  project: HumanLoopProject,
  shotId: string,
  patch: Partial<HumanLoopShot>,
): HumanLoopShot | null {
  const shot = project.shots.find((s) => s.id === shotId);
  if (!shot) return null;
  if (typeof patch.dialogueKn === 'string') shot.dialogueKn = patch.dialogueKn.trim();
  if (typeof patch.subtitleEn === 'string') shot.subtitleEn = patch.subtitleEn.trim();
  if (patch.emotion) shot.emotion = patch.emotion;
  if (typeof patch.background === 'string') shot.background = patch.background.trim();
  if (patch.lighting) shot.lighting = patch.lighting;
  if (patch.cameraAngle) shot.cameraAngle = patch.cameraAngle;
  if (Array.isArray(patch.requiredProps)) shot.requiredProps = patch.requiredProps.map((p) => String(p).trim()).filter(Boolean);
  if (typeof patch.propsVerified === 'boolean') shot.propsVerified = patch.propsVerified;
  if (typeof patch.imageReady === 'boolean') shot.imageReady = patch.imageReady;
  if (patch.voiceProfile) shot.voiceProfile = patch.voiceProfile;
  if (typeof patch.bgmMood === 'string') shot.bgmMood = patch.bgmMood.trim();
  if (typeof patch.sfxCue === 'string') shot.sfxCue = patch.sfxCue.trim();
  if (typeof patch.sfxTimestampSec === 'number' && Number.isFinite(patch.sfxTimestampSec)) {
    shot.sfxTimestampSec = Math.max(0, patch.sfxTimestampSec);
  }
  if (typeof patch.pauseAfterSec === 'number' && Number.isFinite(patch.pauseAfterSec)) {
    shot.pauseAfterSec = Math.max(0, patch.pauseAfterSec);
  }
  if (typeof patch.royaltyFreeVerified === 'boolean') shot.royaltyFreeVerified = patch.royaltyFreeVerified;
  if (patch.vfxEffect) shot.vfxEffect = patch.vfxEffect;
  if (typeof patch.motionReady === 'boolean') shot.motionReady = patch.motionReady;
  project.finalApproved = false;
  return shot;
}

export function regenerateHumanLoopShotImage(project: HumanLoopProject, shotId: string): HumanLoopShot | null {
  const shot = project.shots.find((s) => s.id === shotId);
  if (!shot) return null;
  const variants = [
    '/assets/images/cartoon_forest_bg_1794980040735.jpg',
    '/assets/images/cartoon_adventure_thumb_1794924309261.jpg',
    '/assets/images/cartoon_character_hero_1794924310265.jpg',
    
'/assets/images/cartoon_short_city_1794924309971.jpg',

  ];
  const nextIndex = (variants.indexOf(shot.imageUrl) + 1) % variants.length;
  shot.imageUrl = variants[nextIndex];
  shot.imageReady = true;
  project.finalApproved = false;
  return shot;
}

export function approveHumanLoopStage(
  project: HumanLoopProject,
  stage: HumanLoopStageId,
): { ok: true; project: HumanLoopProject } | { ok: false; error: string } {
  const idx = HUMAN_LOOP_STAGE_ORDER.indexOf(stage);
  if (idx === -1) return { ok: false, error: 'Unknown workflow stage.' };
  if (project.stageStatus[stage] === 'locked') {
    return { ok: false, error: `Stage ${stage} is locked until the previous stage is approved.` };
  }
  if (stage === 'qa_export') {
    const qa = evaluateHumanLoopQa(project);
    const failed = qa.checks.filter((c) => !c.passed);
    if (failed.length > 0) {
      return { ok: false, error: `Pre-Render QA failed: ${failed.map((f) => f.label).join(', ')}` };
    }
    if (!project.proxyPreviewReady) {
      return { ok: false, error: 'Generate and review the 480p proxy preview before final approval.' };
    }
    project.finalApproved = true;
    project.finalApprovedAt = new Date().toISOString();
  }
  project.stageStatus[stage] = 'approved';
  const nextStage = HUMAN_LOOP_STAGE_ORDER[idx + 1];
  if (nextStage && project.stageStatus[nextStage] === 'locked') {
    project.stageStatus[nextStage] = 'in_review';
  }
  return { ok: true, project };
}

export function evaluateHumanLoopQa(project: HumanLoopProject): {
  readyForFinalApproval: boolean;
  checks: QaCheckItem[];
} {
  const allImagesReady = project.shots.every((s) => s.imageReady && Boolean(s.imageUrl));
  const allPropsOk = project.shots.every((s) => s.propsVerified);
  const pauseAndSyncOk = project.shots.every((s) => s.pauseAfterSec >= 0.4 && s.durationSec >= 2 && s.motionReady);
  const kannadaSubtitlesOk = project.shots.every(
    (s) => /[\u0c80-\u0cff]/.test(s.dialogueKn) && s.dialogueKn.length > 0,
  );
  const licenseSafe = project.shots.every((s) => s.royaltyFreeVerified);

  const checks: QaCheckItem[] = [
    {
      key: 'story_image_match',
      label: 'Story-Image & Props Verification',
      passed: allImagesReady && allPropsOk,
      detail: allImagesReady && allPropsOk ? 'All shots have verified scenes & props.' : 'Verify missing shot images or props checklist.',
    },
    {
      key: 'pause_and_av_sync',
      label: 'Lip-Sync & >= 0.4s Dialogue Pause',
      passed: pauseAndSyncOk,
      detail: pauseAndSyncOk ? 'All dialogue gaps >= 0.4s and motion clips ready.' : 'Ensure pauseAfterSec >= 0.4s and motionReady on every shot.',
    },
    {
      key: 'kannada_subtitles',
      label: 'Kannada Subtitles (Noto Sans Kannada)',
      passed: kannadaSubtitlesOk,
      detail: kannadaSubtitlesOk ? 'Kannada Unicode dialogue verified on all shots.' : 'Each shot requires valid Kannada dialogue text.',
    },
    {
      key: 'license_safety',
      label: 'Royalty-Free BGM & SFX License',
      passed: licenseSafe,
      detail: licenseSafe ? 'All audio tracks marked Royalty-Free safe.' : 'Confirm royalty-free license on every shot audio.',
    },
  ];

  return {
    readyForFinalApproval: checks.every((c) => c.passed),
    checks,
  };
}

function formatSrtTime(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = Math.floor(totalSec % 60);
  const ms = Math.floor((totalSec - Math.floor(totalSec)) * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

function formatVttTime(totalSec: number): string {
  return formatSrtTime(totalSec).replace(',', '.');
}

export function buildExportPackageSpec(project: HumanLoopProject): ExportPackageSpec {
  let cursor = 0;
  const srtLines: string[] = [];
  const vttKnLines: string[] = ['WEBVTT', ''];
  const vttEnLines: string[] = ['WEBVTT', ''];

  project.shots.forEach((shot, index) => {
    const start = cursor;
    const end = cursor + shot.durationSec;
    cursor = end + shot.pauseAfterSec;

    srtLines.push(`${index + 1}`, `${formatSrtTime(start)} --> ${formatSrtTime(end)}`, shot.dialogueKn, '');
    vttKnLines.push(`${formatVttTime(start)} --> ${formatVttTime(end)}`, shot.dialogueKn, '');
    vttEnLines.push(`${formatVttTime(start)} --> ${formatVttTime(end)}`, shot.subtitleEn, '');
  });

  return {
    youtubeFull: {
      resolution: '1920x1080',
      aspectRatio: '16:9',
      format: 'MP4 (H.264 + LUFS Audio)',
      thumbnailSize: '1280x720',
      subtitleFormat: '.srt',
      title: `${project.title} | ಕನ್ನಡ ಕಾರ್ಟೂನ್ | ZKMAP Studio`,
      tags: ['Kannada Cartoon', 'Kids Animation', 'ZKMAP Studio', 'AI Cartoon'],
      srtContent: srtLines.join('\n'),
    },
    youtubeShorts: {
      resolution: '1080x1920',
      aspectRatio: '9:16',
      format: 'MP4 (Burn-in Kannada Subtitles)',
      hashtags: ['#KannadaCartoons', '#Shorts', '#KidsStories', '#ZKMAPStudio'],
    },
    ottWebsite: {
      hlsRenditions: ['480p', '720p', '1080p'],
      format: 'HLS (.m3u8)',
      posterRatio: '2:3',
      bannerRatio: '16:9',
      vttKannada: vttKnLines.join('\n'),
      vttEnglish: vttEnLines.join('\n'),
      metadataJson: JSON.stringify(
        {
          id: project.id,
          title: project.title,
          premise: project.premise,
          language: 'Kannada',
          shotsCount: project.shots.length,
          approvedAt: project.finalApprovedAt || null,
        },
        null,
        2,
      ),
    },
  };
}
