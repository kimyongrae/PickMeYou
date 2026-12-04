import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {legacyTarget} from './site/routes.js';

const root=resolve('dist');
const types={'.html':'text/html; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  const path=url.pathname;
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  const target=legacyTarget(url,(req.headers['accept-language']||'ko').split(',')[0]);
  if(target){
   const permanent=url.searchParams.has('lang')||path.replace(/\/$/,'')==='/ko/roulette';
   url.searchParams.delete('lang');url.searchParams.delete('game');
   res.writeHead(permanent?301:302,{Location:target+(url.searchParams.size?'?'+url.searchParams:''),Vary:'Accept-Language'}).end();return;
  }
  if(!/^\/[a-zA-Z0-9./_-]*$/.test(path)||path.includes('..'))throw Error();
  if(path!=='/' && (path.endsWith('/') || path.endsWith('.html'))){
   const clean=path.replace(/\/$|\.html$/,'').replace(/^\/index$/,'/') || '/';
   res.writeHead(301,{Location:clean+url.search}).end();return;
  }
  const file=resolve(root,'.'+(path==='/'?'/index.html':extname(path)?path:path+'.html'));
  const bytes=await readFile(file);
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:bytes);
 } catch {
  const content=await readFile(resolve(root,'404.html')).catch(()=>Buffer.from('Build the site with npm run build.'));
  res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'}).end(req.method==='HEAD'?undefined:content);
 }
});
server.on('error',error=>{if(error.code==='EADDRINUSE'&&!process.env.PORT)server.listen(0,'127.0.0.1');else throw error});
server.listen(Number(process.env.PORT)||5173,'127.0.0.1');
server.on('listening',()=>console.log('Local: http://127.0.0.1:'+server.address().port+'/'));
