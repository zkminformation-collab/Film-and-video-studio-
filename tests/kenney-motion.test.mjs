import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read = name => JSON.parse(readFileSync('asset-packs/extended/'+name+'.json','utf8'))
test('Kenney media covers the sixteen pack titles visible on the official landing page in December 2026',()=>{
 const titles = new Set(Object.keys(read('inventory')).map(x=>x.split('/').pop()))
 for(const title of ['Tiny City','Mini Skate','City Kit - Roads','Skyboxes Space','Tiny Factory','City Kit - Industrial','Scribble Platformer Expansion','Pattern Pack Extra','Crosshair Pack','Domino Pack','Mini Dungeon','Skyboxes','Mini Forest','Input Prompts','Modular Cave Kit','Tiny Farm'])
   assert.ok(titles.has(title),title)
})
test('motion clips and supplemental audio are indexed with unique media paths',()=>{
 const files=read('files')
 assert.equal(new Set(files.map(x=>x[1])).size,files.length)
 for(const name of ['walk','jump','run'])
   assert.ok(files.some(([,path])=>path.endsWith('Animations/GLB format/'+name+'.glb')))
 for(const [,path,seconds] of files) {
   assert.ok(path.startsWith('extra/')&&!path.split('/').includes('..'))
   if(path.endsWith('.ogg'))assert.ok(seconds>0)
 }
})
