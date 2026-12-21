import {layout} from './layout.mjs'
import assert from 'node:assert/strict'
for(const W of [960,1280,1920]){
 const H=W*9/16
 for(const [w,h] of [[720,1280],[1280,720],[1080,1080]]){
  for(const mode of ['flat','sbs','half','tb']){
   const [l,r]=layout(w,h,W,H,mode)
   assert(l[4]>=0&&l[4]+l[6]<=W/2+.0001&&l[5]>=-.0001&&l[7]<=H+.0001)
   assert.equal(r[4]-l[4],W/2)
   assert.equal(r[0],['sbs','half'].includes(mode)?w/2:0)
   assert.equal(r[1],mode==='tb'?h/2:0)
   assert.deepEqual(layout(w,h,W,H,mode,1,true)[0].slice(0,4),r.slice(0,4))
  }
 }
}
console.log('36 source and output layouts passed')
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const html=readFileSync('index.html','utf8')
const js=readFileSync('app.mjs','utf8')
for(const m of js.matchAll(/\$\('([a-zA-Z]+)'\)/g))assert(html.includes('id="'+m[1]+'"'),m[1])
assert(gunzipSync(readFileSync('vr.gz')).length>10000)
console.log('UI and bundle checked')
import {createHash} from 'node:crypto'
import {readdirSync} from 'node:fs'
import {Script} from 'node:vm'
for(const [name,digest] of Object.entries({'model.onnx':'fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d','ort-wasm-simd-threaded.wasm':'207d02be4591c156b0a98f024f3d58005b5b04c92274d759fb390338c63559ea'})){
 const stream=Buffer.concat(readdirSync('binary').filter(f=>f.startsWith(name+'.gz.')).sort().map(f=>readFileSync('binary/'+f)))
 assert.equal(createHash('sha256').update(gunzipSync(stream)).digest('hex'),digest)
}
const screen=readFileSync('cinema/index.html','utf8')
const scripts=['main.js','tools.js','sphere.js'].map(f=>readFileSync('cinema/'+f,'utf8')).join('\n;')
new Script(scripts)
for(const m of scripts.matchAll(/\bid\(['"]([a-zA-Z]+)['"]\)/g))assert(screen.includes('id="'+m[1]+'"'),m[1])
assert.equal(screen.split('id="mode">')[1].split('</select>')[0].match(/<option>/g).length,9)
console.log('Cinema modes, controls, scripts and both model assets verified')
import {checkClip,aviInfo,sizeText} from './imports.mjs'
assert(html.includes('multiple accept')&&html.includes('.mkv')&&html.includes('.avi'))
checkClip(0,10800,10800)
checkClip(120,10920,12000)
for(const params of [[0,10801,12000],[0,0,3],[1,4,3],[-1,3,4]])assert.throws(()=>checkClip(...params))
assert.equal(sizeText(2**30),'1.00 GB')
assert.equal(await aviInfo(new Blob(['broken'])),null)
console.log('Multi-select and 3-hour trim checks passed')
