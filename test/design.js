// Облик: штрих ручки (чистая функция), даты «раньше / теперь», подписи под главной кнопкой, без конфетти.
import { readFileSync, readdirSync } from 'node:fs';
import { strokePath } from '../js/pen.js';
import { underButton } from '../js/home-ui.js';
import { dayWords } from '../js/turnaround-ui.js';

export default function ({ check }) {
  console.log('Облик (test/design.js)');
  const d = strokePath(200, { seed: 'a', y: 7, t: 3 });
  check(d === strokePath(200, { seed: 'a', y: 7, t: 3 }) && d !== strokePath(200, { seed: 'b', y: 7, t: 3 }), 'штрих детерминирован, у разных фраз разный');
  let ok = true;
  for (const w of [1, 24, 90, 333, 640]) {
    const p = strokePath(w, { seed: `w${w}`, y: 7, t: 3 });
    const nums = p.replace(/[MCLZ]/g, ' ').trim().split(/\s+/).map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
    if (/NaN|Infinity/.test(p) || nums.length % 2 || Math.min(...xs) < 0 || Math.max(...xs) > w + .05 || Math.max(...xs) < w - .05 || Math.min(...ys) < 0 || Math.max(...ys) > 14) ok = false;
  }
  check(ok, 'без NaN, ровно по ширине, по высоте внутри своей полосы');

  check(dayWords(20000, 20000) === 'сегодня' && dayWords(19999, 20000) === 'вчера' && dayWords(Date.UTC(2026, 11, 3) / 86400000, 20900) === '3 декабря', 'даты словами');
  const u = underButton({ main: { why: 'Одно.' }, note: 'Около 8 мин. Всего к повторению: 45.' });
  check(u.time === 'Около 8 минут' && u.note === 'Всего к повторению: 45.' && u.why.join() === 'Одно.', 'время из пояснения отдельно, why строкой');
  const m = underButton({ main: { minutes: 1, why: ['а', 'б', 'в', 'г'], reasons: ['х'] }, note: '' });
  check(m.time === 'Около 1 минуты' && m.note === '', 'время из плана');
  check(m.why.length === 3 && underButton({ main: null, note: 'Всё повторено.' }).note === 'Всё повторено.', 'why массивом, не больше трёх');

  const js = readdirSync(new URL('../js', import.meta.url)).filter((f) => f.endsWith('.js'));
  check(js.every((f) => !/confetti/i.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'))), 'конфетти нет');
}
