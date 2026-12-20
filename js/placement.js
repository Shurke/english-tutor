// Входной тест словаря. Чистая логика без DOM (проверяет test/placement.js). Интерфейс — js/placement-ui.js.
//
// Метод «знаю / не знаю» с ненастоящими словами (yes/no test, подход Пола Миры):
//  • ученику по одному показывают слова: настоящие из наших списков (B2 и C1, поровну по частям речи) и выдуманные
//    (js/data/pseudowords.js). На каждое слово он отвечает «знаю» или «не знаю»;
//  • выдуманные нужны, чтобы поймать «знаю на всякий случай»: чем больше таких «знаю», тем меньше можно верить остальным;
//  • на каждое третье «знаю» по настоящему слову — проверка: выбрать перевод из 4 вариантов (переводы других слов той
//    же части речи). Неверный выбор = слово не знает.
//
// Оценка для уровня L (B2 или C1):
//    оценка(L) = h(L) − f,  не меньше 0 и не больше 1, где
//    h(L) — доля настоящих слов уровня L, которые ученик знает (ответил «знаю» и, если была проверка, выбрал верный перевод);
//    f    — доля «знаю» среди выдуманных слов (ложные тревоги).
//  Это простая поправка на угадывание, без деления на (1 − f): она занижает оценку, а не завышает, и объяснима одной строкой.
//  Если f больше 0.25 — результат ненадёжный: проценты не доверяем и ни одно слово знакомым не отмечаем.
//
// Что делается со словами: подтверждённые (знаю + верный перевод, или знаю без проверки при надёжном результате) получают
// карточку «w:» в коробке LEARNED_BOX. В новые колоды они не попадают, а повторение проверит их через 35–49 дней
// (интервал коробки плюс стабильный разброс по слову, чтобы сотни карточек не подошли в один день).
// Уже существующие карточки не трогаем: ни коробку, ни срок.
import PSEUDO from './data/pseudowords.js';
import { LISTS, getWord, listById, shuffle, overlaps } from './words.js';
import { INTERVALS, LEARNED_BOX } from './srs.js';

export const KEY = 'english-tutor-placement';
export const LEVELS = ['B2', 'C1'];
export const PER_CELL = 10; // настоящих слов на каждый уровень и часть речи: 2 × 3 × 10 = 60
export const PSEUDO_COUNT = 20;
export const CHECK_EVERY = 3; // проверка переводом на каждое третье «знаю» по настоящему слову
export const MAX_FALSE_RATE = 0.25;
export const TRANSFER_FROM = 0.8; // с какой оценки по уровню предлагаем отметить и непроверенные слова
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
 * Элемент: { kind: 'real', id, w, pos: 'verbs'|'nouns'|'adjectives', lvl } или { kind: 'fake', w }; порядок перемешан.
 */
export function buildTest({ seed, exclude = [] }) {
  const rng = rngOf(seed), skip = new Set(exclude);
  const items = [];
  for (const l of LISTS) {
    for (const lvl of LEVELS) {
      const pool = l.items.filter((x) => x.lvl === lvl);
      const fresh = shuffle(pool.filter((x) => !skip.has('w:' + x.w)), rng);
      const used = shuffle(pool.filter((x) => skip.has('w:' + x.w)), rng);
      for (const x of [...fresh, ...used].slice(0, PER_CELL)) items.push({ kind: 'real', id: 'w:' + x.w, w: x.w, pos: l.id, lvl });
    }
  }
  for (const w of shuffle(PSEUDO, rng).slice(0, PSEUDO_COUNT)) items.push({ kind: 'fake', w });
  return shuffle(items, rng);
}

/** Проверка переводом: { options: [4 перевода], answer: индекс верного }. Другие слова — той же части речи, переводы не пересекаются. */
export function makeChoice(item, rng = Math.random) {
  const it = getWord(item.id);
  const pool = shuffle(listById(item.pos).items.filter((x) => x.w !== it.w), rng);
  const wrong = [];
  for (const x of pool) {
    if (overlaps(it.ru, x.ru) || wrong.some((o) => overlaps(o.ru, x.ru))) continue;
    wrong.push(x);
    if (wrong.length === 3) break;
  }
  const opts = shuffle([it, ...wrong], rng);
  return { options: opts.map((x) => x.ru), answer: opts.indexOf(it) };
}

// ---------- ход теста ----------
/** Состояние прохождения: i — номер текущего слова, answers[i] = { know, verified: null | true | false }, check — ждём проверку переводом. */
export const newRun = (items) => ({ items, answers: [], i: 0, realKnown: 0, check: false });
export const isDone = (run) => run.i >= run.items.length;
export const current = (run) => run.items[run.i];

/** Ответ «знаю» / «не знаю». Если на это слово нужна проверка переводом, run.check становится true и слово не меняется. */
export function answerKnow(run, know) {
  const item = current(run);
  run.answers[run.i] = { know: !!know, verified: null };
  if (know && item.kind === 'real') {
    run.realKnown++;
    if (run.realKnown % CHECK_EVERY === 0) { run.check = true; return run; }
  }
  run.i++;
  return run;
}

/** Ответ на проверку переводом. */
export function answerCheck(run, ok) {
  run.answers[run.i].verified = !!ok;
  run.check = false;
  run.i++;
  return run;
}

// ---------- оценка ----------
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * Итог по ответам. Возвращает { f, reliable, levels: { B2: { n, known, h, est, pct }, C1: … }, known: [id], tested: [id] }.
 * known — слова, подтверждённые тестом (пусто, если результат ненадёжный); tested — все показанные настоящие слова.
 */
export function score(items, answers) {
  const levels = Object.fromEntries(LEVELS.map((l) => [l, { n: 0, known: 0, h: 0, est: 0, pct: 0 }]));
  let fakes = 0, falseYes = 0;
  const confirmed = [], tested = [];
  items.forEach((it, i) => {
    const a = answers[i];
    if (!a) return;
    if (it.kind === 'fake') { fakes++; if (a.know) falseYes++; return; }
    const lv = levels[it.lvl];
    lv.n++;
    tested.push(it.id);
    if (a.know && a.verified !== false) { lv.known++; confirmed.push(it.id); }
  });
  const f = fakes ? falseYes / fakes : 0;
  const reliable = f <= MAX_FALSE_RATE;
  for (const lv of Object.values(levels)) {
    lv.h = lv.n ? lv.known / lv.n : 0;
    lv.est = clamp01(lv.h - f);
    lv.pct = Math.round(lv.est * 100);
  }
  return { f, reliable, levels, known: reliable ? confirmed : [], tested };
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

/**
 * Перенос по оценке: по каждому уровню с оценкой от TRANSFER_FROM — слова этого уровня без карточек, которых не было в тесте,
 * но только тех частей речи, по которым ученик на этом уровне проходил тест. Ненадёжный результат ничего не предлагает.
 * Возвращает [{ lvl, pct, ids }] (только непустые).
 */
export function transferPlan(state, result, items) {
  if (!result.reliable) return [];
  const shown = new Set(items.filter((x) => x.kind === 'real').map((x) => x.id));
  const out = [];
  for (const lvl of LEVELS) {
    const lv = result.levels[lvl];
    if (lv.est < TRANSFER_FROM) continue;
    const poses = new Set(items.filter((x) => x.kind === 'real' && x.lvl === lvl).map((x) => x.pos));
    const ids = LISTS.filter((l) => poses.has(l.id)).flatMap((l) => l.items.filter((x) => x.lvl === lvl).map((x) => 'w:' + x.w))
      .filter((id) => !state.cards[id] && !shown.has(id));
    if (ids.length) out.push({ lvl, pct: lv.pct, ids });
  }
  return out;
}

// ---------- история замеров ----------
/** Запись: { day, b2, c1, f, reliable, ids } — день, проценты B2 и C1, доля «знаю» по выдуманным, надёжность, показанные слова. */
export function loadHistory(raw) {
  let a = null;
  try { a = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { a = null; }
  if (!Array.isArray(a)) return [];
  const pct = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : null; };
  return a.map((e) => e && typeof e === 'object' ? {
    day: Math.round(Number(e.day)), b2: pct(e.b2), c1: pct(e.c1), f: Math.min(1, Math.max(0, Number(e.f) || 0)),
    reliable: e.reliable !== false, ids: Array.isArray(e.ids) ? e.ids.filter((x) => typeof x === 'string').slice(0, 200) : [],
  } : null).filter((e) => e && Number.isFinite(e.day) && e.b2 !== null && e.c1 !== null).sort((x, y) => x.day - y.day).slice(-HISTORY_MAX);
}

export function readHistory() {
  try { return loadHistory(localStorage.getItem(KEY)); } catch { return []; }
}
export function writeHistory(hist) {
  try { localStorage.setItem(KEY, JSON.stringify(hist)); } catch { /* localStorage недоступен */ }
}

/** Запись замера по итогу и показанным словам. */
export const recordOf = (day, result, items) => ({
  day, b2: result.levels.B2.pct, c1: result.levels.C1.pct, f: Math.round(result.f * 100) / 100, reliable: result.reliable,
  ids: items.filter((x) => x.kind === 'real').map((x) => x.id),
});
export const addRecord = (hist, rec) => [...hist, rec].slice(-HISTORY_MAX);

/** id слов трёх последних замеров: повторный тест их избегает. */
export const usedIds = (hist) => hist.slice(-3).flatMap((e) => e.ids);

const reliableOnes = (hist) => hist.filter((e) => e.reliable);
/** Сколько дней осталось до следующего замера (0 — можно сейчас). Срок считается от последнего надёжного замера: ненадёжный можно повторить сразу. */
export function daysUntilRepeat(hist, today) {
  const last = reliableOnes(hist).at(-1);
  return last ? Math.max(0, last.day + REPEAT_DAYS - today) : 0;
}
/** Последний замер и изменение с предыдущего надёжного: { last, prev, d: { b2, c1 } | null }. last = null, если замеров нет. */
export function summary(hist) {
  const last = hist.at(-1) ?? null;
  if (!last) return { last: null, prev: null, d: null };
  const prev = last.reliable ? reliableOnes(hist).at(-2) ?? null : null;
  return { last, prev, d: prev ? { b2: last.b2 - prev.b2, c1: last.c1 - prev.c1 } : null };
}

/** Номер дня → «13 декабря». */
export const formatDay = (day) => new Date(day * 86400000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
