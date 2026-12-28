import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mountMedia,metadata,mediaKey,sweepMedia} from '../server/scenePipeline/media20.mjs'
const id='12345678-0000-0000-0000-123456789abc'
test('only supported non-empty media within 1 GiB',()=>{
 const data={name:'film.mp4',title:'film',mime:'video/mp4',bytes:1073741824}
 assert.ok(metadata(data))
 for(const patch of [{bytes:0},{bytes:1073741825},{mime:'text/html'},{mime:'audio/unknown'}])assert.equal(metadata({...data,...patch}),null)
 assert.throws(()=>mediaKey('../other'))
})
test('only expired backup key removed, failures keep the record for retry',async()=>{
 let fail=true,removed=0
 const db={query:async(sql,args)=>{
  assert.match(sql,/expires<=now\(\)/)
  if(sql.startsWith('SELECT'))return {rows:[{id}]}
  assert.deepEqual(args,[id]);removed++
 }}
 const open=()=>({close(){},async removeBackup(key){
  assert.equal(key,'studio-backups/v1/'+id)
  if(fail)throw Error()
 }})
 await sweepMedia(db,open);assert.equal(removed,0)
 fail=false;await sweepMedia(db,open);assert.equal(removed,1)
})
test('account and expiry checked before download, verified byte length required before 80-day activation',async()=>{
 const routes={},router={get:(path,fn)=>routes[path]=fn,post:(path,fn)=>routes[path]=fn}
 let status,bytes=1,updated=false
 const db={async query(sql,args){
  if(!args)return {rows:[]}
  assert.deepEqual(args,['user',id])
  assert.match(sql,/owner=\$1 AND id=\$2.*expires>now/)
  if(sql.includes('SELECT bytes'))return {rows:[{bytes:5}]}
  if(sql.startsWith('UPDATE')){
   assert.match(sql,/1920 hours/);updated=true
   return {rowCount:1,rows:[{}]}
  }
  return {rows:[]}
 }}
 mountMedia(router,async()=>db,()=>({close(){},backupSize:async()=>bytes}))
 const call=path=>routes[path]({params:{id}},{locals:{owner:'user',db},sendStatus:n=>status=n,json:()=>status=200},err=>{throw err})
 await call('/media20/:id');assert.equal(status,404)
 await call('/media20/:id/finish');assert.equal(status,422);assert.equal(updated,false)
 bytes=5;await call('/media20/:id/finish');assert.equal(status,200);assert.ok(updated)
})
