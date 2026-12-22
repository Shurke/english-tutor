// Модуль «Слова»: списки, колоды и генерация упражнений. Чистая логика без DOM (проверяет test/srs.js).
// Данные — js/data/*.js (формат описан в COURSE.md). Слова попадают в повторения как карточки «w:<слово>».
import verbs from './data/verbs.js';
import nouns from './data/nouns.js';
import adjectives from './data/adjectives.js';
import { registerSource, LEARNED_BOX } from './srs.js';
import { expandPhrase, variants, words as tokens } from './answer-check.js';
import { setLexicon } from './answer-diag.js';
import SYNONYMS from './data/synonyms.js';
import { formsOf } from './word-forms.js';
import { localize, exampleIn, SPHERES } from './topics.js';
import { synonymsOf } from './synonyms.js';

export const DECK_SIZE = 20;
export const LISTS = [
  { id: 'verbs', title: 'Глаголы', pos: 'глагол', items: verbs },
  { id: 'nouns', title: 'Существительные', pos: 'существительное', items: nouns },
  { id: 'adjectives', title: 'Прилагательные', pos: 'прилагательное', items: adjectives },
];

export const wid = (w) => 'w:' + w;
const BY_ID = new Map();
for (const l of LISTS) for (const it of l.items) BY_ID.set(wid(it.w), { ...it, id: wid(it.w), list: l.id });
/** Слово; пример (ex, exRu) — из выбранной сферы, если он есть (js/topics.js). */
export const getWord = (id) => localize(BY_ID.get(id));
export const totalWords = () => BY_ID.size;
export const listById = (id) => LISTS.find((l) => l.id === id);

/** Колоды списка: по DECK_SIZE слов подряд. id колоды — «verbs-1». */
export function decks(listId) {
  const l = listById(listId);
  if (!l) return [];
  const out = [];
  for (let i = 0; i < l.items.length; i += DECK_SIZE) {
    const n = i / DECK_SIZE + 1;
    out.push({ id: `${listId}-${n}`, listId, n, ids: l.items.slice(i, i + DECK_SIZE).map((x) => wid(x.w)) });
  }
  return out;
}
export const allDecks = () => LISTS.flatMap((l) => decks(l.id));
export const deckById = (id) => allDecks().find((d) => d.id === id);

/** Слова колоды, которые ещё надо учить: без выученных карточек (знакомые по входному тесту в новые колоды не попадают). */
export const newIds = (state, deck) => deck.ids.filter((id) => !(state.cards[id]?.box >= LEARNED_BOX));

/** Сколько слов колоды уже введено в повторения и сколько выучено. */
export function deckProgress(state, deck) {
  let introduced = 0, learned = 0;
  for (const id of deck.ids) {
    const c = state.cards[id];
    if (c) { introduced++; if (c.box >= LEARNED_BOX) learned++; }
  }
  return { introduced, learned, total: deck.ids.length };
}

// ---------- формы слова в примере ----------
export { formsOf };

/** Найти слово (в любой форме) в предложении: { before, hit, after } или null. */
export function findInExample(ex, w) {
  const re = new RegExp(`(^|[^A-Za-z])(${formsOf(w).join('|')})(?![A-Za-z])`, 'i');
  const m = re.exec(ex);
  if (!m) return null;
  const at = m.index + m[1].length;
  return { before: ex.slice(0, at), hit: m[2], after: ex.slice(at + m[2].length) };
}

// ---------- упражнения ----------
// Упражнение: { id, kind, type: 'choice'|'type', prompt, stem, stemLang, stemSub?, speak?, sentence?: {before, after}, options?, optLang, answer, hint?, correct?, reveal }
//   choice — answer = индекс верного варианта; type — answer = то, что надо написать.
//   reveal — данные карточки, которую exercise-ui показывает после ответа: { title, ru, ex, parts?, exRu, badge?, why?, alt?, note? } (так же устроены идиомы).
export const KINDS = ['en-ru', 'ru-en', 'cloze', 'type'];

const words = (s) => new Set((s.toLowerCase().match(/[а-яё]{4,}/g) || []).map((x) => x.slice(0, 5)));
export const overlaps = (a, b) => { const wa = words(a); for (const x of words(b)) if (wa.has(x)) return true; return false; };

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- одно и то же по смыслу ----------
/** Значения из ru: по запятым и точкам с запятой, без скобок. */
export const meanings = (ru) => new Set(String(ru).replace(/\([^)]*\)/g, ' ').toLowerCase().replace(/ё/g, 'е').split(/[,;]/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean));
const synonymsBetween = (a, b) => !!SYNONYMS[a]?.includes(b) || !!SYNONYMS[b]?.includes(a);
export const sameRu = (a, b) => { const mb = meanings(b); return [...meanings(a)].some((x) => mb.has(x)); };
/** Два слова из списков взаимозаменяемы: синонимы (в любую сторону) или совпадает целиком хотя бы одно значение. */
export const interchangeable = (a, b) => synonymsBetween(a.w, b.w) || sameRu(a.ru, b.ru);

// ---------- словарь: есть ли такое английское слово в наших данных (для «опечатка или другое слово») ----------
let lexicon = null;
export function isKnownWord(w) {
  if (!lexicon) {
    lexicon = new Set();
    for (const it of BY_ID.values()) {
      for (const f of formsOf(it.w)) lexicon.add(f);
      for (const x of tokens(`${it.ex} ${(it.col ?? []).join(' ')}`)) lexicon.add(x);
    }
    for (const list of Object.values(SYNONYMS)) for (const s of list) for (const x of tokens(s)) lexicon.add(x);
  }
  return lexicon.has(w);
}
setLexicon(isKnownWord);

/** Три отвлекающих слова из того же списка: ни с верным, ни между собой они не взаимозаменяемы (иначе вариантов два). */
function distractors(it, rng, n = 3, byRu = false) {
  const pool = shuffle(listById(it.list).items.filter((x) => x.w !== it.w), rng);
  const out = [];
  for (const x of pool) {
    if (interchangeable(it, x) || out.some((o) => interchangeable(o, x))) continue;
    if (byRu && (overlaps(it.ru, x.ru) || out.some((o) => overlaps(o.ru, x.ru)))) continue;
    out.push(x);
    if (out.length === n) break;
  }
  return out;
}

export function makeExercise(id, kind, rng = Math.random) {
  const it = getWord(id);
  if (!it) return null;
  const pick = (right, wrong, key) => {
    const opts = shuffle([right, ...wrong], rng);
    return { options: opts.map((x) => x[key]), answer: opts.indexOf(right) };
  };
  const f0 = findInExample(it.ex, it.w);
  const reveal = { title: it.w, ru: it.ru, ex: it.ex, parts: f0, exRu: it.exRu, note: it.note ?? null };
  const base = { id, kind, item: it, reveal };
  if (kind === 'cloze') {
    const f = findInExample(it.ex, it.w);
    if (f) {
      return { ...base, type: 'choice', prompt: 'Какое слово подходит? Варианты — в начальной форме.', stem: null, stemLang: 'en',
        sentence: { before: f.before, hit: f.hit, after: f.after }, sentenceRu: it.exRu, ...pick(it, distractors(it, rng), 'w'), optLang: 'en' };
    }
    kind = 'en-ru';
  }
  if (kind === 'en-ru') {
    return { ...base, kind, type: 'choice', prompt: 'Выберите перевод', stem: it.w, stemLang: 'en', speak: it.w, ...pick(it, distractors(it, rng, 3, true), 'ru'), optLang: 'ru' };
  }
  if (kind === 'ru-en') {
    return { ...base, type: 'choice', prompt: 'Выберите английское слово', stem: it.ru, stemLang: 'ru', ...pick(it, distractors(it, rng, 3, true), 'w'), optLang: 'en' };
  }
  return { ...base, kind: 'type', type: 'type', prompt: 'Напишите по-английски', stem: it.ru, stemLang: 'ru', answer: it.w,
    hint: `Первая буква: ${it.w[0]} · букв: ${it.w.length}` };
}

/** Какой тип упражнения давать карточке из данной коробки: низкие — выбор, высокие — ввод с клавиатуры. */
export function kindForBox(box, rng = Math.random) {
  if (box <= 1) return rng() < 0.5 ? 'en-ru' : 'cloze';
  if (box === 2) return rng() < 0.5 ? 'ru-en' : 'cloze';
  if (box === 3) return rng() < 0.5 ? 'cloze' : 'type';
  return 'type';
}

/** Ввод ученика → слово для сравнения: без пробелов по краям, регистр и двойные пробелы прощаем, начальные to / a / an / the тоже. */
export const normalizeTyped = (s) => String(s ?? '').trim().toLowerCase().replace(/[.,!?;:]+$/, '').replace(/\s+/g, ' ').replace(/^(to|a|an|the) (?=\S)/, '');
const canonical = (s) => variants(s)[0].join(' ');
/** Верно: само слово, в том числе в другом написании (prioritise, programme) или с дефисом. */
export const isTypedCorrect = (ex, input) => { const s = normalizeTyped(input); return s === ex.answer || (!!s && canonical(s) === canonical(ex.answer)); };

/** С этой коробки узнавание по вариантам заменяется припоминанием: «Вспомните перевод» (Testing в STIC). */
export const RECALL_BOX = 3;
/** Выбор из вариантов → припоминание; ввод с клавиатуры и прочие упражнения остаются как есть. */
/**
 * Перевод набором вместо «Вспомните перевод»: русское значение → английская фраза с клавиатуры (карточки фраз и идиом с коробки 3).
 * Через раз (по rng), чтобы «Вспомните перевод» тоже оставалось. Возвращает упражнение-шаг, его рисует js/typed-ui.js.
 */
export const toTyped = (ex, box, it, rng = Math.random) => (box >= RECALL_BOX && it && ex?.type === 'recall' && rng() < 0.5
  ? { id: ex.id, type: 'step', kind: 'typed', item: it, step: { goal: 'translate', ru: it.ru, answers: expandPhrase(it.en), accept: it.accept, shown: it.en, note: it.note } }
  : ex);
export const toRecall = (ex, box, stem) => (box >= RECALL_BOX && ex?.type === 'choice' && ex.kind !== 'style'
  ? { id: ex.id, kind: 'recall', type: 'recall', item: ex.item, prompt: 'Вспомните перевод', stem, stemLang: 'en', speak: stem, reveal: ex.reveal }
  : ex);

/** Темы слов (поле topic) для группировки и сводки ошибок. */
export const TOPICS = { projects: 'Проекты', meetings: 'Встречи', finance: 'Финансы', sales: 'Продажи', people: 'Команда и HR',
  tech: 'Техника', legal: 'Право', strategy: 'Стратегия', communication: 'Общение', general: 'Общие слова' };
export const byTopic = (topic) => [...BY_ID.values()].filter((x) => x.topic === topic);

// ---------- уровень 3: слово в предложении ----------
/** Предложения слова: пример выбранной сферы, общий пример, примеры других загруженных сфер. */
export function sentencesOf(id) {
  const base = BY_ID.get(id);
  if (!base) return [];
  const all = [getWord(id), base, ...SPHERES.map((s) => exampleIn(s.id, base.w)).filter(Boolean).map(([ex]) => ({ ex }))].map((x) => x.ex);
  return [...new Set(all)].filter((ex) => findInExample(ex, base.w));
}

/** Шаг с вводом: слово в предложении. avoid — номер прошлого предложения; без него первое (выбранной сферы). */
export function inSentence(id, avoid) {
  const list = sentencesOf(id), it = getWord(id);
  if (!list.length) return null;
  const i = avoid == null ? 0 : (avoid + 1) % list.length;
  const f = findInExample(list[i], it.w);
  const same = f.hit.toLowerCase() === it.w;
  const answers = same ? [f.hit] : [f.hit, it.w];
  const taken = new Set(answers.map((x) => x.toLowerCase()));
  const formsOfPhrase = (s) => { const [head, ...rest] = s.split(' '); return formsOf(head).map((h) => [h, ...rest].join(' ')); };
  // синоним подходит по смыслу, но тренируем другое слово; другая форма того же слова — просьба поправить: не ошибка (поле near)
  const others = listById(it.list).items.filter((x) => x.w !== it.w && sameRu(it.ru, x.ru)).map((x) => x.w);
  const syns = [...new Set([...synonymsOf(it.w), ...others].filter((s) => s.toLowerCase() !== it.w).flatMap(formsOfPhrase))].filter((x) => !taken.has(x.toLowerCase()));
  const forms = formsOf(it.w).filter((x) => !taken.has(x) && isRealForm(it.w, x));
  const near = [
    ...(syns.length ? [{ answers: syns, say: 'Верно по смыслу, но здесь нужно другое слово.' }] : []),
    ...(forms.length ? [{ answers: forms, say: 'Слово то самое, но в этом предложении нужна другая форма.' }] : []),
  ];
  return { id, type: 'step', kind: 'typed', level: 3, exIndex: i, item: it, step: {
    goal: 'cloze', task: 'Впишите слово в нужной форме', text: `${f.before}___${f.after}`, hint: it.ru, sentenceRu: translationOf(id, list[i]),
    answers, typo: true, ...(near.length ? { near } : {}), note: same ? null : `В этом предложении нужна форма «${f.hit}».`,
  } };
}

/** Перевод предложения слова (свой у каждой сферы). */
function translationOf(id, sentence) {
  const base = BY_ID.get(id), now = getWord(id);
  if (sentence === now.ex) return now.exRu;
  if (sentence === base.ex) return base.exRu;
  return SPHERES.map((s) => exampleIn(s.id, base.w)).find((p) => p?.[0] === sentence)?.[1] ?? null;
}

// formsOf строится правилами и порождает несуществующее (allocateed, laxs): формой считаем только настоящее.
// У прилагательных других форм нет, у существительных — только множественное число.
export function isRealForm(w, s) {
  const list = BY_ID.get(wid(w))?.list;
  const sibilant = /(s|x|z|ch|sh)$/.test(w);
  if (s === `${w}s` && sibilant) return false;
  if (s === `${w}es` && !sibilant && !/o$/.test(w)) return false;
  if (list === 'adjectives') return false;
  if (list === 'nouns') return s !== `${w}ed` && s !== `${w}d` && !s.endsWith('ing') && !/ed$/.test(s);
  return !(s === `${w}ed` && w.endsWith('e')) && !(s === `${w}ing` && /[^e]e$/.test(w));
}

registerSource('w', {
  getItem: getWord,
  lvAware: true,
  exercise: (id, { box = 1, lv, rng = Math.random, avoid } = {}) => {
    if (lv === 2) return makeExercise(id, 'type', rng);
    if (lv === 3) return inSentence(id, avoid) ?? makeExercise(id, 'type', rng);
    const b = lv === 1 ? Math.min(box, 2) : box;
    return toRecall(makeExercise(id, kindForBox(b, rng), rng), b, getWord(id)?.w);
  },
  label: (id) => { const it = getWord(id); return it ? { text: it.w, sub: it.ru } : null; },
});
