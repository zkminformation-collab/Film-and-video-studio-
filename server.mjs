import http from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const pages=new Map([['/',['text/html; charset=utf-8',readFileSync('index.html')]],['/vr.js',['text/javascript; charset=utf-8',gunzipSync(readFileSync('vr.gz'))]],['/health',['text/plain','ok']],['/license',['text/plain',readFileSync('licenses.txt')]]])
for(const f of ['index.html','main.js','rolelogic.js','roles.js','tools.js','sphere.js','ort.wasm.min.js','ort-wasm-simd-threaded.mjs','Credits.txt','Apache-2.txt','ORT-License.txt']){
 const mime=f.endsWith('.html')?'text/html':f.endsWith('.txt')?'text/plain':'text/javascript'
 pages.set('/cinema/'+f,[mime+'; charset=utf-8',readFileSync('cinema/'+f)])
}
pages.set('/cinema/',pages.get('/cinema/index.html'))
for(const name of ['model.onnx','ort-wasm-simd-threaded.wasm']){
 const parts=readdirSync('binary').filter(f=>f.startsWith(name+'.gz.')).sort()
 pages.set('/cinema/'+name,[name.endsWith('.wasm')?'application/wasm':'application/octet-stream',Buffer.concat(parts.map(f=>readFileSync('binary/'+f))),true])
}
http.createServer((req,res)=>{
 const item=pages.get(req.url.split('?')[0])
 if(!item||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':item[0],...(item[2]?{'Content-Encoding':'gzip','Cache-Control':'public,max-age=86400'}:{'Cache-Control':'no-store'}),'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self' blob: 'wasm-unsafe-eval'; style-src 'unsafe-inline'; media-src blob:; img-src blob: data:; worker-src 'self' blob:; connect-src 'self' blob: https://huggingface.co https://*.huggingface.co https://*.hf.co; frame-ancestors 'none'; base-uri 'none'"})
 res.end(item[1])
}).listen(process.env.PORT||3210,'0.0.0.0')
