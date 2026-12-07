import {legacyTarget, origin} from './routes.js';
const legacy = legacyTarget(new URL(location.href), navigator.languages?.[0] || navigator.language);
if (legacy) {
  const target = new URL(legacy, location.origin);
  const params = new URL(location.href).searchParams;
  params.delete('lang');
  params.delete('game');
  target.search = params.toString();
  target.hash = location.hash;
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
    location.replace(match.value + location.search + location.hash);
  }
}
select?.addEventListener('change', () => {
  const url = new URL(select.value, location.origin);
  try { localStorage.setItem('pickmeyou.language', select.selectedOptions[0].lang); } catch {}
  location.assign(url);
});
const consentKey = 'pickmeyou.statistics';
const choice = document.querySelector('#allow-statistics');
const privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
function savedConsent() {
  try { return localStorage.getItem(consentKey) === 'yes'; } catch { return false; }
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
applyConsent(savedConsent());
choice?.addEventListener('change', () => {
  const allowed = choice.checked;
  try { localStorage.setItem(consentKey, allowed ? 'yes' : 'no'); } catch {}
  applyConsent(allowed);
});
window.addEventListener('storage', event => {
  if (event.key === consentKey || event.key === null) applyConsent(savedConsent());
});
window.addEventListener('pageshow', event => {
  if (event.persisted) applyConsent(savedConsent());
});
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
