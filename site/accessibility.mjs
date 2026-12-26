import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const exe=[process.env.BROWSER_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
const browser=await chromium.launch({headless:true,executablePath:exe});
const baseURL=process.env.TEST_URL||'http://127.0.0.1:55336';
const axe=createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const violations=[];
try{
 const page=await browser.newPage({baseURL,viewport:{width:375,height:850},reducedMotion:'reduce'});
 for(const path of ['/','/en/names','/ja/team','/es/choice','/pt/cafe','/fr/lotto','/ko/privacy','/de/contact','/ko/about']){
  await page.goto(path);
  if(await page.locator('#play').count())await page.locator('#play:enabled').waitFor();
  await page.addScriptTag({path:axe});
  async function audit(state){
    const results=await page.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({rule:v.id,targets:v.nodes.slice(0,3).map(n=>n.target)})));
    for(const v of results)violations.push({path,state,...v});
  }
  await audit('page');
  if(path==='/en/names'){await page.locator('#play').click();await page.locator('#result-dialog[open]').waitFor();await audit('result')}
 }
 console.log(JSON.stringify(violations));assert.equal(violations.length,0);
}finally{await browser.close()}
