// Интервальные повторения: сроки считает модель памяти FSRS-6 (js/memory.js). Чистый модуль без DOM: проверяет test/srs.js.
// Состояние хранится в localStorage под ключом KEY (префикс english-tutor-).
//
// Карточка: { box, due, seen, lapses, last, s, d, lv, ex? }
//   due    — номер ЛОКАЛЬНОГО дня, когда карточку пора повторить (не UTC: день меняется в полночь по местному времени);
//   seen   — сколько раз карточку повторяли; lapses — сколько раз ошиблись; last — день последнего повторения;
//   s, d   — стабильность и сложность по FSRS; lv — уровень: 1 узнать, 2 вспомнить и написать, 3 употребить в предложении;
//   box    — производная для экранов: наибольшая коробка с INTERVALS[box] ≤ s, после ошибки 1 до следующего верного;
//   ex     — номер предложения, которое показывали в последний раз (слова на уровне 3).
// Старое приложение читает новое сохранение (все прежние поля на месте), новое дополняет старое: s, d, lv выводятся из box.
//  • «Выучено» = коробка ≥ 5 (стабильность ≥ 35 дней).
//  • Новых карточек не больше NEW_PER_DAY в день, сессия повторения — не больше SESSION_MAX карточек.
//  • Источники карточек (слова «w:», идиомы «i:») подключаются через registerSource: движок знает только id.
import * as M from './memory.js';
import { isExerciseId } from './card-id.js';

export const KEY = 'english-tutor-srs';
export const INTERVALS = [0, 1, 3, 7, 16, 35, 80, 180];
export const MAX_BOX = INTERVALS.length - 1;
export const LEARNED_BOX = 5;
export const NEW_PER_DAY = 40;
export const SESSION_MAX = 30;
// с какой вероятностью ученик ещё должен помнить карточку в день повторения: ниже 0.85 неудачи слишком часты,
// а при 0.9 повторений столько, что на новое не остаётся времени (test/sim.js)
export const CARD_RETENTION = 0.85;
const DAY_MS = 86400000;

/** Номер локального дня: одинаковый для всех моментов между местными полуночами (переход на летнее время не мешает). */
export function dayOf(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export const fresh = () => ({ cards: {}, newDay: 0, newCount: 0 });

const ID_RE = /^[a-z]{1,8}:\S.{0,78}$/;
const int = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null; };

const round2 = (v) => Math.round(v * 100) / 100;
const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);
const lvFromBox = (box) => (box <= 2 ? 1 : box <= 4 ? 2 : 3);
export const boxOf = (s) => { let box = 1; for (let i = 2; i <= MAX_BOX; i++) if (INTERVALS[i] <= s) box = i; return box; };

/** Дополнить карточку полями s, d, lv (старое сохранение или плохие значения). Прежние поля не меняются. */
export function ensure(c) {
  if (num(c.s, 0.01, M.MAX_S) === null) c.s = INTERVALS[c.box];
  if (num(c.d, 1, 10) === null) c.d = round2(Math.min(9.5, Math.max(1, 5 + c.lapses * 0.7 - Math.max(0, c.seen - c.lapses - 2) * 0.2)));
  if (c.lv !== 1 && c.lv !== 2 && c.lv !== 3) c.lv = lvFromBox(c.box);
  return c;
}
export const levelOf = (card) => card.lv ?? lvFromBox(card.box);

// личная поправка к стабильности (js/memory.js, calibrate): задаёт srs-store.js по журналу ответов
let personal = { all: 1, 1: 1, 2: 1, 3: 1 };
export const setCalibration = (k) => { personal = k ?? { all: 1, 1: 1, 2: 1, 3: 1 }; };
const factor = (k, lv) => (typeof k === 'number' ? k : k?.[lv] ?? k?.all ?? 1);
/** Вероятность вспомнить карточку сегодня. */
export const retrievability = (card, today, k = personal) => M.retrievabilityOf(today - card.last, (card.s ?? INTERVALS[card.box]) * factor(k, levelOf(card)));

/** Разобрать сохранённую строку; мусор и неверные поля отбрасываются (карточка с плохими полями пропадает целиком). */
export function load(raw) {
  const s = fresh();
  let d = null;
  try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { d = null; }
  if (!d || typeof d !== 'object' || !d.cards || typeof d.cards !== 'object' || Array.isArray(d.cards)) return s;
  for (const [id, v] of Object.entries(d.cards)) {
    if (!ID_RE.test(id) || !v || typeof v !== 'object') continue;
    const box = int(v.box, 1, MAX_BOX), due = int(v.due, 0, 1e6), seen = int(v.seen ?? 0, 0, 1e6),
      lapses = int(v.lapses ?? 0, 0, 1e6), last = int(v.last ?? 0, 0, 1e6);
    if (box === null || due === null || seen === null || lapses === null || last === null) continue;
    const card = { box, due, seen, lapses, last };
    if ('s' in v || 'd' in v || 'lv' in v) Object.assign(card, { s: v.s, d: v.d, lv: v.lv });
    const ex = int(v.ex, 0, 99);
    if ('ex' in v && ex !== null) card.ex = ex;
    if (Array.isArray(v.u) && v.u.length === 3 && int(v.u[0], 0, 1e6) !== null && int(v.u[1], 0, 99) !== null && typeof v.u[2] === 'string') card.u = v.u.slice();
    s.cards[id] = ensure(card);
  }
  const nd = int(d.newDay, 0, 1e6), nc = int(d.newCount, 0, 1e6);
  if (nd !== null && nc !== null) { s.newDay = nd; s.newCount = nc; }
  return s;
}

// ---------- источники ----------
const sources = new Map();
/** Коробка, по которой источник без уровней выберет упражнение нужного уровня. */
const boxForLevel = (box, lv) => (lv <= 1 ? Math.min(box, 2) : Math.max(box, lv === 2 ? 3 : 4));
/** Источник, не знающий про уровни: на lv ≥ 2 просим, пока не получим ввод или припоминание (если он их умеет). */
const withLevels = (exercise) => (id, o = {}) => {
  if (o.lv == null) return exercise(id, o);
  const opts = { ...o, box: boxForLevel(o.box ?? 1, o.lv) };
  let ex = exercise(id, opts);
  for (let i = 0; i < 8 && o.lv > 1 && ex?.type === 'choice'; i++) ex = exercise(id, opts);
  return ex;
};
/**
 * Подключить источник карточек. src: { getItem(id) → объект или undefined, label(id) → { text, sub },
 * exercise(id, { box, lv, rng, avoid }) → упражнение }. lvAware — источник сам разбирает lv; без lv всё работает по box.
 */
export function registerSource(prefix, src) { sources.set(prefix, src.lvAware ? src : { ...src, exercise: withLevels(src.exercise) }); }
export const sourceOf = (id) => sources.get(id.slice(0, id.indexOf(':')));
/** Карточка «живая», если её источник подключён и знает такой id (слова могут быть убраны из данных, идиомы подключат позже). */
export const isLive = (id) => !!sourceOf(id)?.getItem(id);

// ---------- действия ----------
const newCard = (today, g = 3) => ({ box: 1, due: today + 1, seen: 0, lapses: 0, last: today, s: round2(M.initStability(g)), d: round2(M.initDifficulty(g)), lv: 1 });
/** Уровни есть только у карточек, которые можно спросить по-разному; у упражнений и вопросов задание одно. */
const levelled = (id) => !isExerciseId(id);

/** Сколько новых карточек уже введено сегодня. */
export const newUsed = (state, today) => (state.newDay === today ? state.newCount : 0);
export const newLeft = (state, today) => Math.max(0, NEW_PER_DAY - newUsed(state, today));

/** Ввести карточку после знакомства со словом: первое повторение завтра. Повторный вызов ничего не меняет. */
export function introduce(state, id, today) {
  if (state.cards[id]) return false;
  state.cards[id] = newCard(today);
  if (state.newDay !== today) { state.newDay = today; state.newCount = 0; }
  state.newCount++;
  return true;
}

/** Пересчитать s и d после ответа с оценкой g. Для только что заведённой карточки это уже сделано в newCard. */
function remember(card, today, g) {
  ensure(card);
  const next = M.review(card, today - card.last, g);
  card.s = round2(next.s);
  card.d = round2(next.d);
}

/**
 * Записать ответ при повторении. Неизвестная карточка заводится сама (в счёт новых за день не идёт).
 * opts: grade — оценка 1..4; typed — ответ набран с клавиатуры; lvAsked — уровень заданного вопроса; k — поправка.
 */
export function grade(state, id, ok, today, opts = {}) {
  const g = !ok ? 1 : Math.max(2, opts.grade ?? (!state.cards[id] && opts.typed ? 4 : 3));
  const k = opts.k ?? personal;
  let c = state.cards[id];
  if (!c) c = state.cards[id] = newCard(today, g);
  else if (c.seen === 0 && c.box === 1 && !c.lapses && c.last === today) { // заведена сегодня и ещё не спрошена: это первая оценка
    ensure(c);
    Object.assign(c, { s: round2(M.initStability(g)), d: round2(M.initDifficulty(g)) });
  } else remember(c, today, g);
  c.seen++;
  c.last = today;
  if (g === 1) {
    c.box = 1; c.lapses++;
    c.lv = Math.max(1, c.lv - 1);
    c.due = today + 1;
    return c;
  }
  c.box = boxOf(c.s);
  let days = M.scheduleDays(c.s, { k: factor(k, c.lv), id, day: today, retention: CARD_RETENTION });
  if (g >= 3 && levelled(id) && (opts.lvAsked ?? c.lv) >= c.lv && ((c.lv === 1 && c.s >= 3) || (c.lv === 2 && c.s >= 10))) {
    c.lv++;
    days = Math.max(1, Math.round(days * 0.6)); // новый уровень труднее: проверяем раньше
  }
  c.due = today + days;
  return c;
}

/** Слабый верный ответ (синоним, подсказка, опечатка): оценка 2, коробка и уровень не меняются, повторение — завтра. */
export function hold(state, id, today) {
  let c = state.cards[id];
  if (!c) c = state.cards[id] = newCard(today, 2);
  else remember(c, today, 2);
  c.seen++;
  c.last = today;
  c.due = today + 1;
  return c;
}

/**
 * Проверка не уверена, что это ошибка: у карточки ничего не отнимаем, только спрашиваем снова завтра (s, box, lv, lapses,
 * seen и дата последнего разбора прежние). Карточки упражнения ещё нет — заводим без отметки об ошибке.
 */
export function defer(state, id, today) {
  const c = state.cards[id];
  if (c) c.due = today + 1;
  else state.cards[id] = newCard(today);
  return state.cards[id];
}

/**
 * Отметить неуверенный ответ в карточке: u = [день, номер предложения, отпечаток ответа]. true — то же задание в другой день
 * опять получило неуверенный ответ, и он другой: образец ученик уже видел. Тот же самый ответ ничего не доказывает.
 */
export function markUnsure(card, today, task, mark) {
  const [day, was, first] = card.u ?? [];
  if (day !== undefined && was === task && (day === today || first === mark)) return false;
  card.u = [today, task, mark];
  return day !== undefined && was === task;
}

/** Уровень, на котором задан вопрос: выбор из вариантов — 1, набрать или вспомнить — 2, в предложении — 3. */
export function levelOfExercise(ex, step = ex?.step) {
  if (ex?.level) return ex.level;
  if (step) return ['choose', 'fix', 'reply'].includes(step.goal) ? 1 : 2;
  return ex?.type === 'choice' ? 1 : 2;
}

// ---------- выборки ----------
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const liveEntries = (state, prefix = '') => Object.entries(state.cards).filter(([id]) => id.startsWith(prefix) && isLive(id));

/** Сколько карточек пора повторить (всего, без лимита сессии). */
export const dueCount = (state, today) => liveEntries(state).filter(([, c]) => c.due <= today).length;

/**
 * Карточки к повторению: просроченные первыми, дальше по дню; в одном дне — вперемешку (стабильно в течение дня).
 * Если их больше лимита, сначала те, где повторение сегодня даст больше всего знания (M.gainOf). Если завал
 * больше трёх порций, всё не разобрать: вес умножается на вероятность вспомнить — впереди то, что ещё можно спасти
 * и где повторение при этом что-то даст (по одной вероятности брали бы то, что и так помнится).
 * boost — префиксы карточек слабого вида: им в этой очереди приоритет.
 */
export function dueIds(state, today, limit = SESSION_MAX, boost = []) {
  const due = liveEntries(state).filter(([, c]) => c.due <= today);
  const gain = (c) => M.gainOf({ s: c.s ?? INTERVALS[c.box], d: c.d ?? 5 }, today - c.last, factor(personal, levelOf(c)));
  const score = (c) => gain(c) * (due.length > 3 * limit ? retrievability(c, today) : 1);
  const r = due.length > limit ? new Map(due.map(([id, c]) => [id, score(c) * (boost.some((p) => id.startsWith(p)) ? 1.25 : 1)])) : null;
  return due
    .sort((a, b) => (r ? r.get(b[0]) - r.get(a[0]) : 0) || a[1].due - b[1].due || hash(a[0] + today) - hash(b[0] + today) || (a[0] < b[0] ? -1 : 1))
    .slice(0, limit)
    .map(([id]) => id);
}

/** Сводка: всего карточек, выучено (коробка ≥ LEARNED_BOX), в процессе, на сегодня (с просроченными), на завтра.
 *  prefix — только карточки одного источника («w:», «i:»); без него — все. */
export function stats(state, today, prefix = '') {
  const r = { total: 0, learned: 0, learning: 0, dueToday: 0, dueTomorrow: 0 };
  for (const [, c] of liveEntries(state, prefix)) {
    r.total++;
    if (c.box >= LEARNED_BOX) r.learned++; else r.learning++;
    if (c.due <= today) r.dueToday++;
    else if (c.due === today + 1) r.dueTomorrow++;
  }
  return r;
}

/** Прогноз: сколько карточек подойдёт в каждый из ближайших days дней (день 0 — сегодня, с просроченными). */
export function forecast(state, today, days) {
  const out = new Array(Math.max(0, days)).fill(0);
  for (const [, c] of liveEntries(state)) {
    const i = Math.max(0, c.due - today);
    if (i < out.length) out[i]++;
  }
  return out;
}

/** Ближайший день после сегодняшнего, когда что-то подойдёт, или null. */
export function nextDueDay(state, today) {
  let best = null;
  for (const [, c] of liveEntries(state)) if (c.due > today && (best === null || c.due < best)) best = c.due;
  return best;
}
