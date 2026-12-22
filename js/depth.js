// «Глубина слов»: коллокации, формы слова, путаемые слова и регистр. Чистая логика без DOM (проверяет test/depth.js).
// Данные — js/data/depth.js (формат в COURSE.md). Единицы попадают в повторения как карточки «d:<вид>:<id>»:
// d:c: коллокации, d:f: семейства слов, d:p: пары, d:r: регистр.
import D from './data/depth.js';
import { registerSource, LEARNED_BOX } from './srs.js';
import { shuffle } from './words.js';
import { formsOf } from './word-forms.js';

export const DECK_SIZE = 15;
/** Ввод с клавиатуры (с коробки 3): шаги со вводом из js/typed-ui.js, проверка — js/answer-check.js. */
export const TYPED_READY = true;
export const TYPED_BOX = 3;

export const KINDS = [
  { id: 'colloc', code: 'c', title: 'Сочетания слов', sub: 'с чем сочетается слово: make a decision', unit: ['сочетание', 'сочетания', 'сочетаний'], items: D.colloc },
  { id: 'family', code: 'f', title: 'Формы слова', sub: 'decide, decision, decisive', unit: ['семейство', 'семейства', 'семейств'], items: D.family },
  { id: 'pair', code: 'p', title: 'Похожие слова', sub: 'affect и effect', unit: ['пара', 'пары', 'пар'], items: D.pair },
  { id: 'register', code: 'r', title: 'Официальный стиль', sub: 'get и obtain', unit: ['выражение', 'выражения', 'выражений'], items: D.register },
];
export const kindById = (id) => KINDS.find((k) => k.id === id);
export const did = (kind, id) => `d:${kind.code}:${id}`;

const BY_ID = new Map();
for (const k of KINDS) for (const it of k.items) BY_ID.set(did(k, it.id), { ...it, key: did(k, it.id), kind: k.id });
export const getItem = (id) => BY_ID.get(id);
export const kindOf = (id) => kindById(getItem(id)?.kind);
export const total = () => BY_ID.size;
export const idsOf = (kind) => kind.items.map((it) => did(kind, it.id));

/** Колоды вида: по DECK_SIZE единиц подряд. id колоды — «colloc-1». */
export function decks(kindId) {
  const k = kindById(kindId);
  if (!k) return [];
  const ids = idsOf(k), out = [];
  for (let i = 0; i < ids.length; i += DECK_SIZE) out.push({ id: `${k.id}-${i / DECK_SIZE + 1}`, kind: k.id, n: i / DECK_SIZE + 1, ids: ids.slice(i, i + DECK_SIZE) });
  return out;
}
export const deckById = (id) => KINDS.flatMap((k) => decks(k.id)).find((d) => d.id === id);

/** Сколько единиц набора введено в повторения и сколько выучено (ids — список id карточек). */
export function progressOf(state, ids) {
  let introduced = 0, learned = 0;
  for (const id of ids) { const c = state.cards[id]; if (c) { introduced++; if (c.box >= LEARNED_BOX) learned++; } }
  return { introduced, learned, total: ids.length };
}

// ---------- тексты ----------
export const FORM_LABEL = { v: 'глагол', n: 'сущ.', agent: 'тот, кто', adj: 'прил.', adv: 'нареч.', neg: 'противоположное' };
export const formLabel = (key) => FORM_LABEL[key.replace(/\d+$/, '')] ?? key;
export const formEntries = (it) => Object.entries(it.forms).map(([k, w]) => ({ key: k, label: formLabel(k), word: w }));

/** Предложение с вставленным ответом и границами вставки: { text, before, hit, after }. */
export function fill(text, answer) {
  const i = text.indexOf('___');
  return { text: text.replace('___', answer), before: text.slice(0, i), hit: answer, after: text.slice(i + 3) };
}
export const split = (text) => { const i = text.indexOf('___'); return { before: text.slice(0, i), after: text.slice(i + 3) }; };
export const filled = (it) => fill(it.text, it.answers[0]).text;

const straight = (s) => s.replace(/’/g, "'");
/** Есть ли в тексте слово (или «carry out») целиком. */
export const mentions = (text, word) => new RegExp(`(^|[^A-Za-z])${escapeRe(straight(word))}(?![A-Za-z])`, 'i').test(straight(text));
/** Остальные употребимые варианты сочетания для строки «Ещё говорят»; пусто, если заметка их уже называет. */
export function alsoSaid(it, asked) {
  const rest = it.ask.filter((a) => a !== asked);
  const note = noteFor(it.note, it.answers, asked) ?? '';
  return rest.every((a) => mentions(note, a)) ? [] : rest.map((a) => fill(it.text, a).text);
}
/** Заметку, которая сравнивает другие варианты, а спрошенный не называет, не показываем. */
export const noteFor = (note, variants, asked) => (note && !mentions(note, asked) && variants.some((v) => v !== asked && mentions(note, v)) ? null : note);

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Официальный вариант, который стоит в exFormal: { variant, before, after } или null. */
export function formalSpan(it) {
  for (const v of [...it.formal].sort((a, b) => b.length - a.length)) {
    const m = new RegExp(`(^|[^A-Za-z])(${escapeRe(v)})(?![A-Za-z])`, 'i').exec(it.exFormal);
    if (m) { const at = m.index + m[1].length; return { variant: v, before: it.exFormal.slice(0, at), after: it.exFormal.slice(at + m[2].length), hit: m[2] }; }
  }
  return null;
}

/**
 * Официальный вариант, про который пример: его и спрашиваем. В exFormal может стоять не первый из formal («try» → endeavor)
 * и не в начальной форме («indicates»).
 */
export function shownFormal(it) {
  const used = (v) => { const [head, ...rest] = v.split(' '); return formsOf(head).some((f) => mentions(it.exFormal, [f, ...rest].join(' '))); };
  return formalSpan(it)?.variant ?? it.formal.find(used) ?? it.formal[0];
}

// ---------- упражнения ----------
// Упражнение — как у слов (js/words.js): choice с options/answer/correct и reveal для карточки после ответа.
// Ввод — шаг со вводом (type: 'step'), его рисует js/typed-ui.js: { goal: 'cloze'|'wordform', text, answers, base?, hint?, note }.
export const KIND_TYPES = ['choice', 'type'];
const pickOpts = (right, wrong, rng) => { const o = shuffle([right, ...wrong], rng); return { options: o, answer: o.indexOf(right) }; };
const one = (arr, rng) => arr[Math.floor(rng() * arr.length)];

function collocExercise(it, id, mode, rng) {
  // в выборе вопрос берёт одно из слов, и разбор показывает именно его; при вводе спрошенного слова нет — первое
  const right = mode === 'type' ? it.answers[0] : one(it.ask, rng), { before, after } = split(it.text), whole = fill(it.text, right);
  const reveal = { title: whole.text, ru: it.ru, note: noteFor(it.note, it.answers, right), also: alsoSaid(it, right), speak: whole.text };
  const base = { id, item: it, reveal };
  if (mode === 'type') {
    // коллокации с тем же text, но другим смыслом: их ответ при вводе — не ошибка, а подсказка (alts)
    const alts = BY_KIND.colloc.filter((x) => x.id !== it.id && x.text === it.text).map((x) => ({ answers: x.answers.filter((a) => !it.answers.includes(a)), ru: x.ru })).filter((a) => a.answers.length);
    return { ...base, kind: 'type', type: 'step', step: { goal: 'cloze', task: 'Впишите слово, которое сочетается', text: it.text, answers: it.answers, hint: it.ru, note: it.note, ...(alts.length ? { alts } : {}) } };
  }
  return { ...base, kind: 'choice', type: 'choice', prompt: 'Какое слово подходит?', stem: null, stemSub: it.ru, sentence: { before, hit: fill(it.text, right).hit, after },
    ...pickOpts(right, shuffle(it.wrong, rng).slice(0, 3), rng), optLang: 'en', correct: it.answers.join(' / ') };
}

function familyExercise(it, id, mode, rng) {
  const s = one(it.sentences, rng), right = s.answers[0];
  const reveal = { title: it.base, ru: formEntries(it).map((f) => `${f.word} (${f.label})`).join(', '), ex: fill(s.text, right).text,
    parts: fill(s.text, right), note: null, speak: fill(s.text, right).text };
  const base = { id, item: it, reveal };
  if (mode === 'type') {
    return { ...base, kind: 'type', type: 'step', step: { goal: 'wordform', text: s.text, base: s.base, answers: s.answers, hint: `Первая буква: ${right[0]}` } };
  }
  const pool = [...new Set([...Object.values(it.forms), it.base])].filter((w) => !s.answers.includes(w));
  const { before, after } = split(s.text);
  return { ...base, kind: 'choice', type: 'choice', prompt: `Выберите нужную форму слова ${s.base}`, stem: null, sentence: { before, hit: fill(s.text, right).hit, after },
    ...pickOpts(right, shuffle(pool, rng).slice(0, 3), rng), optLang: 'en', correct: s.answers.join(' / ') };
}

function pairExercise(it, id, mode, rng) {
  const s = one(it.items, rng), whole = fill(s.text, s.answer);
  const reveal = { title: it.words.join(' / '), ru: null, ex: whole.text, parts: whole, note: it.diff, speak: whole.text };
  const base = { id, item: it, reveal };
  if (mode === 'type') return { ...base, kind: 'type', type: 'step', step: { goal: 'cloze', task: 'Впишите подходящее слово', text: s.text, answers: [s.answer], note: it.diff } };
  const { before, after } = split(s.text);
  return { ...base, kind: 'choice', type: 'choice', prompt: 'Какое слово подходит?', stem: null, sentence: { before, hit: fill(s.text, s.answer).hit, after },
    ...pickOpts(s.answer, it.words.filter((w) => w !== s.answer), rng), optLang: 'en', correct: s.answer };
}

/** Ввод для регистра возможен, только если официальный вариант стоит в exFormal целиком (его и заменяем пропуском). */
export const typedOk = (it) => it.kind === 'register' ? !!formalSpan(it) : true;

function registerExercise(it, id, mode, rng) {
  const sp = formalSpan(it), right = shownFormal(it);
  const reveal = { title: `${it.plain} → ${it.formal.join(' / ')}`, ru: null, ex: it.exFormal, parts: sp ? { before: sp.before, hit: sp.hit, after: sp.after } : null, note: noteFor(it.note, it.formal, right), speak: it.exFormal };
  const base = { id, item: it, reveal };
  if (mode === 'type' && sp) {
    return { ...base, kind: 'type', type: 'step', step: { goal: 'cloze', task: 'Впишите официальный вариант', text: `${sp.before}___${sp.after}`, answers: it.formal, hint: `Официальнее, чем «${it.plain}»`, note: it.note } };
  }
  const pool = BY_KIND.register.filter((x) => x.id !== it.id && !x.formal.some((f) => it.formal.includes(f)) && !(x.formal[0].split(' ')[0] === right.split(' ')[0]));
  const wrong = [...new Set(shuffle(pool, rng).map((x) => x.formal[0]))].filter((w) => w !== right).slice(0, 2);
  return { ...base, kind: 'choice', type: 'choice', prompt: `Как сказать официальнее, вместо «${it.plain}»?`, stem: it.ex, stemLang: 'en',
    ...pickOpts(right, wrong, rng), optLang: 'en', correct: it.formal.join(' / ') };
}
const BY_KIND = Object.fromEntries(KINDS.map((k) => [k.id, k.items.map((x) => ({ ...x, kind: k.id }))]));

export function makeExercise(id, mode = 'choice', rng = Math.random) {
  const it = getItem(id);
  if (!it) return null;
  const make = { colloc: collocExercise, family: familyExercise, pair: pairExercise, register: registerExercise }[it.kind];
  return make(it, id, mode === 'type' && TYPED_READY ? 'type' : 'choice', rng);
}

/** Тип упражнения для повторения: коробки 1–2 — выбор, с коробки 3 — ввод (если он подключён и подходит к карточке). */
export const modeForBox = (box, it = null) => (box >= TYPED_BOX && TYPED_READY && (!it || typedOk(it)) ? 'type' : 'choice');

/** Короткий текст карточки для «Быстрого занятия» и отчётов; у коллокации — готовая фраза (make a decision), по ней находятся путаемые make/do. */
export function describeText(it) {
  if (it.kind === 'colloc') return filled(it);
  if (it.kind === 'family') return it.base;
  if (it.kind === 'pair') return it.words.join(' / ');
  return `${it.plain} → ${shownFormal(it)}`;
}

registerSource('d', {
  getItem,
  exercise: (id, { box = 1, rng = Math.random } = {}) => makeExercise(id, modeForBox(box, getItem(id)), rng),
  label: (id) => {
    const it = getItem(id);
    if (!it) return null;
    if (it.kind === 'colloc') return { text: filled(it), sub: it.ru };
    if (it.kind === 'family') return { text: it.base, sub: Object.values(it.forms).join(', ') };
    if (it.kind === 'pair') return { text: it.words.join(' / '), sub: 'похожие слова' };
    return { text: `${it.plain} → ${shownFormal(it)}`, sub: 'официальный стиль' };
  },
});
