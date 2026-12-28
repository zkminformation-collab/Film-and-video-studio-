import {randomUUID} from 'node:crypto'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {once} from 'node:events'
import {frame,amplitude} from '../public/anime-frame.mjs'
const run=promisify(execFile)
function convert(pcm,cmd,args,opts){return new Promise((resolve,reject)=>{
 const p=execFile(cmd,args,opts,(e,out)=>e?reject(e):resolve(out))
 p.stdin.on('error',()=>{});p.stdin.end(pcm)
})}
export function clean(keys){
 if(!Array.isArray(keys)||keys.length!==12)throw Error('12 keyframes required')
 return keys.map(k=>{
  const out={sky:/^#[a-f0-9]{6}$/i.test(k.sky)?k.sky:'#4799bd'}
  for(const [name,min,max,def] of [['x',90,870,440],['y',130,400,315],['left',0,145,20],['right',0,145,15],['zoom',1,1.8,1],['pan',-120,120,0]]){
   out[name]=Number.isFinite(k[name])?Math.min(max,Math.max(min,k[name])):def
  }
  return out
 })
}
async function layer(data,loadImage){
 if(!data)return null
 if(typeof data!=='string'||data.length>4000000||!data.startsWith('data:image/png;base64,'))throw Error('PNG')
 const buf=Buffer.from(data.slice(22),'base64')
 if(buf.subarray(0,16).toString('hex')!=='89504e470d0a1a0a0000000d49484452'||buf.readUInt32BE(16)!==960||buf.readUInt32BE(20)!==540)throw Error('size')
 return loadImage(buf)
}
export async function render(job,edit){
 const {createCanvas,loadImage}=await import('@napi-rs/canvas')
 const keys=clean(edit.keys),art=await layer(edit.art,loadImage),bg=await layer(edit.bg,loadImage)
 const canvas=createCanvas(960,540),ctx=canvas.getContext('2d')
 const dir=await mkdtemp(join(tmpdir(),'anime-'))
 let p
 try{
  const wav=join(dir,'speech.raw'),mp4=join(dir,'film.mp4')
  await writeFile(wav,job.audio)
  const volume=Math.max(.1,Math.min(2,Number(edit.volume)||1))
  p=spawn('ffmpeg',['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s','960x540','-r','12','-i','pipe:0','-f','s16le','-ar','24000','-ac','1','-i',wav,'-af','volume='+volume+',apad','-t','60','-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',mp4],{stdio:['pipe','ignore','inherit'],timeout:180000})
  const done=once(p,'close').catch(()=>[-1])
  p.stdin.on('error',()=>{})
  const samples=new Int16Array(job.audio.buffer,job.audio.byteOffset,job.audio.length/2)
  for(let i=0;i<720;i++){
   frame(ctx,keys,i/12,amplitude(samples,i/12),art,bg,edit.visible!==false)
   if(p.stdin.destroyed)throw Error('encoder')
   if(!p.stdin.write(Buffer.from(canvas.data())))await Promise.race([once(p.stdin,'drain'),done.then(()=>{throw Error('encoder')})])
   job.percent=Math.floor(i/7.2)
  }
  p.stdin.end()
  if((await done)[0]!==0)throw Error('ffmpeg')
  const {stdout}=await run('ffprobe',['-v','error','-show_entries','stream=codec_type,duration','-of','json',mp4])
  const streams=JSON.parse(stdout).streams
  if(!['video','audio'].every(type=>streams.some(s=>s.codec_type===type&&Math.abs(Number(s.duration)-60)<.15)))throw Error('duration')
  return await readFile(mp4)
 }finally{if(p&&p.exitCode===null)p.kill();await rm(dir,{recursive:true,force:true})}
}
export function installAnime(app,ai,identity,bill){
 const jobs=new Map(),last=new Map()
 let active=false
 setInterval(()=>{
  for(const [id,j] of jobs)if(j.until<Date.now()&&j.state!=='rendering')jobs.delete(id)
  for(const [id,t] of last)if(Date.now()-t>600000)last.delete(id)
 },60000).unref()
 app.post('/api/anime-pro/:action',async(req,res)=>{
  res.set('Cache-Control','private, no-store')
  const fail=(code,error)=>res.status(code).json({error})
  try{
   const u=await identity(req.get('authorization'))
   if(!u)return fail(401,'Google ಲಾಗಿನ್ ಅಗತ್ಯ')
   const {action}=req.params,id=req.body.id
   if(action==='plan'){
    if(!ai)return fail(503,'Gemini ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ')
    const prompt=String(req.body.prompt||'').trim().slice(0,800)
    if(!prompt)return fail(400,'ಕಥೆ ನಮೂದಿಸಿ')
    if(bill(u)<5)return fail(402,'5 ಕ್ರೆಡಿಟ್ ಅಗತ್ಯ')
    if(last.has(u.userId)||jobs.size>=12||last.size>=24)return fail(429,'AI ಮಿತಿ • ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ')
    last.set(u.userId,Date.now())
    const plan=await ai.models.generateContent({model:process.env.ANIME_TEXT_MODEL||'gemini-4-hydrogen',contents:'Create original Kannada story narration 85 words and 12 sequential animation poses for a boy. Return JSON {story:string,keys:[{x:90..870,y:200..390,left:0..145,right:0..145,zoom:1..1.4,pan:-60..60,sky:hex color}]}. Vary positions and arm angles. Topic: '+prompt,config:{responseMimeType:'application/json',httpOptions:{timeout:40000}}})
    const data=JSON.parse(plan.text),keys=clean(data.keys),story=String(data.story||'').trim().slice(0,1400)
    if(!story)throw Error('story')
    const voice=await ai.models.generateContent({model:process.env.ANIME_TTS_MODEL||'gemini-3.8-flash-lite-tts',contents:'Narrate naturally in Kannada in about 55 seconds: '+story,config:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Kore'}}},httpOptions:{timeout:90000}}})
    const pcm=Buffer.from(voice.candidates[0].content.parts[0].inlineData.data,'base64')
    if(pcm.length<48000||pcm.length>48000*115||pcm.length%2)throw Error('voice')
    const audio=await convert(pcm,'ffmpeg',['-v','error','-f','s16le','-ar','24000','-ac','1','-i','pipe:0','-af','atempo='+Math.max(.75,pcm.length/48000/59)+',apad','-t','60','-f','s16le','pipe:1'],{maxBuffer:3200000,timeout:15000,encoding:'buffer'})
    if(audio.length!==2880000||!audio.some(x=>x))throw Error('audio')
    const key=randomUUID()
    jobs.set(key,{user:u.userId,audio,state:'ready',until:Date.now()+1800000})
    return res.json({id:key,story,keys,audio:audio.toString('base64')})
   }
   const j=jobs.get(id)
   if(!j||j.user!==u.userId)return fail(404,'ಪ್ರಾಜೆಕ್ಟ್ ಅವಧಿ ಮುಗಿದಿದೆ')
   if(action==='download'&&j.state==='done')return res.type('video/mp4').send(j.video)
   if(action==='render'&&['ready','failed'].includes(j.state)){
    if(active)return fail(409,'ಇನ್ನೊಂದು ರೆಂಡರ್ ನಡೆಯುತ್ತಿದೆ')
    if(bill(u)<5)return fail(402,'5 ಕ್ರೆಡಿಟ್ ಅಗತ್ಯ')
    active=true;j.state='rendering';j.percent=0
    render(j,req.body).then(video=>{
     bill(u,id)
     j.video=video;j.state='done';j.until=Date.now()+1800000
    }).catch(()=>{j.state='failed'}).finally(()=>{active=false})
   }
   return res.json({state:j.state,percent:j.percent})
  }catch{return fail(503,'AI, ಧ್ವನಿ ಅಥವಾ ಖಾತೆ ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ')}
 })
}
