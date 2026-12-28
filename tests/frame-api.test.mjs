import test from 'node:test'
import assert from 'node:assert/strict'
import {requestFor,parseFrame,range} from '../src/film/frame-api.mjs'
test('only prompt fields leave the browser',()=>{
 const film={title:'Kuru',characters:[{name:'Arjuna',hair:'black',clothes:'armour',image:'private-portrait'},{name:'unselected'}]}
 const data=requestFor(film,{roles:[1],id:'0001',description:'walk'},'flux')
 assert.match(data.prompt,/walk[\s\S]*Arjuna, black, armour/)
 assert.doesNotMatch(JSON.stringify(data),/private-portrait|unselected/)
 assert.equal(data.requireGeneratedImage,true)
 assert.equal(data.count,1)
 assert.equal(data.aspectRatio,'16:9')
})
test('reject built-in, unexpected provider and external image URLs',()=>{
 const img={url:'/api/library-uploads/img-1-x.png',provider:'OpenAI (GPT-Image-1)'}
 const parse=i=>parseFrame({success:true,images:[i]},'openai')
 assert.equal(parse(img).url,img.url)
 for(const provider of ['Studio Image Engine (Built-in)','Black Forest Labs (FLUX)'])assert.throws(()=>parse({...img,provider}))
 assert.throws(()=>parse({...img,url:'https://example.com/picture.png'}))
})
test('filtered ranges preserve original scene IDs and enforce batch limit',()=>{
 const rows=Array.from({length:130},(_,n)=>({id:String(2*n+1)}))
 assert.deepEqual(range(rows,'3',2),[{id:'3'},{id:'5'}])
 for(const n of [0,1.2,121,NaN])assert.deepEqual(range(rows,'1',n),[])
 assert.equal(range(rows,'1',120).length,120)
 assert.equal(range(rows,'259',2).length,0)
})
test('background plate contains the environment without actors or reference media',async()=>{
 const {plateRequest}=await import('../src/film/frame-api.mjs')
 const request=plateRequest('film',{place:'forest',cue:'forest, dawn',image:'secret'},'flux')
 assert.equal(request.folder,'Backgrounds')
 assert.match(request.prompt,/forest, dawn/)
 assert.doesNotMatch(JSON.stringify(request),/secret/)
 assert.equal(request.requireGeneratedImage,true)
})
