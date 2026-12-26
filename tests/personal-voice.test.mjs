import test from 'node:test'
import assert from 'node:assert/strict'
import {owned,speech,selectVoice,audioBytes,asWav,mountVoices} from '../server/scenePipeline/myVoice.ts'
const id='11111111-1234-1234-1234-123456789abc'
const sample={name:'Recording',id}
test('direct dialogue uses owned WAV, and another account cannot select it',async()=>{
 const wav=asWav(Buffer.alloc(48000,1))
 assert.equal(wav.readUInt32LE(24),24000)
 const db={query:async(sql,args)=>{
  assert.match(sql,/owner=\$2/)
  return {rows:args[1]==='owner'?[{wav}]:[]}
 }}
 assert.deepEqual(await speech(db,'owner','ಮಾತು',selectVoice(sample)),wav)
 await assert.rejects(owned(db,'stranger',sample))
 assert.throws(()=>selectVoice({...sample,id:'external-voice'}))
})
test('silence and invalid recording lengths rejected',()=>{
 const input=n=>Buffer.alloc(n,1).toString('base64')
 assert.throws(()=>audioBytes(Buffer.alloc(9600).toString('base64'),false))
 assert.throws(()=>audioBytes(input(240002),false))
 assert.throws(()=>audioBytes(input(48000),true))
 assert.equal(audioBytes(input(240000),false).length,240000)
})
test('clone creation requires consent, uses server key, owner-scoped deletion',async t=>{
 const routes={},router={get(){},post:(p,f)=>routes.create=f,delete:(p,f)=>routes.remove=f}
 mountVoices(router)
 const before=process.env.ELEVENLABS_API_KEY
 process.env.ELEVENLABS_API_KEY='test'
 t.after(()=>{if(before===undefined)delete process.env.ELEVENLABS_API_KEY;else process.env.ELEVENLABS_API_KEY=before})
 const called=[]
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  called.push(options.method)
  assert.equal(options.headers['xi-api-key'],'test')
  if(url.includes('text-to-speech')){
   assert.equal(JSON.parse(options.body).model_id,'eleven_v3')
   return new Response(Buffer.alloc(48000,1),{headers:{'content-type':'audio/pcm'}})
  }
  return Response.json({voice_id:'private-id'})
 })
 const db={query:async(sql,args)=>{
  if(sql.startsWith('INSERT'))assert.equal(args[4],null)
  else assert.equal(args[1],'owner')
  return {rows:[{external_id:'private-id'}]}
 }}
 const res={locals:{db,owner:'owner'},status(n){this.code=n;return this},sendStatus(n){this.code=n},json(v){this.result=v}}
 const body={kind:'Clone',label:'sample',pcm:Buffer.alloc(30*48000,1).toString('base64')}
 const fail=e=>{throw e}
 await routes.create({body},res,fail)
 assert.equal(res.code,400);assert.equal(called.length,0)
 await routes.create({body:{...body,consent:true}},res,fail)
 assert.equal(res.code,201)
 assert.equal(res.result.voice_id,undefined)
 const audio=await speech(db,'owner','ನಮಸ್ಕಾರ',{name:'Clone',id})
 assert.equal(audio.length,48044)
 await routes.remove({params:{id}},res,fail)
 assert.deepEqual(called,['POST','POST','DELETE'])
})
