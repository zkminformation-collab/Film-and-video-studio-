import type {Pool} from 'pg'
import type {Router} from 'express'
import {randomUUID} from 'node:crypto'
import {azureVoice, readVoice, type Voice} from './voice.ts'

export type Selection=Voice|{name:'Recording'|'Clone';id:string}
const validId=(id:unknown)=>typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)
export function selectVoice(input:unknown):Selection{
  const v=input as Selection
  if(v?.name==='Recording'||v?.name==='Clone'){
    if(!validId(v.id))throw Error('invalid voice ID')
    return {name:v.name,id:v.id}
  }
  return readVoice(input)
}
export function audioBytes(value:unknown,clone:boolean){
  if(typeof value!=='string'||value.length>19300000||!/^[a-zA-Z0-9+/]+={0,2}$/.test(value))throw Error('invalid audio')
  const pcm=Buffer.from(value,'base64')
  if(pcm.length%2||pcm.length<(clone?30:.15)*48000||pcm.length>(clone?300:5)*48000)throw Error('invalid length')
  let peak=0
  for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)))
  if(peak<50)throw Error('silent recording')
  return pcm
}
export function asWav(pcm:Buffer){
  const h=Buffer.alloc(44)
  h.write('RIFF');h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8)
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22)
  h.writeUInt32LE(24000,24);h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32)
  h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40)
  return Buffer.concat([h,pcm])
}
async function provider(path:string,method:string,body?:FormData|string){
  const key=process.env.ELEVENLABS_API_KEY
  if(!key)throw Error('Personal voice service key missing')
  const response=await fetch('https://api.elevenlabs.io/v1/'+path,{method,body,
    headers:{'xi-api-key':key,...(typeof body==='string'?{'Content-Type':'application/json'}:{})},
    signal:AbortSignal.timeout(90000),redirect:'error'})
  if(!response.ok&&!(method==='DELETE'&&response.status===404))throw Error('Personal voice service unavailable')
  return response
}
export async function owned(db:Pool,owner:string,voice:Selection){
  if(!('id' in voice))return null
  const {rows}=await db.query('SELECT wav,external_id FROM studio_scene.personal_voices WHERE id=$1 AND owner=$2 AND kind=$3',[voice.id,owner,voice.name])
  if(!rows.length)throw Error('Personal voice missing')
  return rows[0]
}
export async function speech(db:Pool,owner:string,text:string,voice:Selection|null){
  if(!voice||!('id' in voice))return azureVoice(text,voice as Voice|null)
  const row=await owned(db,owner,voice)
  if(voice.name==='Recording')return row.wav as Buffer
  const res=await provider('text-to-speech/'+encodeURIComponent(row.external_id)+'?output_format=pcm_24000','POST',
    JSON.stringify({text,model_id:'eleven_v3'}))
  const pcm=Buffer.from(await res.arrayBuffer())
  if(!/^audio\/(pcm|x-pcm|raw)|^application\/octet-stream/i.test(res.headers.get('content-type')||'')||
    pcm.length<7200||pcm.length%2||pcm.length>48000*60)throw Error('Personal voice invalid audio')
  return asWav(pcm)
}
export function mountVoices(router:Router){
  router.get('/my-voices',async(_req,res,next)=>{
    try{
      const data=await res.locals.db.query('SELECT id,label,kind FROM studio_scene.personal_voices WHERE owner=$1 ORDER BY created_at DESC',[res.locals.owner])
      res.json({voices:data.rows,cloneEnabled:Boolean(process.env.ELEVENLABS_API_KEY)})
    }catch(e){next(e)}
  })
  router.post('/my-voices',async(req,res,next)=>{
    const {label,kind,consent,pcm,noise}=req.body||{}
    if(consent!==true||!['Clone','Recording'].includes(kind)||typeof label!=='string'||!label.trim()||label.length>60)return res.sendStatus(400)
    const clone=kind==='Clone',id=randomUUID()
    let wav:Buffer
    try{wav=asWav(audioBytes(pcm,clone))}catch{return res.sendStatus(400)}
    let external:string|null=null,verification=false
    try{
      if(clone){
        const form=new FormData()
        form.set('name','ZKMAP-'+id);form.set('remove_background_noise',String(noise===true))
        form.append('files',new Blob([new Uint8Array(wav)],{type:'audio/wav'}),'sample.wav')
        const data=await (await provider('voices/add','POST',form)).json() as {voice_id:string;requires_verification?:boolean}
        if(!/^[A-Za-z0-9_-]{5,128}$/.test(data.voice_id||''))throw Error('Invalid provider response')
        external=data.voice_id;verification=!!data.requires_verification
      }
      await res.locals.db.query('INSERT INTO studio_scene.personal_voices(id,owner,label,kind,wav,external_id) VALUES($1,$2,$3,$4,$5,$6)',
        [id,res.locals.owner,label.trim(),kind,clone?null:wav,external])
      res.status(201).json({id,verification})
    }catch(e){
      if(external)await provider('voices/'+encodeURIComponent(external),'DELETE').catch(()=>{})
      next(e)
    }
  })
  router.delete('/my-voices/:id',async(req,res,next)=>{
    if(!validId(req.params.id))return res.sendStatus(400)
    const params=[req.params.id,res.locals.owner]
    try{
      const {rows}=await res.locals.db.query('SELECT external_id FROM studio_scene.personal_voices WHERE id=$1 AND owner=$2',params)
      if(!rows.length)return res.sendStatus(404)
      if(rows[0].external_id)await provider('voices/'+encodeURIComponent(rows[0].external_id),'DELETE')
      await res.locals.db.query('DELETE FROM studio_scene.personal_voices WHERE id=$1 AND owner=$2',params)
      res.sendStatus(204)
    }catch(e){next(e)}
  })
}
