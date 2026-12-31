import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {games,languages,pagePath} from './routes.js';
import {presetModes, presets} from './presets.js';
import {builtIns, messages} from '../messages.js';
import {checkAnalytics} from './analytics-test.mjs';
const baseURL=process.env.TEST_URL||'http://127.0.0.1:55336';
const binary=[process.env.BROWSER_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(x=>x&&existsSync(x));
const browser=await chromium.launch({executablePath:binary,headless:true});
const errors=[],external=new Set();
try {
 const ctx=await browser.newContext({baseURL,reducedMotion:'reduce'});
 ctx.on('page',page=>{page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})});
 ctx.on('request',r=>{if(new URL(r.url()).origin!==new URL(baseURL).origin)external.add(r.url())});
 const p=await ctx.newPage();
 await p.addInitScript(()=>{window.lab={lcp:0,cls:0};new PerformanceObserver(list=>{for(const e of list.getEntries())window.lab.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.lab.cls+=e.value}).observe({type:'layout-shift',buffered:true})});
 const metrics=[];
 for(const [index,lang] of Object.keys(languages).entries()){
  const width=[1440,360,768,320,390,1024,375][index];
  await p.setViewportSize({width,height:850});
  for(const game of games){
   const response=await p.goto(pagePath(lang,game));assert.equal(response.status(),200);
   await p.locator('#play:enabled').waitFor();
   assert.equal(await p.locator('html').getAttribute('lang'),lang);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+lang+'/'+game);
   if(presetModes[game]){
    const selected = p.locator('.preset-card[aria-current="page"]');
    assert.equal(await selected.getAttribute('href'),pagePath(lang,game));
    const {values} = presets[presetModes[game]].find(preset=>preset.theme===game);
    assert.deepEqual(await p.locator('.item-input').evaluateAll(inputs=>inputs.map(input=>input.value)),values.map(value=>{
      const [key,n]=builtIns.get(value);
      return messages[lang][key].replace('{n}',n);
    }));
   }
   if(game==='roulette'){
    await p.locator('#new-item').fill('Alex & Kim');
    await p.locator('#shuffle').click();
    assert.equal(await p.locator('#new-item').inputValue(),'Alex & Kim');
    await p.locator('.add-button').click();
    assert.equal(await p.locator('#new-item').inputValue(),'');
    assert.ok(await p.locator('.item-input').evaluateAll(xs=>xs.some(x=>x.value==='Alex & Kim')));
    const last=p.locator('.item-row').last();await last.locator('.drag').focus();await p.keyboard.press('ArrowUp');
    await p.locator('.item-row').filter({has:p.locator('input[value="Alex & Kim"]')}).first().locator('.remove-item').click();
   }
   await p.locator('#play').click();
   if(game==='roulette'||game==='names'||presetModes[game]){await p.locator('#result-dialog[open]').waitFor();assert.ok(await p.locator('#winner-value').textContent());await p.keyboard.press('Escape')}
   else {await p.locator('.has-result').waitFor();const value=await p.locator('#number-outcome').innerText();assert.ok(value.match(/\d/));if(game==='lotto')assert.equal(new Set(await p.locator('.outcome-values .lotto-slot').allTextContents()).size,6)}
   if(lang==='ko'||lang==='en')metrics.push({lang,game,...await p.evaluate(()=>window.lab)});
  }
 }
 await p.selectOption('#language-select',pagePath('fr','speech'));
 await p.waitForURL('**/fr/speech');
 await p.locator('#play:enabled').waitFor();
 await p.locator('.item-input').first().fill('Speaker X');
 await p.locator('a[data-preset="team"]').click();
 await p.waitForURL('**/fr/team');
 await p.locator('.item-input').first().fill('Team Y');
 await p.goBack();
 await p.locator('.item-input').first().fill('Speaker Z');
 await p.reload();
 assert.equal(await p.locator('.item-input').first().inputValue(),'Speaker Z');
 await p.goto('/ko/team');
 assert.equal(await p.locator('.item-input').first().inputValue(),'Team Y');
 await p.goto('/ko/cards');
 await p.selectOption('#language-select',pagePath('fr','cards'));await p.waitForURL('**/fr/cards');await p.locator('#play:enabled').waitFor();
 await p.locator('#history-button').click();assert.ok((await p.locator('#history-content').innerText()).length);await p.keyboard.press('Escape');
 await p.goto('/en/roulette');
 await p.locator('summary').focus();
 await p.keyboard.press('Space');
 assert.ok(await p.locator('details[open]').count(),'FAQ should open without starting a draw');
 await p.locator('[data-preset="cafe"]').click();
 await p.waitForURL('**/en/cafe');
 await p.locator('.item-input').first().fill('Cold brew');
 await p.locator('[data-preset="choice"]').click();
 await p.waitForURL('**/en/choice');
 assert.equal(await p.locator('.item-input').first().inputValue(),'Yes');
 await p.locator('#no-repeat').check();
 const winners=new Set();
 for(let i=0;i<2;i++){
  await p.locator('#play').click();await p.locator('#result-dialog[open]').waitFor();
  winners.add(await p.locator('#winner-value').innerText());await p.keyboard.press('Escape');
 }
 assert.equal(winners.size,2);assert.equal(await p.locator('#play').isDisabled(),true);
 await p.reload();await p.locator('#reset-round').click();assert.equal(await p.locator('#play').isEnabled(),true);
 await p.goto('/en/cafe');
 assert.equal(await p.locator('.item-input').first().inputValue(),'Cold brew');
 for(const [oldPath,newPath] of [['/team?lang=de','/de/team'],['/#/pt/menu','/pt/menu'],['/numbers?game=cards&lang=ja','/ja/cards'],['/names?lang=fr-CA','/fr/names'],['/roulette?lang=en-GB','/en/roulette'],['/?lang=ja','/ja/roulette']]){
  await p.goto(oldPath);await p.waitForURL('**'+newPath);await p.locator('#play:enabled').waitFor();
 }
 await p.goto('/ko/about');
 await p.locator('.translations a[lang="en"]').click();
 await p.waitForURL('**/en/about');
 await p.locator('.tool-list a[href="/en/dice"]').click();
 await p.waitForURL('**/en/dice');
 await p.locator('#play:enabled').waitFor();
 await p.goto('/');
 await p.waitForURL('**/en/roulette');
 await p.locator('.translations a[lang="ko"]').click();
 await p.waitForURL('**/ko/roulette');
 await p.goto('/?source=test');
 await p.waitForURL('**/ko/roulette?source=test');
 const currentURL = p.url();
 await p.keyboard.press('Tab');
 assert.equal(await p.locator('button.skip').evaluate(el => document.activeElement === el), true);
 await p.keyboard.press('Enter');
 assert.equal(await p.evaluate(() => document.activeElement.id), 'main');
 assert.equal(p.url(), currentURL);
 await p.goto('/numbers?game=cards&lang=ja&source=test#old');
 await p.waitForURL('**/ja/cards?source=test');
 await p.locator('#play:enabled').waitFor();
 assert.equal(await p.locator('a[href^="/"]:not([data-google-vignette="false"])').count(), 0);
 await p.goto('/fr/about#main');
 await p.waitForURL('**/fr/about');
 assert.equal(await p.evaluate(() => document.activeElement.id), 'main');
 await p.goto('/#dice');
 await p.waitForURL('**/en/dice');
 await p.locator('#play:enabled').waitFor();
 await p.evaluate(() => { location.hash = 'names'; });
 await p.waitForURL('**/en/names');
 await p.locator('#play:enabled').waitFor();
 await p.reload();
 assert.equal(await p.locator('body').getAttribute('data-page'), 'names');
 await p.goto('/cards?lang=ko');
 await p.waitForURL('**/ko/cards');
 await p.goto('/?source=test#/ja/lotto');
 await p.waitForURL('**/ja/lotto?source=test');
 await p.locator('#play:enabled').waitFor();
 assert.equal(external.size,0,'Unexpected requests '+[...external]);assert.deepEqual(errors,[]);
 await p.locator('#allow-statistics').check();
 assert.equal(await p.locator('script[data-cf-beacon]').count(),0,'Local preview must not report production visits');
 await p.locator('#allow-google-analytics').check();
 assert.equal(await p.locator('script[data-ga-tag]').count(),0,'Local preview must not report to GA4');
 await checkAnalytics(browser,baseURL);
 console.log(JSON.stringify({draws:games.length * Object.keys(languages).length,widths:[320,360,375,390,768,1024,1440],consoleErrors:errors.length,externalRequests:external.size,metrics}));
}finally{await browser.close()}
