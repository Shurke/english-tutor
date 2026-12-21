// Модуль «Слова»: списки, колоды и генерация упражнений. Чистая логика без DOM (проверяет test/srs.js).
// Данные — js/data/*.js (формат описан в COURSE.md). Слова попадают в повторения как карточки «w:<слово>».
import verbs from './data/verbs.js';
import nouns from './data/nouns.js';
import adjectives from './data/adjectives.js';
import { registerSource, LEARNED_BOX } from './srs.js';
import { expandPhrase } from './answer-check.js';
import { localize } from './topics.js';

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
// Неправильные формы глаголов из данных; остальное строится правилами (-s/-es/-ies, -ed/-d/-ied, -ing, удвоение согласной).
const IRREGULAR = {
  repay: ['repaid'], freeze: ['froze', 'frozen'], bring: ['brought'], build: ['built'], buy: ['bought'],
  choose: ['chose', 'chosen'], cut: ['cut'], deal: ['dealt'], draw: ['drew', 'drawn'], drive: ['drove', 'driven'],
  feed: ['fed'], feel: ['felt'], find: ['found'], forbid: ['forbade', 'forbidden'], forecast: ['forecast'],
  foresee: ['foresaw', 'foreseen'], get: ['got', 'gotten'], give: ['gave', 'given'], hold: ['held'], keep: ['kept'],
  lead: ['led'], lend: ['lent'], let: ['let'], make: ['made'], mean: ['meant'], overtake: ['overtook', 'overtaken'],
  overrun: ['overran'], pay: ['paid'], put: ['put'], read: ['read'], rebuild: ['rebuilt'], redo: ['redid', 'redone'],
  run: ['ran'], say: ['said'], see: ['saw', 'seen'], seek: ['sought'], sell: ['sold'], send: ['sent'], set: ['set'],
  shed: ['shed'], show: ['shown'], shrink: ['shrank', 'shrunk'], spend: ['spent'], spread: ['spread'],
  stand: ['stood'], strike: ['struck'], take: ['took', 'taken'], teach: ['taught'], tell: ['told'],
  think: ['thought'], undergo: ['underwent', 'undergone'], undertake: ['undertook', 'undertaken'],
  understand: ['understood'], undo: ['undid', 'undone'], upset: ['upset'], win: ['won'],
  withdraw: ['withdrew', 'withdrawn'], write: ['wrote', 'written'], overcome: ['overcame'], bear: ['bore', 'borne'],
  begin: ['began', 'begun'], break: ['broke', 'broken'], bid: ['bid'], burst: ['burst'], cost: ['cost'],
  fall: ['fell', 'fallen'], grow: ['grew', 'grown'], hide: ['hid', 'hidden'], hit: ['hit'], lay: ['laid'],
  lose: ['lost'], meet: ['met'], rise: ['rose', 'risen'], speak: ['spoke', 'spoken'], steal: ['stole', 'stolen'],
  swear: ['swore', 'sworn'], throw: ['threw', 'thrown'], wear: ['wore', 'worn'], withhold: ['withheld'],
  uphold: ['upheld'], mislead: ['misled'], override: ['overrode', 'overridden'], oversee: ['oversaw', 'overseen'],
  lead: ['led'], sit: ['sat'], spin: ['spun'], bind: ['bound'], bet: ['bet'], become: ['became'], come: ['came'],
  do: ['did', 'done'], go: ['went', 'gone'], know: ['knew', 'known'], leave: ['left'], offset: ['offset'],
  reset: ['reset'], undercut: ['undercut'], shut: ['shut'], split: ['split'], quit: ['quit'],
  rewrite: ['rewrote', 'rewritten'], resell: ['resold'], retell: ['retold'], unwind: ['unwound'],
  withstand: ['withstood'], foretell: ['foretold'], ring: ['rang', 'rung'], hurt: ['hurt'], lie: ['lay', 'lain'],
};

export function formsOf(w) {
  const s = new Set([w, w + 's', w + 'es', w + 'ed', w + 'ing']);
  if (/e$/.test(w)) { s.add(w + 'd'); s.add(w.slice(0, -1) + 'ing'); }
  if (/[^aeiou]y$/.test(w)) { const st = w.slice(0, -1); s.add(st + 'ies'); s.add(st + 'ied'); }
  const last = w.slice(-1);
  s.add(w + last + 'ed'); s.add(w + last + 'ing');
  for (const f of IRREGULAR[w] ?? []) s.add(f);
  return [...s];
}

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

/** Три отвлекающих слова из того же списка; перевод у них не должен пересекаться с верным (иначе вариантов два). */
function distractors(it, rng, n = 3, byRu = false) {
  const pool = shuffle(listById(it.list).items.filter((x) => x.w !== it.w), rng);
  const out = [];
  for (const x of pool) {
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
        sentence: { before: f.before, after: f.after }, ...pick(it, distractors(it, rng), 'w'), optLang: 'en' };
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

/** Ввод ученика → слово для сравнения: без пробелов по краям, регистр и двойные пробелы прощаем, «to » у глагола тоже. */
export const normalizeTyped = (s) => String(s ?? '').trim().toLowerCase().replace(/[.,!?;:]+$/, '').replace(/\s+/g, ' ').replace(/^to /, '');
export const isTypedCorrect = (ex, input) => normalizeTyped(input) === ex.answer;

/** С этой коробки узнавание по вариантам заменяется припоминанием: «Вспомните перевод» (Testing в STIC). */
export const RECALL_BOX = 3;
/** Выбор из вариантов → припоминание; ввод с клавиатуры и прочие упражнения остаются как есть. */
/**
 * Перевод набором вместо «Вспомните перевод»: русское значение → английская фраза с клавиатуры (карточки фраз и идиом с коробки 3).
 * Через раз (по rng), чтобы «Вспомните перевод» тоже оставалось. Возвращает упражнение-шаг, его рисует js/typed-ui.js.
 */
export const toTyped = (ex, box, it, rng = Math.random) => (box >= RECALL_BOX && it && ex?.type === 'recall' && rng() < 0.5
  ? { id: ex.id, type: 'step', kind: 'typed', item: it, step: { goal: 'translate', ru: it.ru, answers: expandPhrase(it.en), shown: it.en, note: it.note } }
  : ex);
export const toRecall = (ex, box, stem) => (box >= RECALL_BOX && ex?.type === 'choice' && ex.kind !== 'style'
  ? { id: ex.id, kind: 'recall', type: 'recall', item: ex.item, prompt: 'Вспомните перевод', stem, stemLang: 'en', speak: stem, reveal: ex.reveal }
  : ex);

/** Темы слов (поле topic) для группировки и сводки ошибок. */
export const TOPICS = { projects: 'Проекты', meetings: 'Встречи', finance: 'Финансы', sales: 'Продажи', people: 'Команда и HR',
  tech: 'Техника', legal: 'Право', strategy: 'Стратегия', communication: 'Общение', general: 'Общие слова' };
export const byTopic = (topic) => [...BY_ID.values()].filter((x) => x.topic === topic);

registerSource('w', {
  getItem: getWord,
  exercise: (id, { box = 1, rng = Math.random } = {}) => toRecall(makeExercise(id, kindForBox(box, rng), rng), box, getWord(id)?.w),
  label: (id) => { const it = getWord(id); return it ? { text: it.w, sub: it.ru } : null; },
});
