import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkStorage} from '../server/scenePipeline/storageCheck.ts'
import {gpuSummary} from '../server/scenePipeline/gpuHealth.ts'
const denied=()=>{throw {$metadata:{httpStatusCode:403}}}
const reader={provider:'r2',firstKey:async()=> 'scene-pipeline/private/scene.mp4',readByte:async()=>true,close(){}}
test('one byte check releases client without exposing object names',async()=>{
 let closed=false
 assert.deepEqual(await checkStorage(()=>({...reader,close(){closed=true}})),{configured:true,provider:'r2',status:'read'})
 assert.equal(closed,true)
})
test('distinguishes empty, listing denied and object denied',async()=>{
 for(const [patch,status] of [[{firstKey:async()=>undefined},'empty'],[{firstKey:denied},'listDenied'],[{readByte:denied},'readDenied'],[{firstKey:async()=>'other/file'},'invalid']])
  assert.equal((await checkStorage(()=>({...reader,...patch}))).status,status)
 assert.equal((await checkStorage(denied)).configured,false)
})
test('confirmed read failure gates new rendering jobs',()=>{
 const check={account:'authenticated',checkedAt:new Date().toISOString(),media:true,storageConfigured:true}
 assert.equal(gpuSummary({...check,storageStatus:'readDenied'},true).ready,false)
 assert.equal(gpuSummary({...check,storageStatus:'read'},true).ready,true)
})
