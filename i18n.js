import { pagePath } from './site/routes.js';

// The static build supplies only the active language and the built-in entry keys.
export const locale = document.documentElement.dataset.previewLocale
  || navigator.languages.find(tag => tag.toLowerCase().startsWith(PAGE_LANGUAGE + '-'))
  || PAGE_LANGUAGE;
const strings = locale.toLowerCase() === 'pt-pt' ? { ...PAGE_MESSAGES, ...PT_VARIANTS } : PAGE_MESSAGES;
const entries = new Map(ENTRY_KEYS);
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
