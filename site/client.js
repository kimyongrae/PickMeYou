import {legacyTarget, origin} from './routes.js';
const legacy = legacyTarget(new URL(location.href), navigator.languages?.[0] || navigator.language);
if (legacy) {
  const target = new URL(legacy, location.origin);
  const params = new URL(location.href).searchParams;
  params.delete('lang');
  params.delete('game');
  target.search = params.toString();
  location.replace(target.href);
}
const select = document.querySelector('#language-select');
let redirecting = Boolean(legacy);
if (!legacy && location.pathname === '/' && select) {
  let saved;
  try { saved = localStorage.getItem('pickmeyou.language'); } catch {}
  const choices = [...select.options];
  const preferred = [saved, ...navigator.languages].filter(Boolean)
    .map(tag => tag.toLowerCase().split('-')[0]).find(tag => choices.some(option => option.lang === tag));
  const match = choices.find(option => option.lang === preferred);
  if (match && match.lang !== document.documentElement.lang) {
    redirecting = true;
    location.replace(match.value + location.search);
  }
}
function skipToMain() {
  const main = document.getElementById('main');
  main.focus({preventScroll:true});
  main.scrollIntoView({block:'start'});
}
const skip = document.querySelector('button.skip');
skip.addEventListener('click', skipToMain);
skip.hidden = false;
const mainFragment = location.hash === '#main';
const emptyFragment = !location.hash && location.href.endsWith('#');
if (!redirecting && (mainFragment || emptyFragment)) {
  if (mainFragment) skipToMain();
  history.replaceState(history.state, '', location.pathname + location.search);
}
function rememberLanguage(lang) {
  try { localStorage.setItem('pickmeyou.language', lang); } catch {}
}
select?.addEventListener('change', () => {
  rememberLanguage(select.selectedOptions[0].lang);
  location.assign(new URL(select.value, location.origin));
});
document.querySelectorAll('.translations a').forEach(link => {
  link.addEventListener('click', () => rememberLanguage(link.lang));
});
const consentKey = 'pickmeyou.statistics';
const gaConsentKey = 'pickmeyou.google-analytics';
const measurementId = 'G-8BHK60VWEB';
const choice = document.querySelector('#allow-statistics');
const googleChoice = document.querySelector('#allow-google-analytics');
const privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
function savedConsent(key) {
  try { return localStorage.getItem(key) === 'yes'; } catch { return false; }
}
function applyConsent(allowed) {
  const enabled = allowed && !privacySignal;
  if (choice) {
    choice.checked = enabled;
    choice.disabled = privacySignal;
  }
  const loaded = document.querySelector('script[data-cf-beacon]');
  if (!enabled) {
    // The beacon registers document-wide listeners. A fresh document removes them.
    if (loaded) location.reload();
    return;
  }
  if (loaded || redirecting || location.origin !== origin) return;
  const script = document.createElement('script');
  script.type = 'module';
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.dataset.cfBeacon = JSON.stringify({token:'afb85c0c135c49e2b7ef0554abaafdad',spa:false});
  document.head.append(script);
}
function applyGoogleConsent(allowed) {
  const enabled = allowed && !privacySignal;
  googleChoice.checked = enabled;
  googleChoice.disabled = privacySignal;
  // Google checks this flag before sending analytics, including when its tag is already loaded.
  window['ga-disable-' + measurementId] = !enabled;
  const tag = document.querySelector('script[data-ga-tag]');
  if (!enabled) {
    if (tag) location.reload();
    return;
  }
  if (tag || redirecting || location.origin !== origin) return;

  window.dataLayer ||= [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('consent', 'update', { analytics_storage: 'granted' });
  gtag('js', new Date());
  gtag('config', measurementId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: location.hostname,
  });
  const script = document.createElement('script');
  script.async = true;
  script.dataset.gaTag = measurementId;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(script);
}

function bindConsent(input, key, apply) {
  if (!input) return;
  const restoreConsent = () => apply(savedConsent(key));
  restoreConsent();
  input.addEventListener('change', () => {
    const allowed = input.checked;
    try { localStorage.setItem(key, allowed ? 'yes' : 'no'); } catch {}
    apply(allowed);
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restoreConsent();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreConsent();
  });
}
bindConsent(choice, consentKey, applyConsent);
bindConsent(googleChoice, gaConsentKey, applyGoogleConsent);
// Activate the Auto ads tag only on the final production page.
const autoAds = document.querySelector('#auto-ads');
if (autoAds && location.origin === origin && !redirecting && !privacySignal) {
  autoAds.replaceWith(document.importNode(autoAds.content, true));
}
const slot = document.querySelector('[data-ad-client]');
if (slot && typeof window.__tcfapi === 'function') {
  window.__tcfapi('addEventListener', 2, (tc, ok) => {
    if (!ok || !['tcloaded','useractioncomplete'].includes(tc.eventStatus)) return;
    const consent = tc.vendor?.consents?.[755] && tc.purpose?.consents?.[1];
    if (!consent || navigator.globalPrivacyControl || navigator.doNotTrack === '1' || slot.dataset.started) return;
    slot.dataset.started = '1';
    const loader = document.createElement('script');
    loader.async = true;
    loader.crossOrigin = 'anonymous';
    loader.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + slot.dataset.adClient;
    loader.onload = () => (window.adsbygoogle ||= []).push({});
    document.head.append(loader);
  });
}
