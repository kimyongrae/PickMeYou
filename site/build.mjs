import {readFile,writeFile,mkdir,readdir,copyFile,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import sharp from 'sharp';
import {origin,languages,pages,pagePath} from './routes.js';
import {messages,builtIns,europeanPortuguese} from '../messages.js';
import {render,escape} from './render.mjs';

const project=fileURLToPath(new URL('../',import.meta.url));
process.chdir(project);
const out=resolve(project,'dist');
await rm(out,{recursive:true,force:true});
await mkdir(join(out,'static'),{recursive:true});
async function put(path,body){
  const target=join(out,path);
  await mkdir(resolve(target,'..'),{recursive:true});
  await writeFile(target,body);
}
const read = file=>readFile(file,'utf8');
const template=await read('index.html');
const editorial=JSON.parse(await read('site/editorial.json'));
const codes=Object.keys(languages);
const books=Object.fromEntries(await Promise.all(codes.map(async l=>[l,JSON.parse(await read('site/content/'+l+'.json'))])));
const publisher=process.env.ADSENSE_CLIENT||'',slot=process.env.ADSENSE_SLOT||'',cmp=process.env.CMP_SCRIPT_URL||'';
const ads=Boolean(publisher||slot||cmp);
if(ads && (!/^ca-pub-\d{16}$/.test(publisher)||!/^\d+$/.test(slot)||!/^https:\/\//.test(cmp))) throw Error('Provide a valid publisher ID, slot and certified CMP script URL together.');
const config={ads,publisher,slot,cmp,google:process.env.GOOGLE_SITE_VERIFICATION||'',contact:process.env.CONTACT_EMAIL||'skhhe2003@gmail.com'};
if(!/^[^\s@?&#"<>]+@[^\s@?&#"<>]+\.[^\s@?&#"<>]+$/.test(config.contact))throw Error('Invalid contact email');
const scripts={};
async function bundle(entry,name,define={}){
 const result=await build({entryPoints:{[name]:entry},outdir:join(out,'static'),entryNames:'[name]-[hash]',chunkNames:'chunk-[hash]',bundle:true,minify:true,format:'esm',splitting:true,target:'es2022',metafile:true,define});
 const output=Object.entries(result.metafile.outputs).find(([,v])=>v.entryPoint===entry)[0];
 return '/static/'+output.split(/[\\/]/).pop();
}
const style=await bundle('style.css','site');
scripts.client=await bundle('site/client.js','client');
for(const lang of codes){
 scripts[lang]=await bundle('app.js','game-'+lang,{PAGE_LANGUAGE:JSON.stringify(lang),PAGE_MESSAGES:JSON.stringify(messages[lang]),PT_VARIANTS:JSON.stringify(lang==='pt'?europeanPortuguese:{}),ENTRY_KEYS:JSON.stringify([...builtIns])});
}
await mkdir(join(out,'assets/clay'),{recursive:true});
for(const file of await readdir('assets/clay')){
 if(!file.endsWith('.png'))continue;
 await sharp('assets/clay/'+file).resize({width:300,withoutEnlargement:true}).webp({quality:84}).toFile(join(out,'assets/clay',file.replace('.png','.webp')));
}
await mkdir(join(out,'share'),{recursive:true});
for(const key of ['wheel','ticket','dice','lotto','cards']){
 const picture=await sharp('assets/clay/'+key+'.png').resize(410,410,{fit:'contain',background:'#00000000'}).png().toBuffer();
 await sharp({create:{width:1200,height:630,channels:3,background:'#edf2fb'}}).composite([{input:picture,gravity:'centre'}]).png({palette:true}).toFile(join(out,'share',key+'.png'));
}
await copyFile('favicon.svg',join(out,'favicon.svg'));
for(const f of ['applause.mp3','dice-roll.mp3'])await copyFile('assets/'+f,join(out,'assets',f));
const xml='<?xml version="1.0" encoding="UTF-8"?>\n';
for(const lang of codes){
 const entries=[];
 for(const page of pages){
   const path=pagePath(lang,page);
   await put(path==='/'?'index.html':path.slice(1)+'.html',render({lang,page,books,editorial,template,scripts,style,config}));
   entries.push('<url><loc>'+origin+path+'</loc>'+[...codes,'x-default'].map(l=>`<xhtml:link rel="alternate" hreflang="${l}" href="${origin+pagePath(l==='x-default'?'en':l,page)}"/>`).join('')+'</url>');
 }
 await put('sitemap-'+lang+'.xml',xml+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+entries.join('\n')+'</urlset>');
}
await copyFile(join(out,'ko/roulette.html'),join(out,'index.html'));
await copyFile(join(out,'ko/roulette.html'),join(out,'roulette.html'));
await copyFile(join(out,'ko/names.html'),join(out,'names.html'));
await copyFile(join(out,'ko/dice.html'),join(out,'numbers.html'));
await copyFile('site/headers.txt',join(out,'_headers'));
await put('sitemap.xml',xml+'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+codes.map(l=>'<sitemap><loc>'+origin+'/sitemap-'+l+'.xml</loc></sitemap>').join('')+'</sitemapindex>');
await put('robots.txt','User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml\n');
const updates=JSON.parse(await read('site/updates.json'));
await put('rss.xml',xml+'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>픽미유 업데이트</title><link>'+origin+'/</link><description>픽미유 기능과 사용 방법 업데이트</description><language>ko</language><atom:link href="'+origin+'/rss.xml" rel="self" type="application/rss+xml"/>'+updates.map(u=>'<item><title>'+escape(u.title)+'</title><link>'+origin+u.path+'</link><guid isPermaLink="false">'+escape(u.id)+'</guid><pubDate>'+new Date(u.date).toUTCString()+'</pubDate><description>'+escape(u.text)+'</description></item>').join('')+'</channel></rss>');
await put('404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>404 · PickMeYou</title><main><h1>404 · Page not found</h1><p>PickMeYou</p>'+codes.map(l=>'<a lang="'+l+'" href="'+pagePath(l,'roulette')+'">'+languages[l]+'</a>').join(' · ')+'</main></html>');
if(ads)await put('ads.txt','google.com, '+publisher.slice(3)+', DIRECT, f08c47fec0942fa0\n');
console.log('Built '+codes.length*pages.length+' localized pages and '+codes.length+' language sitemaps.');
