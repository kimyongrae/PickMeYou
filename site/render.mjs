import {games, information, languages, origin, pagePath} from './routes.js';

export const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const pictures = {roulette:'wheel',names:'ticket',dice:'dice',lotto:'lotto',cards:'cards'};
const art = (name,size) => `<img src="/assets/clay/${name}.webp" width="${size}" height="${size}" alt="">`;
function escapeCopy(copy) {
  return Object.fromEntries(Object.entries(copy).map(([key,value]) => [
    key, Array.isArray(value) ? value.map(escape) : escape(value),
  ]));
}
export function render({lang,page,books,editorial,messages,template,scripts,style,config}) {
  const m = escapeCopy(messages[lang]), e = escapeCopy(editorial[lang]);
  const tool = games.includes(page);
  const number = ['dice','cards','lotto'].includes(page);
  const mode = number ? 'numbers' : page;
  const article = books[lang][page];
  const [title,description] = tool ? [article.title,article.description] : editorial[lang][page];
  const path = id => pagePath(lang,id);
  const absolute = origin + path(page);
  const brand = lang === 'ko' ? '픽미유' : 'PickMeYou';
  const fullTitle = title + ' · ' + brand;
  const alt = Object.keys(languages).map(l => `<link rel="alternate" hreflang="${l}" href="${origin + pagePath(l,page)}">`).join('\n');
  const schema = {'@context':'https://schema.org','@type':tool?'WebApplication':({about:'AboutPage',contact:'ContactPage'}[page] || 'WebPage'),
    name:title,url:absolute,description,inLanguage:lang,isPartOf:{'@type':'WebSite',name:brand,url:origin+'/'},
    ...(tool?{applicationCategory:'UtilitiesApplication',operatingSystem:'Web',browserRequirements:'JavaScript',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}:{})};
  const autoAds = tool && !config.slot;
  const preloads = tool ? scripts[lang].imports
    .filter(dep => !dep.wheelOnly || page === 'roulette')
    .map(dep => `<link rel="modulepreload" href="${dep.href}">`)
    .join('\n') : '';
  const head = `<title>${escape(fullTitle)}</title>
<meta name="google-adsense-account" content="${config.publisher}">
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${absolute}">
${alt}
<link rel="alternate" hreflang="x-default" href="${origin+pagePath('en',page)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${escape(fullTitle)}"><meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${absolute}"><meta property="og:image" content="${origin}/share/${pictures[page]||'wheel'}.png">
<meta name="twitter:card" content="summary_large_image">
${page==='roulette' ? '<meta name="naver-site-verification" content="067ce825069cbb3bf0c4831953c4faf6d871d135"><meta name="msvalidate.01" content="1B679955FB88C4882191A16103CA7FAA">' : ''}
${config.google && page==='roulette' ? '<meta name="google-site-verification" content="'+escape(config.google)+'">' : ''}
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="${style}">
${preloads}
${config.cmp ? '<script defer src="'+escape(config.cmp)+'"></script>' : ''}
${autoAds ? `<template id="auto-ads"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.publisher}" crossorigin="anonymous"></script></template>` : ''}
<script type="module" src="${scripts.client}"></script>${tool ? '<script type="module" src="'+scripts[lang].src+'"></script>' : ''}`;
  const nav = ['roulette','names','numbers'].map(id=>`<a href="${path(id==='numbers'?'dice':id)}" data-google-vignette="false" data-mode="${id}" ${mode===id?'aria-current="page"':''}>${art(pictures[id]||'dice',24)}${m[id]}</a>`).join('');
  const langLinks = Object.entries(languages).map(([l,name])=>`<option lang="${l}" value="${pagePath(l,page)}" ${l===lang?'selected':''}>${name}</option>`).join('');
  const languageSelect = `<div class="language"><svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M3 12h18"/></svg><select id="language-select" aria-label="${m.language}">${langLinks}</select></div>`;
  const infoLinks = information.map(id=>`<a href="${path(id)}" data-google-vignette="false">${e[id][0]}</a>`).join('');
  const translations = Object.entries(languages)
    .filter(([code]) => code !== lang)
    .map(([code, name]) => `<a lang="${code}" hreflang="${code}" href="${pagePath(code,page)}" data-google-vignette="false">${name}</a>`)
    .join('');
  const consent = `<div class="analytics-choices">
<label class="privacy-toggle"><input type="checkbox" id="allow-statistics">${e.analytics}</label>
<label class="privacy-toggle"><input type="checkbox" id="allow-google-analytics">${e.googleAnalytics}</label>
</div>`;
  const footer = `<footer class="page-footer"><nav aria-label="${brand}">${infoLinks}</nav>${page==='privacy'?'':consent}
<nav class="translations" aria-label="${m.language}">${translations}</nav></footer>`;
  const historyButton = tool ? `<button type="button" id="history-button" class="history-button" aria-label="${m.history}"><i data-icon="history"></i><span>${m.history}</span></button>` : '';
  const dialogs = tool ? `<dialog id="result-dialog" class="result-dialog"><div id="result-content"></div></dialog>
<dialog id="history-dialog" class="history-dialog" aria-label="${m.history}"><div class="history-heading"><h2><i data-icon="history"></i>${m.history}</h2><button type="button" class="icon-button" data-close="history-dialog" aria-label="${m.close}"><i data-icon="x"></i></button></div><div id="history-content"></div></dialog>
<div id="announcer" class="sr-only" role="status" aria-live="polite"></div>` : '';
  const presetTitle = m[number?'gamePicker':page==='names'?'rosterPicker':'topicPicker'];
  const panel = m[({roulette:'entries',names:'participants',dice:'faces',lotto:'combination',cards:'numberCards'})[page]];
  const defaults = page==='roulette' ? ['pizza','burger','sushi','chicken','pasta','tteokbokki'].map(k=>m[k]) : page==='names'?['jimin','seoyeon','minjun','seojun','jiu','yujin'].map(k=>m[k]):[];
  const numberRange='<p class="range-info">'+m.range+' <strong>'+({dice:'1–6',lotto:'1–45',cards:'1–100'})[page]+'</strong></p>';
  const faces='<div class="face-options">'+[1,2,3,4,5,6].map(n=>'<div class="face-option"><span class="pip-tile" aria-hidden="true">'+n+'</span><small>'+m.face.replace('{n}',n)+'</small></div>').join('')+'</div>';
  const recent='<div class="game-history"><h3>'+m[page==='lotto'?'recentSets':'recent']+'</h3><p>'+m.noHistory+'</p></div>';
  const preview = defaults.length ? '<ul class="preview-list item-list">'+defaults.map(s=>'<li class="item-row"><span class="entry-art"></span>'+s+'</li>').join('')+'</ul><div class="add-row preview-add">'+m[page==='names'?'newName':'newEntry']+'</div>' : (page==='dice'?faces:'')+numberRange+recent;
  const staticPresets=(number?['dice','lotto','cards']:page==='names'?['personal','group','team','speech']:['menu','cafe','choice']).map((id,i)=>{
    const image=number||page==='names'?id:['burger','latte','yes'][i];
    const tag=number?'a':'div',href=number?' href="'+path(id)+'" data-google-vignette="false"':'';
    return '<'+tag+href+' class="preset-card"><span class="preset-picture">'+art(image,40)+'</span><span class="preset-copy"><strong>'+m[id]+'</strong></span></'+tag+'>';
  }).join('');
  const privacyDetails = page === 'privacy' ? `
<p>${e.adsPrivacy} <a class="contact-link" href="https://policies.google.com/technologies/partner-sites?hl=${lang}">${e.adsPrivacyLink}</a></p>
<p>${e.googleAnalyticsPrivacy}</p>
${consent}
<p>${e.privacyContact} · <a class="contact-link" href="mailto:${config.contact}">${config.contact}</a></p>` : '';
  const contact = page==='contact'?`<a class="contact-link" href="mailto:${config.contact}?subject=PickMeYou">${e.email}</a>`:'';
  const toolList = page === 'about' ? `<ul class="tool-list">${games.map(id => `
<li><a href="${path(id)}" data-google-vignette="false">${art(pictures[id], 40)}<span><strong>${m[id]}</strong>
${escape(books[lang][id].description)}</span></a></li>`).join('')}</ul>` : '';
  const ad = tool && config.slot ? `<aside class="ad-space" aria-label="${e.ad}"><small>${e.ad}</small><ins class="adsbygoogle" data-ad-client="${config.publisher}" data-ad-slot="${config.slot}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`:'';
  const workspace = tool ? `<h1 id="page-title" class="sr-only">${escape(title)}</h1>
<div class="workspace"><section class="play-board" id="board" aria-labelledby="page-title" tabindex="-1" data-mode="${mode}" data-game="${number?page:''}">
<div class="scenery" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b><b></b><b></b><b></b></div>
<div class="stage-art" id="stage-art">${art(pictures[page],150)}</div>
<div class="play-controls"><button type="button" id="play" class="play-button" disabled>${m[({roulette:'spin',names:'pickName',dice:'roll',lotto:'drawSix',cards:'flip'})[page]]}</button><small class="keyboard-hint"></small></div>
<noscript>${e.noscript}</noscript></section><section class="settings" id="settings" aria-label="${m.settings}"><div class="settings-heading"><div class="panel-title"><h2>${panel}</h2></div></div>${preview}<div class="round-options">${m[number?'excludeNumbers':'excludeEntries']}</div></section></div>
<section class="presets" aria-labelledby="presets-title"><h2 id="presets-title"><span>${presetTitle}</span></h2><div class="preset-grid" id="preset-grid">${staticPresets}</div></section>
<article class="tool-guide"><section><h2>${e.how}</h2><p>${escape(description)}</p><p>${escape(article.how)}</p></section><section><h2>${e.faq}</h2><details><summary>${escape(article.question)}</summary><p>${escape(article.answer)}</p></details></section></article>${ad}` :
`<article class="info-card"><h1 id="page-title">${escape(title)}</h1><p>${escape(description)}</p>${toolList}${privacyDetails}${contact}</article>`;
  const fields={lang,page,mode,game:number?page:'',skip:e.skip,head,home:path('roulette'),homeLabel:m.home,brand:lang==='ko'?'픽미<b>유</b>':'PickMe<b>You</b>',tools:m.tools,nav,languageSelect,historyButton,content:workspace,footer,dialogs};
  return template.replace(/\{\{(\w+)\}\}/g,(_,key)=>fields[key]);
}
