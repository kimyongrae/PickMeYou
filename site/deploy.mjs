import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {extname,join} from 'node:path';

const account=process.env.CLOUDFLARE_ACCOUNT_ID || '019f4fcd57bffa26ae38327892b3b686';
const api='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers';
const script='/scripts/pickmeyou';
const mime={'.html':'text/html; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.mp3':'audio/mpeg','.svg':'image/svg+xml','.png':'image/png'};
const manifest={},files=new Map();
async function collect(dir,prefix=''){
 for(const ent of await readdir(dir,{withFileTypes:true})){
   const file=join(dir,ent.name),path=prefix+'/'+ent.name;
   if(ent.isDirectory()){await collect(file,path);continue;}
   const ext=extname(file);
   if(!ent.isFile()||!mime[ext])throw Error('Unexpected public file '+file);
   const buffer=await readFile(file);
   const hash=createHash('sha256').update(buffer.toString('base64')+ext).digest('hex').slice(0,32);
   manifest[path]={hash,size:buffer.length};files.set(hash,{file,ext});
 }
}
async function call(path,token,body){
 const form=body instanceof FormData;
 const response=await fetch(api+path,{method:path===script?'PUT':'POST',headers:{Authorization:'Bearer '+token,...(form?{}:{'Content-Type':'application/json'})},body:form?body:JSON.stringify(body)});
 const data=await response.json();
 if(!response.ok||!data.success)throw Error('Cloudflare '+response.status+' '+JSON.stringify(data.errors));
 return data.result;
}
async function upload({jwt,buckets}){
 if(!buckets.length)return jwt;
 let completed;
 for(const group of buckets){
   const form=new FormData();
   for(const key of group){
    const {file,ext}=files.get(key);
    const content=(await readFile(file)).toString('base64');
    form.append(key,new Blob([content],{type:mime[ext]}),key);
   }
   const result=await call('/assets/upload?base64=true',jwt,form);
   if(result?.jwt)completed=result.jwt;
 }
 if(!completed)throw Error('Cloudflare did not acknowledge the complete upload.');
 return completed;
}
await collect('dist');
if(process.argv.includes('--manifest')){
 console.log(JSON.stringify(manifest));
}else if(process.argv.includes('--connector-upload')){
 // The connected API supplies a scoped upload session through stdin, never via argv.
 if(process.stdin.isTTY)process.stdin.setRawMode(true);
 process.stdin.setEncoding('utf8');
 console.log('READY');
 let data='';
 process.stdin.on('data',async part=>{
   data+=part;
   if(!/[\r\n]/.test(data))return;
   process.stdin.pause();
   try{console.log('COMPLETE='+await upload(JSON.parse(data.trim())));process.exit(0);}
   catch(e){console.log('UPLOAD_ERROR='+e.message);process.exit(1);}
 });
}else{
 const token=process.env.CLOUDFLARE_API_TOKEN;
 if(!token)throw Error('Set CLOUDFLARE_API_TOKEN to deploy to the existing pickmeyou Worker.');
 const session=await call(script+'/assets-upload-session',token,{manifest});
 const jwt=await upload(session);
 const config=JSON.parse(await readFile('site/asset-config.json','utf8'));
 config._headers=await readFile('site/headers.txt','utf8');
 const form=new FormData();
 form.append('metadata',new Blob([JSON.stringify({main_module:'worker.mjs',compatibility_date:'2025-04-01',bindings:[{type:'assets',name:'ASSETS'}],assets:{jwt,config}})],{type:'application/json'}));
 form.append('worker.mjs',new Blob([await readFile('.test-results/worker.mjs')],{type:'application/javascript+module'}),'worker.mjs');
 const result=await call(script,token,form);
 console.log('Deployed '+result.id+' to the existing domain.');
}
