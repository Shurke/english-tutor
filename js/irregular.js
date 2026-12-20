// Неправильные глаголы: колоды по группам форм, упражнения, источник повторений «g:<base>». Без DOM (проверяет test/grammar.js).
import verbs from './data/irregular.js';
import { registerSource, LEARNED_BOX } from './srs.js';
import { shuffle } from './words.js';

export const DECK_SIZE = 12;
/** Разделы экрана: единственный глагол AAB живёт вместе с ABA. */
export const GROUPS = [
  { id: 'aaa', codes: ['AAA'], title: 'AAA: все три формы совпадают', sample: 'cut – cut – cut' },
  { id: 'abb', codes: ['ABB'], title: 'ABB: вторая и третья формы совпадают', sample: 'send – sent – sent' },
  { id: 'abc', codes: ['ABC'], title: 'ABC: все три формы разные', sample: 'write – wrote – written' },
  { id: 'aba', codes: ['ABA', 'AAB'], title: 'ABA и AAB: две формы из трёх совпадают', sample: 'come – came – come, beat – beat – beaten' },
];

export const gid = (base) => 'g:' + base;
const BY_ID = new Map(verbs.map((v) => [gid(v.base), { ...v, id: gid(v.base) }]));
export const getVerb = (id) => BY_ID.get(id);
export const totalVerbs = () => BY_ID.size;
export const variants = (s) => s.split('/');
export const formsLine = (v) => `${v.base} – ${v.past} – ${v.pp}`;
export const groupOf = (v) => GROUPS.find((g) => g.codes.includes(v.group));

export function decks() {
  return GROUPS.flatMap((g) => {
    const ids = [...BY_ID.values()].filter((v) => g.codes.includes(v.group)).map((v) => v.id);
    const out = [];
    for (let i = 0; i < ids.length; i += DECK_SIZE) out.push({ id: `${g.id}-${i / DECK_SIZE + 1}`, group: g, n: i / DECK_SIZE + 1, ids: ids.slice(i, i + DECK_SIZE) });
    return out;
  });
}
export const deckById = (id) => decks().find((d) => d.id === id);
export function deckProgress(state, deck) {
  const cards = deck.ids.map((id) => state.cards[id]).filter(Boolean);
  return { introduced: cards.length, learned: cards.filter((c) => c.box >= LEARNED_BOX).length, total: deck.ids.length };
}

/** Пример без разметки и пропущенное место: { text, before, hit, after }. */
export function example(v) {
  const [, before, hit, after] = v.ex.match(/^(.*?)\{(.+?)\}(.*)$/);
  return { text: before + hit + after, before, hit, after };
}

// ---------- выбор формы ----------
/** Ошибочное «правильное» образование: send → sended, cut → cutted, try → tried. */
export function regular(base) {
  if (/e$/.test(base)) return base + 'd';
  if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'ied';
  if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(base)) return base + base.slice(-1) + 'ed';
  return base + 'ed';
}
// Такие «регулярные» формы на самом деле существуют — в отвлекающие не берём.
const REAL = new Set(['costed', 'betted']);

/** Варианты пропуска: правильная форма и заведомо неверные в этом предложении. */
export function formOptions(v) {
  const { hit } = example(v);
  const past = variants(v.past), pp = variants(v.pp);
  const accepted = new Set([hit, ...(past.includes(hit) ? past : []), ...(pp.includes(hit) ? pp : [])]);
  const wrong = [];
  const add = (w) => { if (wrong.length < 3 && !accepted.has(w) && !REAL.has(w) && !wrong.includes(w)) wrong.push(w); };
  [v.base, past[0], pp[0], regular(v.base)].forEach(add);
  if (wrong.length < 2) { // cost, fit: настоящих форм не остаётся — добавляем несуществующие
    const en = regular(v.base).replace(/i?ed$|d$/, 'en');
    add(en); add(en + 'ed');
  }
  return { right: hit, wrong };
}

// ---------- упражнения ----------
function revealOf(v) {
  const e = example(v);
  return { title: formsLine(v), ru: v.ru, ex: e.text, parts: e, exRu: '', speak: [v.base, variants(v.past)[0], variants(v.pp)[0]].join(', '), why: `Группа ${groupOf(v).title}` };
}

/** kind: 'choose' — форма в предложении (выбор), 'forms' — ввести past и participle по начальной форме. */
export function makeExercise(id, kind, rng = Math.random) {
  const v = getVerb(id);
  if (!v) return null;
  const base = { id, kind, item: v, reveal: revealOf(v) };
  if (kind === 'choose') {
    const { right, wrong } = formOptions(v);
    const options = shuffle([right, ...wrong], rng);
    const e = example(v);
    return { ...base, type: 'choice', prompt: `Выберите форму глагола ${v.base} — «${v.ru}»`, stem: null,
      sentence: { before: e.before, after: e.after }, options, answer: options.indexOf(right), optLang: 'en', correct: right };
  }
  return { ...base, type: 'forms', prompt: 'Напишите две другие формы', stem: v.base, stemLang: 'en', stemSub: v.ru,
    fields: [{ label: 'Past Simple', accept: variants(v.past) }, { label: 'Past Participle', accept: variants(v.pp) }],
    correct: formsLine(v) };
}

/** Верен ли ввод формы: любой из допустимых вариантов, можно оба («was/were», «learned learnt»). */
export function isFormCorrect(accept, input) {
  const parts = String(input ?? '').toLowerCase().split(/[\s,/]+/).filter(Boolean);
  return parts.length > 0 && parts.every((p) => accept.includes(p.replace(/[.!]$/, '')));
}

/** В повторении: коробка 1 — выбор в предложении, со второй — ввод. */
export const kindForBox = (box) => (box <= 1 ? 'choose' : 'forms');

registerSource('g', {
  getItem: getVerb,
  exercise: (id, { box = 1, rng = Math.random } = {}) => makeExercise(id, kindForBox(box), rng),
  label: (id) => { const v = getVerb(id); return v ? { text: v.base, sub: `${v.past}, ${v.pp}` } : null; },
});
