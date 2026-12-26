import { entryText, locale, localLink, t } from './i18n.js';
import { palette } from './palette.js';
import { artwork, artworkURL, celebrate, games, icon, lottoSlots, modes, numberScene, pips, playDiceRoll, playDrawCue, prepareDrawAudio, presets, wheelClickTrack } from './ui.js';

const $ = selector => document.querySelector(selector);
const path = document.body.dataset.mode;
const mode = Object.hasOwn(modes, path) ? path : 'roulette';
const drawWheel = mode === 'roulette' ? (await import('./wheel.js')).drawWheel : null;
const isNumber = mode === 'numbers';
const tau = 2 * Math.PI;
const storageKey = 'pickmeyou.v1.';

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey + key));
    if (value == null || typeof value !== typeof fallback || Array.isArray(value) !== Array.isArray(fallback)) return fallback;
    if (key === 'history') return value.filter(record => record && typeof record.label === 'string' && Number.isFinite(new Date(record.time).getTime()));
    return value;
  }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(storageKey + key, JSON.stringify(value)); }
  catch { /* The current session also works when browser storage is unavailable. */ }
}
const game = isNumber ? document.body.dataset.game : null;
if (!isNumber) {
  const previous = read('number-game', 'dice');
  if (Object.hasOwn(games, previous)) document.querySelector('.main-nav [data-mode="numbers"]').href = localLink('/numbers?game=' + previous);
}
const config = isNumber ? { ...modes.numbers, ...games[game] } : modes[mode];
const stateKey = isNumber ? 'numbers.' + game : mode;
if (isNumber) save('number-game', game);

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

const th = (key, values) => escapeHTML(t(key, values));
function makeEntries(values) {
  return values.map((label, index) => ({ label, builtIn: true, color: palette[index % palette.length] }));
}
function loadState() {
  if (isNumber) return { min: config.range[0], max: config.range[1] };
  const initial = mode === 'roulette' ? presets.roulette[0].values : presets.names[0].values;
  const saved = read(stateKey, {});
  const entries = cleanEntries(saved.entries, initial);
  const matched = presets.names.find(preset => entries.length && entries.every(entry => preset.values.includes(entry.label)));
  const theme = presets.names.some(preset => preset.theme === saved.theme) ? saved.theme : matched?.theme || 'personal';
  if (mode !== 'names') return { entries };
  const rosters = Object.fromEntries(presets.names.map(preset => [preset.theme, cleanEntries(saved.rosters?.[preset.theme], preset.values)]));
  rosters[theme] = entries;
  return { entries, theme, rosters };
}
function cleanEntries(list, initial) {
  const legacyPreset = Array.isArray(list) && presets[mode].some(preset =>
    list.length === preset.values.length && preset.values.every(value => list.some(entry => entry?.label === value)));
  return Array.isArray(list)
    ? list.filter(entry => typeof entry?.label === 'string' && entry.label.trim())
      .map((entry, i) => ({ label: entry.label, builtIn: entry.builtIn ?? legacyPreset, color: palette.includes(entry.color) ? entry.color : palette[i % palette.length] }))
    : makeEntries(initial);
}
const state = loadState();
const persist = () => save(stateKey, state);
function roundKey() {
  return 'round.' + stateKey + (mode === 'names' ? '.' + state.theme : '');
}
function readRound() {
  const saved = read(roundKey(), {});
  return { enabled: saved.enabled === true, drawn: new Set(Array.isArray(saved.drawn) ? saved.drawn : []) };
}
let round = readRound();
function saveRound() {
  save(roundKey(), { enabled: round.enabled, drawn: [...round.drawn] });
}
function isDrawn(value) {
  return round.enabled && round.drawn.has(value);
}
function eligibleEntries() {
  return state.entries.filter(entry => !isDrawn(entry.label));
}
function drawnNumbersInRange() {
  return round.enabled ? [...round.drawn].filter(n => Number.isInteger(n) && n >= state.min && n <= state.max) : [];
}
let rotation = 0;
let busy = false;
let resultSnapshot;
let drag;

function randomIndex(size) {
  const sample = new Uint32Array(1);
  const limit = 4294967296 - 4294967296 % size;
  do { crypto.getRandomValues(sample); } while (sample[0] >= limit);
  return sample[0] % size;
}
function remaining() {
  if (!isNumber) return eligibleEntries().length;
  return state.max - state.min + 1 - drawnNumbersInRange().length;
}
const imageCache = new Map();
let pendingImagePaint = false;
function scheduleWheelPaint() {
  if (pendingImagePaint) return;
  pendingImagePaint = true;
  requestAnimationFrame(() => {
    pendingImagePaint = false;
    paintWheel();
  });
}
function wheelImage(label) {
  const url = artworkURL(label);
  if (!url) return null;
  if (!imageCache.has(url)) {
    const image = new Image();
    image.onload = scheduleWheelPaint;
    image.src = url;
    imageCache.set(url, image);
  }
  return imageCache.get(url);
}
const rosterActions = { personal: 'pickName', group: 'pickGroup', team: 'pickTeam', speech: 'pickSpeaker' };
function renderRoster() {
  const theme = state.theme;
  $('#board').dataset.roster = theme;
  const eligible = eligibleEntries();
  const preview = eligible.slice(0,3).map(entry => '<span style="--swatch:' + entry.color + '">' + escapeHTML(entryText(entry)) + '</span>').join('');
  const extra = eligible.length > 3 ? '<small>+' + (eligible.length - 3) + '</small>' : '';
  $('#stage-art').innerHTML = `<div class="roster-scene roster-${theme}"><div class="roster-object"><div class="roster-illustration">${artwork(theme)}</div><strong id="scene-value"></strong></div><div class="roster-tags">${preview}${extra}</div></div>`;
}
function renderScene() {
  const art = $('#stage-art');
  if (mode === 'roulette') {
    art.innerHTML = `<canvas class="wheel-canvas" role="img" aria-label="${th('roulette')}"></canvas>`;
    new ResizeObserver(paintWheel).observe(art);
    paintWheel();
  } else if (mode === 'names') {
    renderRoster();
  } else {
    art.innerHTML = numberScene(game) + '<div class="number-outcome" id="number-outcome"></div>';
    art.firstElementChild.setAttribute('aria-hidden', 'true');
    if (game === 'lotto') $('#number-outcome').innerHTML = lottoSlots();
  }
}
function wheelEntries() {
  return eligibleEntries().map(entry => ({ ...entry, label: entryText(entry), image: wheelImage(entry.label) }));
}
function paintWheel() {
  const canvas = $('.wheel-canvas');
  if (!canvas) return;
  drawWheel?.(canvas, resultSnapshot || wheelEntries(), rotation);
}
function displayPick(value) {
  const face = $('#scene-value');
  if (!face) return;
  face.textContent = value;
}
function entryArt(entry) {
  return (mode === 'roulette' && artwork(entry.label)) || icon(mode === 'names' ? 'user' : 'ticket');
}
function rowHTML(entry, index) {
  const label = escapeHTML(entryText(entry));
  return `<div class="item-row" data-drawn="${isDrawn(entry.label)}" data-index="${index}">
    <button type="button" class="drag" aria-label="${th('reorder', { name: entryText(entry) })}" title="${th('dragHelp')}">${icon('grip')}</button>
    <span class="entry-art" style="--swatch:${entry.color}" aria-hidden="true">${entryArt(entry)}</span>
    <input class="item-input" aria-label="${th('entryN', { n: index + 1 })}" maxlength="80" value="${label}">
    <button type="button" class="remove-item" aria-label="${th('removeName', { name: entryText(entry) })}" title="${th('remove')}">${icon('x')}</button></div>`;
}
function renderSettings() {
  const pending = $('#new-item')?.value;
  const count = isNumber ? '' : `<span class="count" aria-label="${th('count', { n: state.entries.length })}">${state.entries.length}</span>`;
  const roster = mode === 'names' && state.theme !== 'personal' ? state.theme : null;
  const panel = roster ? t(roster) : config.panel;
  const placeholder = roster ? t({ group: 'newGroup', team: 'newTeam', speech: 'newSpeaker' }[roster]) : config.placeholder;
  const action = isNumber ? '' : `<button type="button" id="shuffle" class="text-button">${icon('shuffle')}${th('shuffle')}</button>`;
  const heading = `<div class="settings-heading"><div class="panel-title"><h2>${escapeHTML(panel)}</h2>${count}</div>${action}</div>`;
  if (isNumber) {
    const recent = read('history', []).filter(record => record.game === game).slice(0, 3);
    const records = recent.map(record => `<li><strong>${escapeHTML(entryText(record))}</strong><time>${new Date(record.time).toLocaleTimeString(locale, {hour:'2-digit', minute:'2-digit'})}</time></li>`).join('');
    const history = `<div class="game-history"><h3>${th(game === 'lotto' ? 'recentSets' : 'recent')}</h3>${records ? '<ol>' + records + '</ol>' : '<p>' + th('noHistory') + '</p>'}</div>`;
    let controls;
    if (game === 'dice') {
      const faces = [1,2,3,4,5,6].map(n => {
        return `<div class="face-option" data-drawn="${isDrawn(n)}"><span class="pip-tile" aria-hidden="true">${pips(n)}</span><small>${th('face', { n })}</small></div>`;
      }).join('');
      controls = '<div class="face-options">' + faces + '</div><p class="range-info">' + th('availableFaces') + ' <strong>' + remaining() + '</strong></p>' + history;
    } else if (game === 'lotto') {
      controls = `<dl class="lotto-rules"><div><dt>${th('range')}</dt><dd>1 – 45</dd></div><div><dt>${th('perDraw')}</dt><dd>${th('sixUnique')}</dd></div></dl>` + history;
    } else {
      controls = `<p class="range-info">${th('range')} <strong>${state.min}–${state.max}</strong></p>` + history;
    }
    $('#settings').innerHTML = heading + controls;
  } else {
    const rows = state.entries.map(rowHTML).join('') || '<p class="empty-list">' + th('emptyList') + '</p>';
    $('#settings').innerHTML = heading + `<div class="item-list">${rows}</div><form class="add-row"><input id="new-item" aria-label="${escapeHTML(placeholder)}" placeholder="${escapeHTML(placeholder)}" maxlength="80" required autocomplete="off"><button type="submit" class="add-button">${icon('plus')}${th('add')}</button></form>`;
  }
  if (pending) $('#new-item').value = pending;
  settings.insertAdjacentHTML('beforeend', '<div class="round-options" id="round-options"></div>');
  renderRoundOptions();
}
function remainingText(n) {
  const key = mode !== 'names' ? 'remaining'
    : ({ group: 'groupsLeft', team: 'teamsLeft' }[state.theme] || 'peopleLeft');
  return th(key, { n: n.toLocaleString(locale) });
}
function renderRoundOptions() {
  const container = $('#round-options');
  container.innerHTML = `<label><input type="checkbox" id="no-repeat" ${round.enabled ? 'checked' : ''}>${th(isNumber ? 'excludeNumbers' : 'excludeEntries')}</label>
    ${round.enabled ? '<span class="remaining">' + remainingText(remaining()) + '</span>' : ''}
    ${round.enabled && round.drawn.size ? '<button type="button" class="text-button" id="reset-round">' + th('reset') + '</button>' : ''}`;
}
function selectedPreset(preset) {
  return state.entries.length === preset.values.length && state.entries.every((entry, i) => entry.label === preset.values[i]);
}
function renderPresets() {
  if (isNumber) {
    $('#preset-grid').innerHTML = Object.entries(games).map(([key, item]) =>
      `<a class="preset-card game-link" href="${localLink('/numbers?game=' + key)}" data-google-vignette="false" ${game === key ? 'aria-current="page"' : ''}><span class="preset-picture" aria-hidden="true">${artwork(key)}</span><span class="preset-copy"><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail)}</small></span>${game === key ? icon('check', 'preset-action') : icon('next','preset-action')}</a>`
    ).join('');
    return;
  }
  if (mode === 'roulette') {
    const labels = state.entries.map(entry => entry.label.toUpperCase());
    $('#board').dataset.topic = labels.some(label => presets.roulette[1].values.includes(label)) ? 'cafe'
      : labels.some(label => ['YES','NO'].includes(label)) ? 'choice' : 'menu';
  }
  $('#preset-grid').innerHTML = presets[mode].map((preset, i) => {
    const selected = mode === 'names' ? state.theme === preset.theme : selectedPreset(preset);
    const countKey = { personal: 'peopleCount', group: 'groupCount', team: 'teamCount', speech: 'peopleCount' };
    const detail = th(countKey[preset.theme] || 'count', { n: mode === 'names' ? state.rosters[preset.theme].length : preset.values.length });
    const picture = artwork(preset.theme || ['햄버거','카페라테','YES'][i]);
    return `<button class="preset-card" type="button" data-preset="${i}" aria-pressed="${selected}"><span class="preset-picture" aria-hidden="true">${picture}</span><span class="preset-copy"><strong>${escapeHTML(preset.title)}</strong><small>${detail}</small></span>${icon(selected ? 'check' : 'next', 'preset-action')}</button>`;
  }).join('');
}
function updatePlay() {
  const ready = remaining() >= (game === 'lotto' ? 6 : 1);
  $('#play').disabled = busy || !ready;
  const action = mode === 'names' ? t(rosterActions[state.theme]) : config.play;
  $('#play').innerHTML = icon(mode === 'roulette' ? 'rotate' : 'play') + escapeHTML(busy ? config.busy + '…' : action);
  if (!ready && round.enabled && round.drawn.size) {
    $('#play').textContent = t(game === 'lotto' ? 'tooFew' : 'allDrawn');
  }
  if (!isNumber) $('#shuffle').disabled = busy || state.entries.length < 2;
}
function refreshSettings() {
  persist();
  renderSettings();
  renderPresets();
  updatePlay();
  paintWheel();
  if (mode === 'names') renderRoster();
}
function setBusy(value) {
  busy = value;
  if (value) $('#board').classList.remove('has-result');
  $('#board').classList.toggle('is-playing', value);
  $('#settings').inert = value;
  $('#preset-grid').inert = value;
  $('#history-button').disabled = value;
  $('#language-select').disabled = value;
  updatePlay();
}
function moveEntry(from, to) {
  if (from === to || to < 0 || to >= state.entries.length) return;
  const [entry] = state.entries.splice(from, 1);
  state.entries.splice(to, 0, entry);
  rotation = 0;
  refreshSettings();
  $('.item-row[data-index="' + to + '"] .drag').focus();
  $('#announcer').textContent = t('moved', { name: entryText(entry), n: to + 1 });
}

const settings = $('#settings');
settings.addEventListener('submit', event => {
  event.preventDefault();
  if (busy) return;
  const input = $('#new-item');
  const label = input.value.trim();
  if (!label) { input.value = ''; input.reportValidity(); return; }
  state.entries.push({ label, builtIn: false, color: palette[state.entries.length % palette.length] });
  input.value = '';
  refreshSettings();
  $('.item-list').scrollTop = $('.item-list').scrollHeight;
  $('#new-item').focus();
});
settings.addEventListener('click', event => {
  if (busy) return;
  if (event.target.id === 'no-repeat' || event.target.id === 'reset-round') {
    if (event.target.id === 'no-repeat') round.enabled = event.target.checked;
    else round.drawn.clear();
    saveRound();
    rotation = 0;
    refreshSettings();
    $('#no-repeat').focus({preventScroll:true});
    return;
  }
  const remove = event.target.closest('.remove-item');
  if (remove) {
    const index = Number(remove.closest('.item-row').dataset.index);
    state.entries.splice(index, 1);
    refreshSettings();
    (document.querySelectorAll('.remove-item')[Math.min(index, state.entries.length - 1)] || $('#new-item')).focus();
  } else if (event.target.closest('#shuffle')) {
    for (let i = state.entries.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);
      [state.entries[i], state.entries[j]] = [state.entries[j], state.entries[i]];
    }
    rotation = 0;
    refreshSettings();
    $('#shuffle').focus({preventScroll:true});
  }
});
settings.addEventListener('input', event => {
  if (busy) return;
  if (event.target.matches('.item-input')) {
    const label = event.target.value.trim();
    if (!label) return;
    const row = event.target.closest('.item-row');
    const entry = state.entries[Number(row.dataset.index)];
    entry.label = label;
    entry.builtIn = false;
    row.querySelector('.remove-item').setAttribute('aria-label', t('removeName', { name: label }));
    row.querySelector('.drag').setAttribute('aria-label', t('reorder', { name: label }));
    if (mode === 'names') renderRoster();
    else row.querySelector('.entry-art').innerHTML = entryArt(entry);
    row.dataset.drawn = String(isDrawn(label));
    renderRoundOptions();
    updatePlay();
    paintWheel();
    renderPresets();
    persist();
  }
});
settings.addEventListener('focusout', event => {
  if (event.target.matches('.item-input')) event.target.value = entryText(state.entries[Number(event.target.closest('.item-row').dataset.index)]);
});
settings.addEventListener('keydown', event => {
  if (event.target.matches('.item-input') && event.key === 'Enter' && !event.isComposing) event.target.blur();
  if (!event.target.closest('.drag') || !['ArrowDown','ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  const from = Number(event.target.closest('.item-row').dataset.index);
  moveEntry(from, from + (event.key === 'ArrowDown' ? 1 : -1));
});
settings.addEventListener('pointerdown', event => {
  const handle = event.target.closest('.drag');
  if (!handle || busy || event.button !== 0) return;
  const row = handle.closest('.item-row');
  drag = { from: Number(row.dataset.index), to: Number(row.dataset.index) };
  handle.setPointerCapture(event.pointerId);
  row.classList.add('is-dragging');
});
settings.addEventListener('pointermove', event => {
  if (!drag) return;
  const list = $('.item-list');
  const bounds = list.getBoundingClientRect();
  if (event.clientY < bounds.top + 20) list.scrollTop -= 10;
  if (event.clientY > bounds.bottom - 20) list.scrollTop += 10;
  const row = document.elementFromPoint(event.clientX, event.clientY)?.closest('.item-row');
  if (!row) return;
  settings.querySelector('.is-target')?.classList.remove('is-target');
  row.classList.add('is-target');
  drag.to = Number(row.dataset.index);
});
function endDrag(event) {
  if (!drag) return;
  const { from, to } = drag;
  drag = null;
  settings.querySelectorAll('.is-target,.is-dragging').forEach(row => row.classList.remove('is-target','is-dragging'));
  if (event.type === 'pointerup') moveEntry(from, to);
}
settings.addEventListener('pointerup', endDrag);
settings.addEventListener('pointercancel', endDrag);

$('#preset-grid').addEventListener('click', event => {
  const button = event.target.closest('[data-preset]');
  if (!button || busy) return;
  const preset = presets[mode][Number(button.dataset.preset)];
  if (mode === 'names') {
    state.theme = preset.theme;
    state.entries = state.rosters[state.theme];
    round = readRound();
  } else {
    state.entries = makeEntries(preset.values);
    round.drawn.clear();
    saveRound();
  }
  rotation = 0;
  refreshSettings();
  const selected = document.querySelector('[data-preset="' + button.dataset.preset + '"]');
  if ($('#play').getBoundingClientRect().top < 0) {
    $('#board').scrollIntoView({block:'start'});
    ($('#play').disabled ? $('#board') : $('#play')).focus({preventScroll:true});
  } else {
    selected.focus({preventScroll:true});
  }
  $('#announcer').textContent = t('loaded', { name: preset.title });
});

function recordResult(label, builtIn = false) {
  const history = read('history', []);
  history.unshift({ mode, game, theme: state.theme, label, builtIn, time: Date.now() });
  save('history', history.slice(0, 100));
}
function rememberWinners(values) {
  if (!round.enabled) return;
  for (const value of values) round.drawn.add(value);
  saveRound();
}
function showResult(entry) {
  const label = entryText(entry);
  rememberWinners([entry.label]);
  recordResult(entry.label, entry.builtIn);
  renderSettings();
  const theme = mode === 'names' ? state.theme : $('#board').dataset.topic;
  const titles = { personal:'pickedPersonal', group:'pickedGroup', team:'pickedTeam', speech:'pickedSpeaker', menu:'wheelResult', cafe:'wheelResult', choice:'wheelResult' };
  const drawing = mode === 'names' ? artwork(theme) : artwork(entry.label) || artwork('star');
  const left = remaining();
  $('#result-content').innerHTML = `<div class="winner-sheet">
    <button class="icon-button close-result" type="button" data-close="result-dialog" aria-label="${th('close')}">${icon('x')}</button>
    <div class="winner-poster" data-theme="${theme}">
      <div class="winner-medal" aria-hidden="true">${drawing}</div>
      <div class="winner-text">
        <p class="winner-caption">${th(titles[theme])}</p>
        <h2 class="result-value" id="winner-value">${escapeHTML(label)}</h2>
        ${round.enabled ? '<p class="winner-remaining">' + remainingText(left) + '</p>' : ''}
      </div>
    </div>
    <div class="dialog-actions">
      <button type="button" class="dialog-secondary" data-close="result-dialog">${th('ok')}</button>
      ${left ? '<button type="button" class="dialog-primary" id="draw-again">' + icon('play') + th(mode === 'roulette' ? 'spinAgain' : 'drawAgain') + '</button>' : ''}
    </div>
  </div>`;
  const dialog = $('#result-dialog');
  dialog.setAttribute('aria-labelledby', 'winner-value');
  dialog.showModal();
  celebrate(dialog);
  $('#announcer').textContent = t('result') + ' · ' + label;
  setBusy(false);
}
function startNumberDraw() {
  const values = [];
  if (game === 'lotto') {
    const pool = Array.from({length: 45}, (_, i) => i + 1).filter(value => !isDrawn(value));
    while (values.length < 6) values.push(pool.splice(randomIndex(pool.length), 1)[0]);
    values.sort((a, b) => a - b);
  } else {
    let number = state.min + randomIndex(remaining());
    for (const drawn of drawnNumbersInRange().sort((a,b) => a-b)) {
      if (drawn > number) break;
      number++;
    }
    values.push(number);
  }

  const outcome = $('#number-outcome');
  const value = values[0];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 80 : ({ dice: 1700, cards: 1040, lotto: 2450 })[game];
  const stack = $('.card-stack');
  if (game === 'dice') {
    const turns = ['', 'rotateX(-90deg)', 'rotateY(-90deg)', 'rotateY(90deg)', 'rotateX(90deg)', 'rotateY(180deg)'];
    $('.die-cube').style.transform = 'rotateX(-15deg) rotateY(-21deg) ' + turns[value - 1];
    outcome.textContent = '';
  } else if (game === 'cards') {
    if (!reduced && stack.classList.contains('revealed')) {
      const previous = stack.querySelector('.card-front').cloneNode(true);
      previous.querySelector('strong').removeAttribute('id');
      previous.classList.add('departing-card');
      stack.append(previous);
    }
    stack.style.setProperty('--deal-time', duration + 'ms');
    const number = $('#card-number');
    number.textContent = value;
    number.style.setProperty('--digits', String(value).length);
    stack.classList.add('revealed');
    outcome.textContent = '';
  } else outcome.innerHTML = lottoSlots();
  setBusy(true);
  const started = performance.now();
  let shown = 0;
  let lastImpact = -1;
  const cardImpacts = [.10, .36, .84];
  let nextRattle = started;
  function frame(now) {
    const progress = Math.min(1, (now - started) / duration);
    if (game === 'dice' && !reduced && !shown && progress >= .30 && progress < 1) {
      shown = 1;
      void playDiceRoll(started + duration);
    }
    if (!reduced && progress < 1 && game === 'cards') {
      const impact = cardImpacts.findLastIndex(at => progress >= at);
      if (impact > lastImpact) {
        if (impact === 2) playDrawCue('cardTap', .91, .57);
        else playDrawCue('cards', impact === 0 ? 1.24 : .94, .65);
        lastImpact = impact;
      }
    }
    if (game === 'lotto') {
      if (!reduced && now >= nextRattle && progress < .82) {
        playDrawCue('lotto', .73 + .16 * Math.random(), .34);
        nextRattle = now + 54 + Math.random() * 28 + progress * progress * 135;
      }
      const count = Math.min(6, Math.floor(progress * 7));
      if (shown !== count) {
        shown = count;
        outcome.innerHTML = lottoSlots(values.slice(0, count));
        if (!reduced && progress < 1) {
          playDrawCue('lotto', 1.10 - count * .028);
          playDrawCue('lotto', .9, .37, .065);
        }
      }
    }
    if (progress < 1) {
      requestAnimationFrame(frame);
      return;
    }
    const label = values.join(' · ');
    if (game === 'cards') stack.querySelector('.departing-card')?.remove();
    const numberResult = game === 'lotto' ? lottoSlots(values)
      : '<strong>' + th(game === 'dice' ? 'rolled' : 'cardN', { n: value }) + '</strong>';
    outcome.innerHTML = '<span class="outcome-caption">' + th('result') + '</span><div class="outcome-values">' + numberResult + '</div>';
    rememberWinners(values);
    recordResult(label);
    renderSettings();
    $('#board').classList.add('has-result');
    celebrate();
    setBusy(false);
    $('#announcer').textContent = config.title + ' · ' + label;
  }
  requestAnimationFrame(frame);
}

function startDraw() {
  if (busy || remaining() < (game === 'lotto' ? 6 : 1) || document.querySelector('dialog[open]')) return;
  $('.celebration')?.remove();
  $('.result-bloom')?.remove();
  prepareDrawAudio(game);
  if (isNumber) {
    startNumberDraw();
    return;
  }
  const candidates = eligibleEntries();
  const index = randomIndex(candidates.length);
  const label = entryText(candidates[index]);
  const start = rotation % tau;
  const step = tau / candidates.length;
  // The first sector is centered under the fixed top pointer.
  const target = (tau - index * step) % tau;
  const distance = 5 * tau + (target - start + tau) % tau;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 100 : mode === 'roulette' ? 3200 : 1200;
  const started = performance.now();
  let nextTick = started;
  const clicks = mode === 'roulette' && !reduced ? wheelClickTrack(start, distance, duration) : [];
  let nextClick = 0;
  let nameSettled = false;
  if (mode === 'roulette') resultSnapshot = wheelEntries();
  setBusy(true);
  function frame(now) {
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - (1 - progress) ** 3;
    if (mode === 'roulette') {
      rotation = start + distance * eased;
      paintWheel();
      const elapsed = now - started;
      while (nextClick < clicks.length && clicks[nextClick].at <= elapsed + 85) {
        const hit = clicks[nextClick++];
        const delay = hit.at - elapsed;
        if (delay >= -10 && progress < 1) playDrawCue(hit.kind, hit.speed, hit.level, Math.max(0, delay) / 1000);
      }
    } else if (!reduced && progress >= .92 && progress < 1 && !nameSettled) {
      displayPick(label);
      playDrawCue('latch', 1.12, .68);
      nameSettled = true;
    } else if (now >= nextTick && progress < .92 && !reduced) {
      displayPick(entryText(candidates[randomIndex(candidates.length)]));
      playDrawCue('names', 1.16 - .26 * progress, .68 + .22 * progress);
      nextTick = now + 50 + 205 * progress * progress;
    }
    if (progress < 1) requestAnimationFrame(frame);
    else {
      rotation %= tau;
      displayPick(label);
      showResult(candidates[index]);
    }
  }
  requestAnimationFrame(frame);
}

$('#result-dialog').addEventListener('close', () => {
  $('#result-dialog .celebration')?.remove();
  const again = $('#result-dialog').returnValue === 'again';
  $('#result-dialog').returnValue = '';
  resultSnapshot = undefined;
  if (round.enabled) rotation = 0;
  paintWheel();
  if (mode === 'names') renderRoster();
  if (again) startDraw();
  else if (!$('#play').disabled) $('#play').focus({ preventScroll: true });
});
function showHistory() {
  const history = read('history', []);
  const format = new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  $('#history-content').innerHTML = history.length
    ? '<ul class="history-list">' + history.map(record => `<li><span class="history-symbol" aria-hidden="true">${artwork(record.game) || artwork(record.mode === 'names' ? record.theme || 'personal' : record.label) || artwork('star')}</span><div><strong>${escapeHTML(entryText(record))}</strong><small>${escapeHTML(games[record.game]?.title || modes[record.mode]?.title || t('result'))}</small></div><time>${format.format(record.time)}</time></li>`).join('') + '</ul>'
    : '<div class="empty-history">' + icon('history') + th('noHistory') + '</div>';
  $('#history-dialog').setAttribute('aria-label', t('history'));
  $('#history-dialog').showModal();
}
document.addEventListener('click', event => {
  const close = event.target.closest('[data-close]');
  if (close) document.getElementById(close.dataset.close).close();
  if (event.target.closest('#draw-again')) $('#result-dialog').close('again');
  if (event.target.matches('dialog')) {
    const rect = event.target.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.target.close();
  }
});
document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  if (event.code !== 'Space' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (event.target.closest('input,textarea,select,button,a,summary,[contenteditable="true"]')) return;
  event.preventDefault();
  startDraw();
});
$('#play').addEventListener('click', startDraw);
$('#history-button').addEventListener('click', showHistory);

document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
settings.setAttribute('aria-label', t('settings'));

document.querySelector('.main-nav [data-mode="' + mode + '"]').setAttribute('aria-current','page');
document.body.dataset.mode = mode;

if (isNumber) $('#board').dataset.game = game;
$('#presets-title span').textContent = t(isNumber ? 'gamePicker' : mode === 'names' ? 'rosterPicker' : 'topicPicker');
$('#board').dataset.mode = mode;
$('.keyboard-hint').innerHTML = th(mode === 'roulette' ? 'shortcutSpin' : 'shortcutDraw', { key: '{key}' })
  .replace('{key}', () => '<kbd>' + th('space') + '</kbd>');
renderSettings();
renderScene();
renderPresets();
updatePlay();
