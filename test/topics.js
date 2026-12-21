// Сферы для примеров к словам: данные js/data/ex/*.js и логика js/topics.js. Подключается из test/run.js одной строкой.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getWord } from '../js/words.js';
import * as T from '../js/topics.js';
import { forms } from './vocab.js';

const dir = fileURLToPath(new URL('../js/data/ex/', import.meta.url));
// американский английский: типичные британские написания и слова
const BRIT = /\b(colour\w*|favour\w*|neighbour\w*|behaviour\w*|honour\w*|labour|cancell(ed|ing)|travell(ed|ing|er)|fuell(ed|ing)|centres?|grey|jeweller|manoeuvre\w*|mould\w*|burnt|learnt|spelt|mum|flatmates?|whilst|amongst|towards|programme|organis(e|ed|es|ing|ation)|realis(e|ed|es|ing|ation)|recognis(e|ed|es|ing)|prioritis(e|ed|es|ing)|analyse\w*|kilometres?|metres?|litres?|cheque|tyres?|trousers|petrol|autumn|rubbish)\b/i;
const nWords = (s) => s.trim().split(/\s+/).length;

export default async function ({ check, fail, ok }) {
  console.log('сферы для примеров (js/data/ex)');
  const sphereIds = T.SPHERES.map((s) => s.id);
  check(sphereIds.join() === 'hr,tech,life', 'в настройках три сферы: hr, tech и life');
  const sw = readFileSync(fileURLToPath(new URL('../sw.js', import.meta.url)), 'utf8');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const [, sphere, kind] = f.match(/^([a-z]+)-(verbs|nouns|adjectives)\.js$/) ?? [];
    if (!sphere || !sphereIds.includes(sphere)) { fail(`${f}: имя вида <сфера>-<verbs|nouns|adjectives>.js, сфера из SPHERES`); continue; }
    if (!sw.includes(`'js/data/ex/${f}'`)) fail(`${f}: нет в ASSETS (sw.js)`);
    const data = (await import(`../js/data/ex/${f}`)).default;
    const list = (await import(`../js/data/${kind}.js`)).default;
    const byW = new Map(list.map((x) => [x.w, x]));
    let bad = 0;
    const err = (w, m) => { bad++; fail(`${f}: «${w}» — ${m}`); };
    for (const [w, pair] of Object.entries(data)) {
      const it = byW.get(w);
      if (!it) { err(w, `нет в js/data/${kind}.js`); continue; }
      if (!Array.isArray(pair) || pair.length !== 2 || pair.some((s) => typeof s !== 'string')) { err(w, 'значение: [пример, перевод]'); continue; }
      const [ex, exRu] = pair;
      if (!/[.?!]$/.test(ex)) err(w, 'пример без точки в конце');
      if (!/[а-яё]/i.test(exRu)) err(w, 'нет русского перевода');
      if (!new RegExp('\\b(' + forms(kind, w).join('|').replace(/-/g, '\\-') + ')\\b', 'i').test(ex)) err(w, 'пример не содержит слово: ' + ex);
      if (BRIT.test(ex)) err(w, 'британское написание: ' + ex);
      if (ex === it.ex) err(w, 'совпадает с общим примером');
      const n = nWords(ex);
      if (n < 6 || n > 25) err(w, `длина ${n} слов (нужно 6–25)`);
    }
    if (!bad) ok(`${f}: ${Object.keys(data).length} примеров, слова, формы, длина, дубли`);
  }

  // логика
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  check(T.selectedSpheres().length === 0 && !T.sphereFirst(), 'по умолчанию сфер нет, «сначала слова сфер» выключено');
  const verbs = (await import('../js/data/verbs.js')).default;
  const gen = verbs.find((v) => v.w === 'allocate');
  check(getWord('w:allocate').ex === gen.ex && getWord('w:allocate').exRu === gen.exRu, 'без сфер — общий пример');
  T.saveSpheres(['hr']);
  await T.loadSpheres();
  check(!T.sphereFirst(), 'после выбора сферы «сначала слова сфер» остаётся выключенным');
  const hr = getWord('w:allocate');
  check(/recruiters/.test(hr.ex) && /рекрутер/.test(hr.exRu), 'с выбранной сферой hr слово берёт пример из hr-файла');
  check(!T.sphereExample('incur') && getWord('w:incur').ex === verbs.find((v) => v.w === 'incur').ex, 'слова нет в файле сферы — общий пример');
  T.saveSpheres(['life', 'hr', 'нет']);
  check(T.selectedSpheres().join() === 'hr,life', 'неизвестные сферы отбрасываются');
  await T.loadSpheres();
  check(T.sphereExample('allocate').sphere === 'hr' && getWord('w:allocate').ex === hr.ex, 'нет файлов life — пример из hr, стабильно');
  T.saveSphereFirst(true);
  check(T.sphereFirst(), 'в коде порядок «сначала слова сфер» включается явно');
  T.saveSphereFirst(false);
  check(!T.sphereFirst(), 'и выключается');
  T.saveSpheres(['hr']); T.saveSphereFirst(true);
  const items = [{ w: 'a', topic: 'tech' }, { w: 'b', topic: 'people' }, { w: 'c', topic: 'legal' }, { w: 'd', topic: 'people' }];
  check(T.orderForSpheres(items).map((x) => x.w).join('') === 'bdac', 'слова сферы идут первыми, порядок внутри групп сохраняется');
  check(T.orderForSpheres(items, ['hr'], false) === items && T.orderForSpheres(items, [], true) === items, 'выключено или нет сфер — порядок как есть');
  // образец в выборе сфер: слово есть в каждой сфере
  for (const id of ['hr', 'tech', 'life']) {
    const f = (await import(`../js/data/ex/${id}-verbs.js`)).default;
    check(!!f[T.SAMPLE_WORD], `слово образца «${T.SAMPLE_WORD}» есть в сфере ${id}`);
  }
  check(T.SPHERES.find((s) => s.id === 'life').title === 'Повседневная жизнь' && T.PICK_ORDER.join() === 'tech,hr,life', 'названия и порядок пунктов выбора сфер');
  delete globalThis.localStorage;
}
