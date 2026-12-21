import {analyse,mouthAt} from './lip.mjs'
import assert from 'node:assert/strict'
import {BlobSource,Input,ALL_FORMATS} from 'mediabunny'
import {readFileSync} from 'node:fs'
const pcm=new Float32Array(8*48000)
for(let j=48000;j<96000;j++)pcm[j]=.15*Math.sin(2*Math.PI*j*350/48000)
for(let j=144000;j<192000;j++)pcm[j]=.15*Math.sin(2*Math.PI*j*3000/48000)
const motion=analyse(pcm)
assert.equal(motion.length,192)
assert(mouthAt(motion,1.2)[1]>mouthAt(motion,1.2,.4)[1])
assert(mouthAt(motion,1.5)[0]<mouthAt(motion,3.5)[0])
assert(mouthAt(motion,1.5,0,.5)[1]<mouthAt(motion,1.5)[1])
assert.equal(mouthAt(motion,7)[1],.18)
assert(motion.every(m=>Object.values(m).every(Number.isFinite)))
console.log('Pause, width, timing and sensitivity passed')
for(const file of process.argv.slice(2)){
 const check=new Input({formats:ALL_FORMATS,source:new BlobSource(new Blob([readFileSync(file)],{type:'video/mp4'}))})
 const vt=await check.getPrimaryVideoTrack(),at=await check.getPrimaryAudioTrack()
 assert(vt&&at&&vt.displayWidth===720&&vt.displayHeight===1280)
 assert(Math.abs(await vt.computeDuration()-8)<.15)
 assert(Math.abs(await at.computeDuration()-8)<.2)
 console.log(file,vt.codec,at.codec,await vt.computeDuration(),await at.computeDuration())
 check.dispose()
}
