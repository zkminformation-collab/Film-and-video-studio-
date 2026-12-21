import {gunzipSync} from 'node:zlib'
import http from 'node:http'
import {readFileSync} from 'node:fs'
import {timingSafeEqual,createHash} from 'node:crypto'
const index=readFileSync('index.html'),js=readFileSync('studio.js')
const editor=gunzipSync(readFileSync('editor.gz')),rabbit=gunzipSync(readFileSync('pihu.gz'))
const demo=readFileSync('pihu.mp4')
const key=process.env.GEMINI_API_KEY, pass=process.env.STUDIO_ACCESS_CODE
const ready=Boolean(key&&pass&&pass.length>=16)
const hash=s=>createHash('sha256').update(s).digest()
let busy=false,next=0
http.createServer(async(req,res)=>{
 const send=(status,body,type='text/plain; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob:; img-src 'self' blob:; style-src 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"});res.end(body)}
 if(req.method==='GET'||req.method==='HEAD'){
  if(req.url==='/Pihu.mp4'){
   res.setHeader('Accept-Ranges','bytes')
   const part=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
   if(part){
    const start=Number(part[1]),end=part[2]?Math.min(Number(part[2]),demo.length-1):demo.length-1
    if(start>end)return send(416,'')
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+demo.length)
    res.setHeader('Content-Length',end-start+1)
    return send(206,demo.subarray(start,end+1),'video/mp4')
   }
   res.setHeader('Content-Length',demo.length)
   return send(200,demo,'video/mp4')
  }
  if(req.url==='/editor.js')return send(200,editor,'text/javascript')
  if(req.url==='/Pihu.glb')return send(200,rabbit,'model/gltf-binary')
  if(req.url==='/licenses')return send(200,readFileSync('licenses.txt'))
  if(req.url==='/health')return send(200,'ok')
  if(req.url==='/status')return send(200,JSON.stringify({ready}),'application/json')
  if(req.url==='/studio.js')return send(200,js,'text/javascript')
  if(req.url.split('?')[0]==='/')return send(200,index,'text/html; charset=utf-8')
 }
 if(req.method!=='POST'||req.url!=='/generate')return send(404,'')
 if(!ready)return send(503,'disabled')
 if(!timingSafeEqual(hash(req.headers['x-studio-code']||''),hash(pass)))return send(403,'denied')
 if(req.headers['content-type']!=='application/json')return send(415,'')
 let locked=false
 try{
  let size=0,parts=[]
  for await(const chunk of req){size+=chunk.length;if(size>6000000)return send(413,'');parts.push(chunk)}
  const {prompt,reference,approved}=JSON.parse(Buffer.concat(parts).toString())
  if(approved!==true||typeof prompt!=='string'||!prompt.trim()||prompt.length>4500)return send(400,'')
  const input=[{type:'text',text:prompt}]
  if(reference){
   if(typeof reference!=='string'||!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(reference))return send(400,'')
   input.unshift({type:'image',mime_type:reference.split(';')[0].slice(5),data:reference.split(',')[1]})
  }
  if(busy||Date.now()<next)return send(429,'')
  busy=locked=true;next=Date.now()+60000
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{method:'POST',headers:{'x-goog-api-key':key,'content-type':'application/json'},body:JSON.stringify({model:'gemini-omni-1.2-flash',input,response_format:{type:'video',aspect_ratio:'9:16',resolution:'720p',duration:'8s'}}),signal:AbortSignal.timeout(240000)})
  if(!response.ok)return send(response.status===429?429:502,'provider')
  const data=await response.json()
  const clip=data.steps?.filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).find(v=>v.type==='video'&&v.mime_type==='video/mp4'&&v.data)
  const mp4=Buffer.from(clip?.data||'','base64')
  if(mp4.length<32||mp4.toString('ascii',4,8)!=='ftyp')return send(502,'no_video')
  send(200,mp4,'video/mp4')
 }catch{send(locked?502:400,'failed')}finally{if(locked)busy=false}
}).listen(process.env.PORT||3210,'0.0.0.0')
