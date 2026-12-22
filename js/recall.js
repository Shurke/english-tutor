// Повторение фраз, идиом, фразовых глаголов и своих фраз набором. Один русский перевод подходит многим английским фразам,
// поэтому, где в примере стоит сама фраза, спрашиваем её в пропуске; где нет — перевод с подсказкой по первым буквам.
import { LISTS, typable, TYPED_FROM } from './words.js';
import { synonymsOf } from './synonyms.js';
import SYNONYMS from './data/synonyms.js';
import DEPTH from './data/depth.js';
import { expandPhrase } from './answer-check.js';
import { formsOf, IRREGULAR } from './word-forms.js';

const BE = ['am', 'is', 'are', 'was', 'were', 'be', 'been', 'being'];
const formsFor = (w) => new Set([w, ...(w === 'be' ? BE : [...formsOf(w), ...(IRREGULAR[w] ?? [])])]);
const tokensOf = (s) => [...String(s).matchAll(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)].map((m) => ({ w: m[0].toLowerCase().replace(/’/g, "'"), a: m.index, b: m.index + m[0].length }));
/** sth и sb на конце фразы в примере заменены настоящими словами — в пропуск они не входят. */
const trimmed = (v) => v.replace(/(\s+(sb|sth|sb's|sth's))+$/i, '');

/**
 * Фраза в примере целиком и подряд, в любой форме своих слов: { before, hit, after, variant }. Разорванная («narrow the list
 * down»), встретившаяся дважды или занявшая почти всё предложение — null.
 */
export function exactSpan(ex, en) {
  if (!ex) return null;
  const toks = tokensOf(ex);
  for (const variant of expandPhrase(en).map(trimmed)) {
    const want = tokensOf(variant).map((t) => formsFor(t.w));
    if (!want.length || want.length >= toks.length * 0.7 + 1) continue;
    const at = toks.map((_, i) => i).filter((i) => want.every((set, k) => {
      const t = toks[i + k];
      // между словами фразы только пробел: иначе это уже не она
      return t && set.has(t.w) && (k === 0 || /^\s+$/.test(ex.slice(toks[i + k - 1].b, t.a)));
    }));
    if (at.length !== 1) continue;
    const a = toks[at[0]].a, b = toks[at[0] + want.length - 1].b;
    return { before: ex.slice(0, a), hit: ex.slice(a, b), after: ex.slice(b), variant };
  }
  return null;
}

/** Та же фраза в других формах: верно по сути, но в предложении нужна другая. */
function otherForms(variant, hit) {
  const [head, ...rest] = variant.split(' ');
  return [...formsFor(head.toLowerCase())].map((f) => [f, ...rest].join(' ')).filter((x) => x.toLowerCase() !== hit.toLowerCase());
}

// все фразы приложения: чтобы другое слово или фразу с похожим переводом не считать ошибкой
const POOLS = [() => LISTS.flatMap((l) => l.items.map((x) => ({ en: x.w, ru: x.ru })))];
export const registerPool = (items) => POOLS.push(items);

// начала главных слов значений: «организовать, назначить» пересекается с «организовывать» и «назначить встречу»
const ENDING = /(овывать|ировать|ывать|ивать|овать|аться|яться|иться|еться|ать|ять|ить|еть|уть|ти|чь|ся)$/;
const EMPTY = new Set(['быть', 'стать', 'сделать', 'делать', 'дать', 'давать', 'очень', 'чтобы', 'пока', 'когда', 'кого', 'чего', 'свой', 'себя', 'кто-то', 'что-то']);
const stems = (ru) => new Set(String(ru).replace(/\([^)]*\)/g, ' ').toLowerCase().replace(/ё/g, 'е').split(/[,;]/)
  .map((m) => m.match(/[а-я-]+/g)?.find((w) => w.length > 3 && !EMPTY.has(w))).filter(Boolean)
  .map((w) => w.replace(ENDING, '')).filter((w) => w.length > 3));

/**
 * Что ещё подошло бы на место этой карточки: фразы и слова с пересекающимся переводом, синонимы и слова, стоящие с ней
 * в одном сочетании («___ a meeting»: schedule, set up, arrange).
 */
function alternatives(it, own) {
  const taken = new Set(own.map((x) => x.toLowerCase()));
  const heads = own.map((x) => trimmed(x).toLowerCase()), mine = stems(it.ru);
  const close = POOLS.flatMap((items) => items()).filter((x) => x.ru && [...stems(x.ru)].some((s) => mine.has(s))).flatMap((x) => expandPhrase(x.en));
  // слова, у которых фраза в синонимах (arrange для set up); если и перевод пересекается, то и их соседи (organize)
  const keys = Object.entries(SYNONYMS).filter(([, v]) => v.some((s) => heads.includes(s))).map(([k]) => k);
  const kin = keys.filter((k) => LISTS.some((l) => l.items.some((x) => x.w === k && [...stems(x.ru)].some((s) => mine.has(s))))).flatMap((k) => SYNONYMS[k]);
  const syns = [...heads.flatMap((h) => synonymsOf(h)), ...keys, ...kin];
  const beside = DEPTH.colloc.filter((c) => c.answers.some((a) => heads.includes(a)) && [...stems(c.ru)].some((s) => mine.has(s))).flatMap((c) => c.answers);
  return [...new Set([...close, ...syns, ...beside].map(trimmed))].filter((x) => !taken.has(x.toLowerCase()) && !heads.includes(x.toLowerCase()));
}

/** Первые буквы каждого слова: «p… d…»; sb и sth остаются как есть. */
export const firstLetters = (answer) => String(answer).split(/\s+/).map((w) => (/^(sb|sth)$/i.test(w) ? w : `${w[0]}…`)).join(' ');

/**
 * Шаг набора для карточки: пропуск в примере (withExample и фраза там целиком) или перевод; у обоих подсказка по буквам.
 * it = { en, ru, ex, exRu, accept, note }.
 */
export function recallStep(it, { withExample = true, note = it.note } = {}) {
  const answers = expandPhrase(it.en);
  const gap = withExample ? exactSpan(it.ex, it.en) : null;
  const others = alternatives(it, [...answers, ...(gap ? [gap.hit] : [])]);
  const near = others.length ? [{ answers: others, say: 'Так тоже можно сказать, но здесь нужна другая фраза. Попробуйте ещё раз.' }] : [];
  if (!gap) {
    return { goal: 'translate', ru: it.ru, answers, accept: it.accept, shown: it.en, note, letters: firstLetters(answers[0]), ...(near.length ? { near } : {}) };
  }
  const forms = otherForms(gap.variant, gap.hit);
  // другой вариант той же карточки (через «/») и принимаемые переводы в пропуск не встают, но и не ошибка
  const own = [...answers.filter((a) => a !== gap.variant), ...(it.accept ?? [])];
  if (own.length) near.unshift({ answers: own, say: 'Так тоже говорят, но в этом предложении стоит другой вариант.' });
  if (forms.length) near.unshift({ answers: forms, say: 'Фраза та самая, но в этом предложении нужна другая форма.' });
  return { goal: 'cloze', task: 'Впишите фразу с этим значением', meaning: it.ru, text: `${gap.before}___${gap.after}`, sentenceRu: it.exRu || null,
    answers: [gap.hit], letters: firstLetters(gap.hit), typo: true, note, ...(near.length ? { near } : {}) };
}

/**
 * Набор вместо выбора (карточки фраз и идиом с коробки 3). Упражнение на стиль остаётся как есть.
 * Возвращает упражнение-шаг, его рисует js/typed-ui.js.
 */
export const toTyped = (ex, box, it) => (box >= TYPED_FROM && ex?.type === 'choice' && ex.kind !== 'style' && typable(it)
  ? { id: ex.id, type: 'step', kind: 'typed', item: it, step: recallStep(it) }
  : ex);
