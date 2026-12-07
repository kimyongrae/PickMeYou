import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {origin} from './routes.js';

// Serve the local build under the production origin inside this browser context only.
export async function checkAnalytics(browser, baseURL) {
  const ctx = await browser.newContext({serviceWorkers:'block'});
  const beacon = 'https://static.cloudflareinsights.com/beacon.min.js';
  const collector = 'https://cloudflareinsights.com/cdn-cgi/rum';
  const fixture = process.env.CF_BEACON_FIXTURE;
  const source = fixture ? await readFile(fixture, 'utf8') : '';
  const loads = [];
  try {
    await ctx.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origin) {
        const response = await ctx.request.get(new URL(url.pathname + url.search, baseURL).href);
        await route.fulfill({response});
      } else if (url.href === beacon) {
        loads.push(req.url());
        await route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:source});
      } else if (url.origin + url.pathname === collector) {
        await route.fulfill({status:204, headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'}});
      } else {
        await route.abort();
        throw Error('Unexpected URL in analytics test: ' + url.href);
      }
    });
    const page = await ctx.newPage();
    const optIn = page.locator('#allow-statistics');
    await page.goto(origin + '/ko/roulette');
    assert.equal(await optIn.isChecked(), false);
    assert.equal(loads.length, 0);
    const loaded = page.waitForResponse(beacon);
    const posted = fixture ? page.waitForRequest(r => r.url().startsWith(collector) && r.method() === 'POST') : undefined;
    await optIn.check();
    await loaded;
    if (posted) {
      const report = (await posted).postDataJSON();
      assert.equal(report.siteToken, 'afb85c0c135c49e2b7ef0554abaafdad');
      assert.equal(report.location, origin + '/ko/roulette');
    }
    await page.goto(origin + '/fr/names');
    assert.equal(await optIn.isChecked(), true);
    assert.equal(loads.length, 2);
    await Promise.all([page.waitForNavigation(), optIn.uncheck()]);
    assert.equal(await optIn.isChecked(), false);
    assert.equal(loads.length, 2);
    for (const [prop, value] of [['doNotTrack','1'],['globalPrivacyControl',true]]) {
      const tab = await ctx.newPage();
      await tab.addInitScript(([prop,value]) => {
        localStorage.setItem('pickmeyou.statistics','yes');
        Object.defineProperty(navigator,prop,{value});
      }, [prop,value]);
      await tab.goto(origin + '/en/privacy');
      assert.equal(await tab.locator('#allow-statistics').isDisabled(), true);
      assert.equal(await tab.locator('script[data-cf-beacon]').count(), 0);
      await tab.close();
    }
    console.log(fixture ? 'Analytics: official beacon produced a page report, intercepted locally.' : 'Analytics: opt-in, navigation, withdrawal and browser privacy signals passed.');
  } finally {
    await ctx.close();
  }
}
