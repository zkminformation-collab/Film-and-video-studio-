import http from 'node:http'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const pages=new Map([['/',['text/html; charset=utf-8',readFileSync('index.html')]],['/vr.js',['text/javascript; charset=utf-8',gunzipSync(readFileSync('vr.gz'))]],['/health',['text/plain','ok']],['/license',['text/plain',readFileSync('licenses.txt')]]])
http.createServer((req,res)=>{
 const item=pages.get(req.url.split('?')[0])
 if(!item||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':item[0],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; media-src blob:; img-src blob: data:; worker-src 'self' blob:; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'"})
 res.end(item[1])
}).listen(process.env.PORT||3210,'0.0.0.0')
