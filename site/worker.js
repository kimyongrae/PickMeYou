import {legacyTarget} from './routes.js';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const preferred = (request.headers.get('Accept-Language') || '').split(',')[0].split(';')[0];
    const target = legacyTarget(url,preferred);
    if (target) {
      const next = new URL(target,url.origin);
      for (const [key,value] of url.searchParams) if (key !== 'game' && key !== 'lang') next.searchParams.append(key,value);
      const negotiated = !url.searchParams.has('lang') && url.pathname !== '/ko/roulette';
      return new Response(null,{status:negotiated?302:301,headers:{Location:next.href,'Cache-Control':negotiated?'private, no-store':'public, max-age=3600',Vary:'Accept-Language'}});
    }
    return env.ASSETS.fetch(request);
  }
};
