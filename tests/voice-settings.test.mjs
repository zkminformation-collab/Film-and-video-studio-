import test from 'node:test'
import assert from 'node:assert/strict'
import {readVoice,speechMarkup} from '../server/scenePipeline/voice.ts'
test('legacy scenes keep Sapna, and Gagan supports prosody and escaped text',()=>{
 assert.match(speechMarkup('ಕನ್ನಡ'),/kn-IN-SapnaNeural/)
 const xml=speechMarkup('ಕನ್ನಡ <&>',{name:'Gagan',rate:5,pitch:-8})
 assert.match(xml,/kn-IN-GaganNeural/)
 assert.match(xml,/rate="\+5%" pitch="-8%"/)
 assert.match(xml,/&lt;&amp;&gt;/)
})
test('reject invalid voices and unsupported pitch and rate',()=>{
 for(const change of [{name:'custom'},{pitch:16},{rate:21},{pitch:-17},{rate:'0'}])
  assert.throws(()=>readVoice({name:'Sapna',rate:0,pitch:0,...change}))
})
