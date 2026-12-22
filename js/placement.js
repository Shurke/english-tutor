// Входной тест словаря. Чистая логика без DOM (проверяет test/placement.js). Интерфейс — js/placement-ui.js.
//
// Слово считается известным только по верному переводу, а не по словам ученика:
//  • круг 1: английское слово, выбрать перевод из 5 (той же части речи и по возможности того же уровня) или «Не знаю»;
//  • круг 2 (после всего круга 1): только верные слова в другом порядке, наоборот — по переводу выбрать английское слово
//    из 5, отвлекающие другие. Известно только то, что верно оба раза: наугад так выходит 4 %.
// Верно или нет до конца не показывается. Оценка уровня = известные / показанные.
//
// Известные получают карточку «w:» в коробке LEARNED_BOX: в новые колоды они не попадают, а повторение проверит их
// через 35–49 дней (интервал коробки плюс стабильный разброс по слову). Существующие карточки не трогаем.
// Замеры по прежним правилам («знаю / не знаю») не имеют v: 2 — с новыми они не сравниваются (js/placement-migrate.js).
import { LISTS, getWord, listById, shuffle, overlaps, interchangeable } from './words.js';
import { INTERVALS, LEARNED_BOX } from './srs.js';

export const KEY = 'english-tutor-placement';
export const LEVELS = ['B2', 'C1'];
export const PER_CELL = 10; // настоящих слов на каждый уровень и часть речи: 2 × 3 × 10 = 60
export const OPTIONS = 5;
export const REPEAT_DAYS = 30;
const HISTORY_MAX = 20;
const SPREAD_DAYS = 15; // разброс сроков карточек: 0..14 дней сверх интервала коробки

/** Детерминированный генератор по числу (mulberry32): один seed — один и тот же тест. */
export function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ---------- выборка ----------
/**
 * Слова теста. seed — номер дня замера; exclude — id слов прошлых замеров (повторный тест берёт другие слова,
 * а если в ячейке «уровень × часть речи» свободных не хватает — добирает из прошлых).
 * Элемент: { id, w, pos: 'verbs'|'nouns'|'adjectives', lvl }; порядок перемешан.
 */
export function buildTest({ seed, exclude = [] }) {
  const rng = rngOf(seed), skip = new Set(exclude);
  const items = [];
  for (const l of LISTS) {
    for (const lvl of LEVELS) {
      const pool = l.items.filter((x) => x.lvl === lvl);
      const fresh = shuffle(pool.filter((x) => !skip.has('w:' + x.w)), rng);
      const used = shuffle(pool.filter((x) => skip.has('w:' + x.w)), rng);
      for (const x of [...fresh, ...used].slice(0, PER_CELL)) items.push({ id: 'w:' + x.w, w: x.w, pos: l.id, lvl });
    }
  }
  return shuffle(items, rng);
}

/**
 * Варианты ответа: { options: [5 строк], words: [их английские слова], answer: индекс верного }.
 * back — круг 2: варианты английские, иначе переводы. avoid — слова, уже стоявшие рядом в круге 1.
 * Отвлекающие той же части речи, сначала того же уровня; ни один не подходит по смыслу вместо верного и друг друга.
 */
export function makeChoice(item, rng = Math.random, { back = false, avoid = [] } = {}) {
  const it = getWord(item.id), skip = new Set(avoid);
  const all = listById(item.pos).items.filter((x) => x.w !== it.w);
  const pool = [...shuffle(all.filter((x) => x.lvl === it.lvl), rng), ...shuffle(all.filter((x) => x.lvl !== it.lvl), rng)]
    .sort((a, b) => skip.has(a.w) - skip.has(b.w));
  const clash = (a, b) => overlaps(a.ru, b.ru) || interchangeable(a, b);
  const wrong = [];
  for (const x of pool) {
    if (clash(it, x) || wrong.some((o) => clash(o, x))) continue;
    wrong.push(x);
    if (wrong.length === OPTIONS - 1) break;
  }
  const opts = shuffle([it, ...wrong], rng);
  return { options: opts.map((x) => (back ? x.w : x.ru)), words: opts.map((x) => x.w), answer: opts.indexOf(it) };
}

// ---------- ход теста ----------
/** round — круг 1 или 2; queue — номера слов круга, i — место в нём; answers[k] = { first, second, seen: [слова круга 1] }. */
export const newRun = (items) => ({ items, answers: [], round: 1, queue: items.map((_, k) => k), i: 0 });
export const isDone = (run) => run.i >= run.queue.length;
export const current = (run) => run.items[run.queue[run.i]];
export const choiceOf = (run, rng = Math.random) => makeChoice(current(run), rng,
  { back: run.round === 2, avoid: run.answers[run.queue[run.i]]?.seen ?? [] });

/** Ответ на текущее слово (ok = false и для «Не знаю»). seen — слова, показанные вариантами. */
export function answer(run, ok, seen = [], rng = Math.random) {
  const k = run.queue[run.i];
  if (run.round === 1) run.answers[k] = { first: !!ok, second: false, seen };
  else run.answers[k].second = !!ok;
  run.i++;
  if (run.round === 1 && isDone(run)) {
    const right = run.queue.filter((n) => run.answers[n].first);
    let queue = shuffle(right, rng);
    if (queue.length > 1 && queue.every((n, j) => n === right[j])) queue = [...queue.slice(1), queue[0]];
    Object.assign(run, { round: 2, queue, i: 0 });
  }
  return run;
}

// ---------- оценка ----------
/**
 * Итог по ответам: { levels: { B2: { n, known, pct }, C1: … }, known: [id], tested: [id] }.
 * known — верные в обоих кругах; tested — все отвеченные слова.
 */
export function score(items, answers) {
  const levels = Object.fromEntries(LEVELS.map((l) => [l, { n: 0, known: 0, pct: 0 }]));
  const known = [], tested = [];
  items.forEach((it, i) => {
    const a = answers[i];
    if (!a) return;
    const lv = levels[it.lvl];
    lv.n++;
    tested.push(it.id);
    if (a.first && a.second) { lv.known++; known.push(it.id); }
  });
  for (const lv of Object.values(levels)) lv.pct = lv.n ? Math.round((lv.known / lv.n) * 100) : 0;
  return { levels, known, tested };
}

// ---------- пометка слов ----------
/** Завести карточки «знакомых» слов в коробке LEARNED_BOX. Существующие карточки не трогаем. Возвращает, сколько заведено. */
export function markKnown(state, ids, today) {
  let n = 0;
  for (const id of ids) {
    if (state.cards[id] || !getWord(id)) continue;
    state.cards[id] = { box: LEARNED_BOX, due: today + INTERVALS[LEARNED_BOX] + (hash(id) % SPREAD_DAYS), seen: 0, lapses: 0, last: today };
    n++;
  }
  return n;
}

// ---------- история замеров ----------
/** Запись: { day, b2, c1, v, ids } — день, проценты B2 и C1, правила замера (2 — перевод в обе стороны), показанные слова. */
export function loadHistory(raw) {
  let a = null;
  try { a = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { a = null; }
  if (!Array.isArray(a)) return [];
  const pct = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : null; };
  return a.map((e) => e && typeof e === 'object' ? {
    day: Math.round(Number(e.day)), b2: pct(e.b2), c1: pct(e.c1), v: e.v === 2 ? 2 : 1,
    ids: Array.isArray(e.ids) ? e.ids.filter((x) => typeof x === 'string').slice(0, 200) : [],
  } : null).filter((e) => e && Number.isFinite(e.day) && e.b2 !== null && e.c1 !== null).sort((x, y) => x.day - y.day).slice(-HISTORY_MAX);
}

export function readHistory() {
  try { return loadHistory(localStorage.getItem(KEY)); } catch { return []; }
}
export function writeHistory(hist) {
  try { localStorage.setItem(KEY, JSON.stringify(hist)); } catch { /* localStorage недоступен */ }
}

/** Запись замера по итогу и показанным словам. */
export const recordOf = (day, result, items) => ({ day, b2: result.levels.B2.pct, c1: result.levels.C1.pct, v: 2, ids: items.map((x) => x.id) });
export const addRecord = (hist, rec) => [...hist, rec].slice(-HISTORY_MAX);

/** id слов трёх последних замеров: повторный тест их избегает. */
export const usedIds = (hist) => hist.slice(-3).flatMap((e) => e.ids);

const current2 = (hist) => hist.filter((e) => e.v === 2);
/** Сколько дней осталось до следующего замера (0 — можно сейчас). Замеры по старым правилам не в счёт. */
export function daysUntilRepeat(hist, today) {
  const last = current2(hist).at(-1);
  return last ? Math.max(0, last.day + REPEAT_DAYS - today) : 0;
}
/** Последний замер и изменение с предыдущего по тем же правилам: { last, prev, d: { b2, c1 } | null }. last = null, если замеров нет. */
export function summary(hist) {
  const last = hist.at(-1) ?? null;
  if (!last) return { last: null, prev: null, d: null };
  const prev = last.v === 2 ? current2(hist).at(-2) ?? null : null;
  return { last, prev, d: prev ? { b2: last.b2 - prev.b2, c1: last.c1 - prev.c1 } : null };
}

/** Номер дня → «13 декабря». */
export const formatDay = (day) => new Date(day * 86400000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
