import http from 'node:http';
import { onRequest } from '../functions/create.js';
const port=Number(process.env.PORT || 8080);
const host='0.0.0.0';
const allowedLogoHosts=new Set((process.env.QR_LOGO_HOSTS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
const maxConcurrent=4;
let active=0;
const reply=(res,status,body)=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});res.end(body)};
const server=http.createServer(async(req,res)=>{
  let url;
  try{url=new URL(req.url,'http://localhost')}catch{return reply(res,400,'Invalid URL')}
  if(url.pathname==='/health')return reply(res,200,'ok');
  if(url.pathname!=='/create')return reply(res,404,'Not found');
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return reply(res,405,'GET and HEAD only')}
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
