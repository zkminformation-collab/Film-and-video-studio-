import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const data=gunzipSync(readFileSync('pihu.gz'))
const {scene,animations}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
const mix=new T.AnimationMixer(scene)
for(const clip of animations)mix.clipAction(clip).play()
for(let t of [0,1.67,4.2,7.3]){
 mix.setTime(t);scene.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(scene)
 console.log(t,box.min.toArray().map(x=>x.toFixed(2)),box.max.toArray().map(x=>x.toFixed(2)),scene.getObjectByName('Smile')?.scale.toArray(),scene.getObjectByName('Carrot')?.position.toArray())
}
const html=readFileSync('index.html','utf8')
for(const file of ['editor-src.js','studio.js'])for(const m of readFileSync(file,'utf8').matchAll(/(?:\$|el)\('([A-Za-z]+)'\)/g))assert(html.includes('id="'+m[1]+'"'),m[1])
console.log('DOM checked')
