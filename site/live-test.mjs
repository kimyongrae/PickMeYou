import assert from 'node:assert/strict';
import {XMLValidator,XMLParser} from 'fast-xml-parser';
import {languages,pages,pagePath,origin} from './routes.js';

const get = path => fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(20000)});
async function pageCheck(path,lang,page) {
 const r=await get(path);
 assert.equal(r.status,200,path);
 const html=await r.text();
 assert.doesNotMatch(r.headers.get('x-robots-tag') || '', /\b(noindex|none)\b/i, path);
 assert.doesNotMatch(html, /<meta[^>]*name="(?:robots|googlebot)"[^>]*content="[^"]*\b(noindex|none)\b/i, path);
 assert.equal((html.match(/rel="canonical"/g) || []).length, 1, path);
 for (const code of Object.keys(languages)) {
   if (code !== lang) assert.ok(html.includes('hreflang="'+code+'" href="'+pagePath(code,page)+'"'),path);
 }
 assert.ok(html.includes('<html lang="'+lang+'">'),path);
 assert.ok(html.includes('rel="canonical" href="'+origin+pagePath(lang,page)+'"'),path);
 assert.match(r.headers.get('cache-control')||'',/no-transform/,path);
 assert.doesNotMatch(html,/<script[^>]+src=["'][^"']*(?:cloudflareinsights|googletagmanager)/i,path);
 return html;
}
const home=await pageCheck('/','ko','roulette');
const publisher = process.env.ADSENSE_CLIENT || 'ca-pub-1260998752478544';
assert.ok(home.includes('<meta name="google-adsense-account" content="'+publisher+'">'));
const ads = await get('/ads.txt');
assert.equal(ads.status,200);
assert.match(ads.headers.get('content-type'),/^text\/plain/);
assert.equal((await ads.text()).trim(),'google.com, '+publisher.slice(3)+', DIRECT, f08c47fec0942fa0');
assert.ok(!home.includes('class="related"') && home.includes('type="application/rss+xml"'));
for(const marker of ['067ce825069cbb3bf0c4831953c4faf6d871d135','1B679955FB88C4882191A16103CA7FAA'])assert.ok(home.includes(marker));
for(const lang of Object.keys(languages))await Promise.all(pages.map(page=>pageCheck(pagePath(lang,page),lang,page)));
await Promise.all(pages.map(page=>pageCheck('/'+page,'ko',page)));
const parser=new XMLParser(),seen=new Set();
async function xml(path){
 const response=await get(path);assert.equal(response.status,200,path);
 const body=await response.text();assert.equal(XMLValidator.validate(body),true,path);return parser.parse(body);
}
for(const entry of (await xml('/sitemap.xml')).sitemapindex.sitemap){
 const urls=(await xml(new URL(entry.loc).pathname)).urlset.url;
 for(const url of urls)seen.add(url.loc);
}
assert.equal(seen.size,pages.length*Object.keys(languages).length);
assert.match(await (await get('/robots.txt')).text(),/Sitemap: https:\/\/pickmeyou\.dayrvia\.com\/sitemap\.xml/);
const redirect=await get('/numbers?game=cards&lang=ja');
assert.equal(redirect.status,200);
assert.match(await redirect.text(),/type="module"/);
assert.equal((await get('/this-feature-does-not-exist')).status,404);
for(const lang of Object.keys(languages)){
 const feed=await get((lang==='ko'?'':'/'+lang)+'/rss.xml');
 assert.equal(feed.status,200);
 assert.match(feed.headers.get('content-type'),/xml/i);
 assert.ok((await feed.text()).includes('<language>'+lang+'</language>'));
}
assert.equal((await get('/site/deploy.mjs')).status,404);
const stylesheet=home.match(/href="(\/static\/site-[^"]+\.css)"/)[1];
assert.match((await get(stylesheet)).headers.get('cache-control'),/immutable/);
console.log('Live checks passed: '+seen.size+' pages, ownership, feeds, consent, caching, redirect and 404.');
