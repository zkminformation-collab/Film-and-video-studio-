import {mountMedia} from './media20.mjs';
import {assemble,orderJobs,SceneError} from './assemble.mjs';
import {gpuSummary,webProbe} from './gpuHealth.ts';
import {validateFX} from '../../src/film/effects.mjs';
import {targetFor, type Target} from './lipSync.ts';
import { mountVoices, selectVoice, owned, speech, type Selection } from './myVoice.ts';
import express from 'express';
import { createHash, randomUUID } from 'node:crypto';
import { decodeLibraryUpload } from '../libraryUploadFormat.ts';
import { initSceneDb, sceneStages } from './db.ts';
import { sceneR2 } from './r2.ts';

import {fork, type ChildProcess} from 'node:child_process';

// One companion per Render web instance. Render may suspend free instances.
let companion: ChildProcess | undefined;
let retryAfter = 0;
function ensureCompanion() {
  if (process.env.RENDER_SERVICE_ID !== 'srv-dc0oknu7bikc73be5agg' ||
      process.env.SCENE_EXTERNAL_WORKER === 'true' || companion || Date.now() < retryAfter) return;
  retryAfter = Date.now() + 60000;
  try {
    const child = fork(new URL('./worker.ts', import.meta.url), [], {
      execArgv: ['--import','tsx'], stdio: ['ignore','inherit','inherit','ipc'],
      env: {...process.env, SCENE_COMPANION:'1'}
    });
    companion = child;
    const release = () => {
      if (companion === child) {
        companion = undefined;
        retryAfter = Date.now() + 60000;
        console.warn('Scene worker stopped. Next authenticated check can restart it after cooldown.');
      }
    };
    child.once('error',release);
    child.once('exit',release);
  } catch { console.warn('Unable to start scene worker.'); }
}

type Identity = (header?: string) => Promise<{userId: string} | null>;
export function createScenePipelineRouter(identify: Identity) {
  const router = express.Router();
  const diagnostics=webProbe(sceneR2);
  router.use(async (req,res,next) => {
    res.setHeader('Cache-Control','private, no-store');
    try {
      const user = await identify(req.get('authorization'));
      if (!user) return res.status(401).json({error:'Sign in with a verified Studio account.'});
      res.locals.owner = user.userId;
      try {
        res.locals.db = await initSceneDb();
      } catch {
        if(req.method==='GET' && req.path==='/projects'){
          return res.status(503).json({database:process.env.DATABASE_URL?'unavailable':'missing',web:await diagnostics()});
        }
        return res.status(503).json({error:'Database unavailable.'});
      }
      next();
    } catch {
      res.status(503).json({error: process.env.DATABASE_URL ? 'Scene database or account verification is unavailable.' : 'DATABASE_URL is missing.'});
    }
  });

  const joining = new Set<string>();
  router.post('/projects/assemble', async (req,res,next) => {
    const owner:string=res.locals.owner;
    const ids=req.body?.ids;
    if(!Array.isArray(ids)||!ids.length||ids.length>120||ids.some(id=>typeof id!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)))return res.sendStatus(400);
    if(joining.has(owner))return res.sendStatus(429);
    joining.add(owner);
    const abort=new AbortController();
    res.once('close',()=>abort.abort());
    let store: ReturnType<typeof sceneR2>|undefined;
    try{
      const {rows}=await res.locals.db.query(`SELECT p.id AS project,j.id,j.state FROM studio_scene.projects p
       JOIN studio_scene.scenes s ON s.project_id=p.id
       JOIN LATERAL (SELECT id,state FROM studio_scene.jobs WHERE scene_id=s.id ORDER BY generation DESC LIMIT 1) j ON true
       WHERE p.owner=$1 AND p.id=ANY($2::uuid[])`,[owner,ids]);
      if(rows.length!==new Set(ids).size)return res.sendStatus(404);
      const jobs=orderJobs(ids,rows);
      if(jobs.some((j:any)=>j.state==='Failed'))return res.sendStatus(409);
      const done=jobs.filter((j:any)=>j.state==='Done').length;
      if(done!==ids.length)return res.status(202).json({done});
      store=sceneR2();
      await assemble(jobs,(job:any)=>store!.get('scene-pipeline/'+job.id+'/scene.mp4'),
        (file:string,repairs:number[])=>{
          res.setHeader('X-ZKMAP-Repairs',repairs.join(','));
          return new Promise<void>((ok,fail)=>res.download(file,'ZKMAP.mp4',err=>err?fail(err):ok()));
        },abort.signal);
     }catch(error){
      if(res.headersSent||res.destroyed)return;
      if(error instanceof SceneError)return res.status(422).json({index:error.index,reason:error.reason});
      next(error);
    }
    finally{store?.close();joining.delete(owner)}
  });

  router.get('/backups',async (_req,res,next)=>{
    try{
      const {rows}=await res.locals.db.query(`SELECT id,created,left(data->'fields'->>0,80) AS title
        FROM studio_scene.backups WHERE owner=$1 ORDER BY created DESC,id DESC LIMIT 50`,[res.locals.owner]);
      res.json(rows);
    }catch(error){next(error)}
  });
  router.get('/backups/:id',async (req,res,next)=>{
    if(!/^[0-9a-f-]{36}$/.test(req.params.id))return res.sendStatus(400);
    try{
      const {rows}=await res.locals.db.query('SELECT data FROM studio_scene.backups WHERE owner=$1 AND id=$2',[res.locals.owner,req.params.id]);
      if(!rows.length)return res.sendStatus(404);
      res.json(rows[0].data);
    }catch(error){next(error)}
  });
  router.post('/backups',async (req,res,next)=>{
    const data=req.body;
    if(data?.version!==19||!Array.isArray(data.fields)||data.fields.length!==4||
       !data.fields.every((v:unknown)=>typeof v==='string')||!['people','env','fx'].every(k=>Array.isArray(data[k])))return res.sendStatus(400);
    const json=JSON.stringify(data);
    if(Buffer.byteLength(json)>1000000)return res.sendStatus(413);
    try{
      const id=randomUUID();
      await res.locals.db.query('INSERT INTO studio_scene.backups(id,owner,data) VALUES ($1,$2,$3::jsonb)',[id,res.locals.owner,json]);
      res.status(201).json({id});
    }catch(error){next(error)}
  });
  mountMedia(router,initSceneDb,sceneR2);
  mountVoices(router);
  router.post('/voice-preview', async (req,res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (text.length>160 || !/[\u0c80-\u0cff]/.test(text)) return res.sendStatus(400);
    let voice: Selection;
    try { voice = selectVoice(req.body.voice); } catch { return res.sendStatus(400); }
    try {
      const wav = await speech(res.locals.db,res.locals.owner,text,voice);
      return res.type('audio/wav').send(wav);
    } catch { return res.status(503).json({error:'Kannada voice service unavailable.'}); }
  });

  router.post('/projects', async (req,res,next) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const dialogue = typeof req.body?.dialogue === 'string' ? req.body.dialogue.trim().replace(/\s+/g,' ') : '';
    const silent = req.body?.silent === true && req.body?.dialogue === '';
    if (!title || title.length > 120 || !description || description.length > 1000 ||
        (!silent && !/[\u0c80-\u0cff]/.test(dialogue)) || dialogue.length > 160) {
      return res.status(400).json({error:'Enter a title, scene description and a short Kannada dialogue (up to 160 characters).'});
    }
    let voice: Selection | null = null;
    if (dialogue && req.body?.voice != null) {
      try { voice = selectVoice(req.body.voice); } catch { return res.sendStatus(400); }
    }
    if(voice && 'id' in voice){
      try {await owned(res.locals.db,res.locals.owner,voice)} catch {return res.sendStatus(404)}
    }
    let target: Target | null = null;
    if(req.body?.lipSync != null){
      if(!dialogue)return res.sendStatus(400);
      try{target=targetFor(req.body.lipSync)}catch{return res.sendStatus(400)}
      const ready=await res.locals.db.query("SELECT 1 FROM studio_scene.worker_status WHERE sync_ready AND seen_at>now()-interval '5 minutes'").catch(()=>null);
      if(!ready?.rowCount)return res.status(503).json({error:'Lip Sync worker unavailable.'});
    }
    let effects;
    try{effects=validateFX(req.body?.effects)}catch{return res.sendStatus(400)}
    let file;
    try {
      if (typeof req.body?.image !== 'string' || req.body.image.length > 2_800_000) throw new Error();
      file = decodeLibraryUpload(String(req.body.name || ''), String(req.body.mime || ''), req.body.image);
      if (!/^image\/(jpeg|png|webp)$/.test(file.mime) || file.bytes.length > 2 * 1024 * 1024) throw new Error();
    } catch {
      return res.status(400).json({error:'Choose a valid PNG, JPEG or WebP image up to 2 MB.'});
    }
    const db: Awaited<ReturnType<typeof initSceneDb>> = res.locals.db;
    try {
      const id = randomUUID(), scene = randomUUID();
      const fingerprint = createHash('sha256').update(file.bytes).update(JSON.stringify(effects ? [description,dialogue,voice,target,effects] : target ? [description,dialogue,voice,target] : voice ? [description,dialogue,voice] : [description,dialogue])).digest('hex');
      await db.query(`WITH p AS (INSERT INTO studio_scene.projects(id,owner,title) VALUES ($1,$2,$3) RETURNING id)
        INSERT INTO studio_scene.scenes(id,project_id,description,dialogue,image,mime,fingerprint,voice,lip_sync,effects)
        SELECT $4,id,$5,$6, $7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb FROM p`, [id,res.locals.owner,title,scene,description,dialogue,file.bytes,file.mime,fingerprint,voice,target,effects]);
      res.status(201).json({id});
    } catch (error) { next(error); }
  });

  router.get('/projects', async (_req,res,next) => {
    ensureCompanion();
    const db: Awaited<ReturnType<typeof initSceneDb>> = res.locals.db;
    try {
      const {rows} = await db.query(`SELECT p.id,p.title,j.id AS job_id,j.stage,j.state,j.pause_requested,j.attempts,s.description,s.dialogue,s.fingerprint,s.lip_sync,
        COALESCE((SELECT json_agg(log) FROM (SELECT stage,message,created_at FROM studio_scene.error_logs
          WHERE job_id=j.id ORDER BY id DESC LIMIT 20) log),'[]') AS errors
        FROM studio_scene.projects p JOIN studio_scene.scenes s ON s.project_id=p.id
        LEFT JOIN LATERAL (SELECT * FROM studio_scene.jobs WHERE scene_id=s.id ORDER BY generation DESC LIMIT 1) j ON true
        WHERE p.owner=$1 ORDER BY p.id DESC`, [res.locals.owner]);
      const worker = await db.query("SELECT sync_ready,gpu_check FROM studio_scene.worker_status WHERE seen_at > now()-interval '5 minutes'");
      res.json({database:'connected',web:worker.rowCount?undefined:await diagnostics(),gpu:gpuSummary(worker.rows[0]?.gpu_check, Boolean(worker.rowCount)), projects: rows, stages: sceneStages, workerOnline: Boolean(worker.rowCount), syncReady: Boolean(worker.rows[0]?.sync_ready)});
    } catch (error) { next(error); }
  });

  router.post('/projects/:id/:action', async (req,res,next) => {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.sendStatus(404);
    const action = req.params.action;
    if (!['generate','regenerate','pause','resume'].includes(action)) return res.sendStatus(404);
    const db: Awaited<ReturnType<typeof initSceneDb>> = res.locals.db;
    let client;
    try {
      client = await db.connect();
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[res.locals.owner]);
      const project = (await client.query(`SELECT s.id,s.fingerprint FROM studio_scene.projects p JOIN studio_scene.scenes s ON s.project_id=p.id
        WHERE p.id=$1 AND owner=$2 FOR UPDATE OF p`, [req.params.id,res.locals.owner])).rows[0];
      if (!project) { await client.query('ROLLBACK'); return res.sendStatus(404); }
      const latest = (await client.query('SELECT * FROM studio_scene.jobs WHERE scene_id=$1 ORDER BY generation DESC LIMIT 1 FOR UPDATE',[project.id])).rows[0];
      if (action === 'pause' || action === 'resume') {
        if (!latest || !['Pending','Running'].includes(latest.state)) {
          await client.query('ROLLBACK'); return res.status(409).json({error:'There is no active job to pause or resume.'});
        }
        await client.query('UPDATE studio_scene.jobs SET pause_requested=$2 WHERE id=$1',[latest.id,action==='pause']);
      } else if (!latest || (action === 'regenerate' && ['Done','Failed'].includes(latest.state))) {
        const health=await client.query("SELECT gpu_check FROM studio_scene.worker_status WHERE seen_at>now()-interval '5 minutes'");
        if(!gpuSummary(health.rows[0]?.gpu_check,Boolean(health.rowCount)).ready){
          await client.query('ROLLBACK');return res.status(503).json({error:'GPU preflight unavailable. Check the scene worker.'});
        }
        const duplicate = await client.query(`SELECT 1 FROM studio_scene.jobs j JOIN studio_scene.scenes s ON s.id=j.scene_id
          JOIN studio_scene.projects p ON p.id=s.project_id WHERE p.owner=$1 AND s.fingerprint=$2 AND j.state IN ('Pending','Running') LIMIT 1`,
          [res.locals.owner,project.fingerprint]);
        if (duplicate.rowCount) {
          await client.query('ROLLBACK'); return res.status(409).json({error:'An identical scene job is already queued.'});
        }
        await client.query('INSERT INTO studio_scene.jobs(id,scene_id,generation) VALUES ($1,$2,$3)',[randomUUID(),project.id,(latest?.generation ?? 0)+1]);
      }
      await client.query('COMMIT');
      res.status(202).json({success:true});
    } catch (error) {
      await client?.query('ROLLBACK').catch(() => {});
      next(error);
    } finally { client?.release(); }
  });

  router.get('/projects/:id/output/:kind', async (req,res,next) => {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id) || !['preview','video','srt'].includes(req.params.kind)) return res.sendStatus(404);
    const db: Awaited<ReturnType<typeof initSceneDb>> = res.locals.db;
    try {
      const {rows} = await db.query(`SELECT j.id,j.state FROM studio_scene.projects p JOIN studio_scene.scenes s ON s.project_id=p.id
        JOIN studio_scene.jobs j ON j.scene_id=s.id WHERE p.id=$1 AND owner=$2 ORDER BY j.generation DESC LIMIT 1`,[req.params.id,res.locals.owner]);
      if (rows[0]?.state !== 'Done') return res.sendStatus(404);
      const extension = req.params.kind === 'srt' ? 'srt' : 'mp4';
      const key = `scene-pipeline/${rows[0].id}/scene.${extension}`;
      const filename = req.params.kind === 'preview' ? undefined : `scene-${req.params.id}.${extension}`;
      const url = await sceneR2().sign(key, filename);
      res.json({url});
    } catch (error) { next(error); }
  });

  router.use((_: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(503).json({error:'Scene pipeline request failed. Check database and storage configuration.'});
  });
  return router;
}
