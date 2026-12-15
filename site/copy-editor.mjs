import {execFile} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {readFile, rename, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {copyFileURL, loadCopy, readOverrides} from './copy.mjs';
import {languages, pages} from './routes.js';

const run = promisify(execFile);
const assets = {
  '/edit-copy': ['index.html', 'text/html'],
  '/edit-copy/style.css': ['style.css', 'text/css'],
  '/edit-copy/app.js': ['app.js', 'text/javascript'],
};
const api = '/edit-copy/data';
const revision = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const placeholders = value => [...new Set(value.match(/\{\w+\}/g) || [])].sort().join(' ');
let saving = false;

const reply = (res, status, data) => res.writeHead(status, {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
}).end(JSON.stringify(data));

async function buildCopy(file) {
  await run(process.execPath, [fileURLToPath(new URL('./build.mjs', import.meta.url))], {
    env: {...process.env, PICKMEYOU_COPY_FILE: fileURLToPath(file)},
  });
}

async function saveCopy(req, res) {
  saving = true;
  try {
    let body = '';
    for await (const part of req.setEncoding('utf8')) {
      body += part;
      if (body.length > 1_000_000) return reply(res, 413, {error: '한 번에 저장할 수 있는 분량을 초과했습니다.'});
    }
    let input;
    try {
      input = JSON.parse(body);
    } catch {
      return reply(res, 400, {error: '저장 요청을 읽을 수 없습니다.'});
    }
    const changes = input?.changes;
    if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
      return reply(res, 400, {error: '수정한 문구를 찾을 수 없습니다.'});
    }

    const current = await readOverrides();
    if (input.revision !== revision(current)) {
      return reply(res, 409, {error: '다른 탭에서 문구가 저장됐습니다. 수정 문구를 복사한 뒤 이 화면을 다시 열어 주세요.'});
    }
    const {original} = await loadCopy(current);
    const next = {...current};
    for (const [id, value] of Object.entries(changes)) {
      if (!Object.hasOwn(original, id) || typeof value !== 'string' || !value.trim() || value.length > 3000) {
        return reply(res, 400, {error: '문구는 비워 둘 수 없으며 3,000자까지 저장할 수 있습니다.', field: id});
      }
      if (placeholders(value) !== placeholders(original[id])) {
        return reply(res, 400, {error: '자동으로 채워지는 항목을 원문과 동일하게 남겨 주세요.', field: id});
      }
      if (value === original[id]) delete next[id];
      else next[id] = value;
    }
    const staged = new URL('./.copy-' + randomUUID() + '.json', import.meta.url);
    try {
      await writeFile(staged, JSON.stringify(next, null, 2) + '\n', 'utf8');
      await buildCopy(staged);
      await rename(staged, copyFileURL);
    } catch (error) {
      try {
        await buildCopy(copyFileURL);
      } catch (recovery) {
        console.error(recovery);
      }
      throw error;
    } finally {
      await rm(staged, {force: true}).catch(console.error);
    }
    reply(res, 200, {overrides: next, revision: revision(next)});
  } finally {
    saving = false;
  }
}

export async function handleCopyEditor(req, res, path) {
  if (!Object.hasOwn(assets, path) && path !== api) return false;
  const localHost = '127.0.0.1:' + req.socket.localPort;
  if (req.headers.host !== localHost) {
    reply(res, 403, {error: '편집기는 로컬 주소에서 열어 주세요.'});
    return true;
  }
  try {
    if (req.method === 'GET' && Object.hasOwn(assets, path)) {
      const [file, type] = assets[path];
      const content = await readFile(new URL('./editor/' + file, import.meta.url));
      res.writeHead(200, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
      }).end(content);
    } else if (req.method === 'GET' && path === api) {
      const overrides = await readOverrides();
      const {original} = await loadCopy(overrides);
      reply(res, 200, {original, overrides, revision: revision(overrides), languages, pages});
    } else if (req.method === 'POST' && path === api) {
      if (req.headers.origin !== 'http://' + localHost || req.headers['content-type'] !== 'application/json') {
        reply(res, 403, {error: '편집기에서 저장해 주세요.'});
      } else if (saving) {
        reply(res, 409, {error: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.'});
      } else {
        await saveCopy(req, res);
      }
    } else {
      reply(res, 405, {error: '지원하지 않는 요청입니다.'});
    }
  } catch (error) {
    console.error(error);
    reply(res, 500, {error: '편집기 작업에 실패했습니다. 저장되지 않은 문구는 이 화면에 남아 있습니다.'});
  }
  return true;
}
