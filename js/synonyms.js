// Синонимы целевого слова при вводе с клавиатуры и подсказка «первая буква и число букв». Чистые функции без DOM (test/synonyms.js).
// Данные — js/data/synonyms.js: { слово: [допустимые замены в этом значении] }.
// Синоним в ответе — не ошибка и не «вспомнил»: ученик получает подсказку и вводит нужное слово ещё раз;
// верный ввод после этого «слабый»: карточка остаётся в своей коробке (srs.hold), в расписании возвращается завтра.
import SYNONYMS from './data/synonyms.js';
import { formsOf, normalizeTyped } from './words.js';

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
  return synonymsOf(w).find((syn) => { const l = syn.toLowerCase(); return l === s || synForms(l).includes(s); }) ?? null;
}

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
