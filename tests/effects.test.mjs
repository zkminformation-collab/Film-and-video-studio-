import test from 'node:test'
import assert from 'node:assert/strict'
import {validateFX,inferFX,layer,bus,visuals,sounds,rate} from '../src/film/effects.mjs'
test('each visual produces pixels and each sound produces audio',()=>{
 for(const item of visuals)assert.ok(layer({visual:[item]},item==='lightning'?1.08:1.7).some(v=>v>0),item)
 for(const item of sounds)assert.ok(bus({sound:[item],level:75}).some(v=>v!==0),item)
})
test('dialogue lowers the mix then returns it to the selected level',()=>{
 const fx={sound:['rain','battle'],level:85}
 const dry=bus(fx),ducked=bus(fx,2)
 const energy=x=>x.slice(0,rate*2).reduce((n,v)=>n+v*v,0)
 assert.ok(energy(ducked)<energy(dry)*.06)
 assert.deepEqual(dry.slice(rate*3),ducked.slice(rate*3))
 assert.equal(energy(bus({...fx,level:0})),0)
})
test('effects combine setting and script and reject unknown inputs',()=>{
 const fx=inferFX({action:'ಕುದುರೆ ಓಟ ಮತ್ತು ಬಾಣ',environment:{cue:'rain and wet surfaces'}})
 assert.deepEqual(fx.sound,['arrows','rain','hooves'])
 assert.throws(()=>validateFX({...fx,level:101}))
 assert.throws(()=>validateFX({...fx,visual:['other']}))
})
