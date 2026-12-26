import {randomUUID} from 'node:crypto'
const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','audio/mpeg':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/mp4':'m4a','audio/webm':'webm','audio/ogg':'ogg','audio/aac':'aac'}
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
export function mediaKey(id){
 if(!uuid.test(id))throw Error('Invalid media id')
 return 'studio-backups/v1/'+id
}
export function metadata(data){
 const {name,mime,bytes,title}=data||{}
 if(typeof name!=='string'||!name.trim()||typeof title!=='string'||typeof mime!=='string'||!Object.hasOwn(types,mime)||!Number.isSafeInteger(bytes)||bytes<1||bytes>1073741824)return null
 return [name.replace(/[\x00-\x1f/\\]/g,'_').slice(0,200),mime,bytes,title.slice(0,80)]
}
export async function sweepMedia(db,open){
 const {rows}=await db.query('SELECT id FROM studio_scene.media20 WHERE expires<=now() ORDER BY expires LIMIT 100')
 if(!rows.length)return
 const store=open()
 try{
  for(const {id} of rows){
   try{
    await store.removeBackup(mediaKey(id))
    await db.query('DELETE FROM studio_scene.media20 WHERE id=$1 AND expires<=now()',[id])
   }catch{console.warn('Media backup cleanup pending')}
  }
 }finally{store.close()}
}
export function mountMedia(router,init,open){
 let sweeping=false
 async function cleanup(){
  if(sweeping)return
  sweeping=true
  try{await sweepMedia(await init(),open)}catch{console.warn('Media cleanup service unavailable')}finally{sweeping=false}
 }
 setInterval(cleanup,3600000).unref()
 void cleanup()
 const route=fn=>async(req,res,next)=>{
  let store
  try{
   if(req.params.id&&!uuid.test(req.params.id))return res.sendStatus(400)
   await fn(req,res,res.locals.db,res.locals.owner,()=>store??=open())
  }catch(e){next(e)}finally{store?.close()}
 }
 router.get('/media20',route(async(req,res,db,owner)=>{
  const {rows}=await db.query('SELECT id,name,title,mime,bytes,expires FROM studio_scene.media20 WHERE owner=$1 AND ready AND expires>now() ORDER BY expires DESC',[owner])
  res.json(rows)
 }))
 router.post('/media20',route(async(req,res,db,owner,get)=>{
  const meta=metadata(req.body)
  if(!meta)return res.sendStatus(400)
  const id=randomUUID()
  await db.query("INSERT INTO studio_scene.media20(id,owner,name,mime,bytes,title,expires) VALUES ($1,$2,$3,$4,$5,$6,now()+interval '2 hours')",[id,owner,...meta])
  const url=await get().backupPut(mediaKey(id),meta[2])
  res.json({id,url})
 }))
 router.post('/media20/:id/finish',route(async(req,res,db,owner,get)=>{
  const id=req.params.id
  const {rows}=await db.query('SELECT bytes FROM studio_scene.media20 WHERE owner=$1 AND id=$2 AND NOT ready AND expires>now()',[owner,id])
  if(!rows.length)return res.sendStatus(404)
  if(await get().backupSize(mediaKey(id))!==Number(rows[0].bytes))return res.sendStatus(422)
  const result=await db.query("UPDATE studio_scene.media20 SET ready=true,expires=now()+interval '1920 hours' WHERE owner=$1 AND id=$2 AND NOT ready AND expires>now() RETURNING expires",[owner,id])
  if(!result.rowCount)return res.sendStatus(409)
  res.json(result.rows[0])
 }))
 router.get('/media20/:id',route(async(req,res,db,owner,get)=>{
  const id=req.params.id
  const {rows}=await db.query('SELECT mime, floor(extract(epoch from expires-now())) AS ttl FROM studio_scene.media20 WHERE owner=$1 AND id=$2 AND ready AND expires>now()',[owner,id])
  if(!rows.length||Number(rows[0].ttl)<2)return res.sendStatus(404)
  res.json({url:await get().sign(mediaKey(id),'ZKMAP-'+id+'.'+types[rows[0].mime],Math.min(300,Number(rows[0].ttl)-1))})
 }))
}
