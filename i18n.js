import { pagePath } from './site/routes.js';

// The page preloads just its own dictionary alongside the shared game module.
const PAGE_LANGUAGE = document.documentElement.lang;
const {default: {messages, variants}} = await import(document.getElementById('messages').href);
export const locale = document.documentElement.dataset.previewLocale
  || navigator.languages.find(tag => tag.toLowerCase().startsWith(PAGE_LANGUAGE + '-'))
  || PAGE_LANGUAGE;
const strings = locale.toLowerCase() === 'pt-pt' ? { ...messages, ...variants } : messages;
const entries = new Map(JSON.parse(ENTRY_KEYS_JSON));
export function t(key, values = {}) {
  return strings[key].replace(/\{(\w+)\}/g, (_, slot) => values[slot]);
}
export function entryText(entry) {
  const item = entry.builtIn && entries.get(entry.label);
  return item ? t(item[0], { n: item[1] }) : entry.label;
}
export function localLink(path) {
  const url = new URL(path, location.origin);
  return pagePath(PAGE_LANGUAGE, url.searchParams.get('game') || url.pathname.slice(1));
}
