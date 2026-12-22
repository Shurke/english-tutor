// Сквозные проверки интерфейса в настоящем браузере: `node test/ui.js`.
// Нужен только Playwright с Chromium (в CI ставится отдельным шагом, в репозиторий не добавляется).
// Сервер — встроенный node:http, без зависимостей.
// `--part k/n` — одна часть из n, `--jobs N` — все части сразу в N процессах (test/ui-jobs.js),
// `--wide-font` — со шрифтами той ширины, что на GitHub (test/ui-wide.js).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULES, LESSONS as ALL_LESSONS } from '../js/lessons.js';
import { tokensOf, capFirst } from '../js/check.js';
import { isTyped, playTyped, playUpgrade } from './ui-input.js';
import { pick, partArg, jobsArg, REPORT } from './ui-parts.js';
import { runJobs } from './ui-jobs.js';
import { widen, widthMismatches, WIDE_SKIP } from './ui-wide.js';
import { watchFont } from './ui-font.js';
import { plainQuotes } from './ui-plain.js';

// В CI каждая проваленная проверка (и падение теста) дублируется как аннотация ::error:: — она видна в публичном API check-runs.
if (process.env.GITHUB_ACTIONS) {
  const log = console.log.bind(console);
  const esc = (t) => String(t).replace(/\r?\n/g, ' | ').slice(0, 500);
  console.log = (...a) => { log(...a); const t = a.join(' '); if (/^\s*✗ /.test(t)) log(`::error::${esc(t.trim())}`); };
  process.on('uncaughtException', (e) => { log(`::error::${esc(e?.stack || e)}`); process.exit(1); });
  process.on('unhandledRejection', (e) => { log(`::error::${esc(e?.stack || e)}`); process.exit(1); });
}

let chromium, devices;
try {
  ({ chromium, devices } = createRequire(import.meta.url)('playwright'));
} catch {
  console.log('Playwright не найден — UI-проверки пропущены (npm i --no-save playwright && npx playwright install chromium).');
  process.exit(0);
}

// эти проверки — про модуль «Порядок слов»; «Письма» проверяет test/letters-ui.js
const LESSONS = ALL_LESSONS.filter((l) => l.module === 'order');

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const file = path.endsWith('/') ? path + 'index.html' : path;
    const body = await readFile(join(ROOT, file));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(wide && extname(file) === '.css' ? widen(String(body), file) : body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;

const jobs = jobsArg(process.argv); // с --jobs этот процесс только раздаёт части, браузер ему не нужен
const wide = process.argv.includes('--wide-font');

// проверки считаем по напечатанным строкам: у файлов свои функции check
let checks = 0;
{
  const log = console.log.bind(console);
  console.log = (...a) => { if (/^\s*[✓✗] /.test(a.join(' '))) checks++; log(...a); };
}

let failures = 0;
const ruEn = new Set(); // русский текст английским шрифтом, замеченный по ходу проверок
const ok = (m) => console.log(`  ✓ ${m}`);
const fail = (m) => { failures++; console.log(`  ✗ ${m}`); };
const check = (cond, m) => (cond ? ok(m) : fail(m));

const browser = jobs ? null : await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function newPage({ onboarding = false, ...opts } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', ...opts });
  // экран «Ваша сфера» (первый запуск) по умолчанию отмечен показанным: остальные проверки начинают с главного экрана
  if (!onboarding) await ctx.addInitScript(() => { try { localStorage.setItem('english-tutor-onboarded', '1'); } catch { /* нет хранилища */ } });
  const p = await ctx.newPage();
  // UI_CPU=4 — страница в 4 раза медленнее, как на загруженном сервере: так ловятся гонки с анимациями
  if (process.env.UI_CPU) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.UI_CPU });
  await watchFont(p, ruEn);
  plainQuotes(p);
  p.errors = [];
  // главный экран и экраны слов дорисовываются после ленивой загрузки данных: после перехода ждём, пока всё готово
  const settled = () => p.waitForFunction(() => {
    const root = ['#home', '#course', '#practice'].map((q) => document.querySelector(q)).find((e) => e && !e.hidden);
    if (document.querySelector('#main[aria-busy]')) return false;
    if (!root) return true;
    return !!root.dataset.ready;
  });
  for (const m of ['goto', 'reload']) { const orig = p[m].bind(p); p[m] = async (...a) => { const r = await orig(...a); await settled(); return r; }; }
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/\/js\/(turnarounds|insights)\.js$/.test(m.location().url)) p.errors.push(m.text()); });
  return p;
}
const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]'); }, sel);
const stored = (p, key = 'english-tutor-progress') => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** Пройти один шаг урока, опираясь на данные; wrong — ответить неверно (для упражнений). */
async function playStep(p, step, wrong = false) {
  if (step.goal === 'read') {
    await p.click('#btn-next');
    return;
  }
  if (isTyped(step)) return playTyped(p, step, wrong);
  if (step.goal === 'upgrade') return playUpgrade(p, step, wrong);
  if (step.goal === 'order') {
    const words = wrong ? step.words : tokensOf(step.answers[0]);
    for (const w of words) await p.locator('#bank button.tok', { hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
    await p.click('#btn-check');
  } else {
    const i = wrong ? (step.answer + 1) % step.options.length : step.answer;
    await p.click(`.opt[data-i="${i}"]`);
  }
  await p.waitForSelector('#feedback');
  const verdict = await p.textContent('#feedback .verdict');
  if (wrong) check(verdict === 'Неверно.' && (await p.textContent('#feedback .correct')).startsWith('Правильно: '), `шаг ${step.goal}: неверный ответ — показан правильный`);
  await p.click('#btn-next');
}

const phone = devices['iPhone 13'];
async function core() {
  const q = await newPage(phone); // на экране апостроф типографский
  await q.goto(URL0);
  check(await q.evaluate(async () => { const { h } = await import('./js/dom.js'); const el = h('p', {}, "we've got the teams' notes, 'quoted'"); return el.textContent === "we’ve got the teams’ notes, 'quoted'"; }), 'апостроф внутри слова показывается как ’');
  await q.context().close();
console.log('Главный экран');
{
  const p = await newPage(phone);
  await p.goto(URL0);
  check(await visible(p, '#home'), 'открывается главный экран');
  await p.goto(URL0 + '#/course');
  check((await p.locator('#modules .row[data-module]').count()) === MODULES.length, `модулей на экране: ${MODULES.length}`);
  check((await p.locator('#modules .row.soon').count()) === 0, 'модулей «скоро» больше нет');
  check((await p.locator('#modules a.row[data-module]').count()) === MODULES.length, 'открываются все модули');
  check(await noOverflow(p), 'нет горизонтальной прокрутки на iPhone');
  await p.setViewportSize({ width: 375, height: 667 });
  check(await noOverflow(p), 'нет горизонтальной прокрутки при 375px');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}

console.log('Модуль и первый урок');
{
  const p = await newPage({ ...phone, viewport: { width: 375, height: 667 } });
  await p.goto(URL0 + '#/course');
  await p.click('#modules a.row[data-module="order"]');
  await p.waitForSelector('#module:not([hidden])');
  check(await visible(p, '#module'), 'модуль открывается');
  check((await p.locator('#lessons .row').count()) === LESSONS.length, `в списке ${LESSONS.length} уроков`);
  check((await p.textContent('#module-stats')).includes('Пройдено 0 из 8'), 'прогресс 0 из 8');
  check(await noOverflow(p), 'список уроков помещается в 375px');

  const lesson = LESSONS[0];
  await p.click(`#lessons [data-lesson="${lesson.id}"]`);
  await p.waitForSelector('#lesson:not([hidden])');
  check(await visible(p, '#lesson') && (await p.textContent('#lesson-title')) === lesson.title, 'урок открывается');
  check((await p.textContent('#lesson-count')).trim() === `1 / ${lesson.steps.length}`, 'счётчик шагов');

  // Слово можно вернуть из ответа обратно
  const firstOrder = lesson.steps.findIndex((s) => s.goal === 'order');
  for (let k = 0; k < firstOrder; k++) await playStep(p, lesson.steps[k]);
  const w0 = lesson.steps[firstOrder].words[0];
  await p.locator('#bank button.tok').first().click();
  check((await p.locator('#answer .tok').count()) === 1 && (await p.locator('#bank button.tok').count()) === lesson.steps[firstOrder].words.length - 1, 'нажатие переносит слово в ответ');
  check(await p.isDisabled('#btn-check'), '«Проверить» ждёт всех слов');
  await p.locator('#answer .tok').first().click();
  check((await p.locator('#answer .tok').count()) === 0 && (await p.locator('#bank button.tok').count()) === lesson.steps[firstOrder].words.length, `нажатие по собранному слову (${w0}) возвращает его`);
  check(await noOverflow(p), 'упражнение помещается в 375px');
  // Заглавная буква не подсказывает начало: в банке всё со строчной, кроме I и имён собственных
  const bankWords = await p.locator('#bank button.tok').allTextContents();
  check(bankWords.every((x) => !/^[A-Z]/.test(x) || x === 'I'), `слова в банке со строчной буквы: ${bankWords.join(' ')}`);
  // Первое собранное слово становится заглавным, а при возврате — снова строчным
  const first = await p.locator('#bank button.tok').first().textContent();
  await p.locator('#bank button.tok').first().click();
  check((await p.locator('#answer .tok').first().textContent()) === capFirst(first), 'первое слово собранного предложения становится заглавным');
  check((await p.locator('#answer .end-mark').textContent()) === lesson.steps[firstOrder].end, 'в конце ответа показан знак препинания');
  await p.locator('#answer .tok').first().click();
  check((await p.locator('#bank button.tok').allTextContents()).includes(first), 'вернувшееся слово снова строчное');

  // Первое упражнение — с ошибкой, остальные верно
  let wrongDone = false;
  for (let k = firstOrder; k < lesson.steps.length; k++) {
    const st = lesson.steps[k];
    const wrong = !wrongDone && k === firstOrder;
    if (wrong) wrongDone = true;
    await playStep(p, st, wrong);
  }
  // повтор ошибки
  check(await visible(p, '#lesson-phase'), 'после основного круга показан повтор ошибок');
  check((await p.textContent('#lesson-count')).trim() === '1 / 1', 'в повторе одно упражнение');
  await playStep(p, lesson.steps[firstOrder]);
  await p.waitForSelector('#result:not([hidden])');
  check(/^\d+ из \d+ верно$/.test(await p.textContent('#result-title')) && !(await p.textContent('#result')).includes('★'), 'итог: факт крупно, без звёзд');
  const saved = await stored(p);
  check(saved?.lessons?.[lesson.id]?.stars === 2, 'прогресс записан в localStorage (english-tutor-progress)');

  // После перезагрузки прогресс на месте
  await p.goto(URL0 + '#/m/order');
  await p.reload();
  check(await visible(p, '#module'), 'после перезагрузки открывается тот же экран');
  check((await p.textContent('#module-stats')).trim() === 'Пройдено 1 из 8 уроков', 'после перезагрузки: пройдено 1 из 8');
  check((await p.locator(`#lessons [data-lesson="${lesson.id}"].done .ico .pen.tick`).count()) === 1 && !(await p.textContent('#lessons')).includes('без ошибок'), 'пройденный урок: галочка вместо номера, с ошибкой — без подписи');
  await p.goto(URL0 + '#/course');
  check((await p.textContent('#modules a.row[data-module="order"] .status')) === '1 из 8 уроков' && (await p.locator('[data-module="order"] .dash i').count()) === 8 && (await p.locator('[data-module="order"] .dash i.done').count()) === 1, 'на «Курсе» 1 из 8 и одна зелёная чёрточка из восьми');

  // Повторное прохождение без ошибок даёт три звезды, лучший результат сохраняется
  await p.goto(URL0 + '#/l/' + lesson.id);
  for (const st of lesson.steps) await playStep(p, st);
  await p.waitForSelector('#result:not([hidden])');
  check((await p.textContent('#result-title')) === 'Урок пройден без ошибок', 'без ошибок — так и написано');
  check((await stored(p)).lessons[lesson.id].stars === 3, 'сохранены три звезды');
  await p.goto(URL0 + '#/m/order');
  check((await p.textContent(`#lessons [data-lesson="${lesson.id}"] .end`)) === 'без ошибок', 'в списке уроков подпись «без ошибок»');
  const act = await stored(p, 'english-tutor-activity');
  check(act && Object.values(act.days).some((d) => d.l >= 1), 'пройденный урок записан в активность (серия дней)');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}

console.log('Прочие экраны');
{
  const p = await newPage({ ...phone, viewport: { width: 375, height: 667 } });
  await p.goto(URL0 + '#/m/no-such-module');
  check(await visible(p, '#home'), 'неизвестный модуль ведёт на главный экран');
  await p.goto(URL0 + '#/l/no-such-lesson');
  check(await visible(p, '#home'), 'неизвестный урок ведёт на главный экран');
  // Каждый урок открывается, и каждый шаг помещается по ширине
  let overflow = 0;
  for (const l of LESSONS) {
    await p.goto(URL0 + '#/l/' + l.id);
    for (const st of l.steps) {
      if (!(await noOverflow(p))) overflow++;
      await playStep(p, st);
    }
    await p.waitForSelector('#result:not([hidden])');
  }
  check(overflow === 0, `ни один из шагов всех уроков не выходит за 375px (нарушений: ${overflow})`);
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  const all = await stored(p);
  check(Object.keys(all.lessons).length === LESSONS.length && Object.values(all.lessons).every((v) => v.stars === 3), 'все уроки проходятся и дают три звезды');
  await p.context().close();
}
}

const ctx = { browser, URL0, newPage, phone, check, visible, noOverflow, stored, playStep };
// вес — секунды по замеру на ноутбуке (в конце прогона печатается время по файлам), только для раскладки по частям
const FILES = [
  { name: 'core', weight: 34, run: core },
  { name: 'ui-speed', weight: 14, run: async () => { await (await import('./ui-speed.js')).default(ctx); } },
  { name: 'ui-sw', weight: 9, run: async () => { await (await import('./ui-sw.js')).default(ctx); } },
  { name: 'ui-polish', weight: 6, run: async () => { failures += await (await import('./ui-polish.js')).default(ctx); } },
  { name: 'ui-words', weight: 20, run: async () => { failures += await (await import('./ui-words.js')).default(ctx); } },
  { name: 'ui-synonyms', weight: 1, run: async () => { failures += await (await import('./ui-synonyms.js')).default(ctx); } },
  { name: 'ui-progress', weight: 2, run: async () => { failures += await (await import('./ui-progress.js')).default(ctx); } },
  { name: 'ui-idioms', weight: 17, run: async () => { failures += await (await import('./ui-idioms.js')).default(ctx); } },
  { name: 'ui-grammar', weight: 9, run: async () => { await (await import('./ui-grammar.js')).default(ctx); } },
  { name: 'ui-general', weight: 13, run: async () => { await (await import('./ui-general.js')).default(ctx); } },
  { name: 'ui-input', weight: 18, run: async () => { await (await import('./ui-input.js')).default(ctx); } },
  { name: 'ui-advanced', weight: 9, run: async () => { await (await import('./ui-advanced.js')).default(ctx); } },
  { name: 'letters-ui', weight: 44, run: async () => { await (await import('./letters-ui.js')).run(ctx); } },
  { name: 'ui-myphrases', weight: 5, run: async () => { await (await import('./ui-myphrases.js')).default(ctx); } },
  { name: 'ui-quick', weight: 3, run: async () => { await (await import('./ui-quick.js')).default(ctx); } },
  { name: 'ui-upgrade', weight: 17, run: async () => { await (await import('./ui-upgrade.js')).default(ctx); } },
  { name: 'ui-dictation', weight: 5, run: async () => { await (await import('./ui-dictation.js')).default(ctx); } },
  { name: 'ui-recall', weight: 3, run: async () => { await (await import('./ui-recall.js')).default(ctx); } },
  { name: 'ui-home', weight: 10, run: async () => { await (await import('./ui-home.js')).default(ctx); } },
  { name: 'ui-placement', weight: 11, run: async () => { await (await import('./ui-placement.js')).default(ctx); } },
  { name: 'ui-depth', weight: 26, run: async () => { await (await import('./ui-depth.js')).default(ctx); } },
  { name: 'ui-checkpoint', weight: 3, run: async () => { await (await import('./ui-checkpoint.js')).default(ctx); } },
  { name: 'ui-reading', weight: 36, run: async () => { await (await import('./ui-reading.js')).default(ctx); } },
  { name: 'ui-theme', weight: 1, run: async () => { await (await import('./ui-theme.js')).default(ctx); } },
  { name: 'ui-topics', weight: 1, run: async () => { await (await import('./ui-topics.js')).default(ctx); } },
  { name: 'ui-tracks', weight: 2, run: async () => { await (await import('./ui-tracks.js')).default(ctx); } },
  { name: 'ui-everyday', weight: 19, run: async () => { await (await import('./ui-everyday.js')).default(ctx); } },
  { name: 'ui-tabs', weight: 5, run: async () => { await (await import('./ui-tabs.js')).default(ctx); } },
  { name: 'ui-font', weight: 30, run: async () => { await (await import('./ui-font.js')).default(ctx); } },
  { name: 'ui-story', weight: 6, run: async () => { await (await import('./ui-story.js')).default(ctx); } },
  { name: 'ui-info', weight: 4, run: async () => { await (await import('./ui-info.js')).default(ctx); } },
  { name: 'ui-summary', weight: 52, run: async () => { await (await import('./ui-summary.js')).default(ctx); } },
  { name: 'ui-coachlook', weight: 11, run: async () => { await (await import('./ui-coachlook.js')).default(ctx); } },
  { name: 'ui-rhythm', weight: 2, run: async () => { await (await import('./ui-rhythm.js')).default(ctx); } },
  { name: 'ui-viewport', weight: 3, run: async () => { await (await import('./ui-viewport.js')).default(ctx); } },
  { name: 'ui-surface', weight: 3, run: async () => { await (await import('./ui-surface.js')).default(ctx); } },
  { name: 'ui-coach', weight: 20, run: async () => { await (await import('./ui-coach.js')).default(ctx); } },
  { name: 'ui-search', weight: 8, run: async () => { await (await import('./ui-search.js')).default(ctx); } },
  { name: 'ui-card', weight: 8, run: async () => { await (await import('./ui-card.js')).default(ctx); } },
  { name: 'ui-drag', weight: 25, run: async () => { await (await import('./ui-drag.js')).default(ctx); } },
  { name: 'ui-tapwords', weight: 5, run: async () => { await (await import('./ui-tapwords.js')).default(ctx); } },
  { name: 'ui-trust', weight: 4, run: async () => { await (await import('./ui-trust.js')).default(ctx); } },
];

const RUN = wide ? FILES.filter((f) => !WIDE_SKIP.includes(f.name)) : FILES;

// process.exit сразу после записи в канал может обрезать конец вывода (а в нём отчёт части)
const exit = (code) => new Promise(() => process.stdout.write('', () => process.exit(code)));
if (jobs) await exit(await runJobs(fileURLToPath(import.meta.url), RUN.map((f) => f.name), jobs, wide ? ['--wide-font'] : []));

const [k, n] = partArg(process.argv);
const done = [];
for (const f of process.env.ONLY ? RUN.filter((x) => process.env.ONLY.split(',').some((o) => x.name === o || x.name === 'ui-' + o)) : pick(RUN, k, n)) {
  console.log(`— ${f.name}`);
  const t0 = Date.now(), before = checks;
  await f.run();
  done.push({ name: f.name, seconds: Math.round((Date.now() - t0) / 100) / 10, checks: checks - before });
  console.log(`— ${f.name}: ${Math.round((Date.now() - t0) / 1000)} с`);
}
if (wide) { // подмена действительно сработала
  const p = await browser.newPage(); // не newPage: пробные строки не должны попасть в проверку «русский не Avenir»
  await p.goto(URL0);
  const off = await widthMismatches(p);
  check(!off.length, `шрифты по ширине как на GitHub${off.length ? `: ${off.join('; ')}` : ''}`);
  await p.close();
}
check(!ruEn.size, `на открытых экранах русский текст не набран английским шрифтом${ruEn.size ? `: ${[...ruEn].slice(0, 12).join(' | ')}` : ''}`);

await browser.close();
server.close();
console.log('\nВремя по файлам:');
for (const f of [...done].sort((a, b) => b.seconds - a.seconds)) console.log(`${String(f.seconds).padStart(7)} с  ${f.name} (проверок: ${f.checks})`);
console.log(failures ? `\n${failures} ошибок` : '\nВсё в порядке');
if (process.argv.includes('--part')) console.log(REPORT + JSON.stringify({ part: `${k}/${n}`, failed: failures, checks, files: done }));
await exit(failures ? 1 : 0);
