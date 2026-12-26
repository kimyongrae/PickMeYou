import {presetModes} from './presets.js';

export const origin = 'https://pickmeyou.dayrvia.com';
export const languages = {ko:'한국어', en:'English', ja:'日本語', de:'Deutsch', es:'Español', fr:'Français', pt:'Português'};
export const mainGames = ['roulette','names','dice','lotto','cards'];
export const games = [...mainGames, ...Object.keys(presetModes)];
export const information = ['about','privacy','terms','contact'];
export const pages = [...games, ...information];
export const shortPages = [...pages, 'numbers'];
export function pagePath(lang, page) {
  return '/' + lang + '/' + page;
}
export function languageOf(tag) {
  try {
    const base = new Intl.Locale(tag).language;
    return Object.hasOwn(languages, base) ? base : undefined;
  } catch { return undefined; }
}
// Only known pages are routes. Other fragments can belong to the document or an ad.
export function legacyTarget(url, preferred = 'ko') {
  const params = new URLSearchParams(url.search);
  const fragment = /^#\/?(?:([a-z]{2})\/)?([a-z]+)\/?(?:\?(.*))?$/.exec(url.hash);
  let page = url.pathname.replace(/^\/|\/$/g, '');
  let lang;
  if (fragment && shortPages.includes(fragment[2])) {
    const [, code, name, query] = fragment;
    if (code && !Object.hasOwn(languages, code)) return null;
    page = name;
    const options = new URLSearchParams(query);
    lang = code || languageOf(options.get('lang')) || languageOf(url.pathname.split('/')[1]);
    if (options.has('game')) params.set('game', options.get('game'));
  } else if (!page && params.has('lang')) {
    page = 'roulette';
  } else if (!shortPages.includes(page)) {
    return null;
  }
  lang ||= languageOf(params.get('lang')) || languageOf(preferred) || 'ko';
  if (page === 'numbers') {
    const game = params.get('game');
    page = ['dice','lotto','cards'].includes(game) ? game : 'dice';
  }
  params.delete('lang');
  params.delete('game');
  const search = params.toString();
  return pagePath(lang, page) + (search ? '?' + search : '');
}
