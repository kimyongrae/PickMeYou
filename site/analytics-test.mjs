import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {origin} from './routes.js';

// Serve the local build under the production origin inside this browser context only.
export async function checkAnalytics(browser, baseURL) {
  const ctx = await browser.newContext({serviceWorkers:'block'});
  const beacon = 'https://static.cloudflareinsights.com/beacon.min.js';
  const googleTag = 'https://www.googletagmanager.com/gtag/js?id=G-8BHK60VWEB';
  const collector = 'https://cloudflareinsights.com/cdn-cgi/rum';
  const fixture = process.env.CF_BEACON_FIXTURE;
  const source = fixture ? await readFile(fixture, 'utf8') : '';
  const loads = [];
  const googleLoads = [];
  const ads = [];
  const adScript = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' +
    (process.env.ADSENSE_CLIENT || 'ca-pub-1260998752478544');
  try {
    await ctx.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origin) {
        const response = await ctx.request.get(new URL(url.pathname + url.search, baseURL).href);
        await route.fulfill({response});
      } else if (url.href === adScript) {
        ads.push(url.href);
        await route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:''});
      } else if (url.href === beacon) {
        loads.push(req.url());
        await route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:source});
      } else if (url.href === googleTag) {
        googleLoads.push(url.href);
        await route.fulfill({contentType:'text/javascript',body:''});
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
    assert.equal(ads.length, 1);
    const tag = page.locator('head script[src*="adsbygoogle.js"]');
    assert.equal(await tag.getAttribute('crossorigin'), 'anonymous');
    assert.ok(await tag.evaluate(script => script.async));
    assert.equal(await optIn.isChecked(), false);
    assert.equal(loads.length, 0);
    const googleOptIn = page.locator('#allow-google-analytics');
    assert.equal(await googleOptIn.isChecked(), false);
    assert.equal(googleLoads.length, 0);
    const loaded = page.waitForResponse(beacon);
    const posted = fixture ? page.waitForRequest(r => r.url().startsWith(collector) && r.method() === 'POST') : undefined;
    await optIn.check();
    await loaded;
    assert.equal(googleLoads.length, 0, 'Cloudflare permission does not enable GA4');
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
    await Promise.all([page.waitForResponse(googleTag), googleOptIn.check()]);
    assert.deepEqual(await page.evaluate(() => window.dataLayer.map(entry => entry[0])), [
      'consent', 'consent', 'js', 'config',
    ]);
    await page.goto(origin + '/ko/privacy');
    assert.equal(ads.length, 3, 'One ad request per game page, none on privacy');
    assert.equal(await optIn.isChecked(), false);
    assert.equal(await googleOptIn.isChecked(), true);
    assert.equal(googleLoads.length, 2);
    await Promise.all([page.waitForNavigation(), googleOptIn.uncheck()]);
    assert.equal(await googleOptIn.isChecked(), false);
    assert.equal(googleLoads.length, 2);
    assert.equal(loads.length, 2, 'GA4 permission does not enable Cloudflare analytics');
    for (const [prop, value] of [['doNotTrack','1'],['globalPrivacyControl',true]]) {
      const tab = await ctx.newPage();
      await tab.addInitScript(([prop,value]) => {
        localStorage.setItem('pickmeyou.statistics','yes');
        localStorage.setItem('pickmeyou.google-analytics','yes');
        Object.defineProperty(navigator,prop,{value});
      }, [prop,value]);
      await tab.goto(origin + '/en/roulette');
      assert.equal(ads.length, 3, 'Privacy signals prevent ad requests');
      assert.equal(await tab.locator('#allow-statistics').isDisabled(), true);
      assert.equal(await tab.locator('script[data-cf-beacon]').count(), 0);
      assert.equal(await tab.locator('#allow-google-analytics').isDisabled(), true);
      assert.equal(await tab.locator('script[data-ga-tag]').count(), 0);
      await tab.close();
    }
    console.log(fixture ? 'Analytics: official beacon produced a page report, intercepted locally.' : 'Analytics: opt-in, navigation, withdrawal and browser privacy signals passed.');
  } finally {
    await ctx.close();
  }
}
