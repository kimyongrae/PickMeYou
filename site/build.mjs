import {readFile,writeFile,mkdir,readdir,stat,copyFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import sharp from 'sharp';
import {origin,languages,pages,pagePath,shortPages,games} from './routes.js';
import {builtIns} from '../messages.js';
import {render,escape} from './render.mjs';
import {loadCopy,readOverrides} from './copy.mjs';

const project=fileURLToPath(new URL('../',import.meta.url));
process.chdir(project);
const {data:{pages:books,editorial,interface:messages}}=await loadCopy(await readOverrides(process.env.PICKMEYOU_COPY_FILE));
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
const codes=Object.keys(languages);
const publisher = process.env.ADSENSE_CLIENT || 'ca-pub-1260998752478544';
const slot = process.env.ADSENSE_SLOT || '';
const cmp = process.env.CMP_SCRIPT_URL || '';
if (!/^ca-pub-\d{16}$/.test(publisher)) throw Error('Invalid AdSense publisher ID');
if ((slot || cmp) && (!/^\d+$/.test(slot) || !/^https:\/\//.test(cmp))) {
  throw Error('Manual ads require a valid slot and certified CMP script URL together.');
}
const config={publisher,slot,cmp,google:process.env.GOOGLE_SITE_VERIFICATION||'',contact:process.env.CONTACT_EMAIL||'skhhe2003@gmail.com'};
if(!/^[^\s@?&#"<>]+@[^\s@?&#"<>]+\.[^\s@?&#"<>]+$/.test(config.contact))throw Error('Invalid contact email');
const scripts={};
const staticPath = file => '/static/' + basename(file);
async function bundle(entry,name,define={}){
 const result=await build({entryPoints:{[name]:entry},outdir:join(out,'static'),entryNames:'[name]-[hash]',chunkNames:'chunk-[hash]',bundle:true,minify:true,charset:'utf8',format:'esm',splitting:true,target:'es2022',metafile:true,define});
 const outputs=result.metafile.outputs;
 const [file, metadata]=Object.entries(outputs).find(([,v])=>v.entryPoint===entry);
 return {
   src: staticPath(file),
   imports: metadata.imports
     .filter(dep => dep.kind === 'import-statement' || outputs[dep.path]?.entryPoint === 'wheel.js')
     .map(dep => ({href:staticPath(dep.path), wheelOnly:dep.kind === 'dynamic-import'})),
 };
}
const {src:style}=await bundle('style.css','site');
scripts.client=(await bundle('site/client.js','client')).src;
// A string define stays inline instead of creating a separate data chunk for the wheel.
scripts.game=await bundle('app.js','game',{ENTRY_KEYS_JSON:JSON.stringify(JSON.stringify([...builtIns]))});
for(const lang of codes){
 const copy = {messages:messages[lang], variants:lang==='pt'?messages['pt-PT']:{}};
 const source = 'export default ' + JSON.stringify(copy) + ';';
 const hash = createHash('sha256').update(source).digest('hex').slice(0,16);
 scripts[lang] = '/static/messages-' + lang + '-' + hash + '.js';
 await put(scripts[lang],source);
}
await mkdir(join(out,'assets/clay'),{recursive:true});
const navIcons = new Set(['wheel','ticket','dice']);
const stageArt = new Set(['personal','group','team','speech','lotto','cards']);
// Remove nearly invisible alpha noise while keeping the antialiased edges.
const alphaScale = 255 / (255 - 2 * 8);
for(const file of await readdir('assets/clay')){
 if(!file.endsWith('.png'))continue;
 const name = basename(file,'.png');
 const width = navIcons.has(name) ? 96 : stageArt.has(name) ? 192 : 144;
 await sharp('assets/clay/'+file)
   .resize({width,withoutEnlargement:true})
   .linear([1,1,1,alphaScale],[0,0,0,-8*alphaScale])
   .webp({quality:84})
   .toFile(join(out,'assets/clay',name+'.webp'));
}
await mkdir(join(out,'share'),{recursive:true});
for(const key of ['wheel','ticket','dice','lotto','cards']){
 const picture=await sharp('assets/clay/'+key+'.png').resize(410,410,{fit:'contain',background:'#00000000'}).png().toBuffer();
 await sharp({create:{width:1200,height:630,channels:3,background:'#edf2fb'}}).composite([{input:picture,gravity:'centre'}]).png({palette:true}).toFile(join(out,'share',key+'.png'));
}
await copyFile('favicon.svg',join(out,'favicon.svg'));
await copyFile('favicon.ico',join(out,'favicon.ico'));
for(const f of ['applause.mp3','dice-roll.mp3'])await copyFile('assets/'+f,join(out,'assets',f));
const xml='<?xml version="1.0" encoding="UTF-8"?>\n';
for(const lang of codes){
 const feedPath = lang === 'ko' ? '/rss.xml' : '/'+lang+'/rss.xml';
 const items = games.map(page => {
   const {title,description} = books[lang][page];
   const link = origin + pagePath(lang,page);
   return '<item><title>'+escape(title)+'</title><link>'+link+'</link><guid>'+link+'</guid><description>'+escape(description)+'</description></item>';
 });
 const [channelTitle,channelDescription] = editorial[lang].about;
 await put(feedPath.slice(1),xml+'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'+
   '<title>'+escape(channelTitle)+'</title><link>'+origin+pagePath(lang,'roulette')+'</link>'+
   '<description>'+escape(channelDescription)+'</description><language>'+lang+'</language>'+
   '<atom:link href="'+origin+feedPath+'" rel="self" type="application/rss+xml"/>'+
   items.join('\n')+'</channel></rss>');
 const entries=[];
 for(const page of pages){
   const path=pagePath(lang,page);
   await put(path==='/'?'index.html':path.slice(1)+'.html',render({lang,page,books,editorial,messages,template,scripts,style,config}));
   entries.push('<url><loc>'+origin+path+'</loc>'+[...codes,'x-default'].map(l=>`<xhtml:link rel="alternate" hreflang="${l}" href="${origin+pagePath(l==='x-default'?'en':l,page)}"/>`).join('')+'</url>');
 }
 await put('sitemap-'+lang+'.xml',xml+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+entries.join('\n')+'</urlset>');
}
await copyFile(join(out,'ko/roulette.html'),join(out,'index.html'));
for (const name of shortPages) {
  const page = name === 'numbers' ? 'dice' : name;
  await copyFile(join(out, 'ko', page+'.html'), join(out, name+'.html'));
}
const htmlHeaders = [...codes.map(code=>code+'/*'), ...shortPages]
  .map(route => '/'+route+'\n  Cache-Control: public, max-age=0, must-revalidate, no-transform');
await put('_headers', (await read('site/headers.txt'))+htmlHeaders.join('\n')+'\n');
await put('sitemap.xml',xml+'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+codes.map(l=>'<sitemap><loc>'+origin+'/sitemap-'+l+'.xml</loc></sitemap>').join('')+'</sitemapindex>');
await put('robots.txt','User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml\n');
await put('404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>404 · PickMeYou</title><main><h1>404 · Page not found</h1><p>PickMeYou</p>'+codes.map(l=>'<a lang="'+l+'" href="'+pagePath(l,'roulette')+'">'+languages[l]+'</a>').join(' · ')+'</main></html>');
await put('ads.txt','google.com, '+publisher.slice(3)+', DIRECT, f08c47fec0942fa0\n');
console.log('Built '+codes.length*pages.length+' localized pages and '+codes.length+' language sitemaps.');

// Enforce the Pages Free limits on the final upload, including short paths and media.
const files = (await readdir(out,{recursive:true,withFileTypes:true}))
  .filter(file => file.isFile() && file.name !== '_headers');
if (files.length > 20000) throw Error('Pages Free file limit exceeded: '+files.length);
let total = 0, largest = 0;
for (const file of files) {
  const path = join(file.parentPath,file.name);
  const {size} = await stat(path);
  if (size > 25 * 1024 * 1024) throw Error('Pages asset exceeds 25 MiB: '+path);
  total += size;
  largest = Math.max(largest,size);
}
console.log('Pages Free: '+files.length+'/20000 files, '+total+' bytes, largest asset '+largest+' bytes.');
