import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { onRequest } from '../functions/create.js';
const port=Number(process.env.PORT || 8080);
const host='0.0.0.0';
const allowedLogoHosts=new Set((process.env.QR_LOGO_HOSTS||'raw.githubusercontent.com').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
async function staticPage(req,res,url){
  let pathname;
  try{pathname=decodeURIComponent(url.pathname)}catch{return reply(res,400,'Invalid URL')}
  if(pathname.includes('\0')||pathname.includes('\\')||pathname.split('/').some(x=>x==='..'||x.startsWith('.')))return reply(res,404,'Not found');
  let file=path.resolve(dist,'.'+pathname);
  if(file!==path.resolve(dist)&&!file.startsWith(path.resolve(dist)+path.sep))return reply(res,404,'Not found');
  let info;
  try{info=await stat(file)}catch{}
  if(!info?.isFile()){
    if(path.extname(pathname)||pathname.startsWith('/assets/'))return reply(res,404,'Not found');
    file=path.join(dist,'index.html');
    try{info=await stat(file)}catch{return reply(res,503,'Frontend not available')}
  }
  const ext=path.extname(file).toLowerCase();
  res.writeHead(200,{'Content-Type':mime[ext]||'application/octet-stream','Content-Length':info.size,'Cache-Control':pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache','X-Content-Type-Options':'nosniff'});
  if(req.method==='HEAD')return res.end();
  const stream=createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
}
const maxConcurrent=4;
let active=0;
const reply=(res,status,body)=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});res.end(body)};
const server=http.createServer(async(req,res)=>{
  let url;
  try{url=new URL(req.url,'http://localhost')}catch{return reply(res,400,'Invalid URL')}
  if(url.pathname==='/health')return reply(res,200,'ok');
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return reply(res,405,'GET and HEAD only')}
  if(url.pathname!=='/create')return staticPage(req,res,url);
  const logo=url.searchParams.get('logo')||url.searchParams.get('image');
  if(logo){
    try{
      const parsed=new URL(logo);
      if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.port||!allowedLogoHosts.has(parsed.hostname.toLowerCase()))return reply(res,400,'External logo host is not enabled on this deployment');
    }catch{return reply(res,400,'Invalid logo URL')}
  }
  if(active>=maxConcurrent)return reply(res,503,'Server busy');
  active++;
  try{
    const result=await onRequest({request:new Request(url,{method:req.method})});
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(req.method==='HEAD'?undefined:Buffer.from(await result.arrayBuffer()));
  }catch{if(!res.headersSent)reply(res,500,'Unable to generate QR image');else res.end()}
  finally{active--}
});
server.requestTimeout=15000;
server.headersTimeout=10000;
server.listen(port,host,()=>console.log('Open QR Studio API listening on '+port));
