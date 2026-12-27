import {test} from 'node:test'
import assert from 'node:assert/strict'
import {accountProbe,toolsAvailable,gpuSummary,webProbe} from '../server/scenePipeline/gpuHealth.ts'
test('GPU check uses read-only endpoint without returning account fields',async()=>{
 let calls=0
 const status=await accountProbe('mock',async(url,options)=>{
  calls++
  assert.equal(url,'https://api.replicate.com/v1/account')
  assert.equal(options.method,'GET')
  assert.equal(options.redirect,'error')
  return Response.json({username:'sample'})
 })
 assert.equal(calls,1);assert.equal(status,'authenticated')
})
test('distinguish missing token, permission, rate limit and outage',async()=>{
 assert.equal(await accountProbe(''), 'missing')
 for(const [code,state] of [[401,'denied'],[403,'denied'],[429,'limited'],[503,'unreachable']])
  assert.equal(await accountProbe('mock',async()=>new Response(null,{status:code})),state)
 assert.equal(await accountProbe('mock',async()=>Response.json({})),'unexpected')
})
test('stale, missing and offline reports cannot start jobs',()=>{
 const h={checkedAt:new Date().toISOString(),account:'authenticated',media:true,storageConfigured:true,storageStatus:"read"}
 assert.ok(gpuSummary(h,true).ready)
 for(const patch of [{checkedAt:'invalid'},{media:false},{storageConfigured:false},{account:'denied'}])
  assert.equal(gpuSummary({...h,...patch},true).ready,false)
 assert.equal(gpuSummary(h,false).ready,false)
 assert.equal(gpuSummary(null,true).ready,false)
 assert.equal(gpuSummary(h,true,Date.now()+310000).ready,false)
})
test('local FFmpeg encoder check',{skip:process.env.CHECK_MEDIA!=='1'},async()=>assert.equal(await toolsAvailable(),true))


test('web checks share one probe and never approve jobs',async()=>{
 let count=0
 const probe=webProbe(()=>{},async()=>{count++;return {ready:true,account:'authenticated'}})
 const results=await Promise.all([probe(),probe()])
 assert.equal(count,1)
 assert.ok(results.every(r=>!r.ready))
})
test('indeterminate storage checks cannot authorize rendering',()=>{
 const h={checkedAt:new Date().toISOString(),account:'authenticated',media:true,storageConfigured:true}
 for(const storageStatus of ['listDenied','notFound',undefined,'unrecognized'])
  assert.equal(gpuSummary({...h,storageStatus},true).ready,false)
})
