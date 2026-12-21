// Тесты данных модуля «Идиомы» (js/data/idioms.js). Подключается из test/run.js одной строкой.
import IDIOMS, { THEMES } from '../js/data/idioms.js';

const KINDS = ['idiom', 'phrasal', 'phrase'];
const STYLES = ['email', 'spoken', 'formal'];
const hasRu = (t) => /[а-яё]/i.test(t);
const hasLatin = (t) => /[a-z]/i.test(t);

// Служебные слова, которых нет в примере как отдельного ключа, и «пустые» слова
const SKIP = new Set(['a', 'an', 'the', 'sb', 'sth', 'sbs', 'be', 'is', 'one', 'someone', 'something']);
// Частицы и короткие слова ищем только как целое слово
const EXACT = new Set(['up', 'on', 'in', 'to', 'of', 'at', 'off', 'out', 'by', 'for', 'with', 'as', 'it', 'no', 'me', 'my', 'and', 'or', 'if', 'you', 'all', 'too', 'bad']);
// Неправильные глаголы: формы, которые не находятся по началу слова
const IRREGULAR = {
  go: ['went', 'gone'], get: ['got', 'gotten'], put: [], come: ['came'], run: ['ran'], bring: ['brought'],
  take: ['took', 'taken'], keep: ['kept'], fall: ['fell', 'fallen'], hold: ['held'], give: ['gave', 'given'],
  see: ['saw', 'seen'], catch: ['caught'], strike: ['struck'], drive: ['drove', 'driven'], bear: ['bore', 'borne'],
  break: ['broke', 'broken'], sit: ['sat'], set: [], hit: [], cut: [], leave: ['left'], shoot: ['shot'],
  think: ['thought'], find: ['found'], drop: ['dropped'], send: ['sent'], build: ['built'], make: ['made'],
};

// Ключевые слова единицы: слова из en без скобок и служебных; «sb's» и т. п. отбрасываются
export const keywords = (en) => (en.replace(/\([^)]*\)/g, ' ').toLowerCase().match(/[a-z]+/g) ?? [])
  .filter((w) => w.length > 1 && !SKIP.has(w));

// Есть ли в примере слово, соответствующее ключу (с учётом форм глагола и множественного числа)
export const matches = (key, exWords) => {
  const forms = [key, ...(IRREGULAR[key] ?? [])];
  return exWords.some((w) => {
    if (forms.includes(w)) return true;
    if (EXACT.has(key)) return false;
    if (key.length <= 3) return w.startsWith(key) && w.length <= key.length + 4;
    return w.startsWith(key.slice(0, key.length - 1));
  });
};

export default function run({ check, fail, ok }) {
  console.log('идиомы');
  const themeIds = THEMES.map((t) => t.id);
  check(THEMES.length >= 10 && THEMES.length <= 12, `тем: ${THEMES.length} (нужно 10–12)`);
  check(new Set(themeIds).size === THEMES.length && themeIds.every((id) => /^[a-z]+$/.test(id)), 'id тем уникальны');
  check(THEMES.every((t) => hasRu(t.title) && t.icon), 'у каждой темы русское название и значок');
  check(IDIOMS.length >= 170 && IDIOMS.length <= 200, `единиц: ${IDIOMS.length} (около 180)`);

  const ids = new Set(), ens = new Set();
  let bad = 0;
  const f = (msg) => { bad++; fail(msg); };
  for (const u of IDIOMS) {
    const w = `«${u.id}»`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(u.id ?? '')) f(`${w}: id не в kebab-case`);
    if (ids.has(u.id)) f(`${w}: повтор id`);
    ids.add(u.id);
    for (const k of ['en', 'ru', 'ex', 'exRu']) if (typeof u[k] !== 'string' || !u[k].trim()) f(`${w}: нет поля ${k}`);
    if (typeof u.en !== 'string' || typeof u.ex !== 'string' || typeof u.ru !== 'string' || typeof u.exRu !== 'string') continue;
    if (ens.has(u.en.toLowerCase())) f(`${w}: повтор en «${u.en}»`);
    ens.add(u.en.toLowerCase());
    if (!KINDS.includes(u.kind)) f(`${w}: kind «${u.kind}»`);
    if (!STYLES.includes(u.style)) f(`${w}: style «${u.style}»`);
    if (!themeIds.includes(u.theme)) f(`${w}: неизвестная тема «${u.theme}»`);
    if (!hasLatin(u.en) || !hasLatin(u.ex) || hasRu(u.en) || hasRu(u.ex)) f(`${w}: en и ex должны быть по-английски`);
    if (!hasRu(u.ru) || !hasRu(u.exRu)) f(`${w}: ru и exRu должны быть по-русски`);
    if (!/[.!?]$/.test(u.ex.trim()) && !/[a-zA-Z]$/.test(u.ex.trim())) f(`${w}: странное окончание примера`);
    if (u.ex.length < 12 || u.ex.length > 140) f(`${w}: длина примера ${u.ex.length}`);
    if (/  | $|^ /.test(u.ex + u.en + u.ru)) f(`${w}: лишние пробелы`);
    if (u.style === 'spoken') {
      if (typeof u.alt !== 'string' || !hasLatin(u.alt) || hasRu(u.alt)) f(`${w}: у spoken нужен alt по-английски`);
    } else if (u.alt != null && (typeof u.alt !== 'string' || hasRu(u.alt))) f(`${w}: alt должен быть строкой по-английски`);
    if (u.note != null && (typeof u.note !== 'string' || !hasRu(u.note))) f(`${w}: note должен быть по-русски`);
    // пример содержит все ключевые слова единицы
    const exWords = u.ex.toLowerCase().match(/[a-z]+/g) ?? [];
    const lost = keywords(u.en).filter((k) => !matches(k, exWords));
    if (lost.length) f(`${w}: в примере нет «${lost.join('», «')}» из «${u.en}»`);
    // для spoken альтернатива не должна повторять саму единицу
    if (u.style === 'spoken' && u.alt) {
      const altWords = u.alt.toLowerCase().match(/[a-z]+/g) ?? [];
      const keys = keywords(u.en);
      if (keys.length && keys.every((k) => matches(k, altWords))) f(`${w}: alt повторяет саму единицу`);
    }
    // неизвестные поля — опечатки
    const extra = Object.keys(u).filter((k) => !['id', 'en', 'kind', 'theme', 'ru', 'ex', 'exRu', 'style', 'alt', 'note', 'accept'].includes(k));
    if (extra.length) f(`${w}: лишние поля ${extra.join(', ')}`);
  }
  if (!bad) ok(`${IDIOMS.length} единиц: поля, kind, style, theme, alt у spoken, ключевые слова в примерах`);

  for (const t of THEMES) {
    const n = IDIOMS.filter((u) => u.theme === t.id).length;
    check(n >= 10 && n <= 25, `тема «${t.title}»: ${n} единиц (нужно 10–25)`);
  }
  for (const k of KINDS) check(IDIOMS.some((u) => u.kind === k), `есть единицы kind=${k}: ${IDIOMS.filter((u) => u.kind === k).length}`);
  for (const s of STYLES) check(IDIOMS.some((u) => u.style === s), `есть единицы style=${s}: ${IDIOMS.filter((u) => u.style === s).length}`);
  const want = ['touch base', 'follow up', 'get back to', 'put sth off', 'come up with', 'figure sth out', 'carry out', 'roll out', 'sign off on',
    'run sth by', 'loop sb in', 'set up', 'bring up', 'point sth out', 'look into', 'sort sth out', 'wrap sth up', 'catch up',
    'ballpark figure', 'the bottom line', 'steep learning curve'];
  const missing = want.filter((x) => !IDIOMS.some((u) => u.en.toLowerCase().includes(x)));
  check(missing.length === 0, missing.length ? `нет обязательных единиц: ${missing.join(', ')}` : 'все обязательные фразовые глаголы и идиомы на месте');
  check(matches('pin', ['pinned']) && matches('go', ['went']) && !matches('on', ['one']) && !matches('hold', ['hotel']), 'проверка ключевых слов: формы глагола находятся, ложные совпадения нет');
}
