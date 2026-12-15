import {readFile} from 'node:fs/promises';
import {languages} from './routes.js';
import {messages, europeanPortuguese} from '../messages.js';

export const copyFileURL = new URL('./copy-overrides.json', import.meta.url);
const readJSON = file => readFile(new URL(file, import.meta.url), 'utf8').then(JSON.parse);

export async function readOverrides(file = copyFileURL) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

export async function loadCopy(overrides) {
  const books = Object.fromEntries(await Promise.all(
    Object.keys(languages).map(async lang => [lang, await readJSON('./content/' + lang + '.json')])
  ));
  const data = {
    pages: books,
    editorial: await readJSON('./editorial.json'),
    interface: structuredClone({...messages, 'pt-PT': europeanPortuguese}),
  };
  const original = {};
  function collect(value, path) {
    if (typeof value === 'string') {
      original[path.join('.')] = value;
      return;
    }
    for (const [key, child] of Object.entries(value)) collect(child, [...path, key]);
  }
  collect(data, []);
  for (const [id, value] of Object.entries(overrides)) {
    if (!Object.hasOwn(original, id) || typeof value !== 'string') {
      throw new Error('Unknown copy field: ' + id);
    }
    const path = id.split('.');
    const key = path.pop();
    path.reduce((parent, part) => parent[part], data)[key] = value;
  }
  return {data, original};
}
