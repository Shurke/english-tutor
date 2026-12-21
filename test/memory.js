// FSRS-6 (js/memory.js): числа, монотонность и личная поправка по журналу.
import * as M from '../js/memory.js';

export default function run({ check }) {
  console.log('\nПамять FSRS-6 (test/memory.js)');
  const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;
  check(near(M.intervalOf(3), 3, 1e-9) && near(M.retrievabilityOf(3, 3), 0.9, 1e-9), 'при r = 0,9 интервал равен S, а R в срок — 0,9');
  check(near(M.intervalOf(3, 0.8), 9.95, 0.1) && near(M.intervalOf(3, 0.95), 1.1, 0.2), `S = 3: интервалы для 0,8 и 0,95 — ${M.intervalOf(3, 0.8).toFixed(2)} и ${M.intervalOf(3, 0.95).toFixed(2)}`);
  check(near(M.initStability(1), 0.212) && near(M.initStability(3), 2.3065) && near(M.initDifficulty(3), 2.118) && M.initDifficulty(4) === 1, 'первая оценка: S0 и D0 из весов');
  let mono = true;
  for (const s of [0.5, 3, 20, 150]) for (const d of [1, 5, 9.5]) for (const t of [1, 5, 40, 400]) {
    const c = { s, d }, [f, h, g, e] = [1, 2, 3, 4].map((x) => M.review(c, t, x));
    mono &&= f.s <= s && h.s >= s && g.s >= h.s && e.s >= g.s && f.d >= h.d && h.d >= g.d && g.d >= e.d && M.retrievabilityOf(t + 1, s) < M.retrievabilityOf(t, s);
  }
  check(mono, 'ошибка не растит S, лучшая оценка даёт больше S и меньше D, R падает со временем');
  check(M.review({ s: 5, d: 5 }, 30, 3).s > M.review({ s: 5, d: 5 }, 3, 3).s, 'вспомнить после долгой паузы ценнее');
  check(M.review({ s: 5, d: 5 }, 0, 3).s >= 5 && M.review({ s: 5, d: 5 }, 0, 1).s < 5, 'в тот же день: верный ответ не уменьшает, ошибка уменьшает');
  check(M.scheduleDays(0.1) === 1 && M.scheduleDays(10000) === 365, 'срок от 1 дня до года');
  const spread = new Set(Array.from({ length: 50 }, (_, i) => M.scheduleDays(100, { id: 'w:' + i, day: 1 })));
  check(spread.size > 3 && Math.min(...spread) >= 95 && Math.max(...spread) <= 105 && M.scheduleDays(100, { id: 'w:1', day: 1 }) === M.scheduleDays(100, { id: 'w:1', day: 1 }), 'разброс ±5 % и он детерминирован');

  let n = 7;
  const rng = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const simulate = (k) => Array.from({ length: 2000 }, (_, i) => {
    const s = 1 + rng() * 30, t = 1 + Math.floor(rng() * 60);
    return [i, 'w:x', rng() < M.retrievabilityOf(t, s * k) ? 1 : 0, t, s, 1 + (i % 3), 0, ''];
  });
  for (const k of [0.6, 1.6]) {
    const got = M.calibrate(simulate(k));
    check(near(got.all, k, k * 0.12) && near(got[2], k, k * 0.2), `calibrate находит k = ${k}: общий ${got.all.toFixed(2)}, уровень 2 — ${got[2].toFixed(2)}`);
  }
  const empty = M.calibrate([]), few = M.calibrate([[1, 'w:x', 0, 5, 10, 1]]);
  check(near(empty.all, 1, 1e-9) && near(empty[3], 1, 1e-9) && few.all > 0.8, `без данных k = 1, одна ошибка сдвигает мало (${few.all.toFixed(2)})`);
}
