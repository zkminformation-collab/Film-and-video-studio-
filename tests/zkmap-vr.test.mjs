import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {readCartoonStoryRequest,createCartoonStoryPlan} from '../server/cartoonStoryPlan.ts'
const read=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8')
const tools=vm.createContext({URL})
vm.runInContext(read('scene-tools.js'),tools)
const scripts=[...read('vr-scenes.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
test('player parses and local tools load',()=>{assert.equal(scripts.length,2);new vm.Script(scripts.join('\n'))})
test('filtered clock crosses gaps and ends correctly',()=>{
 const parts=[[1,2],[6,8]]
 assert.equal(tools.mediaTime(parts,1),6)
 assert.equal(tools.mediaTime(parts,2.5),7.5)
 assert.equal(tools.filteredTime(parts,7.5),2.5)
 assert.equal(tools.filteredTime(parts,9),3)
})
test('two faces per frame cannot share a track, gaps remain separate',()=>{
 const groups=[],face={descriptor:[.1,.1]}
 for(const t of [0,.5,2])tools.groupFrame(groups,[face,{descriptor:[1,1]}],t,t+.5,()=>null)
 assert.equal(groups.length,2)
 assert.equal(JSON.stringify(groups[0].parts),'[[0,1],[2,2.5]]')
 const same=[];tools.groupFrame(same,[face,face],0,1,()=>null);assert.equal(same.length,2)
})
test('only supported YouTube hosts and video IDs',()=>{
 assert.equal(tools.youtubeId('https://youtu.be/MdrNJuQ137Y?si=abc'),'MdrNJuQ137Y')
 assert.throws(()=>tools.youtubeId('https://youtube.com.example/watch?v=MdrNJuQ137Y'))
})
test('ANY, ALL, no selection and end-of-range pause',()=>{
 const s=scripts[1],logic={selectedIndex:0}
 const context=vm.createContext({duration:5,id:()=>logic,people:new Map(),picker:{open:false},waiting:false,
 v:{currentTime:1.2,pause(){this.paused=true}},document:{body:{classList:{remove(){}}}},note:()=>{}})
 vm.runInContext(s.slice(s.indexOf('function merge'),s.indexOf('function renderRows'))+s.slice(s.indexOf('function allowed'),s.indexOf("v.addEventListener('timeupdate'")),context)
 assert.equal(context.chosen().length,0)
 context.people.set('A',{on:true,parts:[[0,1],[3,4]]})
 context.clips=context.chosen()
 context.finished=false
 context.allowed();assert.equal(context.v.currentTime,3)
 context.v.currentTime=4;context.allowed();assert.equal(context.v.paused,true)
 context.people.set('B',{on:true,parts:[[.5,2]]})
 assert.equal(JSON.stringify(context.chosen()),'[[0,2],[3,4]]')
 logic.selectedIndex=1
 assert.equal(JSON.stringify(context.chosen()),'[[0.5,1]]')
})
test('one minute realistic draft and AI response each plan twelve five-second shots',async()=>{
 const request=readCartoonStoryRequest({title:'River',premise:'Water returns',count:1,format:'chapters'})
 const settings={style:'Realistic 3D',durationMinutes:1,language:'Kannada',aspect:'16:9'}
 const draft=await createCartoonStoryPlan(request,settings)
 const ai=await createCartoonStoryPlan(request,settings,async()=>JSON.stringify(draft))
 assert.equal(ai.source,'gemini')
 for(const plan of [draft,ai]){
  const scenes=plan.units[0].scenes
  assert.equal(scenes.length,12)
  assert.ok(scenes.every(s=>s.seconds===5 && s.dialogue && s.imagePrompt))
  assert.equal(new Set(scenes.map(s=>s.imagePrompt)).size,12)
 }
 const legacy=await createCartoonStoryPlan(request,{...settings,style:'Cartoon'})
 assert.equal(legacy.units[0].scenes.length,3)
})
import {validate} from '../scripts/export-scenes.mjs'
test('export refuses overlapping, invalid and mismatched ranges',()=>{
 assert.equal(validate({duration:5,ranges:[[0,1],[3,4]]},5),2)
 for(const ranges of [[],[[1,2],[1,3]],[[0,8]],[[0,'4']],[[1,1]],[[-1,2]]])assert.throws(()=>validate({duration:5,ranges},5))
 assert.throws(()=>validate({duration:6,ranges:[[1,3]]},5))
})
import {stripTypeScriptTypes} from 'node:module'
test('provider check handles missing key, denial, throttling, network and a real model list shape',async()=>{
 const server=readFileSync(new URL('../server.ts',import.meta.url),'utf8')
 const source=server.slice(server.indexOf('let geminiCheck:'),server.indexOf("app.get('/api/providers/status'"))
 for(const [status,expected] of [[0,'missing_key'],[403,'denied'],[429,'limited'],[200,'connected'],[500,'unavailable']]){
   let handler,calls=0
   const ctx={apiKey:status?'test':undefined,AbortSignal,app:{get:(_path,fn)=>handler=fn},
    fetch:async()=>{calls++;return {status,ok:status===200,json:async()=>({models:[{}]})}}}
   vm.runInNewContext(stripTypeScriptTypes(source),ctx)
   for(let i=0;i<2;i++)assert.equal((await handler({},{set(){},json:o=>o})).state,expected)
   assert.equal(calls,status?1:0)
 }
})
import {renderInventory} from '../server/renderInventory.ts'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
test('render inventory isolates owners and checks local files without deleting expired media',()=>{
 const dir=mkdtempSync(join(tmpdir(),'zk-inventory-'))
 try{
  const job={verified:true,status:'completed',renderedAt:'2026-01-01T00:00:00Z',fileSizeBytes:3}
  const rows=['a','b','c'].map(id=>({id,ownerUserId:id==='b'?'two':'one',renderJob:job}))
  mkdirSync(join(dir,'renders'))
  writeFileSync(join(dir,'renders/a.mp4'),'abc')
  writeFileSync(join(dir,'cartoon-projects.json'),JSON.stringify(rows))
  const list=renderInventory(dir,'one',Date.parse(job.renderedAt)+81*86400000)
  assert.deepEqual(list.map(i=>i.id),['a','c'])
  assert.equal(list[0].remainingDays,0);assert.equal(list[0].available,true);assert.equal(list[1].available,false)
  assert.equal(readFileSync(join(dir,'renders/a.mp4'),'utf8'),'abc')
 }finally{rmSync(dir,{recursive:true,force:true})}
})
