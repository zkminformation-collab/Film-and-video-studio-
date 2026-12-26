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
async function inspect(file,seconds){
 const {stdout}=await run('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,pix_fmt,time_base,channels,sample_rate,duration:format=duration','-of','json',file],{timeout:15000})
 const {streams,format}=JSON.parse(stdout)
 const v=streams.find(s=>s.codec_name==='h264'),a=streams.find(s=>s.codec_name==='aac')
 if(!v||!a||![v,a,format].every(s=>Math.abs(Number(s.duration)-seconds)<=0.15))throw Error('Invalid scene duration or streams')
 return JSON.stringify([v.width,v.height,v.pix_fmt,v.time_base,a.channels,a.sample_rate])
}
export async function assemble(items,load,deliver,signal){
 if(!items.length||items.length>120)throw Error('Expected 1–120 scenes')
 const cwd=await mkdtemp(join(tmpdir(),'zkmap-'))
 try{
  const lines=[]
  let layout,total=0
  for(const item of items){
   signal?.throwIfAborted()
   const data=await load(item),name=lines.length+'.mp4',file=join(cwd,name)
   total+=data.length
   if(total>1024**3)throw Error('Batch exceeds 1 GiB')
   await writeFile(file,data)
   const current=await inspect(file,5)
   if(layout&&current!==layout)throw Error('Incompatible scene formats')
   layout=current
   lines.push("file '"+name+"'\nduration 5")
  }
  await writeFile(join(cwd,'list.txt'),lines.join('\n')+'\n')
  const out=join(cwd,'film.mp4')
  await run('ffmpeg',['-nostdin','-v','error','-xerror','-f','concat','-safe','1','-i','list.txt','-map','0:v:0','-map','0:a:0','-c:v','copy','-af','aresample=async=1:first_pts=0','-c:a','aac','-t',String(items.length*5),'-movflags','+faststart',out],{cwd,timeout:180000,signal})
  await inspect(out,items.length*5)
  await deliver(out)
 }finally{await rm(cwd,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [out,...files]=process.argv.slice(2)
 if(!out||!files.length)throw Error('node assemble.mjs output.mp4 0001.mp4 0002.mp4 ...')
 await assemble(files,f=>readFile(f),file=>copyFile(file,out,1))
}
