// Модель ученика: по каждому виду ошибок — точность по неделям, открыт ли вид и когда проверить снова;
// что и когда показывали; однажды сказанное неверно и позже верно. Чистые функции без DOM (проверяет test/learner.js).
import * as M from './memory.js';
import { kindById, cardKind, kindsOf, RULE_KIND } from './mistakes.js';

export const KEY = 'english-tutor-learner';
export const LOG_KEY = 'english-tutor-log';
export const LOG_MAX = 3000;
export const MISS_MAX = 300;
export const HALF_LIFE = 21;
export const WEIGHTS = { structure: 1.3, vocab: 1.15, idioms: 1.1, grammar: 1, style: 1 };
const WEEKS_KEPT = 26, SERVED_KEPT = 60, SESS_KEPT = 120;
const CONTROL_DAYS = 35;
// больше стольких ошибок вид слабее не делает: забытых слов всегда в разы больше, чем ошибок в правиле
const ENOUGH_ERRORS = 6;

export const fresh = () => ({ v: 1, kinds: {}, served: {}, sess: [], sec: 0, seeded: 0, misses: [], doubts: {} });
export function load(raw) {
  let d = null;
  try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { d = null; }
  const L = fresh();
  if (!d || typeof d !== 'object' || d.v !== 1) return L;
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  for (const [id, k] of Object.entries(obj(d.kinds))) if (kindById(id) && k && typeof k === 'object') L.kinds[id] = { ...newKind(), ...k, w: obj(k.w) };
  L.served = obj(d.served);
  L.doubts = obj(d.doubts);
  L.sess = Array.isArray(d.sess) ? d.sess : [];
  L.misses = Array.isArray(d.misses) ? d.misses.filter((m) => m && typeof m.id === 'string' && typeof m.wrong === 'string' && typeof m.right === 'string') : [];
  L.sec = Number(d.sec) || 0;
  L.seeded = Number(d.seeded) || 0;
  if (d.marked) L.marked = 1;
  return L;
}

export const weekOf = (day) => Math.floor((day + 3) / 7); // день 0 (1970-01-01) — четверг, неделя с понедельника
const newKind = () => ({ s: 0, d: 0, due: 0, last: 0, open: false, ok: 0, okDay: 0, errDay: 0, w: {} });

/**
 * Второй неуверенный ответ на то же задание (js/srs.js, markUnsure). Открытому виду это ошибка; закрытый одни такие ответы
 * открывают, только когда так вышло в двух разных заданиях.
 */
export function repeatUnsure(L, { kinds, id, day }) {
  for (const kind of kinds) {
    if (!L.kinds[kind]?.open && (L.doubts[kind] ?? id) === id) { L.doubts[kind] = id; continue; }
    delete L.doubts[kind];
    record(L, { kinds: [kind], ok: false, day });
  }
}
/** Задание отвечено верно: его прежние неуверенные ответы больше ничего не значат. */
export function clearUnsure(L, id) {
  for (const [kind, x] of Object.entries(L.doubts)) if (x === id) delete L.doubts[kind];
}

/** Точность за всё, что помнится, без забывания: { total, errors }. */
function counts(k) {
  let total = 0, errors = 0;
  for (const [n, e] of Object.values(k.w)) { total += n; errors += e; }
  return { total, errors };
}

/**
 * Записать ответ по видам. ok — вид проявлен верно; weak — верно, но с подсказкой, опечаткой и т. п.
 * (в точности это верный ответ, но серию и стабильность не растит); spontaneous — ошибка в своём тексте.
 */
export function record(L, { kinds, ok, weak = false, day, spontaneous = false }) {
  for (const id of kinds) {
    if (!kindById(id)) continue;
    const k = L.kinds[id] ?? (L.kinds[id] = newKind());
    const before = counts(k);
    const week = weekOf(day), cell = k.w[week] ?? [0, 0];
    k.w[week] = [cell[0] + 1, cell[1] + (ok ? 0 : 1)];
    for (const n of Object.keys(k.w)) if (week - Number(n) >= WEEKS_KEPT) { delete k.w[n]; delete k.seed?.[n]; }
    if (!ok) miss(k, day, before, spontaneous);
    else if (!weak) hit(k, day);
  }
  return L;
}

function miss(k, day, before, spontaneous) {
  // одна случайная ошибка там, где почти всегда верно, вид не открывает
  const random = !k.open && !spontaneous && before.total >= 10 && before.errors / before.total <= 0.1 && !(k.errDay && day - k.errDay <= 14);
  k.errDay = day;
  k.ok = 0;
  if (random) return;
  if (!k.s) Object.assign(k, { s: M.initStability(1), d: M.initDifficulty(1) });
  else Object.assign(k, M.review(k, day - k.last, 1));
  k.open = true;
  k.last = day;
  k.due = day + 1;
}

function hit(k, day) {
  if (!k.s) return; // по этому виду ошибок ещё не было
  if (day !== k.errDay && day !== k.okDay) { k.ok++; k.okDay = day; }
  if (day >= k.due && k.due) {
    Object.assign(k, M.review(k, day - k.last, 3));
    k.last = day;
    k.due = day + M.scheduleDays(k.s, { day });
    if (!k.open) k.due = 0; // контрольная проверка пройдена
  }
  if (k.open && k.ok >= 3 && k.s >= 14) { k.open = false; k.due = day + CONTROL_DAYS; }
}

/** Доля ошибок с забыванием (полураспад 21 день) и априорным Beta(1,4). */
export function errorRate(k, day) {
  let total = 0, errors = 0;
  for (const [week, [n, e]] of Object.entries(k?.w ?? {})) {
    const weight = 0.5 ** (Math.max(0, day - (Number(week) * 7)) / HALF_LIFE);
    total += n * weight;
    errors += e * weight;
  }
  return { rate: (errors + 1) / (total + 5), errors, total };
}

/** Открытые виды, самый слабый первым: частота ошибок × число ошибок (не больше ENOUGH_ERRORS) × вес группы. */
export function weakest(L, today) {
  return Object.entries(L.kinds)
    .filter(([, k]) => k.open)
    .map(([id, k]) => {
      const { rate, errors } = errorRate(k, today);
      return { id, rate, errors, due: k.due, score: rate * Math.min(errors, ENOUGH_ERRORS) * (WEIGHTS[kindById(id).group] ?? 1) };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export function serve(L, id, day) {
  L.served[id] = day;
  for (const [x, d] of Object.entries(L.served)) if (day - d > SERVED_KEPT) delete L.served[x];
}
export function addSession(L, sess) { L.sess = [...L.sess, sess].slice(-SESS_KEPT); }

// ---------- сказано неверно → позже верно ----------
export function addMiss(L, { id, wrong, right, ru = '', day }) {
  L.misses = L.misses.filter((m) => m.id !== id || m.rightDay !== null); // открытая запись одна: последняя ошибка
  L.misses.push({ id, wrong, right, ru, wrongDay: day, rightDay: null });
  while (L.misses.length > MISS_MAX) {
    const i = L.misses.findIndex((m) => m.rightDay === null);
    L.misses.splice(Math.max(0, i), 1);
  }
}
/** Верный ответ без подсказок: открытая ошибка этой карточки закрыта, если это уже другой день. */
export function closeMiss(L, id, day) {
  const m = L.misses.find((x) => x.id === id && x.rightDay === null && x.wrongDay < day);
  if (m) m.rightDay = day;
}

// ---------- начальные данные ----------
/**
 * Один раз: из уже накопленного. state — повторения, history — проверки своих текстов (js/store.js),
 * stepOf(id) → { step, lessonId } для карточек упражнений. Возвращает true, если что-то заполнено.
 */
export function seed(L, { state, history = [], today, stepOf = () => null, dayOf }) {
  if (L.seeded) return false;
  L.seeded = today;
  L.marked = 1; // заполненное помечается в k.seed: доказательством улучшения оно не служит (js/insights.js)
  const add = (kindId, day, total, errors) => {
    const k = L.kinds[kindId] ?? (L.kinds[kindId] = newKind());
    const week = weekOf(Math.min(day, today)), cell = k.w[week] ?? [0, 0];
    k.w[week] = [cell[0] + total, cell[1] + errors];
    const [n, e] = (k.seed ??= {})[week] ?? [0, 0];
    k.seed[week] = [n + total, e + errors];
    k.errDay = Math.max(k.errDay, Math.min(day, today));
  };
  for (const [id, c] of Object.entries(state.cards)) {
    if (!c.lapses) continue;
    const x = stepOf(id);
    const kinds = x ? kindsOf(x.step, x.lessonId) : /^[widpg]:/.test(id) ? [cardKind(id, c.lv)] : [];
    for (const kindId of kinds) add(kindId, c.last, Math.max(c.seen, Math.min(c.lapses, 5)), Math.min(c.lapses, 5));
  }
  for (const h of history) {
    const day = h.at ? dayOf(new Date(h.at)) : today;
    for (const [rule, n] of Object.entries(h.counts)) if (RULE_KIND[rule] && n > 0) add(RULE_KIND[rule], day, n, n);
  }
  for (const k of Object.values(L.kinds)) {
    if (counts(k).errors >= 2 && !k.open) Object.assign(k, { open: true, s: M.initStability(1), d: M.initDifficulty(1), last: k.errDay, due: today });
  }
  return true;
}
