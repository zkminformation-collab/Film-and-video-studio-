import test from 'node:test'
import assert from 'node:assert/strict'
import {validateBatch,queueScene} from '../src/film/video-api.mjs'
const row={id:'0001',roles:[1],description:'walk',dialogue:'',still:{url:'/example'}}
const film={lockedRoles:[]}
test('silent scenes, Kannada dialogue and locked face gate',()=>{
 validateBatch(film,[row,{...row,dialogue:'ನಿಲ್ಲಿಸು'}])
 assert.throws(()=>validateBatch(film,[{...row,dialogue:'english'}]))
 assert.throws(()=>validateBatch({lockedRoles:[1]},[row]))
 assert.throws(()=>validateBatch(film,[{...row,still:null}]))
 assert.throws(()=>validateBatch(film,Array(121).fill(row)))
})
const prepared={fingerprint:'same',body:{silent:true}}
const id='12345678-0000-0000-0000-123456789abc'
test('same input submitted once, including existing failures',async()=>{
 const calls=[],projects=[]
 const api=async path=>{calls.push(path);return {id}}
 await queueScene(api,projects,prepared,()=>true)
 for(const state of ['Pending','Running','Done','Failed']){
  projects[0].state=state
  assert.equal(await queueScene(api,projects,prepared,()=>true),id)
 }
 assert.deepEqual(calls,['','/'+id+'/generate'])
})
test('stop before queued work and resume an unsubmitted project',async()=>{
 const calls=[],api=async path=>{calls.push(path);return {id}}
 await queueScene(api,[],prepared,()=>!calls.length)
 assert.deepEqual(calls,[''])
 await queueScene(api,[{fingerprint:'same',state:null,id}],prepared,()=>true)
 assert.deepEqual(calls,['','/'+id+'/generate'])
})
test('first-person narrator keeps voice without animating somebody else',()=>{
 const shot={...row,povId:1,speakerId:1,roles:[1,3],dialogue:'ನಿಲ್ಲಿಸು'}
 validateBatch(film,[shot])
 const lipSync={speakerId:1,x:0.4,y:0.5}
 assert.throws(()=>validateBatch(film,[{...shot,lipSync}]),/POV/)
 validateBatch(film,[{...shot,povId:3,lipSync}])
})
