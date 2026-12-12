import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import JSZip from 'jszip'
const root='.data/kenney'
mkdirSync(root,{recursive:true})
const json=p=>JSON.parse(readFileSync(p,'utf8'))
for(const entry of json('asset-packs/kenney/catalog.json')){
 const file='asset-packs/kenney/'+entry.file
 if(createHash('sha256').update(readFileSync(file)).digest('hex')!==entry.sha256) throw Error(file)
 execFileSync('tar',['-xJf',file,'-C',root])
}
for(const file of readdirSync('asset-packs/audio').filter(x=>x.endsWith('.tar.xz')))
 execFileSync('tar',['-xJf','asset-packs/audio/'+file,'-C',root])
execFileSync('tar',['-xJf','asset-packs/fbx/city.tar.xz','-C',root])
const durations=json('asset-packs/audio/durations.json')
const groups={Studio:[],Audio:[],Vector:[],Models:[],FBX:[],Sprites:[],Icons:[],UI:[]}
const titles=new Map()
for(const {file,title} of json('public/assets/illustrations/catalog.json'))
 titles.set(file,[...(titles.get(file)||[]),title])
for(const [file,names] of titles) groups.Studio.push([names.join(' · '),'/assets/illustrations/'+file])
for(const {file} of json('public/assets/kenney/catalog.json').packs){
 const zip=await JSZip.loadAsync(readFileSync('public/assets/kenney/'+file))
 for(const item of zip.filter(path=>/\.svg$/i.test(path))){
  const data=await item.async('string')
  if(/<script|<foreignObject|\son\w+\s*=|javascript:/i.test(data)) throw Error(item.name)
  const name='vector-'+createHash('sha256').update(data).digest('hex')+'.svg'
  writeFileSync(root+'/'+name,data)
  groups.Vector.push([file.slice(0,-4)+'/'+item.name,'/studio-media/'+name])
 }
}
for(const [dir,category] of Object.entries({'2d':'Sprites','3d':'Models',fbx:'FBX',icons:'Icons',ui:'UI',audio:'Audio'})){
 for(const name of readdirSync(root+'/'+dir,{recursive:true}).sort()){
  if(!name.endsWith(dir==='fbx'?'.fbx':dir==='3d'?'.glb':dir==='audio'?'.ogg':'.png')) continue
  const path=dir+'/'+name.split('\\').join('/')
  const row=[path.slice(dir.length+1),'/studio-media/'+path.split('/').map(encodeURIComponent).join('/')]
  if(dir==='audio'){
   if(!(durations[path]>0))throw Error(path)
   row.push(durations[path])
  }
  groups[category].push(row)
 }
}
const extra='asset-packs/extended'
for(const file of readdirSync(extra).filter(x=>x.endsWith('.tar.xz')).sort())
 execFileSync('tar',['-xJf',extra+'/'+file,'-C',root])
groups.Packs=[]
groups.Motion=[]
for(const [pack,path,seconds] of json(extra+'/files.json')){
 const row=[path.slice(6),'/studio-media/'+path.split('/').map(encodeURIComponent).join('/')]
 if(path.endsWith('.ogg')){
  if(!(seconds>0))throw Error(path)
  groups.Audio.push([...row,seconds])
 } else if(/\.(glb|gltf)$/i.test(path)) groups.Models.push(row)
 else if(path.endsWith('.svg')) groups.Vector.push(row)
 else groups.Packs.push(row)
}
for(const row of groups.Models){
 const path=decodeURIComponent(row[1].replace('/studio-media/',root+'/'))
 const data=readFileSync(path)
 const model=path.endsWith('.glb') ? JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12))) : JSON.parse(data)
 for(const {uri} of [...(model.buffers||[]),...(model.images||[])]){
  if(!uri||uri.startsWith('data:'))continue
  const target=path.slice(0,path.lastIndexOf('/')+1)+decodeURIComponent(uri)
  if(!existsSync(target)) throw Error('Missing model resource '+target)
 }
 if(model.animations?.some(a=>!/targeting pose/i.test(a.name || '')))groups.Motion.push(row)
}
groups.Motion.sort(([a],[b])=>Number(!a.endsWith('/walk.glb'))-Number(!b.endsWith('/walk.glb'))||a.localeCompare(b))
for(const [group,rows] of Object.entries(groups)){
 if(!rows.length)throw Error(group)
 for(const [,url] of rows)if(!existsSync(decodeURIComponent(url.replace('/studio-media/',root+'/').replace(/^\/assets\//,'public/assets/')))) throw Error(url)
 writeFileSync(root+'/'+group+'.json',JSON.stringify(rows))
 console.log(group,rows.length)
}
