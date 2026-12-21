// Причина ошибки по выравниванию ответа ученика с ближайшим верным: { kind, say? }.
// kind: article | preposition | order | form | spelling | missing | extra | word | key. say — одно предложение по-русски;
// если причина не очевидна, say нет: лучше промолчать, чем объяснить неверно. Без DOM.
import { IRREGULAR, formsOf } from './word-forms.js';

const ARTICLES = new Set(['a', 'an', 'the']);
const PREPS = new Set(['in', 'on', 'at', 'to', 'of', 'for', 'with', 'by', 'from', 'about', 'into', 'onto', 'over', 'under', 'between', 'through', 'during', 'until', 'since', 'within', 'without']);
const PARADIGMS = [['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being'], ['have', 'has', 'had', 'having'], ['do', 'does', 'did', 'done', 'doing'], ['go', 'goes', 'went', 'gone', 'going']];

let isWord = null;
/** Словарь для «это опечатка, а не другое слово»: fn(слово) → есть ли такое слово в наших данных (js/words.js). */
export const setLexicon = (fn) => { isWord = fn; };

const sameLemma = (a, b) => PARADIGMS.some((p) => p.includes(a) && p.includes(b))
  || Object.entries(IRREGULAR).some(([base, fs]) => [base, ...fs].includes(a) && [base, ...fs].includes(b))
  || (a.length >= 3 && b.length >= 3 && (formsOf(a).includes(b) || formsOf(b).includes(a)));

// пары, которые путают: каждое — настоящее слово, поэтому это ошибка, а не опечатка
const CONFUSABLE = new Set(['advice', 'advise', 'affect', 'effect', 'accept', 'except', 'quite', 'quiet', 'though', 'through', 'thorough', 'principal', 'principle',
  'personal', 'personnel', 'complement', 'compliment', 'formally', 'formerly', 'device', 'devise', 'practice', 'practise', 'choose', 'chose', 'loose', 'lose',
  'adapt', 'adopt', 'insure', 'ensure', 'assure', 'precede', 'proceed', 'stationary', 'stationery', 'weather', 'whether', 'conscious', 'conscience', 'access', 'excess']);
// основы формы: report / reports, received / receives — одно слово в другом числе или времени
const stems = (w) => new Set([w, w.replace(/([^s])s$/, '$1'), w.replace(/es$/, ''), w.replace(/ie[sd]$/, 'y'), w.replace(/d$/, ''), w.replace(/ed$/, ''), w.replace(/ing$/, ''), w.replace(/ing$/, 'e')]);
/** Набранное само по себе слово (пара, другая форма, слово из наших данных): опечаткой его не считаем. */
export const isRealWord = (got, want) => CONFUSABLE.has(got) || [...stems(got)].some((s) => stems(want).has(s)) || sameLemma(got, want) || !!isWord?.(got);

const oneEdit = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); // соседние буквы переставлены
};

const bare = (s) => String(s ?? '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const q = (s) => `«${s}»`;

/** n — результат nearest() из js/answer-check.js. */
export function diagnose(step, n, keyMissing = false) {
  if (keyMissing) return { kind: 'key', say: `Нужно использовать слово ${q(step.key)} без изменений.` };
  const ops = n?.ops.filter((o) => o.op !== 'skip') ?? [];
  const bad = ops.filter((o) => o.op !== 'eq');
  if (!bad.length) return { kind: 'word' };
  const user = ops.filter((o) => o.u !== undefined).map((o) => o.u), right = ops.filter((o) => o.a !== undefined).map((o) => o.a);
  if (user.length > 1 && user.join(' ') !== right.join(' ') && [...user].sort().join(' ') === [...right].sort().join(' ')) {
    let from = 0, to = right.length - 1;
    while (user[from] === right[from]) from++;
    while (user[to] === right[to]) to--;
    const piece = ops.filter((o) => o.a !== undefined).slice(from, to + 1).map((o) => bare(o.s)).filter(Boolean).join(' ');
    return { kind: 'order', say: to - from + 1 < right.length && piece ? `Слова верные, порядок другой: ${q(piece)}.` : 'Слова верные, порядок другой.' };
  }
  // одна ошибка в остальном верном ответе: только тогда причина очевидна
  if (bad.length !== 1 || ops.length - 1 < Math.ceil(ops.length / 2) && ops.length > 1) return { kind: 'word' };
  const o = bad[0];
  const after = ops.slice(ops.indexOf(o) + 1).find((x) => x.a !== undefined);
  const next = after ? bare(after.s) : '';
  const before = next ? ` перед ${next}` : '';
  if (o.op === 'del') {
    if (ARTICLES.has(o.a)) return { kind: 'article', say: `Пропущен артикль${before}.` };
    if (o.a === 'to') return { kind: 'missing', say: `Пропущено ${q('to')}${before}.` };
    if (PREPS.has(o.a)) return { kind: 'preposition', say: `Пропущен предлог ${q(o.a)}${before}.` };
    return { kind: 'missing', say: `Пропущено слово ${q(bare(o.s) || o.a)}.` };
  }
  if (o.op === 'ins') {
    if (ARTICLES.has(o.u)) return { kind: 'article', say: `Артикль ${q(o.u)}${before} не нужен.` };
    if (PREPS.has(o.u) && o.u !== 'to') return { kind: 'preposition', say: `Предлог ${q(o.u)} здесь лишний.` };
    return { kind: 'extra' };
  }
  const got = o.u, want = o.a;
  if (ARTICLES.has(got) && ARTICLES.has(want)) return { kind: 'article', say: `Здесь артикль ${q(want)}, а не ${q(got)}.` };
  if (PREPS.has(got) && PREPS.has(want)) return { kind: 'preposition', say: `Здесь нужно ${q(want)}, а не ${q(got)}.` };
  if (sameLemma(got, want)) return { kind: 'form', say: `Нужна другая форма: ${q(want)}, а не ${q(got)}.` };
  if (isWord && want.length >= 4 && oneEdit(got, want) && isWord(want) && !isRealWord(got, want)) return { kind: 'spelling', say: `Опечатка в слове ${q(want)}.` };
  return { kind: 'word' };
}
