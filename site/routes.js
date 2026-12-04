export const origin = 'https://pickmeyou.dayrvia.com';
export const languages = {ko:'한국어', en:'English', ja:'日本語', de:'Deutsch', es:'Español', fr:'Français', pt:'Português'};
export const games = ['roulette','names','dice','lotto','cards'];
export const information = ['about','privacy','terms','contact'];
export const pages = [...games, ...information];
export function pagePath(lang, page) {
  return '/' + lang + '/' + page;
}
export function languageOf(tag) {
  try {
    const base = new Intl.Locale(tag).language;
    return Object.hasOwn(languages, base) ? base : undefined;
  } catch { return undefined; }
}
export function legacyTarget(url, preferred = 'ko') {
  const path = url.pathname.replace(/\/$/,'') || '/';
  if (!['/', '/roulette','/names','/numbers'].includes(path)) return null;
  if (path === '/' && !url.searchParams.has('lang')) return null;
  const lang = languageOf(url.searchParams.get('lang')) || languageOf(preferred) || 'ko';
  const game = url.searchParams.get('game');
  return pagePath(lang, path === '/numbers' ? (['dice','lotto','cards'].includes(game) ? game : 'dice') : path === '/names' ? 'names' : 'roulette');
}
