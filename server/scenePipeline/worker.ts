import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { initSceneDb } from './db.ts';
import { sceneWorkerConfig } from './workerRoles.ts';
import { sceneR2 } from './r2.ts';
import { downloadPrediction, videoPrediction } from './videoProvider.ts';

const exec = promisify(execFile);
const worker = sceneWorkerConfig(process.env.SCENE_WORKER_ROLE);
const freeOnly = process.env.SCENE_FREE_ONLY === '1';
const db = await initSceneDb();
type Job = { id: string; scene_id: string; lease: string; stage: number; attempts: number; prediction_id: string | null;
  data: {motionStarted?: number}; description: string; dialogue: string; image: Buffer; mime: string };
const objectKey = (job: Job, file: string) => 'scene-pipeline/' + job.id + '/' + file;

async function azureVoice(text: string, key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION) {
  if (!key || !region) throw new Error('AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are required.');
  if (!/^[a-z0-9]+$/.test(region)) throw new Error('AZURE_SPEECH_REGION is invalid.');
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const response = await fetch('https://' + region + '.tts.speech.microsoft.com/cognitiveservices/v1', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
    headers: {'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm'},
    body: '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="kn-IN">' +
      '<voice name="kn-IN-SapnaNeural">' + escaped + '</voice></speak>',
  });
  if (!response.ok) throw new Error('Azure Speech HTTP ' + response.status);
  const audio = Buffer.from(await response.arrayBuffer());
  if (audio.length <= 44 || audio.toString('ascii', 0, 4) !== 'RIFF') throw new Error('Azure returned invalid audio.');
  return audio;
}

async function sceneVoice(dialogue: string) {
  const provider = process.env.SCENE_AUDIO_PROVIDER ?? 'azure';
  if (freeOnly) {
    const key = process.env.AZURE_SPEECH_FREE_KEY;
    const region = process.env.AZURE_SPEECH_FREE_REGION;
    if (provider !== 'local' && key && region) {
      try { return await azureVoice(dialogue, key, region); }
      catch (error) {
        if (!(error instanceof Error) || !/^Azure Speech HTTP (402|429)$/.test(error.message)) throw error;
      }
    }
  } else {
    if (provider === 'azure') return azureVoice(dialogue);
    if (provider !== 'local') throw new Error('SCENE_AUDIO_PROVIDER is invalid.');
  }
  // Reuse the checked-in offline Kannada synthesizer, with no API billing.
  const {stdout: audio} = await exec(process.execPath, [
    fileURLToPath(new URL('../../scripts/kannada-voice.mjs', import.meta.url)),
    'kn', '175', dialogue,
  ], {encoding: 'buffer', timeout: 20000, maxBuffer: 2 * 1024 * 1024});
  if (audio.length <= 44 || audio.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error('SCENE_AUDIO_PROVIDER returned invalid audio.');
  }
  return audio;
}

async function advance(job: Job) {
  if (job.stage === 0) return true; // User-authored scene was validated on save.
  const r2 = sceneR2();
  const put = (file: string, data: Buffer, mime: string) => r2.put(objectKey(job, file), data, mime);
  if (job.stage === 1) {
    await put('reference', job.image, job.mime);
  } else if (job.stage === 2) {
    await put('voice.wav', await sceneVoice(job.dialogue), 'audio/wav');
  } else if (job.stage === 3) {
    if (job.data.motionStarted && Date.now()-job.data.motionStarted > 15*60_000) throw new Error('Replicate prediction timed out. Check its status before regenerating.');
    if (job.prediction_id === 'submitting') throw new Error('Video submission outcome is unknown. Check Replicate before regenerating.');
    if (!job.prediction_id && !process.env.REPLICATE_API_TOKEN) throw new Error('REPLICATE_API_TOKEN is missing.');
    const image = job.prediction_id ? '' : await r2.sign(objectKey(job, 'reference'));
    if (!job.prediction_id) {
      await db.query("UPDATE studio_scene.jobs SET prediction_id='submitting', data=jsonb_set(data, '{motionStarted}', to_jsonb($3::bigint)) WHERE id=$1 AND lease=$2", [job.id,job.lease,Date.now()]);
    }
    const prediction = await videoPrediction(job.prediction_id, image, job.description);
    await db.query('UPDATE studio_scene.jobs SET prediction_id=$3 WHERE id=$1 AND lease=$2', [job.id,job.lease,prediction.id]);
    if (['starting','processing','queued'].includes(prediction.status)) return false;
    if (prediction.status !== 'succeeded') throw new Error('Replicate prediction ' + (prediction.status === 'canceled' ? 'canceled.' : 'failed.'));
    await put('motion.mp4', await downloadPrediction(prediction.output), 'video/mp4');
  } else if (job.stage === 5) {
    const dir = await mkdtemp(join(tmpdir(), 'zkmap-scene-'));
    try {
      const [clip, voice] = await Promise.all([r2.get(objectKey(job, 'motion.mp4')), r2.get(objectKey(job, 'voice.wav'))]);
      const input = join(dir,'motion.mp4'), audio = join(dir,'voice.wav'), output = join(dir,'scene.mp4');
      await Promise.all([writeFile(input,clip), writeFile(audio,voice)]);
      const probe = async (file: string) => JSON.parse((await exec('ffprobe', ['-v','error','-show_entries',
        'format=duration:stream=codec_name,sample_rate,codec_type','-of','json',file], {timeout: 10000})).stdout);
      const voiceLength = Number((await probe(audio)).format?.duration);
      if (!Number.isFinite(voiceLength) || voiceLength < 0.15 || voiceLength > 5) {
        throw new Error('Kannada dialogue must fit five seconds. Save a new project with shorter dialogue.');
      }
      const source = await probe(input);
      if (!source.streams?.some((stream: {codec_type: string}) => stream.codec_type === 'video') ||
          Number(source.format?.duration) < 4.8) throw new Error('Provider returned an incomplete motion clip.');
      await exec('ffmpeg', ['-v','error','-nostdin','-i',input,'-i',audio,'-map','0:v:0','-map','1:a:0',
        '-vf','fps=24,tpad=stop_mode=clone:stop_duration=0.25,format=yuv420p',
        '-af','apad','-t','5','-c:v','libx264','-threads','2','-preset','veryfast',
        '-c:a','aac','-ar','48000','-movflags','+faststart',output], {timeout: 45000});
      const result = await probe(output);
      if (Math.abs(Number(result.format?.duration) - 5) > 0.1 ||
          !result.streams?.some((s: {codec_name: string}) => s.codec_name === 'h264') ||
          !result.streams?.some((s: {codec_name: string; sample_rate: string}) => s.codec_name === 'aac' && s.sample_rate === '48000')) {
        throw new Error('Rendered MP4 did not pass stream verification.');
      }
      const srt = '1\n00:00:00,000 --> 00:00:0' + Math.min(4, Math.floor(voiceLength)) + ',' +
        (voiceLength >= 5 ? '999' : String(Math.floor(voiceLength % 1 * 1000)).padStart(3,'0')) + '\n' + job.dialogue + '\n';
      await Promise.all([put('scene.mp4', await readFile(output), 'video/mp4'), put('scene.srt', Buffer.from(srt), 'application/x-subrip')]);
    } finally {
      await rm(dir, {recursive: true, force: true});
    }
  } else if (job.stage === 6) {
    const response = await fetch(await r2.sign(objectKey(job,'scene.mp4')), {
      headers: {Range: 'bytes=0-31'}, signal: AbortSignal.timeout(15000), redirect: 'error',
    });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (response.status !== 206 || bytes.toString('ascii',4,8) !== 'ftyp') throw new Error('Private preview byte-range check failed.');
  }
  return true;
}

let heartbeatAt = 0;
for (;;) {
  if (Date.now()-heartbeatAt > 15000) {
    await db.query("INSERT INTO studio_scene.worker_status VALUES ($1,now()) ON CONFLICT (id) DO UPDATE SET seen_at=now()", [worker.id]);
    heartbeatAt = Date.now();
  }
  const lease = randomUUID();
  await db.query(`WITH expired AS (
    UPDATE studio_scene.jobs SET state='Failed', lease=NULL, lease_until=NULL
    WHERE state='Running' AND lease_until < now() AND attempts >= 3
      AND stage=ANY($1::int[]) RETURNING id,stage
  ) INSERT INTO studio_scene.error_logs(job_id, stage, message)
    SELECT id, stage, 'Worker lease expired after the final attempt.' FROM expired`, [worker.stages]);
  const {rows} = await db.query<Job>(`
    WITH ready AS (
      SELECT id FROM studio_scene.jobs WHERE NOT pause_requested AND attempts < 3 AND stage=ANY($2::int[])
      AND (NOT $3::boolean OR stage<>3)
      AND available_at <= now() AND (state='Pending' OR (state='Running' AND lease_until < now()))
      ORDER BY available_at, created_at LIMIT 1 FOR UPDATE SKIP LOCKED
    ), claimed AS (
      UPDATE studio_scene.jobs j SET state='Running', lease=$1, lease_until=now()+interval '5 minutes', attempts=attempts+1
      FROM ready WHERE j.id=ready.id RETURNING j.*
    ) SELECT claimed.*,s.description,s.dialogue,s.image,s.mime FROM claimed JOIN studio_scene.scenes s ON s.id=claimed.scene_id
  `, [lease,worker.stages,freeOnly]);
  const job = rows[0];
  if (!job) { await sleep(1500); continue; }
  try {
    const done = await advance(job);
    await db.query(`
      UPDATE studio_scene.jobs SET stage=CASE WHEN $3 THEN CASE WHEN stage=3 THEN 5 ELSE stage+1 END ELSE stage END,
        state=CASE WHEN $3 AND stage=6 THEN 'Done' ELSE 'Pending' END,
        attempts=0, lease=NULL, lease_until=NULL, available_at=now()+CASE WHEN $3 THEN interval '0 seconds' ELSE interval '5 seconds' END
      WHERE id=$1 AND lease=$2
    `, [job.id,lease,done]);
  } catch (error) {
    const raw = error instanceof Error ? error.message : '';
    const safe = /^(DATABASE_URL|R2_|REPLICATE_API_TOKEN|Azure Speech HTTP|AZURE_SPEECH_|SCENE_AUDIO_PROVIDER|Replicate |Video download HTTP|Video submission outcome|Kannada dialogue|Provider returned|Rendered MP4|Private preview|Unexpected video)/.test(raw)
      ? raw.slice(0,220) : 'Worker could not process this stage. Check provider connectivity and FFmpeg.';
    const terminal = /required|missing|invalid|fit five seconds|prediction failed|prediction canceled|timed out|submission|outcome is unknown/i.test(safe);
    await db.query(`WITH failed AS (
      UPDATE studio_scene.jobs SET state=CASE WHEN attempts>=3 OR $3 THEN 'Failed' ELSE 'Pending' END,
        lease=NULL,lease_until=NULL,available_at=now()+attempts*interval '5 seconds'
      WHERE id=$1 AND lease=$2 RETURNING id,stage
    ) INSERT INTO studio_scene.error_logs(job_id,stage,message) SELECT id,stage,$4 FROM failed`, [job.id,lease,terminal,safe]);
  }
}
