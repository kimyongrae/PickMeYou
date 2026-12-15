import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';

const root=resolve('dist');
const editor = process.argv.includes('--edit-copy') ? (await import('./site/copy-editor.mjs')).handleCopyEditor : null;
const types={'.html':'text/html; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  const path=url.pathname;
  if(editor && await editor(req,res,path))return;
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  if(!/^\/[a-zA-Z0-9./_-]*$/.test(path)||path.includes('..'))throw Error();
  if(path!=='/' && (path.endsWith('/') || path.endsWith('.html'))){
   const clean=path.replace(/\/$|\.html$/,'').replace(/^\/index$/,'/') || '/';
   res.writeHead(301,{Location:clean+url.search}).end();return;
  }
  const file=resolve(root,'.'+(path==='/'?'/index.html':extname(path)?path:path+'.html'));
  let bytes=await readFile(file);
  const locale=url.searchParams.get('copy-locale');
  if(editor && path.startsWith('/pt/') && extname(file)==='.html' && ['pt','pt-PT'].includes(locale)){
   bytes=bytes.toString('utf8').replace('<html lang="pt">','<html lang="pt" data-preview-locale="'+locale+'">');
  }
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:bytes);
 } catch {
  const content=await readFile(resolve(root,'404.html')).catch(()=>Buffer.from('Build the site with npm run build.'));
  res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'}).end(req.method==='HEAD'?undefined:content);
 }
});
server.on('error',error=>{if(error.code==='EADDRINUSE'&&!process.env.PORT)server.listen(0,'127.0.0.1');else throw error});
server.listen(Number(process.env.PORT)||5173,'127.0.0.1');
server.on('listening',()=>console.log('Local: http://127.0.0.1:'+server.address().port+(editor?'/edit-copy':'/')));
