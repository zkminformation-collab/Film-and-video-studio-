export type Reader={
  provider:string
  firstKey:()=>Promise<string|undefined>
  readByte:(key:string)=>Promise<boolean>
  close:()=>void
}
export async function checkStorage(open:()=>Reader){
  let reader:Reader
  try{reader=open()}catch{return {configured:false,provider:'unknown',status:'missing'}}
  const result=(status:string)=>({configured:true,provider:reader.provider,status})
  let listing=true
  try{
    const key=await reader.firstKey()
    if(!key)return result('empty')
    listing=false
    if(!key.startsWith('scene-pipeline/'))return result('invalid')
    return result(await reader.readByte(key)?'read':'invalid')
  }catch(error){
    const code=(error as { $metadata?:{httpStatusCode?:number} })?.$metadata?.httpStatusCode
    if(code===403)return result(listing?'listDenied':'readDenied')
    if(code===404)return result(listing?'bucketMissing':'notFound')
    return result('unreachable')
  }finally{reader.close()}
}
