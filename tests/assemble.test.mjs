import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync as run} from 'node:child_process'
import {assemble,orderJobs} from '../server/scenePipeline/assemble.mjs'
const first='11111111-0000-0000-0000-000000000000',second='22222222-0000-0000-0000-000000000000'
test('MP4 preserves requested order and intentional repetitions, rejects gaps and oversized batches',()=>{
 const rows=[{project:second},{project:first}]
 assert.deepEqual(orderJobs([first,second,first],rows),[rows[1],rows[0],rows[1]])
 assert.throws(()=>orderJobs([first],rows.slice(0,1)))
 assert.throws(()=>orderJobs(Array(121).fill(first),rows))
})
test('verified H264 and AAC join in playback order',{skip:!process.env.CHECK_MEDIA},async()=>{
 const clip=color=>run('ffmpeg',['-loglevel','error','-f','lavfi','-i','color=c='+color+':s=160x90:d=5','-f','lavfi','-i','sine=r=48000:d=5','-c:v','libx264','-c:a','aac','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'])
 await assemble(['red','blue'],clip,file=>{
  const pixel=t=>run('ffmpeg',['-v','error','-ss',t,'-i',file,'-frames:v','1','-vf','scale=1:1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'])
  assert.ok(pixel('1')[0]>200)
  assert.ok(pixel('6')[2]>200)
 })
 await assert.rejects(assemble(['bad'],()=>Buffer.from('bad'),()=>assert.fail()))
})
