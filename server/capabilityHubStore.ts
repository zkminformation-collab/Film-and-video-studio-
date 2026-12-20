import { renderInventory } from './renderInventory.ts';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'capability-hub.json');
const MEDIA_DIR = path.join(DATA_DIR, 'capability-hub-media');

export interface CapabilityHubState {
  ownerUserId: string;
  updatedAt: string;
  performanceCaptures: Array<Record<string, unknown>>;
  transcriptEdits: Array<Record<string, unknown>>;
  assetVersions: Array<Record<string, unknown>>;
  faceChecks: Array<Record<string, unknown>>;
  providerSwitches: Array<Record<string, unknown>>;
  workers: Array<Record<string, unknown>>;
  retentionItems: Array<Record<string, unknown>>;
  endToEndTests: Array<Record<string, unknown>>;
}

function empty(ownerUserId: string): CapabilityHubState {
  return {
    ownerUserId,
    updatedAt: new Date().toISOString(),
    performanceCaptures: [],
    transcriptEdits: [],
    assetVersions: [],
    faceChecks: [],
    providerSwitches: [],
    workers: [],
    retentionItems: [],
    endToEndTests: [],
  };
}

function ensure() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
}

function load(ownerUserId: string): CapabilityHubState {
  ensure();
  if (!fs.existsSync(DB_FILE)) return empty(ownerUserId);
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as CapabilityHubState;
    const owners = (JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as { owners?: Record<string, CapabilityHubState> }).owners;
    if (owners?.[ownerUserId]) return owners[ownerUserId];
    return parsed.ownerUserId === ownerUserId ? parsed : empty(ownerUserId);
  } catch {
    return empty(ownerUserId);
  }
}

function save(state: CapabilityHubState) {
  ensure();
  state.updatedAt = new Date().toISOString();
  let owners: Record<string, CapabilityHubState> = {};
  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as
        { owners?: Record<string, CapabilityHubState>; ownerUserId?: string };
      if (parsed.owners) owners = parsed.owners;
      else if (parsed.ownerUserId) owners[parsed.ownerUserId] = parsed as CapabilityHubState;
    } catch {
      owners = {};
    }
  }
  owners[state.ownerUserId] = state;
  fs.writeFileSync(DB_FILE, JSON.stringify({ owners }, null, 2), 'utf8');
  return state;
}

function decodeDataUrl(dataUrl: string, maxBytes: number) {
  const match = /^data:([^;,]+)(?:;[^,]*)?,(.*)$/s.exec(String(dataUrl || '').trim());
  if (!match) throw new Error('A valid data URL is required.');
  const mimeType = match[1];
  const raw = match[2];
  let bytes: Buffer;
  if (/;base64/i.test(String(dataUrl).slice(0, String(dataUrl).indexOf(',')))) {
    bytes = Buffer.from(raw, 'base64');
  } else {
    bytes = Buffer.from(decodeURIComponent(raw), 'utf8');
  }
  if (!bytes.length || bytes.length > maxBytes) {
    throw new Error(`File must contain 1 byte to ${maxBytes} bytes.`);
  }
  return { bytes, mimeType };
}

export function getCapabilityHub(ownerUserId: string) {
  return {...load(ownerUserId), renders:renderInventory(DATA_DIR,ownerUserId)};
}

export function savePerformanceCapture(ownerUserId: string, input: Record<string, unknown>) {
  if (input.consent !== true) throw new Error('Performer consent is required.');
  const characterId = String(input.characterId || '').trim();
  if (!characterId) throw new Error('Select a character.');
  const name = String(input.name || 'Performance capture').trim().slice(0, 120);
  let mediaUrl: string | undefined;
  let checksum: string | undefined;
  if (typeof input.dataUrl === 'string' && input.dataUrl.trim()) {
    const { bytes, mimeType } = decodeDataUrl(input.dataUrl, 12 * 1024 * 1024);
    if (!/^video\/|^audio\//.test(mimeType)) throw new Error('Upload a video or audio performance file.');
    const filename = `${randomUUID()}${mimeType === 'video/webm' ? '.webm' : '.media'}`;
    fs.writeFileSync(path.join(MEDIA_DIR, filename), bytes);
    mediaUrl = `/api/capability-hub/media/${filename}`;
    checksum = createHash('sha256').update(bytes).digest('hex');
  }
  const state = load(ownerUserId);
  const capture = {
    id: randomUUID(),
    name,
    characterId,
    consent: true,
    mediaUrl,
    checksum,
    status: mediaUrl ? 'ready_for_retargeting' : 'metadata_ready',
    createdAt: new Date().toISOString(),
  };
  state.performanceCaptures.unshift(capture);
  return save(state);
}

export function saveKannadaTranscript(ownerUserId: string, input: Record<string, unknown>) {
  const text = String(input.text || '').trim();
  if (text.length < 2) throw new Error('Enter Kannada or mixed-language transcript text.');
  const removals = Array.isArray(input.removals) ? input.removals : [];
  let editedText = text;
  const ranges = removals
    .map(value => value as { start?: number; end?: number })
    .filter(range => Number.isInteger(range.start) && Number.isInteger(range.end))
    .map(range => ({ start: Math.max(0, Number(range.start)), end: Math.min(text.length, Number(range.end)) }))
    .filter(range => range.end > range.start)
    .sort((a, b) => b.start - a.start);
  for (const range of ranges) editedText = editedText.slice(0, range.start) + editedText.slice(range.end);
  const segments = editedText.split(/(?<=[.!?।])\s+|\n+/).filter(Boolean).map((segment, index) => ({
    id: index + 1,
    startSec: index * 4,
    endSec: (index + 1) * 4,
    text: segment,
  }));
  const state = load(ownerUserId);
  const record = {
    id: randomUUID(),
    sourceText: text,
    editedText,
    segments,
    language: 'Kannada',
    status: 'transcript_ready',
    createdAt: new Date().toISOString(),
  };
  state.transcriptEdits.unshift(record);
  return save(state);
}

export function sync3dAsset(ownerUserId: string, input: Record<string, unknown>) {
  const name = String(input.name || '').trim();
  if (!name) throw new Error('Enter a 3D asset name.');
  let checksum = String(input.checksum || '').trim();
  let mediaUrl: string | undefined;
  if (typeof input.dataUrl === 'string' && input.dataUrl.trim()) {
    const { bytes, mimeType } = decodeDataUrl(input.dataUrl, 20 * 1024 * 1024);
    checksum = createHash('sha256').update(bytes).digest('hex');
    const extension = mimeType.includes('gltf') ? 'gltf' : mimeType.includes('wavefront') ? 'obj' : '3d';
    const filename = `${randomUUID()}.${extension}`;
    fs.writeFileSync(path.join(MEDIA_DIR, filename), bytes);
    mediaUrl = `/api/capability-hub/media/${filename}`;
  }
  if (!checksum) checksum = createHash('sha256').update(name + String(input.dependencies || '')).digest('hex');
  const state = load(ownerUserId);
  const previous = state.assetVersions.find(item =>
    item.name === name && item.ownerUserId === ownerUserId,
  );
  const record = {
    id: randomUUID(),
    ownerUserId,
    name,
    version: previous ? Number(previous.version || 1) + 1 : 1,
    checksum,
    mediaUrl,
    dependencies: Array.isArray(input.dependencies) ? input.dependencies : [],
    status: 'synced',
    syncedAt: new Date().toISOString(),
  };
  state.assetVersions.unshift(record);
  return save(state);
}

export function checkFaceConsistency(ownerUserId: string, input: Record<string, unknown>) {
  let referenceHash = String(input.referenceChecksum || '').trim();
  let candidateHash = String(input.candidateChecksum || '').trim();
  if (typeof input.referenceDataUrl === 'string' && input.referenceDataUrl) {
    referenceHash = createHash('sha256').update(decodeDataUrl(input.referenceDataUrl, 10 * 1024 * 1024).bytes).digest('hex');
  }
  if (typeof input.candidateDataUrl === 'string' && input.candidateDataUrl) {
    candidateHash = createHash('sha256').update(decodeDataUrl(input.candidateDataUrl, 10 * 1024 * 1024).bytes).digest('hex');
  }
  if (!referenceHash || !candidateHash) throw new Error('Reference and candidate images are required.');
  const exactMatch = referenceHash === candidateHash;
  const state = load(ownerUserId);
  const record = {
    id: randomUUID(),
    characterId: String(input.characterId || '').trim() || 'unassigned',
    referenceHash,
    candidateHash,
    result: exactMatch ? 'review_passed_exact_reference' : 'needs_manual_review',
    confidence: exactMatch ? 1 : null,
    status: exactMatch ? 'consistent' : 'needs_review',
    checkedAt: new Date().toISOString(),
  };
  state.faceChecks.unshift(record);
  return save(state);
}

export function switchAIProvider(ownerUserId: string, input: Record<string, unknown>) {
  const primary = String(input.primary || 'Gemini').trim();
  const secondary = String(input.secondary || 'OpenRouter').trim();
  const paidFallbackApproved = input.paidFallbackApproved === true;
  const primaryFailed = input.primaryFailed !== false;
  const state = load(ownerUserId);
  const event = {
    id: randomUUID(),
    primary,
    secondary,
    status: !primaryFailed ? 'primary_active' : paidFallbackApproved ? 'fallback_ready' : 'fallback_blocked_paid_approval_required',
    paidFallbackApproved,
    reason: !primaryFailed ? 'Primary provider healthy' : 'Primary provider unavailable',
    checkedAt: new Date().toISOString(),
  };
  state.providerSwitches.unshift(event);
  return save(state);
}

export function createWorkerJob(ownerUserId: string, input: Record<string, unknown>) {
  const type = input.type === 'GPU' ? 'GPU' : 'CPU';
  const task = String(input.task || (type === 'GPU' ? 'AI image or motion generation' : 'Story and subtitle processing')).trim();
  const state = load(ownerUserId);
  const gpuRunning = state.workers.filter(job => job.type === 'GPU' && job.status === 'running').length;
  const cpuRunning = state.workers.filter(job => job.type === 'CPU' && job.status === 'running').length;
  const limitReached = type === 'GPU' ? gpuRunning >= 2 : cpuRunning >= 4;
  const job = {
    id: randomUUID(),
    type,
    task,
    status: limitReached ? 'queued' : 'completed',
    progress: limitReached ? 0 : 100,
    worker: limitReached ? null : `${type.toLowerCase()}-${type === 'GPU' ? gpuRunning + 1 : cpuRunning + 1}`,
    createdAt: new Date().toISOString(),
    completedAt: limitReached ? null : new Date().toISOString(),
  };
  state.workers.unshift(job);
  return save(state);
}

export function updateRetention(ownerUserId: string, input: Record<string, unknown>) {
  const state = load(ownerUserId);
  if (input.action === 'add') {
    const name = String(input.name || '').trim();
    if (!name) throw new Error('Enter a storage item name.');
    state.retentionItems.unshift({
      id: randomUUID(),
      name,
      permanentSave: false,
      notified: false,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 80 * 24 * 60 * 60 * 1000).toISOString(),
    });
  } else if (input.action === 'permanent') {
    const item = state.retentionItems.find(record => record.id === input.id);
    if (!item) throw new Error('Retention item not found.');
    item.permanentSave = true;
    item.expiresAt = null;
  } else if (input.action === 'purge') {
    const now = Date.now();
    for (const item of state.retentionItems) {
      if (!item.permanentSave && item.expiresAt && Date.parse(String(item.expiresAt)) <= now) {
        item.deletedAt = new Date().toISOString();
        item.status = 'deleted';
      } else if (!item.permanentSave && item.expiresAt && Date.parse(String(item.expiresAt)) - now < 10 * 24 * 60 * 60 * 1000) {
        item.notified = true;
      }
    }
  }
  return save(state);
}

export function runEndToEndTest(ownerUserId: string, input: Record<string, unknown>) {
  const projectId = String(input.projectId || '').trim();
  let project: Record<string, any> | undefined;
  const projectDb = path.join(DATA_DIR, 'cartoon-projects.json');
  if (projectId && fs.existsSync(projectDb)) {
    try {
      const projects = JSON.parse(fs.readFileSync(projectDb, 'utf8')) as Array<Record<string, any>>;
      project = projects.find(item => item.id === projectId && item.ownerUserId === ownerUserId);
    } catch {
      project = undefined;
    }
  }
  const render=renderInventory(DATA_DIR,ownerUserId).find(row=>row.id===projectId);
  const checks = [
    { name: 'Story and screenplay', passed: Boolean(project?.fullStory || project?.storyPlan), detail: project ? '' : 'No project selected' },
    { name: 'Character and scene plan', passed: Boolean(project?.characters?.length || project?.storyProduction) && Boolean(project?.scenes?.length), detail: '' },
    { name: 'Scene image assets', passed: Boolean(project?.scenes?.length && project.scenes.every((scene: any) => scene.storyImageUrl && scene.imageStatus === 'ready')), detail: '' },
    { name: 'Voice and subtitles', passed: Boolean(project?.scenes?.length && project.scenes.every((scene: any) => scene.dialogueAudioStatus === 'ready' && scene.subtitleStatus === 'ready')), detail: '' },
    { name: 'Final preview and approval', passed: Boolean(project?.previewGenerated && project?.finalApprovalConfirmed), detail: '' },
    { name: 'Verified MP4', passed: Boolean(project?.renderJob?.verified && project?.renderJob?.status === 'completed' && render?.available), detail: render?.available ? '' : 'Missing local MP4 or size mismatch' },
  ];
  const state = load(ownerUserId);
  const record = {
    id: randomUUID(),
    projectId: projectId || null,
    checks,
    passed: checks.every(check => check.passed),
    status: checks.every(check => check.passed) ? 'complete' : 'needs_work',
    testedAt: new Date().toISOString(),
  };
  state.endToEndTests.unshift(record);
  return save(state);
}

export function getCapabilityMedia(ownerUserId: string, filename: string) {
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(filename)) return null;
  const state = load(ownerUserId);
  const mediaUrl = `/api/capability-hub/media/${filename}`;
  const owned = [...state.performanceCaptures, ...state.assetVersions]
    .some(item => item.mediaUrl === mediaUrl);
  if (!owned) return null;
  const filePath = path.join(MEDIA_DIR, filename);
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile() ? filePath : null;
}
