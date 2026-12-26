const api = '/edit-copy/data';
const language = document.querySelector('#language');
const group = document.querySelector('#group');
const search = document.querySelector('#search');
const changed = document.querySelector('#changed');
const count = document.querySelector('#count');
const fields = document.querySelector('#fields');
const status = document.querySelector('#status');
const save = document.querySelector('#save');
const preview = document.querySelector('#preview');

const groups = {
  roulette: '룰렛',
  menu: '점심 메뉴',
  cafe: '카페 음료',
  choice: '예 또는 아니요',
  names: '이름 추첨',
  personal: '개인 추첨',
  group: '모둠 추첨',
  team: '팀 추첨',
  speech: '발표자 추첨',
  dice: '주사위',
  lotto: '로또 번호',
  cards: '숫자 카드',
  about: '사이트 소개',
  privacy: '개인정보처리방침',
  terms: '이용약관',
  contact: '문의',
  results: '추첨 결과·기록',
  navigation: '공통 메뉴·버튼',
};
const pageFields = {
  title: '페이지 제목',
  description: '페이지 설명',
  how: '사용 방법',
  question: '자주 묻는 질문',
  answer: '답변',
};
const interfaceGroups = {
  roulette: 'spin spinning entries newEntry menu cafe choice topicPicker shortcutSpin pizza burger sushi chicken pasta tteokbokki americano latte matcha bubbleTea lemonade cocoa yes no',
  names: 'pickName drawing participants newName personal group team speech pickGroup pickTeam pickSpeaker newGroup newTeam newSpeaker peopleCount groupCount teamCount rosterPicker jimin seoyeon minjun seojun jiu yujin redTeam blueTeam greenTeam yellowTeam groupN speakerN',
  dice: 'dice diceDetail roll rolling faces face availableFaces',
  lotto: 'lotto lottoDetail drawSix mixing combination perDraw sixUnique',
  cards: 'cards cardDetail flip dealing numberCards',
  results: 'history recent recentSets noHistory result wheelResult pickedPersonal pickedGroup pickedTeam pickedSpeaker ok spinAgain drawAgain rolled cardN remaining peopleLeft groupsLeft teamsLeft allDrawn tooFew',
};
const groupByKey = new Map(Object.entries(interfaceGroups).flatMap(
  ([section, keys]) => keys.split(' ').map(key => [key, section]),
));
const editorialFields = {
  how: '사용 방법 제목', faq: '자주 묻는 질문 제목', skip: '본문으로 이동', noscript: 'JavaScript 안내',
  ad: '광고 표시', analytics: 'Cloudflare 통계 동의', googleAnalytics: 'Google Analytics 동의',
  adsPrivacy: 'AdSense 개인정보 안내', adsPrivacyLink: 'Google 데이터 이용 안내 링크',
  googleAnalyticsPrivacy: 'Google Analytics 개인정보 안내', email: '이메일 문의 버튼', privacyContact: '개인정보 문의 안내',
};
const drafts = new Map();
let original, overrides, revision, pages;
let saving = false;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setStatus(message, error = false) {
  status.textContent = message;
  status.dataset.error = String(error);
}

function updateSave() {
  save.disabled = saving || drafts.size === 0;
  setStatus(drafts.size ? `저장할 문구 ${drafts.size}개` : '변경 사항은 이 컴퓨터에만 저장됩니다.');
}

const savedValue = id => overrides[id] ?? original[id];
const currentValue = id => drafts.get(id) ?? savedValue(id);

function describe(id) {
  const [type, lang, key, field] = id.split('.');
  const koreanId = [type, 'ko', key, field].filter(part => part !== undefined).join('.');
  const korean = lang === 'ko' ? original[koreanId] : currentValue(koreanId);
  if (type === 'pages') return {section: key, label: pageFields[field], korean};
  if (type === 'editorial' && field !== undefined) {
    return {section: key, label: field === '0' ? '페이지 제목' : '페이지 설명', korean};
  }
  if (type === 'editorial') return {
    section: ({email:'contact', privacyContact:'privacy', googleAnalyticsPrivacy:'privacy', adsPrivacy:'privacy', adsPrivacyLink:'privacy'})[key] ?? 'navigation',
    label: editorialFields[key] ?? key,
    korean,
  };
  return {section: groupByKey.get(key) ?? 'navigation', label: korean ?? key, korean, key, lang};
}

function makeField(id, {label, korean, key, lang}) {
  const row = element('div', '', 'field');
  const fieldId = 'copy-' + id;
  const heading = element('div');
  const name = element('label', label);
  name.htmlFor = fieldId;
  heading.append(name);
  if (key) heading.append(element('small', key));
  const required = [...new Set(original[id].match(/\{\w+\}/g) || [])];
  if (required.length) {
    const hint = element('small', '자동 입력 ' + required.join(' '));
    hint.id = fieldId + '-hint';
    heading.append(hint);
  }
  const control = element('div');
  const input = element('textarea');
  input.id = fieldId;
  input.lang = language.value;
  input.rows = original[id].length > 75 ? 3 : 1;
  input.maxLength = 3000;
  input.value = currentValue(id);
  input.disabled = saving;
  if (required.length) input.setAttribute('aria-describedby', fieldId + '-hint');
  control.append(input);
  if (korean && language.value !== 'ko' && !lang) {
    control.append(element('span', '한국어 · ' + korean, 'reference'));
  }
  const restore = element('button', '기본 문구로 되돌리기', 'restore');
  restore.type = 'button';
  restore.disabled = saving;
  control.append(restore);
  row.append(heading, control);

  function updateRow() {
    row.dataset.edited = String(input.value !== original[id] || drafts.has(id));
    restore.hidden = input.value === original[id];
  }
  input.addEventListener('input', () => {
    if (input.value === savedValue(id)) drafts.delete(id);
    else drafts.set(id, input.value);
    updateRow();
    updateSave();
  });
  restore.addEventListener('click', () => {
    input.value = original[id];
    input.dispatchEvent(new Event('input'));
    input.focus();
  });
  updateRow();
  return row;
}

function render() {
  const term = search.value.trim().normalize().toLowerCase();
  const selected = group.value;
  const lang = language.value;
  const visible = new Map();
  for (const id of Object.keys(original)) {
    if (id.split('.')[1] !== lang) continue;
    const meta = describe(id);
    if (selected && selected !== meta.section) continue;
    if (changed.checked && !drafts.has(id) && !Object.hasOwn(overrides, id)) continue;
    const matches = [currentValue(id), original[id], meta.label, meta.korean, groups[meta.section], id]
      .some(value => value?.normalize().toLowerCase().includes(term));
    if (!matches) continue;
    if (!visible.has(meta.section)) visible.set(meta.section, []);
    visible.get(meta.section).push([id, meta]);
  }
  const sections = [];
  let total = 0;
  for (const section of Object.keys(groups)) {
    const rows = visible.get(section);
    if (!rows) continue;
    const card = element('section', '', 'section');
    const title = element('h2', groups[section]);
    title.append(element('span', String(rows.length)));
    card.append(title);
    for (const [id, meta] of rows) card.append(makeField(id, meta));
    sections.push(card);
    total += rows.length;
  }
  fields.replaceChildren(...sections);
  count.textContent = total ? `문구 ${total}개` : '조건에 맞는 문구가 없습니다.';
  const page = lang === 'pt-PT' && !pages.includes(selected) ? 'names' : selected;
  const baseLanguage = lang.split('-')[0];
  preview.href = '/' + baseLanguage + '/' + (pages.includes(page) ? page : 'roulette')
    + (baseLanguage === 'pt' ? '?copy-locale=' + lang : '');
}

async function request(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), {field: data.field});
  return data;
}

async function saveDrafts() {
  if (save.disabled) return;
  saving = true;
  render();
  save.disabled = true;
  setStatus('저장 중…');
  try {
    const data = await request(api, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({revision, changes: Object.fromEntries(drafts)}),
    });
    ({overrides, revision} = data);
    const size = drafts.size;
    drafts.clear();
    setStatus(`${size}개 문구를 저장했습니다. 미리보기에서 확인하세요.`);
  } catch (error) {
    setStatus(error.message || '문구를 저장하지 못했습니다.', true);
    if (error.field) {
      const [, lang] = error.field.split('.');
      language.value = lang;
      group.value = describe(error.field).section;
      search.value = '';
    }
  } finally {
    saving = false;
    render();
    save.disabled = drafts.size === 0;
  }
}

try {
  const data = await request(api);
  ({original, overrides, revision, pages} = data);
  for (const [code, name] of Object.entries({...data.languages, 'pt-PT':'Português (Portugal) · 지역 표현'})) {
    language.add(new Option(name, code));
  }
  group.add(new Option('전체 문구', ''));
  for (const [id, name] of Object.entries(groups)) group.add(new Option(name, id));
  for (const input of [language, group, changed]) input.addEventListener('change', render);
  search.addEventListener('input', render);
  save.addEventListener('click', saveDrafts);
  window.addEventListener('beforeunload', event => {
    if (drafts.size) event.preventDefault();
  });
  render();
  updateSave();
} catch {
  setStatus('문구를 불러오지 못했습니다. 편집기 주소를 다시 열어 주세요.', true);
} finally {
  fields.setAttribute('aria-busy', 'false');
}
