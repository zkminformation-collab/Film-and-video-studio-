import test from 'node:test'
import assert from 'node:assert/strict'
import {syncRequest,targetFor,getSyncedVideo,syncApi} from '../server/scenePipeline/lipSync.ts'
import {validateBatch} from '../src/film/video-api.mjs'
const target={speakerId:3,x:.5,y:.25}
test('maps the chosen face to the first frame, preserving trailing silence',()=>{
 const body=syncRequest(target,854,480,'video','audio')
 assert.deepEqual(body.options.active_speaker_detection,{auto_detect:false,frame_number:0,coordinates:[427,120]})
 assert.equal(body.options.sync_mode,'silence')
 assert.equal(syncRequest({speakerId:1,x:null,y:null},640,480,'v','a').options.active_speaker_detection.auto_detect,true)
})
test('invalid points or ambiguous speakers stop generation',()=>{
 for(const bad of [{x:2},{y:null},{x:NaN},{speakerId:0},{speakerId:21}])assert.throws(()=>targetFor({...target,...bad}))
 const row={id:'0001',roles:[1,3],description:'two',speakerId:3,dialogue:'ನಿಲ್ಲು',still:{url:'frame'},lipSync:target}
 const verify=r=>validateBatch({lockedRoles:[]},[r])
 verify(row)
 assert.throws(()=>verify({...row,speakerId:1}))
 assert.throws(()=>verify({...row,lipSync:{...target,x:null,y:null}}))
})
test('reject untrusted output links before downloading',async()=>{
 await assert.rejects(getSyncedVideo('https://sync.so.example.invalid/test.mp4'))
 await assert.rejects(getSyncedVideo('http://assets.sync.so/clip.mp4'))
})
test('mock provider submission, poll and MP4 delivery',async t=>{
 const key=process.env.SYNC_API_KEY
 t.after(()=>{if(key==null)delete process.env.SYNC_API_KEY;else process.env.SYNC_API_KEY=key})
 process.env.SYNC_API_KEY='test-only'
 const id='sample-123',outputUrl='https://assets.sync.so/clip.mp4'
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(String(url)===outputUrl){
   assert.equal(opts.headers,undefined)
   return new Response(Buffer.from('0000ftypTEST'))
  }
  assert.equal(opts.headers['x-api-key'],'test-only')
  if(opts.method==='POST')return Response.json({id,status:'PENDING'})
  assert.equal(url,'https://api.sync.so/v2/generate/'+id)
  return Response.json({id,status:'COMPLETED',outputUrl})
 })
 const job=await syncApi(null,syncRequest(target,640,480,'v','a'))
 const result=await syncApi(job.id)
 assert.equal((await getSyncedVideo(result.outputUrl)).length,12)
})
