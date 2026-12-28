import {gpuSummary,inspectWorker} from './gpuHealth.ts';
import {effectArgs} from './effects.ts';
import { syncApi, syncRequest, getSyncedVideo, type Target } from './lipSync.ts';
import { speech, type Selection } from './myVoice.ts';
import { silentTrack } from './silence.ts';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { initSceneDb } from './db.ts';
import { sceneR2 } from './r2.ts';
import { downloadPrediction, videoPrediction } from './videoProvider.ts';

if(process.env.SCENE_COMPANION==='1' && process.connected) process.once('disconnect',()=>process.exit(0));
const exec = promisify(execFile);
const db = await initSceneDb();
type Job = { id: string; scene_id: string; lease: string; stage: number; attempts: number; prediction_id: string | null;
  effects: unknown; lip_sync: Target | null; data: {motionStarted?: number; lipId?: string; lipStart?:number}; description: string; dialogue: string; owner: string; voice: Selection | null; image: Buffer; mime: string };
const objectKey = (job: Job, file: string) => 'scene-pipeline/' + job.id + '/' + file;

async function advance(job: Job) {
  if (job.lip_sync && job.dialogue && !process.env.SYNC_API_KEY) throw Error('Lip Sync API key missing');
  if (job.stage === 0) return true; // User-authored scene was validated on save.
  const r2 = sceneR2();
  const put = (file: string, data: Buffer, mime: string) => r2.put(objectKey(job, file), data, mime);
  if (job.stage === 1) {
    await put('reference', job.image, job.mime);
  } else if (job.stage === 2) {
    const wav=job.dialogue ? await speech(db,job.owner,job.dialogue,job.voice) : silentTrack();
    if(job.voice && 'id' in job.voice && wav.length>240044)throw Error('Kannada dialogue must fit five seconds.');
    await put('voice.wav',wav,'audio/wav');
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
  } else if (job.stage === 4) {
    if (!job.lip_sync || !job.dialogue) return true;
    const id=job.data.lipId;
    if(id==='submitting')throw Error('Lip Sync submission outcome is unknown. Check provider before retrying.');
    if(id && Date.now()-Number(job.data.lipStart)>20*60_000)throw Error('Lip Sync timed out');
    if(!id){
      const dir=await mkdtemp(join(tmpdir(),'zkmap-lip-'));
      try{
        const input=join(dir,'source.mp4'), wav=join(dir,'voice.wav');
        await Promise.all([['motion.mp4',input],['voice.wav',wav]].map(async ([key,path])=>
          writeFile(path,await r2.get(objectKey(job,key)))));
        const info=async (file:string)=>JSON.parse((await exec('ffprobe',['-v','error','-select_streams','v:0',
          '-show_entries','format=duration:stream=width,height','-of','json',file],{timeout:10000})).stdout);
        const [video,audio]=await Promise.all([info(input),info(wav)]);
        const length=Number(audio.format?.duration);
        if(!(length>=0.15&&length<=5))throw Error('Kannada dialogue must fit five seconds.');
        if(!(Number(video.format?.duration)>=4.8))throw Error('Lip Sync invalid input video');
        const request=syncRequest(job.lip_sync,video.streams?.[0]?.width,video.streams?.[0]?.height,
          await r2.sign(objectKey(job,'motion.mp4')),await r2.sign(objectKey(job,'voice.wav')));
        const claimed=await db.query("UPDATE studio_scene.jobs SET data=data || jsonb_build_object('lipId','submitting','lipStart',$3::bigint) WHERE id=$1 AND lease=$2 AND NOT (data ? 'lipId')",[job.id,job.lease,Date.now()]);
        if(!claimed.rowCount)throw Error('Lip Sync submission already claimed');
        const submitted=await syncApi(null,request);
        await db.query("UPDATE studio_scene.jobs SET data=jsonb_set(data,'{lipId}',to_jsonb($3::text)) WHERE id=$1 AND lease=$2",[job.id,job.lease,submitted.id]);
        return false;
      }finally{await rm(dir,{recursive:true,force:true})}
    }
    const result=await syncApi(id);
    if(['PENDING','PROCESSING','IN_QUEUE','QUEUED','RUNNING'].includes(result.status))return false;
    if(result.status!=='COMPLETED')throw Error('Lip Sync prediction failed or no face matched.');
    await put('synced.mp4',await getSyncedVideo(result.outputUrl),'video/mp4');
  } else if (job.stage === 5) {
    const dir = await mkdtemp(join(tmpdir(), 'zkmap-scene-'));
    try {
      const [clip, voice] = await Promise.all([r2.get(objectKey(job, job.lip_sync && job.dialogue ? 'synced.mp4' : 'motion.mp4')), r2.get(objectKey(job, 'voice.wav'))]);
      const input = join(dir,'motion.mp4'), audio = join(dir,'voice.wav'), output = join(dir,'scene.mp4');
      await Promise.all([writeFile(input,clip), writeFile(audio,voice)]);
      const probe = async (file: string) => JSON.parse((await exec('ffprobe', ['-v','error','-show_entries',
        'format=duration:stream=codec_name,sample_rate,codec_type,width,height','-of','json',file], {timeout: 10000})).stdout);
      const voiceLength = Number((await probe(audio)).format?.duration);
      if (!Number.isFinite(voiceLength) || voiceLength < 0.15 || voiceLength > 5) {
        throw new Error('Kannada dialogue must fit five seconds. Save a new project with shorter dialogue.');
      }
      const source = await probe(input);
      if (!source.streams?.some((stream: {codec_type: string}) => stream.codec_type === 'video') ||
          Number(source.format?.duration) < 4.8) throw new Error('Provider returned an incomplete motion clip.');
      const video=source.streams.find((v:{codec_type:string})=>v.codec_type==='video');
      const args=await effectArgs(dir,job.effects,video.width,video.height,job.dialogue?voiceLength:0);
      await exec('ffmpeg', ['-v','error','-nostdin','-i',input,'-i',audio,...args,
        '-t','5','-c:v','libx264','-threads','2','-preset','veryfast',
        '-c:a','aac','-ar','48000','-movflags','+faststart',output], {timeout: 45000});
      const result = await probe(output);
      if (Math.abs(Number(result.format?.duration) - 5) > 0.1 ||
          !result.streams?.some((s: {codec_name: string}) => s.codec_name === 'h264') ||
          !result.streams?.some((s: {codec_name: string; sample_rate: string}) => s.codec_name === 'aac' && s.sample_rate === '48000')) {
        throw new Error('Rendered MP4 did not pass stream verification.');
      }
      const srt = !job.dialogue ? '' : '1\n00:00:00,000 --> 00:00:0' + Math.min(4, Math.floor(voiceLength)) + ',' +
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
let health: Awaited<ReturnType<typeof inspectWorker>> | undefined;
let nextProbe=0;
for (;;) {
  if (Date.now()-heartbeatAt > 15000) {
    if(Date.now()>=nextProbe){
      health=await inspectWorker(sceneR2);
      nextProbe=Date.now()+(health.account==='authenticated'?120000:60000);
    }
    await db.query(`INSERT INTO studio_scene.worker_status(id,seen_at,sync_ready,gpu_check) VALUES (1,now(),$1,$2::jsonb)
      ON CONFLICT (id) DO UPDATE SET seen_at=now(),sync_ready=excluded.sync_ready,gpu_check=excluded.gpu_check`,
      [Boolean(process.env.SYNC_API_KEY),health]);
    heartbeatAt = Date.now();
  }
  // Leave the queue untouched until the worker's own checks pass.
  if (!gpuSummary(health,true).ready) { await sleep(5000); continue; }
  const lease = randomUUID();
  await db.query(`WITH expired AS (
    UPDATE studio_scene.jobs SET state='Failed', lease=NULL, lease_until=NULL
    WHERE state='Running' AND lease_until < now() AND attempts >= 3 RETURNING id,stage
  ) INSERT INTO studio_scene.error_logs(job_id, stage, message)
    SELECT id, stage, 'Worker lease expired after the final attempt.' FROM expired`);
  const {rows} = await db.query<Job>(`
    WITH ready AS (
      SELECT id FROM studio_scene.jobs WHERE NOT pause_requested AND attempts < 3
      AND available_at <= now() AND (state='Pending' OR (state='Running' AND lease_until < now()))
      ORDER BY available_at, created_at LIMIT 1 FOR UPDATE SKIP LOCKED
    ), claimed AS (
      UPDATE studio_scene.jobs j SET state='Running', lease=$1, lease_until=now()+interval '5 minutes', attempts=attempts+1
      FROM ready WHERE j.id=ready.id RETURNING j.*
    ) SELECT claimed.*,p.owner,s.description,s.dialogue,s.voice,s.lip_sync,s.effects,s.image,s.mime FROM claimed JOIN studio_scene.scenes s ON s.id=claimed.scene_id JOIN studio_scene.projects p ON p.id=s.project_id
  `, [lease]);
  const job = rows[0];
  if (!job) { await sleep(1500); continue; }
  try {
    const done = await advance(job);
    await db.query(`
      UPDATE studio_scene.jobs SET stage=CASE WHEN $3 THEN stage+1 ELSE stage END,
        state=CASE WHEN $3 AND stage=6 THEN 'Done' ELSE 'Pending' END,
        attempts=0, lease=NULL, lease_until=NULL, available_at=now()+CASE WHEN $3 THEN interval '0 seconds' ELSE interval '5 seconds' END
      WHERE id=$1 AND lease=$2
    `, [job.id,lease,done]);
  } catch (error) {
    const raw = error instanceof Error ? error.message : '';
    const safe = /^(Personal voice|Lip Sync|DATABASE_URL|R2_|REPLICATE_API_TOKEN|Azure Speech HTTP|AZURE_SPEECH_|Replicate |Video download HTTP|Video submission outcome|Kannada dialogue|Provider returned|Rendered MP4|Private preview|Unexpected video)/.test(raw)
      ? raw.slice(0,220) : 'Worker could not process this stage. Check provider connectivity and FFmpeg.';
    const terminal = /Personal voice|required|missing|invalid|fit five seconds|prediction failed|prediction canceled|timed out|submission|outcome is unknown/i.test(safe);
    await db.query(`WITH failed AS (
      UPDATE studio_scene.jobs SET state=CASE WHEN attempts>=3 OR $3 THEN 'Failed' ELSE 'Pending' END,
        lease=NULL,lease_until=NULL,available_at=now()+attempts*interval '5 seconds'
      WHERE id=$1 AND lease=$2 RETURNING id,stage
    ) INSERT INTO studio_scene.error_logs(job_id,stage,message) SELECT id,stage,$4 FROM failed`, [job.id,lease,terminal,safe]);
  }
}
