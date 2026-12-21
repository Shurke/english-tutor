// Тесты данных словаря (js/data/{verbs,nouns,adjectives}.js: по 500 слов в каждом списке).
// Подключается из test/run.js одной строкой.
import { formsOf, makeExercise, getWord } from '../js/words.js';

const NAMES = ['verbs', 'nouns', 'adjectives'];
const COUNT = 500;
export const TOPICS = ['projects', 'meetings', 'finance', 'sales', 'people', 'tech', 'legal', 'strategy', 'communication', 'general'];
const hasRu = (t) => /[а-яё]/i.test(t);
// формы слова в примере: как в js/words.js (formsOf) плюс неправильные глаголы и множественное число существительных
export function forms(kind, w) {
  const s = new Set([w]);
  if (kind === 'adjectives') return [...s];
  s.add(w + 's'); s.add(w + 'es');
  if (/[^aeiou]y$/.test(w)) { s.add(w.slice(0, -1) + 'ies'); s.add(w.slice(0, -1) + 'ied'); }
  if (kind === 'verbs') {
    for (const f of formsOf(w)) s.add(f);
  } else {
    if (/(f|fe)$/.test(w)) s.add(w.replace(/fe?$/, 'ves'));
    if (/is$/.test(w)) s.add(w.replace(/is$/, 'es'));
    if (/(on|um)$/.test(w)) s.add(w.slice(0, -2) + 'a');
    if (/ix$/.test(w)) s.add(w.replace(/ix$/, 'ices'));
  }
  return [...s];
}

export default async function ({ check, fail, ok }) {
  console.log('словарь (по 500 слов)');
  const seen = new Map();
  const note = (w, where) => { if (seen.has(w)) fail(`дубль «${w}»: ${where} и ${seen.get(w)}`); else seen.set(w, where); };
  for (const kind of NAMES) {
    const file = `js/data/${kind}.js`;
    const items = (await import('../' + file)).default;
    check(items.length === COUNT, `${file}: ${COUNT} слов (сейчас ${items.length})`);
    let bad = 0;
    const err = (w, msg) => { bad++; fail(`${kind}: «${w}» — ${msg}`); };
    for (const it of items) {
      const { w, ru, ex, exRu, col, lvl } = it;
      if (typeof w !== 'string' || !/^[a-z][a-z-]*$/.test(w)) { err(w, 'слово: строчные латинские буквы'); continue; }
      note(w, file);
      if (!ru || !hasRu(ru)) err(w, 'нет перевода ru');
      if (!ex || !/[a-z]/i.test(ex) || !/[.?!]$/.test(ex)) err(w, 'нет примера ex (с точкой в конце)');
      else if (!new RegExp('\\b(' + forms(kind, w).join('|').replace(/-/g, '\\-') + ')\\b', 'i').test(ex)) err(w, 'пример не содержит слово: ' + ex);
      if (!exRu || !hasRu(exRu)) err(w, 'нет перевода примера exRu');
      if (!Array.isArray(col) || col.length < 2 || col.length > 3 || col.some((c) => !c || hasRu(c))) err(w, 'col: 2–3 английские коллокации');
      if (lvl !== 'B2' && lvl !== 'C1') err(w, 'lvl: B2 или C1');
      if (it.unc !== undefined && it.unc !== true) err(w, 'unc может быть только true');
      if (it.unc && kind !== 'nouns') err(w, 'unc только у существительных');
      if (it.note !== undefined && !hasRu(it.note)) err(w, 'note по-русски');
      if (!TOPICS.includes(it.topic)) err(w, 'topic: одна из тем ' + TOPICS.join(', '));
      const extra = Object.keys(it).filter((k) => !['w', 'ru', 'ex', 'exRu', 'col', 'lvl', 'unc', 'note', 'topic'].includes(k));
      if (extra.length) err(w, 'лишние поля: ' + extra.join(', '));
    }
    if (!bad) ok(`${file}: поля, примеры с формами слова, дубли`);
  }
  // подвох (note) доходит до карточки разбора ответа
  const it = getWord('w:sympathetic');
  check(!!it?.note && makeExercise('w:sympathetic', 'en-ru').reveal.note === it.note, 'note попадает в reveal (разбор ответа)');
  check(makeExercise('w:allocate', 'en-ru').reveal.note === null, 'у слова без note в reveal null');
}
