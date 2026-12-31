import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {XMLValidator,XMLParser} from 'fast-xml-parser';
import {languages,pages,mainGames,games,pagePath,origin,legacyTarget} from './routes.js';
import {builtIns,messages,europeanPortuguese} from '../messages.js';
import {presets} from './presets.js';
import {escape} from './render.mjs';
import {loadCopy,readOverrides} from './copy.mjs';
const read=file=>readFileSync('dist/'+file,'utf8');
const xml=file=>{const raw=read(file);assert.equal(XMLValidator.validate(raw),true);return new XMLParser().parse(raw)};
const fileFor=path=>path==='/'?'index.html':path.slice(1)+(path.split('/').pop().includes('.')?'':'.html');
test('Translated controls and regional overrides preserve placeholders',()=>{
  const slots = text => (text.match(/\{\w+\}/g) || []).sort();
  for (const [lang,copy] of Object.entries({...messages,'pt-PT':europeanPortuguese})) {
    for (const [key,text] of Object.entries(copy)) {
      assert.ok(text.trim(),lang+'/'+key);
      assert.deepEqual(slots(text),slots(messages.en[key]),lang+'/'+key);
    }
  }
});
test('Standalone pages: metadata, headings, language pairs, structured data, accessible internal links',()=>{
  const titles=new Set(),descriptions=new Set(),headings=new Set();
  for(const lang of Object.keys(languages)){
    assert.deepEqual(Object.keys(messages[lang]).sort(),Object.keys(messages.en).sort());
    for(const page of pages){
      const path=pagePath(lang,page),html=read(fileFor(path));
      assert.ok(!html.includes('class="related"') && html.includes('type="application/rss+xml"'),path);
      assert.ok(html.includes('<html lang="'+lang+'">'));
      assert.equal((html.match(/<h1\b/g)||[]).length,1);
      for(const [set,regex] of [[titles,/<title>([^<]+)</],[descriptions,/<meta name="description" content="([^"]+)"/],[headings,/<h1[^>]*>([^<]+)</]]){
        const text=html.match(regex)?.[1];assert.ok(text&&!set.has(text),path+' duplicate/missing: '+text);set.add(text);
      }
      assert.ok(html.includes('rel="canonical" href="'+origin+path+'"'));
      for(const code of [...Object.keys(languages),'x-default']){
        assert.ok(html.includes('hreflang="'+code+'" href="'+origin+pagePath(code==='x-default'?'en':code,page)+'"'));
      }
      const schema=JSON.parse(html.match(/type="application\/ld\+json">([^<]+)</)[1]); assert.equal(schema.url,origin+path);
      for(const [,url] of html.matchAll(/(?:src|href)="(\/[^"#?]*)"/g))assert.ok(existsSync('dist/'+fileFor(url)),path+' broken '+url);
      if(games.includes(page))assert.ok(html.includes('<summary>')&&html.includes('id="play"'));
      assert.ok(!html.includes('{{')&&!html.includes('>undefined<'));
    }
  }
});
test('Game pages share code, preload one dictionary and show the correct preset before startup', async () => {
  const {data} = await loadCopy(await readOverrides(process.env.PICKMEYOU_COPY_FILE));
  const scripts = new Set();
  for (const lang of Object.keys(languages)) {
    for (const page of games) {
      const html = read(fileFor(pagePath(lang,page)));
      const script = html.match(/src="(\/static\/game-[^"]+\.js)"/)?.[1];
      assert.ok(script, page);
      scripts.add(script);
      const dictionaries = [...html.matchAll(/id="messages" href="\/static\/messages-(\w+)-/g)];
      assert.deepEqual(dictionaries.map(match=>match[1]), [lang]);
    }
    for (const [mode,choices] of Object.entries(presets)) {
      for (const {theme,values} of choices) {
        const html = read(fileFor(pagePath(lang,theme)));
        assert.ok(html.includes('data-mode="'+mode+'"'));
        const preview = [...html.matchAll(/<span class="entry-art"><\/span>([^<]*)<\/li>/g)];
        assert.deepEqual(preview.map(match=>match[1]), values.map(value=>{
          const [key,n] = builtIns.get(value);
          return escape(data.interface[lang][key].replace('{n}',n));
        }));
      }
    }
  }
  assert.equal(scripts.size, 1);
});
test('HTML links from the homepage reach every canonical page without JavaScript', () => {
  const codes = Object.keys(languages);
  const expected = new Set(codes.flatMap(lang => pages.map(page => pagePath(lang, page))));
  const visited = new Set(['/']);
  for (const path of visited) {
    const html = read(fileFor(path)).replace(/<noscript>.*?<\/noscript>/gs, '');
    const links = [...html.matchAll(/<a\b[^>]* href="(\/[^"]*)"/g)].map(match => match[1]);
    for (const href of links) {
      assert.ok(expected.has(href), path + ' links to a noncanonical URL ' + href);
      visited.add(href);
    }
    const [, lang, page] = (path === '/' ? '/ko/roulette' : path).split('/');
    for (const code of codes.filter(code => code !== lang)) {
      assert.ok(links.includes(pagePath(code, page)), path + ' missing translation ' + code);
    }
    if (page === 'about') {
      for (const game of mainGames) assert.ok(links.includes(pagePath(lang, game)));
    }
  }
  visited.delete('/');
  assert.deepEqual(visited, expected);
});
test('sitemap index, all alternates, robots and initial HTML verification tokens',()=>{
 const expected=new Set(Object.keys(languages).flatMap(l=>pages.map(p=>origin+pagePath(l,p))));
 const index=xml('sitemap.xml').sitemapindex.sitemap;assert.equal(index.length,7);
 const found=new Set();
 for(const {loc} of index)for(const entry of xml(new URL(loc).pathname.slice(1)).urlset.url){assert.equal(entry['xhtml:link'].length,8);found.add(entry.loc)}
 assert.deepEqual(found,expected);
 assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
 for (const lang of Object.keys(languages)) {
   const feed = (lang==='ko'?'':lang+'/')+'rss.xml';
   const {channel} = xml(feed).rss;
   assert.equal(channel.language,lang);
   assert.ok(channel.title && channel.description);
   assert.deepEqual(channel.item.map(item=>item.link),games.map(page=>origin+pagePath(lang,page)));
   for(const item of channel.item) {
     assert.equal(item.guid,item.link);
     assert.ok(item.title && item.description);
     assert.ok(read(fileFor(new URL(item.link).pathname)).includes('href="'+origin+'/'+feed+'"'));
   }
 }
 assert.ok(!read('robots.txt').includes('Disallow: /'));
 assert.ok(read('index.html').includes('067ce825069cbb3bf0c4831953c4faf6d871d135'));assert.ok(read('index.html').includes('1B679955FB88C4882191A16103CA7FAA'));
});
test('AdSense publisher and ads.txt agree across languages and aliases',()=>{
  const publisher = process.env.ADSENSE_CLIENT || 'ca-pub-1260998752478544';
  assert.equal(read('ads.txt').trim(), 'google.com, '+publisher.slice(3)+', DIRECT, f08c47fec0942fa0');
  for (const lang of Object.keys(languages)) {
    for (const page of pages) {
      const html = read(fileFor(pagePath(lang,page)));
      const head = html.split('</head>')[0];
      assert.ok(head.includes('<meta name="google-adsense-account" content="'+publisher+'">'));
      const auto = games.includes(page) && !process.env.ADSENSE_SLOT;
      assert.equal(head.split('adsbygoogle.js?client='+publisher).length-1, Number(auto));
      assert.equal(html.includes('data-ad-slot='), games.includes(page) && !auto);
      if (page === 'privacy') assert.ok(html.includes('Google AdSense') && html.includes('partner-sites?hl='+lang));
    }
  }
  for (const file of ['index.html','roulette.html','numbers.html','names.html']) assert.ok(read(file).includes(publisher));
  assert.ok(!read('404.html').includes(publisher));
});
test('old shared URLs keep the game and language',()=>{
 for(const [from,to] of [['/roulette?lang=en-GB','/en/roulette'],['/numbers?game=cards&lang=fr-CA','/fr/cards'],['/?lang=ja','/ja/roulette'],['/ko/roulette',null],['/numbers?game=unknown','/ko/dice'],['/typo',null]])assert.equal(legacyTarget(new URL(from,origin)),to)
});
test('short links and shared fragments resolve to existing language paths', () => {
  for (const page of pages) {
    assert.equal(read(fileFor('/'+page)), read(fileFor(pagePath('ko',page))));
    for (const lang of Object.keys(languages)) {
      for (const link of ['/'+page, '/#'+page, '/#/'+page, '/#/'+lang+'/'+page, '/'+lang+'/about#'+page]) {
        assert.equal(legacyTarget(new URL(link,origin),lang),pagePath(lang,page),link);
      }
    }
  }
  for (const [link, expected] of [
    ['/?utm_source=test#numbers?game=cards&lang=ja', '/ja/cards?utm_source=test'],
    ['/en/roulette#names', '/en/names'],
    ['/en/roulette#/fr/dice', '/fr/dice'],
    ['/#dice?extra=local', '/ko/dice'],
    ['/ko/dice#dice', '/ko/dice'],
    ['/ko/roulette#main', null],
    ['/ko/roulette#google_vignette', null],
    ['/#unknown', null],
    ['/#//example.com/dice', null],
  ]) assert.equal(legacyTarget(new URL(link,origin)),expected,link);
});
