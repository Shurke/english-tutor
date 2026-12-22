// Модель памяти FSRS-6: чистые функции без DOM (проверяет test/memory.js).
// Формулы и веса по умолчанию: https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
// S — стабильность (дней, за которые вероятность вспомнить падает до 90 %), D — сложность 1..10, R — вероятность вспомнить.
// Оценки: 1 — неверно; 2 — слабо (подсказка, синоним, медленно, опечатка); 3 — верно; 4 — новую карточку сразу верно ввели.
export const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
export const RETENTION = 0.9;
export const MIN_S = 0.1, MAX_S = 36500, MAX_INTERVAL = 365;

const DECAY = W[20];
const FACTOR = 0.9 ** (-1 / DECAY) - 1;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clampS = (s) => clamp(s, MIN_S, MAX_S);
const clampD = (d) => clamp(d, 1, 10);

export const retrievabilityOf = (t, s) => (1 + (FACTOR * Math.max(0, t)) / s) ** -DECAY;
export const intervalOf = (s, r = 0.9) => (s / FACTOR) * (r ** (-1 / DECAY) - 1);
export const initStability = (g) => W[g - 1];
export const initDifficulty = (g) => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);

export const recallStability = (d, s, r, g) => clampS(s * (1 + Math.exp(W[8]) * (11 - d) * s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1)
  * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1)));
export const forgetStability = (d, s, r) => clampS(Math.min(s, W[11] * d ** -W[12] * ((s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r))));
export function sameDayStability(s, g) {
  const next = s * Math.exp(W[17] * (g - 3 + W[18])) * s ** -W[19];
  return clampS(g >= 2 ? Math.max(s, next) : next);
}
export function nextDifficulty(d, g) {
  const damped = d - (W[6] * (g - 3) * (10 - d)) / 9;
  return clampD(W[7] * initDifficulty(4) + (1 - W[7]) * damped);
}

/**
 * Новые { s, d } после ответа с оценкой g через t дней. Личная поправка k сюда не входит (только в срок и очередь):
 * иначе заниженный k занижал бы R, от этого S росла бы быстрее, и k падал бы дальше по кругу.
 */
export function review({ s, d }, t, g) {
  let next;
  if (t <= 0) next = sameDayStability(s, g);
  else {
    const r = retrievabilityOf(t, s);
    next = g === 1 ? forgetStability(d, s, r) : recallStability(d, s, r, g);
  }
  return { s: next, d: nextDifficulty(d, g) };
}

/** Насколько повторение сегодня поднимет ожидаемое знание через AHEAD дней. */
const AHEAD = 30;
export function gainOf({ s, d }, t, k = 1) {
  const p = retrievabilityOf(t, s * k);
  const after = (g) => retrievabilityOf(AHEAD, review({ s, d }, t, g).s * k);
  return p * after(3) + (1 - p) * after(1) - retrievabilityOf(t + AHEAD, s * k);
}

const hash = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Срок в днях: от 1 до 365; от 7 дней — разброс ±5 %, один и тот же для пары «карточка, день». */
export function scheduleDays(s, { k = 1, retention = RETENTION, id = '', day = 0 } = {}) {
  let n = clamp(Math.round(intervalOf(s * k, retention)), 1, MAX_INTERVAL);
  if (n >= 7) n = clamp(Math.round(n * (0.95 + (hash(`${id}:${day}`) % 1001) / 10000)), 1, MAX_INTERVAL);
  return n;
}

// ---------- личная поправка ----------
const STEP = 0.05, EDGE = 24; // ln k от −1.2 до 1.2
function fit(rows, mean, sd) {
  let best = mean, bestScore = -Infinity;
  for (let i = -EDGE; i <= EDGE; i++) {
    const x = i * STEP, k = Math.exp(x);
    let score = -((x - mean) ** 2) / (2 * sd * sd);
    for (const [ok, t, s] of rows) {
      const p = clamp(retrievabilityOf(t, s * k), 1e-4, 1 - 1e-4);
      score += Math.log(ok ? p : 1 - p);
    }
    if (score > bestScore) { bestScore = score; best = x; }
  }
  return best;
}
/**
 * Подобрать множитель k к S по журналу: записи [день, id, ok, t, S до ответа, уровень, …]; берутся только с t ≥ 1.
 * Общий k с априорным ln k ~ N(0, 0.35²), затем по уровням вокруг общего с N(ln k, 0.25²). Мало данных — k ≈ 1.
 */
export function calibrate(log, { skipNewLevel = true } = {}) {
  // только карточки памяти: в упражнениях и вопросах успех зависит от знания правила, а не от того, помнится ли карточка
  const rows = (Array.isArray(log) ? log : []).filter((r) => Array.isArray(r) && r[3] >= 1 && r[4] > 0 && !/^(x:|r:|e:[^:]+:s\d)/.test(r[1]));
  const seen = new Set();
  const used = !skipNewLevel ? rows : (Array.isArray(log) ? log : []).filter((r) => {
    if (!Array.isArray(r)) return false;
    const key = `${r[1]} ${r[5]}`, fresh = !seen.has(key);
    seen.add(key);
    return !(fresh && r[5] >= 2);
  }).filter((r) => rows.includes(r));
  const data = (list) => list.map((r) => [!!r[2], r[3], r[4]]);
  const all = fit(data(used), 0, 0.35);
  const out = { all: Math.exp(all) };
  for (const lv of [1, 2, 3]) out[lv] = Math.exp(fit(data(used.filter((r) => r[5] === lv)), all, 0.25));
  return out;
}
