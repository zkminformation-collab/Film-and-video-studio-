import {checkStorage,type Reader} from './storageCheck.ts'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const exec=promisify(execFile)

export async function accountProbe(token:string|undefined,request=fetch){
  if(!token?.trim())return 'missing'
  try{
    const r=await request('https://api.replicate.com/v1/account',{
      method:'GET',headers:{Authorization:'Bearer '+token.trim()},redirect:'error',signal:AbortSignal.timeout(7000)})
    if(r.status===401||r.status===403)return 'denied'
    if(r.status===429)return 'limited'
    if(!r.ok)return 'unreachable'
    const account=await r.json() as {username?:string}
    return typeof account?.username==='string'&&account.username.length?'authenticated':'unexpected'
  }catch{return 'unreachable'}
}
export async function toolsAvailable(){
  try{
    const [{stdout}]=await Promise.all([exec('ffmpeg',['-hide_banner','-encoders'],{timeout:4500}),exec('ffprobe',['-version'],{timeout:4500})])
    return /\blibx264\b/.test(stdout)&&/\baac\b/.test(stdout)
  }catch{return false}
}
export async function inspectWorker(storage:()=>Reader){
  const [account,media,bucket]=await Promise.all([accountProbe(process.env.REPLICATE_API_TOKEN),toolsAvailable(),checkStorage(storage)])
  return {account,media,storageConfigured:bucket.configured,storageStatus:bucket.status,storageProvider:bucket.provider,checkedAt:new Date().toISOString()}
}
type Report=Awaited<ReturnType<typeof inspectWorker>>
export function gpuSummary(check:Report|null|undefined,online:boolean,now=Date.now()){
  const age=now-Date.parse(check?.checkedAt??'')
  if(!online||!check||!(age>=-60000&&age<=300000))return {provider:'Replicate',account:'unknown',media:null,storageConfigured:null,checkedAt:null,ready:false}
  return {provider:'Replicate',account:check.account,storageStatus:check.storageStatus,storageProvider:check.storageProvider,media:check.media,storageConfigured:check.storageConfigured,checkedAt:check.checkedAt,
    ready:['read','empty'].includes(check.storageStatus)&&check.account==='authenticated'&&check.media===true&&check.storageConfigured===true}
}


// Web-server diagnostics are never used to approve GPU jobs.
export function webProbe(open:()=>Reader,inspect=inspectWorker){
 let pending:ReturnType<typeof inspectWorker>|undefined
 let expires=0
 return async()=>{
  if(!pending||Date.now()>=expires){
   expires=Date.now()+60000
   pending=inspect(open).catch(error=>{pending=undefined;throw error})
  }
  return {...await pending,ready:false}
 }
}
