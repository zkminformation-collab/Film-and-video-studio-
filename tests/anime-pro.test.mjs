import {installAnime} from '../server/anime.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const original=process.cwd()
const dir=fs.mkdtempSync('/tmp/billing-')
process.chdir(dir)
const {animeCredits:bill}=await import(new URL('../server/razorpayStore.ts?fixture',import.meta.url))
fs.mkdirSync('.data')
const user={userId:'abc',email:'abc@example.com'}
fs.writeFileSync('.data/billing-db.json',JSON.stringify({creditTransactions:[{...user,creditsDelta:5,createdAt:new Date().toISOString()}]}))
assert.equal(bill(user),5)
let route
const audio=Buffer.alloc(48000*50)
for(let i=0;i<audio.length/2;i++)audio.writeInt16LE(3000*Math.sin(i/12),i*2)
const ai={models:{generateContent:async()=>({text:JSON.stringify({keys:Array(12).fill({}),story:'test'}),candidates:[{content:{parts:[{inlineData:{data:audio.toString('base64')}}]}}]})}}
installAnime({post:(url,fn)=>route=fn},ai,async()=>user,bill)
function api(action,body){return route({params:{action},body,get(){}},{set(){},status(){return this},json:x=>x,type(){return this},send:x=>x})}
const plan=await api('plan',{prompt:'test'})
if(!plan.id)throw Error(JSON.stringify(plan))
const {id,keys}=plan
await api('render',{id,keys})
let r
do{await new Promise(resolve=>setTimeout(resolve,500));r=await api('status',{id})}while(r.state==='rendering')
assert.equal(r.state,'done')
assert.equal(bill(user),0)
assert.equal(bill(user,id),0)
assert.throws(()=>bill(user,'other'))
console.log('download bytes',(await api('download',{id})).length,'billing ok')
process.chdir(original);fs.rmSync(dir,{recursive:true,force:true})
