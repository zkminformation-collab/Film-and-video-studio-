import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const html=fs.readFileSync(new URL('../public/film.html',import.meta.url),'utf8')
const script=html.split('<script>')[1].split('</script>')[0]
function setup(){
 const nodes={}
 class Field{
  value='';style={}
  append(){}
  replaceChildren(...children){this.children=children;this.value=children[0]?.value||''}
  removeAttribute(){}
  load(){}
  addEventListener(){}
  click(){this.onclick()}
  querySelectorAll(){return []}
  reportValidity(){return true}
  async decode(){}
 }
 const get=id=>nodes[id]??=new Field()
 for(const [,key,value] of html.matchAll(/<textarea[^>]*id="(\w+)"[^>]*>([^<]*)<\/textarea>/g))get(key).value=value
 get('titleBox').value='test';get('mins').value='10';get('engine').value='openai'
 const context=vm.createContext({document:{getElementById:get,createElement:()=>new Field(),querySelectorAll:()=>[]},Option:class{constructor(label,value){this.value=String(value)}},Image:Field,confirm:()=>true,AbortSignal})
 vm.runInContext(script,context)
 return {get,context,run:s=>vm.runInContext(s,context)}
}
test('character changes remain scoped to their scenes and exports',()=>{
 const {run,get}=setup()
 assert.equal(run('film.characters.length'),20)
 assert.equal(run('film.scenes.length'),120)
 run("inputs.clothes.value='red silk';inputs.clothes.oninput()")
 assert.equal(run('film'),null)
 get('person').value='ದ್ರೌಪದಿ';get('person').onchange()
 assert.notEqual(run('inputs.clothes.value'),'red silk')
 get('plan').click()
 assert.equal(run('film.characters[0].clothes'),'red silk')
 assert.ok(run("film.scenes.every(s=>s.roles.includes(1)===s.description.includes('red silk'))"))
})
test('mocked AI call omits local photo and blocks built-in fallback',async()=>{
 const {get,context,run}=setup()
 run("setPhoto(person.value,'data:image/jpeg;base64,private','local')")
 let provider='Studio Image Engine (Built-in)',body
 context.fetch=async(url,o)=>{body=o.body;return {ok:true,json:async()=>({success:true,image:{provider,url:'/api/library-uploads/img-ab.png'}})}}
 await get('make').onclick()
 assert.ok(!body.includes('private'))
 assert.equal(JSON.parse(body).style,'Photorealistic')
 assert.equal(run('profile(person.value).source'),'local')
 assert.match(get('notice').textContent,/AI/)
 provider='OpenAI (GPT-Image-1)'
 await get('make').onclick()
 assert.equal(get('preview').src,'/api/library-uploads/img-ab.png')
 assert.throws(()=>run("verifiedImage({success:true,image:{provider:'OpenAI (test)',url:'https://example.org/a.png'}},'openai')"))
})
test('lock protects the selected reference, invalidates stale plans and can be released',async()=>{
 const {run,get}=setup()
 run("setPhoto(person.value,'data:image/jpeg;base64,first','local')")
 await get('faceLock').onclick()
 assert.equal(get('photo').disabled,true)
 run("setPhoto(person.value,'data:image/jpeg;base64,second','local')")
 get('plan').click()
 assert.equal(run("film.lockedRoles.join()"),'1')
 assert.equal(run('film.characters[0].image'),'data:image/jpeg;base64,first')
 assert.ok(run("film.scenes.filter(s=>s.roles.includes(1)).every(s=>s.description.includes('Preserve faces'))"))
 await get('faceLock').onclick()
 assert.equal(run('film'),null)
 assert.equal(get('photo').disabled,false)
})
test('per-character defaults and scene overrides stay separate',()=>{
 const {get,run}=setup()
 get('action').value='walk';get('action').oninput()
 get('person').value='ದ್ರೌಪದಿ';get('person').onchange()
 assert.equal(get('action').value,'idle')
 get('scriptBox').value='1:run,3:guard|move|ಬನ್ನಿ\n1|stop|ನಿಲ್ಲಿ'
 get('plan').click()
 assert.equal(run('film.scenes[0].motions[0].action'),'run')
 assert.equal(run('film.scenes[0].motions[1].action'),'guard')
 assert.equal(run('film.scenes.at(-1).motions[0].action'),'walk')
 assert.ok(run("film.scenes[0].description.includes('run')"))
 get('scriptBox').value='1:jump|test|ಬನ್ನಿ'
 assert.throws(()=>run('build()'))
})
test('20 voice settings, explicit speaker, dialogue-free cuts and independent edits',()=>{
 const {get,run}=setup()
 assert.equal(run('new Set(film.characters.map(p=>JSON.stringify(p.voice))).size'),20)
 assert.equal(run('film.scenes[20].speakerId'),3)
 assert.equal(run('film.scenes[1].voice'),null)
 get('person').value='ಕೃಷ್ಣ';get('person').onchange()
 get('speechRate').value='15';get('speechRate').oninput()
 get('plan').click()
 assert.equal(run('film.scenes[20].voice.rate'),15)
 assert.notEqual(run('film.scenes[0].voice.rate'),15)
 get('scriptBox').value='1,3|ರಥ|ನಿಲ್ಲಿಸು|2'
 assert.throws(()=>run('build()'))
})
test('voice clone binds to character while original take overrides only one scene',()=>{
 const {run,context,get}=setup()
 context.window={dispatchEvent(){}}
 context.Event=class{}
 run("globalThis.applyOwn=("+html.split('window.myCast=')[1].split('function voiceFor')[0]+")")
 run("applyOwn.assign({name:'Clone',id:'c'})")
 run("applyOwn.assign({name:'Recording',id:'r'},'0001')")
 assert.equal(run('film.scenes[0].voice.id'),'r')
 assert.equal(run('film.scenes[10].voice.id'),'c')
 assert.equal(run('film.scenes[20].voice.name'),'Gagan')
 assert.equal(run('film.scenes[1].voice'),null)
 get('scriptBox').value='1|ರಥ|ಬೇರೆ ಮಾತು'
 get('plan').click()
 assert.equal(run('film.scenes[0].voice.id'),'c')
 run("applyOwn.release('c')")
 assert.equal(run('film.scenes[0].voice.name'),'Gagan')
})
test('environment ranges, keyword inference and selective reset',()=>{
 const {get,run}=setup()
 get('fromShot').value='2';get('toShot').value='4';get('place').value='1'
 get('setEnv').click()
 assert.equal(run('film.scenes.filter(s=>s.environment).length'),3)
 assert.match(run('film.scenes[1].description'),/palace/)
 get('place').value='0'
 get('autoEnv').click()
 assert.match(run('film.scenes[1].description'),/palace/)
 assert.equal(run('film.scenes[80].environment.daytime'),'night')
 assert.equal(run('film.scenes[100].environment.place'),'quiet lakeshore')
 get('undoEnv').click()
 assert.equal(run('film.scenes.filter(s=>s.environment).length'),117)
 get('fromShot').value='0';get('setEnv').click()
 assert.equal(run('film.scenes.filter(s=>s.environment).length'),117)
})
test('full length film can apply environment without exceeding video prompt limit',()=>{
 const {get,run}=setup()
 get('mins').value='180';get('plan').click()
 get('landmark').value='ದ'.repeat(100);get('allEnv').click()
 assert.equal(run('film.scenes.length'),2160)
 assert.ok(run('film.scenes.every(s=>s.environment&&s.description.length<=1000)'))
})
test('POV switches isolate generated frames, keep dialogue and restore original',async()=>{
 const {run,get}=setup()
 const {requestFor}=await import('../src/film/frame-api.mjs')
 run("film.scenes[0].still={url:'original'};film.scenes[0].lipSync={x:.5};film.characters[0].clothes='unique viewer outfit'")
 get('role').value='1';get('pov').checked=true;get('pov').onchange()
 assert.equal(run('film.povId'),1)
 assert.ok(run('selected().every(r=>r.povId===1&&!r.still&&!r.lipSync)'))
 assert.equal(run('selected()[0].dialogue'),run('sourceFilm.scenes[0].dialogue'))
 assert.doesNotMatch(requestFor(run('film'),run('selected()[0]'),'openai').prompt,/unique viewer outfit/)
 run("selected()[0].still={url:'new'}")
 get('role').value='3';get('role').onchange()
 assert.equal(run('selected()[0].still'),undefined)
 get('role').value='1';get('role').onchange()
 assert.equal(run('selected()[0].still.url'),'new')
 get('pov').checked=false;get('pov').onchange()
 assert.equal(run('selected()[0].still.url'),'original')
})
