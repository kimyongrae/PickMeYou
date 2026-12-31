import {builtIns} from '../messages.js';
import {presetModes, presets, rosterActions} from './presets.js';
import {mainGames, games, information, languages, origin, pagePath} from './routes.js';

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
  const mode = number ? 'numbers' : presetModes[page] || page;
  const preset = presets[mode]?.find(item => item.theme === page);
  const initial = preset || presets[mode]?.[0];
  const picture = pictures[page] || pictures[mode] || 'wheel';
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
  const preloads = tool ? scripts.game.imports
    .filter(dep => !dep.wheelOnly || mode === 'roulette')
    .map(dep => `<link rel="modulepreload" href="${dep.href}">`)
    .join('\n') : '';
  const head = `<title>${escape(fullTitle)}</title>
<meta name="google-adsense-account" content="${config.publisher}">
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${absolute}">
<link rel="alternate" type="application/rss+xml" title="${brand}" href="${origin}${lang==='ko'?'':'/'+lang}/rss.xml">
${alt}
<link rel="alternate" hreflang="x-default" href="${origin+pagePath('en',page)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${escape(fullTitle)}"><meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${absolute}"><meta property="og:image" content="${origin}/share/${picture}.png">
<meta name="twitter:card" content="summary_large_image">
${page==='roulette' ? '<meta name="naver-site-verification" content="067ce825069cbb3bf0c4831953c4faf6d871d135"><meta name="msvalidate.01" content="1B679955FB88C4882191A16103CA7FAA">' : ''}
${config.google && page==='roulette' ? '<meta name="google-site-verification" content="'+escape(config.google)+'">' : ''}
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="${style}">
${tool ? '<link rel="modulepreload" id="messages" href="'+scripts[lang]+'">' : ''}
${preloads}
${config.cmp ? '<script defer src="'+escape(config.cmp)+'"></script>' : ''}
${autoAds ? `<template id="auto-ads"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.publisher}" crossorigin="anonymous"></script></template>` : ''}
<script type="module" src="${scripts.client}"></script>${tool ? '<script type="module" src="'+scripts.game.src+'"></script>' : ''}`;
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
  const presetTitle = m[number?'gamePicker':mode==='names'?'rosterPicker':'topicPicker'];
  const roster = mode === 'names' && preset && page !== 'personal';
  const panel = m[roster ? page : ({roulette:'entries',names:'participants',dice:'faces',lotto:'combination',cards:'numberCards'})[number?page:mode]];
  const addLabel = m[({group:'newGroup',team:'newTeam',speech:'newSpeaker'})[page] || (mode==='names'?'newName':'newEntry')];
  const action = rosterActions[page] || ({roulette:'spin',names:'pickName',dice:'roll',lotto:'drawSix',cards:'flip'})[number?page:mode];
  const defaults = initial?.values.map(value => {
    const [key, n] = builtIns.get(value);
    return m[key].replace('{n}', n);
  }) || [];
  const numberRange='<p class="range-info">'+m.range+' <strong>'+({dice:'1–6',lotto:'1–45',cards:'1–100'})[page]+'</strong></p>';
  const faces='<div class="face-options">'+[1,2,3,4,5,6].map(n=>'<div class="face-option"><span class="pip-tile" aria-hidden="true">'+n+'</span><small>'+m.face.replace('{n}',n)+'</small></div>').join('')+'</div>';
  const recent='<div class="game-history"><h3>'+m[page==='lotto'?'recentSets':'recent']+'</h3><p>'+m.noHistory+'</p></div>';
  const preview = defaults.length ? '<ul class="preview-list item-list">'+defaults.map(s=>'<li class="item-row"><span class="entry-art"></span>'+s+'</li>').join('')+'</ul><div class="add-row preview-add">'+addLabel+'</div>' : (page==='dice'?faces:'')+numberRange+recent;
  const choices = number ? ['dice','lotto','cards'] : presets[mode]?.map(item => item.theme) || [];
  const staticPresets = choices.map(id => {
    const image = ({menu:'burger',cafe:'latte',choice:'yes'})[id] || id;
    return '<a href="'+path(id)+'" data-preset="'+id+'" class="preset-card" data-google-vignette="false"'+(page===id?' aria-current="page"':'')+'><span class="preset-picture">'+art(image,40)+'</span><span class="preset-copy"><strong>'+m[id]+'</strong><small></small></span><i class="preset-action" data-icon="'+(page===id?'check':'next')+'"></i></a>';
  }).join('');
  const privacyDetails = page === 'privacy' ? `
<p>${e.adsPrivacy} <a class="contact-link" href="https://policies.google.com/technologies/partner-sites?hl=${lang}">${e.adsPrivacyLink}</a></p>
<p>${e.googleAnalyticsPrivacy}</p>
${consent}
<p>${e.privacyContact} · <a class="contact-link" href="mailto:${config.contact}">${config.contact}</a></p>` : '';
  const contact = page==='contact'?`<a class="contact-link" href="mailto:${config.contact}?subject=PickMeYou">${e.email}</a>`:'';
  const toolList = page === 'about' ? `<ul class="tool-list">${mainGames.map(id => `
<li><a href="${path(id)}" data-google-vignette="false">${art(pictures[id], 40)}<span><strong>${m[id]}</strong>
${escape(books[lang][id].description)}</span></a></li>`).join('')}</ul>` : '';
  const ad = tool && config.slot ? `<aside class="ad-space" aria-label="${e.ad}"><small>${e.ad}</small><ins class="adsbygoogle" data-ad-client="${config.publisher}" data-ad-slot="${config.slot}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`:'';
  const workspace = tool ? `<h1 id="page-title" class="sr-only">${escape(title)}</h1>
<div class="workspace"><section class="play-board" id="board" aria-labelledby="page-title" tabindex="-1" data-mode="${mode}" data-game="${number?page:''}">
<div class="scenery" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b><b></b><b></b><b></b></div>
<div class="stage-art" id="stage-art">${art(mode==='names' && preset ? page : picture,150)}</div>
<div class="play-controls"><button type="button" id="play" class="play-button" disabled>${m[action]}</button><small class="keyboard-hint"></small></div>
<noscript>${e.noscript}</noscript></section><section class="settings" id="settings" aria-label="${m.settings}"><div class="settings-heading"><div class="panel-title"><h2>${panel}</h2></div></div>${preview}<div class="round-options">${m[number?'excludeNumbers':'excludeEntries']}</div></section></div>
<section class="presets" aria-labelledby="presets-title"><h2 id="presets-title"><span>${presetTitle}</span></h2><div class="preset-grid" id="preset-grid">${staticPresets}</div></section>
<article class="tool-guide"><section><h2>${e.how}</h2><p>${escape(description)}</p><p>${escape(article.how)}</p></section><section><h2>${e.faq}</h2><details><summary>${escape(article.question)}</summary><p>${escape(article.answer)}</p></details></section></article>${ad}` :
`<article class="info-card"><h1 id="page-title">${escape(title)}</h1><p>${escape(description)}</p>${toolList}${privacyDetails}${contact}</article>`;
  const fields={lang,page,mode,game:number?page:'',skip:e.skip,head,home:path('roulette'),homeLabel:m.home,brand:lang==='ko'?'픽미<b>유</b>':'PickMe<b>You</b>',tools:m.tools,nav,languageSelect,historyButton,content:workspace,footer,dialogs};
  return template.replace(/\{\{(\w+)\}\}/g,(_,key)=>fields[key]);
}
