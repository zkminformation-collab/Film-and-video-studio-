// Node 22+, ffmpeg, ffprobe. Run from a private directory per film.
// node scripts/film-batch.mjs film.json [--render] [--role=1]
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {createHash} from 'node:crypto'
const film=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
const role=process.argv.find(x=>x.startsWith('--role='))?.split('=')[1]
function check(ok,msg){if(!ok)throw Error(msg)}
check(Number.isInteger(film.minutes)&&film.minutes>=1&&film.minutes<=180&&film.scenes.length===film.minutes*12,'Invalid length')
film.scenes.forEach((s,i)=>check(s.id===String(i+1).padStart(4,'0')&&s.seconds===5,'Invalid scene'))
const rows=film.scenes.filter(s=>role===undefined||s.roles.includes(Number(role)))
check(rows.length,'Empty selection')
const output=role===undefined?'film.mp4':'role-'+Number(role)+'.mp4'
check(!fs.existsSync(output),'Output already exists')
const missing=rows.filter(s=>!fs.existsSync(s.id+'.mp4'))
const people=(film.characters||[]).filter(p=>p.faceLocked)
const locked=people.map(p=>p.id)
check(JSON.stringify(locked)===JSON.stringify(film.lockedRoles||[]),'Lock list changed. Export a fresh project.')
for(const p of people)check(Number.isInteger(p.id)&&p.id>0&&film.cast[p.id-1]===p.name&&p.image,'Invalid locked character')
const checks=rows.map(s=>{
 const ids=[...new Set(s.roles.filter(n=>locked.includes(n)))]
 return {ids,path:s.id+(missing.includes(s)?'.jpg':'.mp4')}
}).filter(x=>x.ids.length)
function verifyFaces(items){
 if(!items.length)return
 const selectedPeople=people.filter(p=>items.some(x=>x.ids.includes(p.id)))
 execFileSync('python3',[fileURLToPath(new URL('./face_lock.py',import.meta.url))],{
  input:JSON.stringify({people:selectedPeople,checks:items}),stdio:['pipe','inherit','inherit']
 })
}
verifyFaces(checks)
if(missing.length){
 const {STUDIO_URL,STUDIO_TOKEN,MAX_NEW_SCENES}=process.env
 check(process.argv.includes('--render')&&STUDIO_TOKEN&&Number(MAX_NEW_SCENES)>=missing.length,'Missing clips. Remote rendering disabled or over limit.')
 const origin=new URL(STUDIO_URL)
 check(origin.protocol==='https:','Use HTTPS')
 async function api(path='',body){
  const r=await fetch(origin.origin+'/api/scene-pipeline/projects'+path,{redirect:'error',signal:AbortSignal.timeout(30000),method:body?'POST':'GET',headers:{Authorization:'Bearer '+STUDIO_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(body)})
  check(r.ok,'Studio HTTP '+r.status)
  return r.json()
 }
 for(const s of missing){
  check(fs.statSync(s.id+'.jpg').size<=2097152&&s.description.length<=1000&&(s.dialogue===''||/[\u0c80-\u0cff]/.test(s.dialogue))&&s.dialogue.length<=160,'Requires JPEG and short Kannada dialogue for '+s.id)
 }
 const health=await api()
 check(health.workerOnline,'Worker offline')
 check(health.gpu?.ready===true,'GPU preflight not ready; check Replicate, media tools and storage configuration.')
 for(const s of missing.filter(r=>r.lipSync)){
  const target=s.lipSync
  check(health.syncReady&&process.argv.includes('--lip-sync'),'Requires Sync worker and explicit --lip-sync')
  check(s.dialogue&&s.roles.includes(target.speakerId)&&s.speakerId===target.speakerId&&
   (s.roles.length===1||[target.x,target.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)),'Choose speaker face for '+s.id)
 }
 for(const s of missing){
  const image='data:image/jpeg;base64,'+fs.readFileSync(s.id+'.jpg').toString('base64')
  const hash=createHash('sha256').update(JSON.stringify([origin.origin,s,image])).digest('hex')
  const log=s.id+'.job.json'
  let id
  if(fs.existsSync(log)){
   const job=JSON.parse(fs.readFileSync(log));check(job.hash===hash,'Scene changed. Use a new directory.');id=job.id
  }else{
   id=(await api('',{title:film.title.slice(0,80)+' '+s.id,description:s.description,dialogue:s.dialogue,voice:s.voice,lipSync:s.lipSync,effects:s.effects,silent:s.dialogue==='',image,name:s.id+'.jpg',mime:'image/jpeg'})).id
   check(/^[a-f0-9-]{36}$/i.test(id),'Invalid project ID')
   fs.writeFileSync(log,JSON.stringify({hash,id}),{flag:'wx'})
   await api('/'+id+'/generate',{})
  }
  for(let i=0;;i++){
   const status=(await api()).projects.find(p=>p.id===id)
   if(status?.state==='Done')break
   check(i<180&&status?.state&&!['Failed','Paused'].includes(status.state),'Check Studio job '+id)
   await wait(10000)
  }
  const {url}=await api('/'+id+'/output/video')
  check(new URL(url).protocol==='https:','Invalid media URL')
  const response=await fetch(url,{signal:AbortSignal.timeout(120000)})
  check(response.ok,'Download failed')
  const tmp=s.id+'.part'
  fs.writeFileSync(tmp,new Uint8Array(await response.arrayBuffer()))
  probe(tmp,5)
  const lock=checks.find(c=>c.path===s.id+'.jpg')
  if(lock)verifyFaces([{...lock,path:tmp}])
  fs.renameSync(tmp,s.id+'.mp4')
 }
}
function probe(file,duration){
 const p=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]))
 const v=p.streams.find(s=>s.codec_type==='video'),a=p.streams.find(s=>s.codec_type==='audio')
 check(v?.codec_name==='h264'&&a?.codec_name==='aac'&&[a,v].every(s=>Math.abs(Number(s.duration)-duration)<0.15),'Invalid duration or streams '+file)
 return [v.width,v.height,v.pix_fmt,v.time_base,a.channels,a.sample_rate].join('/')
}
const formats=new Set(rows.map(s=>probe(s.id+'.mp4',5)))
check(formats.size===1,'Different video or audio formats')
const list=output+'.txt'
fs.writeFileSync(list,rows.map(s=>'file '+s.id+'.mp4').join('\n'))
const temp=output+'.partial.mp4'
execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','1','-i',list,'-map','0:v:0','-map','0:a:0','-c','copy','-movflags','+faststart',temp])
probe(temp,rows.length*5)
fs.renameSync(temp,output)
console.log(output,rows.length*5,'seconds')
