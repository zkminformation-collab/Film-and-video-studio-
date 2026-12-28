import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtemp,rm,writeFile,readFile,copyFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const run=promisify(execFile)
export function orderJobs(ids,rows){
 if(!Array.isArray(ids)||!ids.length||ids.length>120||ids.some(id=>typeof id!=='string'||!/^([a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12})$/.test(id)))throw Error('Invalid selection')
 const jobs=ids.map(id=>rows.find(r=>r.project===id))
 if(jobs.some(j=>!j))throw Error('Missing scene')
 return jobs
}
export class SceneError extends Error{
 constructor(index,reason){super('Scene '+index+' • '+reason);this.index=index;this.reason=reason}
}
async function probe(file,signal){
 const {stdout}=await run('ffprobe',['-v','error','-protocol_whitelist','file','-f','mov','-show_entries','stream=codec_type,codec_name,width,height,pix_fmt,time_base,r_frame_rate,channels,sample_rate,duration,start_time:format=duration','-of','json',file],{timeout:15000,signal})
 const {streams,format}=JSON.parse(stdout)
 return {v:streams.find(s=>s.codec_type==='video'),a:streams.find(s=>s.codec_type==='audio'),format}
}
async function decode(file,signal){
 await run('ffmpeg',['-nostdin','-v','error','-xerror','-protocol_whitelist','file','-f','mov','-i',file,'-map','0:v:0','-map','0:a:0','-f','null','-'],{timeout:300000,signal})
}
function layout({v,a}){
 return [v.width,v.height,v.time_base,a.channels].join('/')
}
function valid({v,a,format},seconds){
 return v?.codec_name==='h264'&&a?.codec_name==='aac'&&v.pix_fmt==='yuv420p'&&a.sample_rate==='48000'&&
  [v,a,format].every(s=>Math.abs(Number(s.duration)-seconds)<=.15)&&
  [v,a].every(s=>Math.abs(Number(s.start_time))<=.03)
}
async function checkScene(file,target,index,signal,standalone=false){
 let meta
 try{meta=await probe(file,signal)}catch{signal?.throwIfAborted();throw new SceneError(index,'unreadable')}
 const {v,a,format}=meta
 if(!v||!a)throw new SceneError(index,!v?'video':'audio')
 const seconds=standalone?Number(format.duration):5
 if(!(seconds>0&&seconds<=10800)||![v,a,format].every(s=>Math.abs(Number(s.duration)-seconds)<=.35))throw new SceneError(index,'duration')
 if(Math.abs(Number(v.start_time)-Number(a.start_time))>.15)throw new SceneError(index,'sync')
 try{
  if(valid(meta,seconds)&&(!target||layout(meta)===layout(target))){
   await decode(file,signal)
   return {file,meta,repaired:false}
  }
  const width=target?.v.width||Math.ceil(v.width/2)*2,height=target?.v.height||Math.ceil(v.height/2)*2
  const scale=target?Number(target.v.time_base.split('/')[1]):90000
  const output=file+'.fixed.mp4'
  const fps=(target?.v.r_frame_rate||v.r_frame_rate).split('/').map(Number)
  const rate=fps[0]/fps[1]>=12&&fps[0]/fps[1]<=60?fps.join('/'):'30'
  const vf='scale='+width+':'+height+':force_original_aspect_ratio=decrease:force_divisible_by=2,pad='+width+':'+height+':(ow-iw)/2:(oh-ih)/2,setsar=1,setpts=PTS-STARTPTS,fps='+rate+',tpad=stop_mode=clone:stop_duration=0.45'
  await run('ffmpeg',['-nostdin','-v','error','-xerror','-protocol_whitelist','file','-f','mov','-i',file,'-map','0:v:0','-map','0:a:0','-vf',vf,
   '-af','asetpts=PTS-STARTPTS,apad=pad_dur=0.36','-t',String(seconds),'-c:v','libx264','-threads','2','-preset','veryfast','-crf','18','-pix_fmt','yuv420p',
   '-video_track_timescale',String(scale),'-c:a','aac','-ar','48000','-ac',String(target?.a.channels||Math.min(a.channels,2)),'-movflags','+faststart',output],{timeout:300000,signal})
  const fixed=await probe(output,signal)
  if(!valid(fixed,seconds)||(target&&layout(fixed)!==layout(target)))throw Error()
  await decode(output,signal)
  return {file:output,meta:fixed,repaired:true}
 }catch{signal?.throwIfAborted();throw new SceneError(index,'decode')}
}
export async function assemble(items,load,deliver,signal){
 if(!items.length||items.length>120)throw Error('Expected 1–120 scenes')
 const cwd=await mkdtemp(join(tmpdir(),'zkmap-'))
 try{
  const lines=[]
  const repairs=[]
  let target,total=0
  for(const item of items){
   signal?.throwIfAborted()
   const data=await load(item),name=lines.length+'.mp4',file=join(cwd,name)
   total+=data.length
   if(total>1024**3)throw Error('Batch exceeds 1 GiB')
   await writeFile(file,data)
   const checked=await checkScene(file,target,lines.length+1,signal)
   target??=checked.meta
   if(checked.repaired)repairs.push(lines.length+1)
   lines.push("file '"+(checked.repaired?name+'.fixed.mp4':name)+"'\nduration 5")
  }
  await writeFile(join(cwd,'list.txt'),lines.join('\n')+'\n')
  const out=join(cwd,'film.mp4')
  await run('ffmpeg',['-nostdin','-v','error','-xerror','-f','concat','-safe','1','-i','list.txt','-map','0:v:0','-map','0:a:0','-c:v','copy','-af','aresample=async=1:first_pts=0','-c:a','aac','-t',String(items.length*5),'-movflags','+faststart',out],{cwd,timeout:180000,signal})
  if(!valid(await probe(out,signal),items.length*5))throw Error('Output verification failed')
  await deliver(out,repairs)
 }finally{await rm(cwd,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv[2]==='--repair'){
  const [input,output]=process.argv.slice(3)
  if(!input||!output)throw Error('node ZKMAP-Repair-18.mjs --repair input.mp4 fixed.mp4')
  const cwd=await mkdtemp(join(tmpdir(),'check-'))
  try{
   const file=join(cwd,'source.mp4')
   await copyFile(input,file)
   const checked=await checkScene(file,null,1,undefined,true)
   await copyFile(checked.file,output,1)
   console.log(checked.repaired?'ಸರಿಪಡಿಸಿದ ಪ್ರತಿ ಸಿದ್ಧವಾಗಿದೆ':'ಪರಿಶೀಲನೆ ಯಶಸ್ವಿ • ಬದಲಾವಣೆ ಅಗತ್ಯವಿಲ್ಲ')
  }finally{await rm(cwd,{recursive:true,force:true})}
 }else{
 const [out,...files]=process.argv.slice(2)
 if(!out||!files.length)throw Error('node assemble.mjs output.mp4 0001.mp4 0002.mp4 ...')
 await assemble(files,f=>readFile(f),file=>copyFile(file,out,1))
}
}
