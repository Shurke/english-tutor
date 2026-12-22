// Проверки «полировки»: логика дня (js/activity.js), подсказки PWA, контраст цветов в обеих темах, офлайн-список.
// Подключается из test/run.js; отдельно: `node test/polish.js`.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as A from '../js/activity.js';
import { themeOf, settingsWith } from '../js/theme.js';
import { shouldShowA2hs } from '../js/pwa.js';
import { dayOf } from '../js/srs.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- контраст (WCAG) ----------
const parseColor = (v) => {
  v = v.trim();
  let m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
  m = v.match(/^#([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16)).concat(1);
  m = v.match(/^rgba?\(([^)]+)\)$/); // и rgb(1, 2, 3), и rgb(1 2 3 / .5)
  if (m) { const p = m[1].trim().split(/[\s,/]+/).map(Number); if ((p.length === 3 || p.length === 4) && p.every(Number.isFinite)) return [p[0], p[1], p[2], p[3] ?? 1]; }
  throw new Error(`не разобрать цвет: ${v}`);
};
const over = (top, bottom) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1); };
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

/** Все цвета заливки: цвет, var(--x) или linear-gradient из них (тогда каждый цвет градиента). */
export function fillColors(value, vars) {
  const v = value.trim();
  const ref = v.match(/^var\(--([\w-]+)\)$/);
  if (ref) return fillColors(vars[ref[1]], vars);
  const grad = v.match(/^linear-gradient\(([\s\S]*)\)$/);
  if (!grad) return [parseColor(v)];
  const parts = grad[1].split(/,(?![^(]*\))/).map((s) => s.trim());
  if (/^(to\s|-?[\d.]+(deg|turn|rad|grad)$)/.test(parts[0])) parts.shift();
  return parts.flatMap((s) => fillColors(s.replace(/(\s+-?[\d.]+(%|px)?)+$/, ''), vars));
}

/** Переменные темы из style.css: светлая — первый :root, тёмная — системная (media) и выбранная вручную (data-theme=dark). */
export function themes(css) {
  const vars = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const light = vars(css.match(/:root\s*\{([\s\S]*?)\n\}/)[1]);
  const system = css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme=light\]\)\s*\{([\s\S]*?)\n  \}/)[1];
  const chosen = css.match(/\n:root\[data-theme=dark\]\s*\{([\s\S]*?)\n\}/)[1];
  return { light, dark: { ...light, ...vars(system) }, darkChosen: { ...light, ...vars(chosen) } };
}

export function run() {
  let failures = 0;
  const check = (cond, msg) => { if (cond) console.log(`  ✓ ${msg}`); else { failures++; console.log(`  ✗ ${msg}`); } };
  const T = 20000;

  console.log('activity.js: запись и серия');
  const s = A.fresh();
  check(s.goal === 20 && A.streak(s, T).current === 0, 'новое состояние: цель 20, серии нет');
  check(A.record(s, T, { cards: 5 }).reachedGoal === false && A.cardsOn(s, T) === 5, 'запись карточек');
  check(A.streak(s, T).current === 1 && A.streak(s, T).todayDone, 'один день — серия 1');
  A.record(s, T - 1, { lessons: 1 }); A.record(s, T - 2, { cards: 1 });
  check(A.streak(s, T).current === 3, 'урок тоже засчитывает день: серия 3');
  const s2 = A.fresh(); A.record(s2, T - 1, { cards: 3 }); A.record(s2, T - 2, { cards: 3 });
  check(A.streak(s2, T).current === 2 && !A.streak(s2, T).todayDone, 'сегодня ещё нет занятий — серия жива (считаем со вчера)');
  const s3 = A.fresh(); A.record(s3, T - 2, { cards: 3 });
  check(A.streak(s3, T).current === 0, 'пропущен вчерашний день — серия оборвалась');
  const s4 = A.fresh(); for (const d of [1, 2, 3, 4, 10, 11]) A.record(s4, d, { cards: 1 });
  check(A.streak(s4, 11).best === 4 && A.streak(s4, 11).current === 2, 'рекорд серии отдельно от текущей');
  check(A.streak(A.fresh(), T).best === 0, 'пустое состояние: рекорд 0');
  A.record(s, T, { cards: 0 }); check(A.cardsOn(s, T) === 5, 'нулевая запись ничего не меняет');
  const neg = A.fresh(); A.record(neg, T, { cards: -4 });
  check(!A.isActive(neg, T), 'отрицательные числа не создают день');

  console.log('activity.js: дневная цель');
  const g = A.fresh();
  check(A.record(g, T, { cards: 19 }).reachedGoal === false, '19 из 20 — цель ещё не выполнена');
  check(A.record(g, T, { cards: 1 }).reachedGoal === true, 'на 20-й карточке цель выполнена');
  check(A.record(g, T, { cards: 5 }).reachedGoal === false, 'повторно в тот же день не празднуем');
  check(A.record(g, T + 1, { cards: 25 }).reachedGoal === true, 'на следующий день снова можно');
  check(A.goalProgress(g, T).reached && A.goalProgress(g, T).ratio === 1 && A.goalProgress(g, T).left === 0, 'прогресс цели: выполнена, доля ограничена единицей');
  const g2 = A.fresh(); A.setGoal(g2, 10);
  check(A.goalProgress(g2, T).goal === 10 && A.record(g2, T, { cards: 10 }).reachedGoal, 'цель 10 из настроек');
  check(A.setGoal(g2, 15) === 10 && A.setGoal(g2, 30) === 30, 'допустимы только 10, 20 и 30');
  const g3 = A.fresh(); A.record(g3, T, { lessons: 1 });
  check(A.goalProgress(g3, T).done === 0, 'урок цель по карточкам не двигает, но день в серию идёт');

  console.log('activity.js: календарь');
  const cal = A.calendar(s, T, 8);
  check(cal.length === 8 && cal.every((w) => w.length === 7), 'календарь: 8 недель по 7 дней');
  check(cal.flat().filter((c) => c.today).length === 1, 'ровно один «сегодня»');
  check(cal[0][0].day === cal[7][0].day - 49, 'недели идут подряд');
  const dow = (d) => new Date(Date.UTC(1970, 0, 1) + d * 86400000).getUTCDay(); // 0 — воскресенье
  check(cal.flat().every((c, i) => dow(c.day) === (i % 7 + 1) % 7), 'первая колонка — понедельник, последняя — воскресенье');
  check(cal.flat().every((c) => c.future === (c.day > T)), 'будущие дни помечены');
  const e = A.fresh(); A.record(e, T, { cards: 3 }); A.record(e, T - 1, { cards: 12 }); A.record(e, T - 2, { cards: 25 });
  const lv = Object.fromEntries(A.calendar(e, T, 1).flat().map((c) => [c.day, c.level]));
  check(lv[T] === 1 && lv[T - 1] === 2 && lv[T - 2] === 3 || A.weekdayOf(T) < 2, 'уровни насыщенности 1, 2, 3 по числу карточек');
  check(A.activeDaysIn(e, T, 7) === 3 && A.activeDaysIn(e, T, 1) === 1, 'число активных дней за период');
  check(A.weekdayOf(dayOf(new Date(2026, 11, 18))) === 4, '18.12.2026 — пятница');

  console.log('activity.js: сохранение');
  check(A.load('мусор').goal === 20 && A.load(null).goal === 20 && A.load('[]').goal === 20, 'битое состояние → свежее');
  const rt = A.load(JSON.stringify(s));
  check(JSON.stringify(rt) === JSON.stringify(s), 'сохранение и загрузка без потерь');
  const bad = A.load({ goal: 99, celebrated: 'x', days: { 5: { c: 3, l: 0 }, abc: { c: 1 }, 7: { c: -1, l: 0 }, 8: 'x', 9: { c: 0, l: 0 } } });
  check(bad.goal === 20 && bad.celebrated === 0 && Object.keys(bad.days).join() === '5', 'мусорные записи отбрасываются');
  const big = A.fresh(); for (let d = 1; d <= 500; d++) A.record(big, d, { cards: 1 });
  check(Object.keys(big.days).length === 400 && A.isActive(big, 500) && !A.isActive(big, 1), 'хранится не больше 400 дней');

  console.log('pwa.js: подсказка «Добавьте на экран Домой»');
  const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
  const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0 Mobile/15E148 Safari/604.1';
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
  check(shouldShowA2hs({ ua: IOS }), 'iPhone, Safari, не установлено — показываем');
  check(!shouldShowA2hs({ ua: IOS, standalone: true }), 'уже на экране «Домой» — не показываем');
  check(!shouldShowA2hs({ ua: IOS, dismissed: true }), 'закрыли — больше не показываем');
  check(!shouldShowA2hs({ ua: CHROME_IOS }), 'Chrome на iPhone не умеет добавлять — не показываем');
  check(!shouldShowA2hs({ ua: MAC }), 'Safari на Mac — не показываем');
  check(shouldShowA2hs({ ua: MAC, maxTouchPoints: 5 }), 'iPad с настольным Safari — показываем');

  console.log('Цвета: контраст ≥ 4.5:1 в светлой и тёмной теме');
  const css = readFileSync(join(ROOT, 'css/style.css'), 'utf8');
  const th = themes(css);
  check(JSON.stringify(th.dark) === JSON.stringify(th.darkChosen), 'тёмная палитра одна и та же для системной и выбранной темы');
  for (const [name, v] of Object.entries({ light: th.light, dark: th.dark })) {
    const c = (k) => parseColor(v[k]);
    const bg = c('bg'), card = c('card'), card2 = c('card-2');
    const on = (k, base) => over(c(k), base);
    const pairs = [
      ['ink на фоне', c('ink'), bg], ['ink на карточке', c('ink'), card], ['muted на фоне', c('muted'), bg], ['muted на карточке', c('muted'), card],
      ['muted на card-2', c('muted'), card2], ['accent на фоне', c('accent'), bg], ['accent на карточке', c('accent'), card],
      ['текст кнопки на accent', c('accent-ink'), c('accent')], ['текст на нажатой клавише', c('ink'), c('key-down')], ['good на карточке', c('good'), card], ['bad на карточке', c('bad'), card],
      ['good на good-soft', c('good'), on('good-soft', card)], ['bad на bad-soft', c('bad'), on('bad-soft', card)],
      ['accent на accent-soft', c('accent'), on('accent-soft', card)], ['ink на good-soft', c('ink'), on('good-soft', card)],
      ['ink на bad-soft', c('ink'), on('bad-soft', card)], ['warn на warn-soft', c('warn'), on('warn-soft', card)],
      ['formal на formal-soft', c('formal'), on('formal-soft', card)], ['warn на карточке', c('warn'), card], ['star на карточке', c('star'), card],
    ];
    const [primaryInk] = fillColors(v['primary-ink'], v);
    for (const [i, stop] of fillColors(v.primary, v).entries()) pairs.push([`текст на главной кнопке, цвет ${i + 1}`, primaryInk, stop]);
    for (const [label, fg, bgc] of [['основной текст на фоне', c('ink'), bg], ['основной текст на карточке', c('ink'), card]]) {
      check(contrast(fg, bgc) >= 7, `${name}: ${label} (≥ 7:1) — ${contrast(fg, bgc).toFixed(2)}:1`);
    }
    for (const surface of ['bg', 'pane', 'well', 'key', 'float']) {
      for (const k of ['ink', 'muted', 'accent', 'good', 'bad']) pairs.push([`${k} на --${surface}`, c(k), c(surface)]);
    }
    for (const surface of ['key-on', 'key-hover']) {
      const [fill] = fillColors(v[surface], v); // в светлой теме это var(...)
      for (const k of ['ink', 'muted', 'accent', 'good', 'bad']) pairs.push([`${k} на --${surface}`, c(k), fill]);
    }
    for (const [label, fg, bgc] of pairs) {
      const r = contrast(fg, bgc);
      check(r >= 4.5 || (label.startsWith('star') && r >= 3), `${name}: ${label} — ${r.toFixed(2)}:1`);
    }
  }
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  check(/name="theme-color"[^>]*prefers-color-scheme: light/.test(html) && /name="theme-color"[^>]*prefers-color-scheme: dark/.test(html), 'theme-color задан для светлой и тёмной темы');
  check(new RegExp(`name="theme-color" content="${th.light.bg}"`).test(html) && new RegExp(`content="${th.dark.bg}" media`).test(html), 'theme-color совпадает с фоном темы');

  console.log('theme.js: настройка темы');
  check(themeOf(null) === 'system' && themeOf('мусор') === 'system' && themeOf('{"theme":"sepia"}') === 'system' && themeOf('{"theme":"light"}') === 'light', 'по умолчанию «как в системе»');
  const merged = JSON.parse(settingsWith('{"apiKey":"k","model":"m"}', { theme: 'dark' }));
  check(merged.apiKey === 'k' && merged.model === 'm' && merged.theme === 'dark' && themeOf(settingsWith('[1]', { theme: 'dark' })) === 'dark', 'тема не стирает остальные настройки');

  console.log('Единый стиль и офлайн');
  for (const f of ['css/words.css', 'css/letters.css', 'css/idioms.css', 'css/polish.css']) {
    const t = readFileSync(join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    check(!/border-radius:\s*(10|12|14|16)px/.test(t), `${f}: радиусы через токены, без своих чисел`);
    check(!/#[0-9a-f]{3,6}\b/i.test(t.replace(/:root\s*\{[^}]*\}/g, '')), `${f}: цвета через токены style.css`);
  }
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  for (const f of ['js/activity.js', 'js/activity-store.js', 'js/activity-ui.js', 'js/fx.js', 'js/pwa.js', 'js/plan.js', 'js/home-ui.js', 'js/lesson-resume.js', 'js/features.js', 'js/theme.js', 'css/polish.css']) check(sw.includes(`'${f}'`), `${f} есть в ASSETS`);

  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = run();
  console.log(f ? `\n${f} ошибок` : '\nВсё в порядке');
  process.exit(f ? 1 : 0);
}
