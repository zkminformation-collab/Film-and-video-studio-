export type Target = {speakerId:number; x:number|null; y:number|null}
export function targetFor(value:unknown):Target {
  const p=value as Target
  const valid=(v:number|null)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1
  if(!p||!Number.isInteger(p.speakerId)||p.speakerId<1||p.speakerId>20||
    !((p.x===null&&p.y===null)||(valid(p.x)&&valid(p.y))))throw Error('Lip Sync invalid target')
  return {speakerId:p.speakerId,x:p.x,y:p.y}
}
export function syncRequest(target:Target,width:number,height:number,video:string,audio:string){
  const {x,y}=targetFor(target)
  if(![width,height].every(n=>Number.isInteger(n)&&n>0))throw Error('Lip Sync invalid frame size')
  const selection=x===null||y===null?{auto_detect:true}:
    {auto_detect:false,frame_number:0,coordinates:[Math.round(x*(width-1)),Math.round(y*(height-1))]}
  return {model:'lipsync-2',input:[{type:'video',url:video},{type:'audio',url:audio}],
    options:{sync_mode:'silence',active_speaker_detection:selection}}
}
export async function syncApi(id:string|null,request?:ReturnType<typeof syncRequest>){
  const key=process.env.SYNC_API_KEY
  if(!key)throw Error('Lip Sync API key missing')
  const valid=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_-]{6,128}$/.test(v)
  if(id!==null&&!valid(id))throw Error('Lip Sync invalid ID')
  const res=await fetch('https://api.sync.so/v2/generate'+(id?'/'+id:''),{
    method:id?'GET':'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},
    body:id?undefined:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error('Lip Sync '+(id?'poll':'submission')+' HTTP '+res.status)
  const data=await res.json() as {id:string;status:string;outputUrl?:string}
  if(!valid(data.id)||(id&&data.id!==id))throw Error('Lip Sync invalid response ID')
  return data
}
export async function getSyncedVideo(output?:string){
  if(!output)throw Error('Lip Sync invalid output')
  const url=new URL(output)
  const allowed=(process.env.SYNC_OUTPUT_HOSTS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)
  if(url.protocol!=='https:'||url.username||url.password||url.port||
    !(url.hostname.endsWith('.sync.so')||allowed.includes(url.hostname)))throw Error('Lip Sync invalid output host; check SYNC_OUTPUT_HOSTS')
  const response=await fetch(url,{signal:AbortSignal.timeout(45000),redirect:'error'})
  if(!response.ok||!response.body)throw Error('Lip Sync download HTTP '+response.status)
  const chunks:Uint8Array[]=[]
  let length=0
  for await(const chunk of response.body as unknown as AsyncIterable<Uint8Array>){
    length+=chunk.length
    if(length>35*1024*1024)throw Error('Lip Sync invalid output size')
    chunks.push(chunk)
  }
  const bytes=Buffer.concat(chunks)
  if(bytes.toString('ascii',4,8)!=='ftyp')throw Error('Lip Sync invalid MP4')
  return bytes
}
