import { t } from './i18n.js';

const paths = {
  next: '<path d="m9 5 7 7-7 7"/>',
  rotate: '<path d="M20.5 10A8.6 8.6 0 1 0 19 17M20.5 4.5V10H15" stroke-width="2.3"/>',
  wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.1"/><path d="m12 3 0 7m8-2.5-6 3.5m6 5.5-6-3.5m-2 8v-7m-8 2.5 6-3.5M4 7.5l6 3.5"/>',
  ticket: '<path d="m4.5 8 13.8-3.6a1.5 1.5 0 0 1 1.8 1.1l.7 2.6a2.3 2.3 0 0 0 1 4.3l.6 2.3a1.5 1.5 0 0 1-1.1 1.9L7 20.1a1.5 1.5 0 0 1-1.8-1.1l-.6-2.4a2.2 2.2 0 0 0-1.1-4.3l-.6-2.5A1.5 1.5 0 0 1 4.5 8Z"/><path d="m14.7 7.4.5 1.8m.7 2.3.5 1.8m.5 1.7.3 1"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><g fill="currentColor" stroke="none"><circle cx="8" cy="8" r="1.35"/><circle cx="16" cy="8" r="1.35"/><circle cx="12" cy="12" r="1.35"/><circle cx="8" cy="16" r="1.35"/><circle cx="16" cy="16" r="1.35"/></g>',
  history: '<path d="M3 10a9 9 0 1 1 .8 6.4M3 4.5V10h5.5"/><path d="M12 7.5V12l3.3 2.1"/>',
  play: '<path d="M6 4.5a1.4 1.4 0 0 1 2.1-1.1l12 7.4a1.4 1.4 0 0 1 0 2.4l-12 7.4A1.4 1.4 0 0 1 6 19.5Z" fill="currentColor" stroke="none"/>',
  shuffle: '<path d="M3 6h2.5c4.3 0 8.5 12 13 12H21m-3-3 3 3-3 3M3 18h2.5c1.8 0 3.6-2.1 5.1-4.3m2.7-4.1C14.8 7.5 16.6 6 18.5 6H21m-3-3 3 3-3 3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  grip: '<g fill="currentColor" stroke="none"><circle cx="8" cy="5" r="1.8"/><circle cx="16" cy="5" r="1.8"/><circle cx="8" cy="12" r="1.8"/><circle cx="16" cy="12" r="1.8"/><circle cx="8" cy="19" r="1.8"/><circle cx="16" cy="19" r="1.8"/></g>',
  layers: '<path d="m3 8 9-5 9 5-9 5-9-5Zm1 5 8 4.5 8-4.5m-16 5 8 4 8-4"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8.1 12.2 2.6 2.6 5.4-5.6"/>',
  addCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8m-4-4h8"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4.1 2.8-6.3 7-6.3s7 2.2 7 6.3"/>',
};

export function icon(name, className = '') {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" class="ico ' + className + '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
}

let audioContext;
let drawGain;
const cueBuffers = new Map();
let applauseLoad;
let diceLoad;
let playingApplause;
let drawSequence = 0;

// "Small applause" by Breviceps, CC0. https://freesound.org/s/462362/
async function loadRecording(context, path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Recording unavailable');
  const buffer = await context.decodeAudioData(await response.arrayBuffer());
  const onset = buffer.getChannelData(0).findIndex(sample => Math.abs(sample) > .03);
  return { buffer, offset: Math.max(0, onset / buffer.sampleRate - .018) };
}

export function prepareDrawAudio(game) {
  drawSequence++;
  playingApplause?.stop();
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audioContext ??= new Audio();
    if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
    if (!drawGain) {
      drawGain = audioContext.createGain();
      drawGain.connect(audioContext.destination);
    }
    drawGain.gain.cancelScheduledValues(audioContext.currentTime);
    drawGain.gain.setValueAtTime(.48, audioContext.currentTime);
    applauseLoad ??= loadRecording(audioContext, '/assets/applause.mp3').catch(() => {
      applauseLoad = null;
      return null;
    });
    // "Dice_Roll.mp3" by schoman3, CC0. https://freesound.org/s/506914/
    if (game === 'dice') diceLoad ??= loadRecording(audioContext, '/assets/dice-roll.mp3').catch(() => {
      diceLoad = null;
      return null;
    });
  } catch { /* Audio may be disabled in this browser. */ }
}

// Resonances and contact noise differ between a spring pawl, wood and hollow balls.
const impacts = {
  roulette: [510, 2140, .009, 1.6],
  latch: [390, 1580, .020, 1.25],
  names: [810, 1730, .009, .88],
  lotto: [535, 1020, .026, .32],
  cardTap: [240, 780, .011, 1.1],
};

function makeDrawCue(kind) {
  const paper = kind === 'cards';
  const [low, high, decay, grit] = impacts[kind] || impacts.names;
  const rate = 24000;
  const buffer = audioContext.createBuffer(1, Math.ceil(rate * (paper ? .16 : decay * 6)), rate);
  const samples = buffer.getChannelData(0);
  let smoothNoise = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    const edge = noise - smoothNoise;
    smoothNoise += .36 * edge;
    if (paper) {
      const swish = Math.sin(Math.PI * i / samples.length) ** 2;
      samples[i] = .22 * swish * (.55 + .45 * Math.cos(t * 78)) * (smoothNoise + .22 * edge);
    } else {
      const body = Math.sin(2 * Math.PI * low * t) + .45 * Math.sin(2 * Math.PI * high * t);
      const attack = Math.min(1, t / .0008);
      const returnTap = kind === 'latch' ? Math.max(0, t - .014) : 0;
      const spring = returnTap ? .46 * Math.exp(-returnTap / .007) * (edge + Math.sin(2 * Math.PI * 1220 * returnTap)) : 0;
      samples[i] = .25 * attack * (.74 * body * Math.exp(-t / decay) + grit * edge * Math.exp(-t / .005) + spring);
    }
  }
  return buffer;
}

export function playDrawCue(kind, speed = 1, level = 1, delay = 0) {
  if (!drawGain || audioContext.state !== 'running') return;
  if (!cueBuffers.has(kind)) cueBuffers.set(kind, makeDrawCue(kind));
  const source = audioContext.createBufferSource();
  source.buffer = cueBuffers.get(kind);
  source.playbackRate.value = speed;
  const gain = audioContext.createGain();
  gain.gain.value = level;
  source.connect(gain);
  gain.connect(drawGain);
  source.onended = () => { source.disconnect(); gain.disconnect(); };
  source.start(audioContext.currentTime + delay);
}

export async function playDiceRoll(endTime) {
  const sequence = drawSequence;
  const clip = await diceLoad;
  const remaining = (endTime - performance.now()) / 1000;
  if (!clip || sequence !== drawSequence || audioContext.state !== 'running' || remaining < .3) return;
  const source = audioContext.createBufferSource();
  source.buffer = clip.buffer;
  source.playbackRate.value = Math.min(1.12, Math.max(1, (clip.buffer.duration - clip.offset) / remaining));
  source.connect(drawGain);
  source.onended = () => source.disconnect();
  source.start(audioContext.currentTime, clip.offset, Math.min(remaining * source.playbackRate.value, clip.buffer.duration - clip.offset));
}

export function wheelClickTrack(startAngle, travel, duration) {
  // Invert the wheel's cubic easing to time each tooth, independently of frame rate or option count.
  const pitch = 2 * Math.PI / 18;
  const hits = [];
  for (let tooth = Math.floor(startAngle / pitch) + 1; tooth * pitch < startAngle + travel; tooth++) {
    const fraction = (tooth * pitch - startAngle) / travel;
    const progress = 1 - Math.cbrt(1 - fraction);
    if (progress >= .85) break;
    hits.push({ at: duration * progress, kind: progress < .55 ? 'roulette' : 'latch',
      speed: 1.13 - .24 * progress + .035 * Math.sin(tooth * 2), level: .50 + .42 * progress });
  }
  hits.push({ at: duration * .875, kind: 'latch', speed: 1, level: .95 },
    { at: duration * .966, kind: 'latch', speed: .88, level: .78 });
  return hits;
}

async function playApplause() {
  const sequence = drawSequence;
  const requestedAt = performance.now();
  const clip = await applauseLoad;
  if (!clip || sequence !== drawSequence || audioContext.state !== 'running' || performance.now() - requestedAt > 350) return;
  const start = audioContext.currentTime;
  const duration = Math.min(2.8, clip.buffer.duration - clip.offset);
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(.58, start + .012);
  gain.gain.setValueAtTime(.58, start + duration * .66);
  gain.gain.exponentialRampToValueAtTime(.001, start + duration);
  gain.connect(audioContext.destination);
  const source = audioContext.createBufferSource();
  source.buffer = clip.buffer;
  source.connect(gain);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    if (playingApplause === source) playingApplause = null;
  };
  playingApplause = source;
  source.start(start, clip.offset, duration);
}

export function celebrate(host = document.body) {
  if (drawGain) drawGain.gain.setTargetAtTime(0, audioContext.currentTime, .004);
  void playApplause();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'celebration';
  layer.setAttribute('aria-hidden', 'true');
  const colors = ['#f38c82', '#f5c45c', '#83cbb6', '#8caee9', '#b299dd', '#eda4c6'];
  const count = window.innerWidth < 600 ? 90 : 144;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('i');
    const direction = i % 2 ? -1 : 1;
    const distance = direction * (5 + Math.random() * 33);
    const start = Math.random() * 9;
    piece.style.left = (direction === 1 ? start : 100 - start) + '%';
    piece.style.setProperty('--across', distance + 'vw');
    piece.style.setProperty('--rise', -(42 + Math.random() * 57) + 'vh');
    const wave = Math.floor(i / (count / 3));
    piece.style.setProperty('--delay', Math.round(wave * 430 + Math.random() * 170) + 'ms');
    piece.style.setProperty('--duration', Math.round(1700 + Math.random() * 700) + 'ms');
    piece.style.setProperty('--tilt', Math.round(Math.random() * 180) + 'deg');
    piece.style.setProperty('--color', colors[i % colors.length]);
    layer.append(piece);
  }
  const focus = host.querySelector('.winner-poster') || document.querySelector('#stage-art');
  const blooms = [[18, 17], [83, 26], [50, 49], [10, 72], [78, 12], [23, 80], [91, 68]];
  let resultBloom;
  blooms.forEach(([x, y], index) => {
    const bloom = document.createElement('span');
    bloom.className = 'firework';
    bloom.style.left = x + '%';
    bloom.style.top = y + '%';
    bloom.style.setProperty('--delay', (180 + index * 235) + 'ms');
    bloom.style.setProperty('--color', colors[index % colors.length]);
    for (let ray = 0; ray < 12; ray++) {
      const spark = document.createElement('b');
      spark.style.setProperty('--angle', (ray * 30 + index * 7) + 'deg');
      spark.style.setProperty('--reach', (ray % 2 ? .72 : 1).toString());
      bloom.append(spark);
    }
    layer.append(bloom);
    if (index === 2 && focus) {
      resultBloom = bloom.cloneNode(true);
      resultBloom.classList.add('result-bloom');
      resultBloom.style.top = '30%';
      resultBloom.style.setProperty('--delay', '80ms');
      resultBloom.setAttribute('aria-hidden', 'true');
      focus.prepend(resultBloom);
    }
  });
  host.prepend(layer);
  window.setTimeout(() => { layer.remove(); resultBloom?.remove(); }, 3500);
}

export const modes = {
  roulette: { title: t('roulette'), play: t('spin'), busy: t('spinning'), panel: t('entries'), placeholder: t('newEntry') },
  names: { title: t('names'), play: t('pickName'), busy: t('drawing'), panel: t('participants'), placeholder: t('newName') },
  numbers: { title: t('numbers') },
};

export const games = {
  dice: { title: t('dice'), detail: t('diceDetail'), play: t('roll'), busy: t('rolling'), panel: t('faces'), range: [1, 6], icon: '🎲' },
  lotto: { title: t('lotto'), detail: t('lottoDetail'), play: t('drawSix'), busy: t('mixing'), panel: t('combination'), range: [1, 45], icon: '🍀' },
  cards: { title: t('cards'), detail: t('cardDetail'), play: t('flip'), busy: t('dealing'), panel: t('numberCards'), range: [1, 100], icon: '🃏' },
};

export const presets = {
  roulette: [
    { title: t('menu'), icon: '🍔', values: ['피자', '햄버거', '초밥', '치킨', '파스타', '떡볶이'] },
    { title: t('cafe'), icon: '☕', values: ['아메리카노', '카페라테', '말차라테', '밀크티', '레모네이드', '핫초코'] },
    { title: t('choice'), icon: '🎲', values: ['YES', 'NO'] },
  ],
  names: [
    { theme: 'personal', title: t('personal'), values: ['지민', '서연', '민준', '서준', '지우', '유진'] },
    { theme: 'group', title: t('group'), values: ['1모둠', '2모둠', '3모둠', '4모둠', '5모둠', '6모둠'] },
    { theme: 'team', title: t('team'), values: ['레드 팀', '블루 팀', '그린 팀', '옐로 팀'] },
    { theme: 'speech', title: t('speech'), values: ['발표자 1', '발표자 2', '발표자 3', '발표자 4'] },
  ],

};

const pipPositions = [[], [5], [1,9], [1,5,9], [1,3,7,9], [1,3,5,7,9], [1,3,4,6,7,9]];
export function pips(face) {
  return pipPositions[face].map(position => '<i style="grid-area:' + (1 + Math.floor((position - 1) / 3)) + ' / ' + (1 + (position - 1) % 3) + '"></i>').join('');
}

export function numberScene(game) {
  if (game === 'dice') {
    const faces = [1,2,3,4,5,6].map(value => '<div class="die-face face-' + value + '">' + pips(value) + '</div>').join('');
    return '<div class="number-scene dice-scene"><div class="object-shadow"></div><div class="die-camera"><div class="die-toss"><div class="die-cube">' + faces + '</div></div></div></div>';
  }
  if (game === 'lotto') {
    return '<div class="number-scene machine-scene"><div class="object-shadow"></div><div class="lotto-machine">' + artwork('lotto') + '</div></div>';
  }
  return '<div class="number-scene deck-scene"><div class="object-shadow"></div><div class="card-stack"><div class="stack-sheet sheet-last"></div><div class="stack-sheet sheet-middle"></div><div class="flip-card"><div class="card-back"><span class="card-emblem">' + artwork('cards') + '</span></div><div class="card-front"><span class="card-corner">◆</span><strong id="card-number">?</strong><span class="card-corner lower">◆</span></div></div></div></div>';
}

export function lottoSlots(values = []) {
  return Array.from({length: 6}, (_,i) => {
    const value = values[i];
    if (value === undefined) return '<span class="lotto-slot empty" aria-hidden="true">·</span>';
    return '<span class="lotto-slot color-' + Math.floor((value - 1) / 10) + '">' + value + '</span>';
  }).join('');
}
const clayAssets = new Map([
  ['피자','pizza'], ['햄버거','burger'], ['초밥','sushi'], ['치킨','chicken'],
  ['파스타','pasta'], ['떡볶이','tteokbokki'], ['아메리카노','americano'],
  ['카페라테','latte'], ['말차라테','matcha'], ['밀크티','bubble-tea'],
  ['레모네이드','lemonade'], ['핫초코','cocoa'], ['yes','yes'], ['no','no'],
  ...['personal','group','team','speech','star','wheel','ticket','dice','lotto','cards'].map(name => [name,name]),
]);

export function artworkURL(label) {
  const name = clayAssets.get(String(label).trim().toLowerCase());
  return name ? '/assets/clay/' + name + '.webp' : '';
}
export function artwork(label) {
  const url = artworkURL(label);
  return url ? '<img class="clay-art" src="' + url + '" alt="" draggable="false">' : '';
}
