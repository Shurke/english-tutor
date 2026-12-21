// Синонимы целевого слова при вводе с клавиатуры и подсказка «первая буква и число букв». Чистые функции без DOM (test/synonyms.js).
// Данные — js/data/synonyms.js: { слово: [допустимые замены в этом значении] }.
// Синоним в ответе — не ошибка и не «вспомнил»: ученик получает подсказку и вводит нужное слово ещё раз;
// верный ввод после этого «слабый»: карточка остаётся в своей коробке (srs.hold), в расписании возвращается завтра.
import SYNONYMS from './data/synonyms.js';
import { formsOf, normalizeTyped, getWord, wid, LISTS, sameRu, isTypedCorrect } from './words.js';
import { isRealWord } from './answer-diag.js';

export const synonymsOf = (w) => SYNONYMS[w] ?? [];

/** Формы синонима: у фразы («deal with») меняется первое слово. */
function synForms(syn) {
  const [head, ...rest] = syn.split(' ');
  return formsOf(head).map((f) => [f, ...rest].join(' '));
}

/** Синоним, который ввёл ученик (в любой форме), или null. Само целевое слово синонимом не считается. */
export function synonymHit(w, input) {
  const s = normalizeTyped(input);
  if (!s || formsOf(w).includes(s) || s === w) return null;
  const listed = synonymsOf(w).find((syn) => { const l = syn.toLowerCase(); return l === s || synForms(l).includes(s); });
  if (listed) return listed;
  // другое слово из наших списков той же части речи с тем же значением
  const it = getWord(wid(w)), list = it && LISTS.find((l) => l.id === it.list);
  return list?.items.find((x) => x.w !== w && formsOf(x.w).includes(s) && sameRu(it.ru, x.ru))?.w ?? null;
}

/** Отличие на одну букву (замена, пропуск, лишняя, соседние переставлены). */
function oneEdit(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
export const TYPO_WORD_MIN = 6;

/**
 * Разбор ввода на карточке слова: { status: 'right' | 'synonym' | 'form' | 'typo' | 'wrong', typo?: { got, want } }.
 * form — то же слово в другой форме; typo — одна буква в слове от 6 букв, и это не другое английское слово.
 */
export function checkWord(ex, input) {
  if (isTypedCorrect(ex, input)) return { status: 'right' };
  const w = ex.answer, s = normalizeTyped(input);
  if (!ex.id?.startsWith('w:') || ex.answer !== ex.item?.w) return { status: 'wrong' };
  if (formsOf(w).includes(s) && isKnownForm(w, s)) return { status: 'form' };
  if (synonymHit(w, input)) return { status: 'synonym' };
  if (w.length >= TYPO_WORD_MIN && oneEdit(s, w) && !isRealWord(s, w)) return { status: 'typo', typo: { got: s, want: w } };
  return { status: 'wrong' };
}
// formsOf строится правилами и порождает и несуществующее (allocateed): формой считаем только настоящее
const isKnownForm = (w, s) => !(s === `${w}ed` && w.endsWith('e')) && !(s === `${w}ing` && /[^e]e$/.test(w)) && !(s === `${w}es` && !/(s|x|z|ch|sh|o|e)$/.test(w));

const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
const THIN = '\u2009';

/**
 * Подсказка к слову или фразе: { text: 'a _ _ _ _ _ _', label: '7 букв, начинается на a' }.
 * Фраза — по словам через « / »: «d _ _ _ / w _ _ _». Буквы через тонкие пробелы; label — для VoiceOver.
 */
export function letterHint(answer) {
  const parts = String(answer).trim().split(/\s+/).map((word) => {
    const first = word[0], n = [...word].filter((c) => /\p{L}/u.test(c)).length;
    return { text: [first, ...new Array(Math.max(0, n - 1)).fill('_')].join(THIN), n, first };
  });
  const bits = parts.map((p) => `${p.n} ${plural(p.n, 'буква', 'буквы', 'букв')}, начинается на ${p.first}`);
  return { text: parts.map((p) => p.text).join(' / '), label: parts.length === 1 ? bits[0] : `${parts.length} ${plural(parts.length, 'слово', 'слова', 'слов')}: ${bits.join('; ')}` };
}
