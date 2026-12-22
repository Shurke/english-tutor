// Перевод по нажатию не подсказывает: проходит в самом приложении (#/review) карточки всех источников, в том числе все
// упражнения уроков («x:»), весь банк («b:») и все сочетания, и считает помеченные слова до окончательного ответа (должно
// быть 0); после ответа открывает карточку и сверяет, что она та.
//   node scripts/tap-walk.mjs [файл для списка «слово → карточка»]      Нужен Playwright, как для test/ui.js. Около 20 минут.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANK } from '../js/practice.js';
import { LESSONS } from '../js/lessons.js';
import { isExercise } from '../js/check.js';
import { LISTS, wid } from '../js/words.js';
import * as I from '../js/idioms.js';
import * as PH from '../js/phrases.js';
import * as G from '../js/irregular.js';
import * as E from '../js/everyday.js';
import * as DP from '../js/depth.js';
import { recallStep } from '../js/recall.js';
import { dayOf } from '../js/srs.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();

const plain = (s) => String(s).replace(/___/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const bank = BANK.flatMap(({ kind, items }) => Object.entries(items).map(([key, step]) => ({ id: `b:${kind}:${key}`, step })));
const lessons = LESSONS.flatMap((l) => l.steps.map((step, n) => ({ id: `x:${l.id}:${n}`, step })).filter((x) => isExercise(x.step)));
const idioms = I.decks().flatMap((d) => d.ids);
const phrases = PH.decks().flatMap((d) => d.ids);
const everyday = E.SCENARIOS.flatMap((s) => [...s.vocab, ...s.functional].map((x) => x.key));
const words = LISTS.flatMap((l) => l.items).map((x) => wid(x.id ?? x.w)).filter((_, i) => i % 6 === 0);
const depth = Object.fromEntries(['colloc', 'family', 'pair', 'register'].map((k) => [k, DP.decks(k).flatMap((d) => d.ids)]));
const MINE = [
  { id: 'u:a1', en: 'touch base', ru: 'коротко связаться', ex: 'Let us touch base on Monday about the budget.', wrong: 'touch the base', created: 1 },
  { id: 'u:a2', en: 'keep me posted', ru: 'держите меня в курсе', ex: '', wrong: '', created: 2 },
  { id: 'u:a3', en: 'We need to push the release back by one week because testing is late.', ru: 'Выпуск переносим на неделю.', ex: '', wrong: '', created: 3 },
];

// что вписать, чтобы получить «почти» (повторный ввод): по тексту задания
const nearBy = new Map(), answerBy = new Map(), modelBy = new Map();
const keyOf = (step) => plain(step.goal === 'translate' ? step.ru : step.text ?? '');
const note = (step) => {
  if (step.near?.length) nearBy.set(keyOf(step), step.near.at(-1).answers[0]);
  if (step.answers) answerBy.set(keyOf(step), step.answers[0]);
  if (step.models) modelBy.set(keyOf(step), step.models[0]);
};
for (const x of [...bank, ...lessons]) note(x.step);
for (const it of [...idioms.map((id) => I.getIdiom(id)), ...phrases.map((id) => PH.getPhrase(id)), ...MINE].filter(Boolean)) { note(recallStep(it)); note(recallStep(it, { withExample: false })); }

const pairs = new Map(); // «слово → карточка» из открытых после ответа
let failed = 0;
const bad = (m) => { failed++; console.log(`✗ ${m}`); };

async function walk(label, ids, box) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  // сохраняем на странице без приложения: иначе оно само запишет своё состояние поверх
  await p.goto(URL0 + 'manifest.webmanifest');
  await p.evaluate(({ ids, box, mine, t }) => {
    localStorage.setItem('english-tutor-onboarded', '1');
    localStorage.setItem('english-tutor-my', JSON.stringify(mine.map((c) => ({ ...c, intro: t - 9 }))));
    localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: Object.fromEntries(ids.map((id) => [id, { box, due: t, seen: 2, lapses: 0, last: t - 1 }])), newDay: 0, newCount: 0 }));
  }, { ids, box, mine: MINE, t: dayOf(new Date()) });
  await p.goto(URL0 + '#/course');
  const n = { steps: 0, typed: 0, gap: 0, hints: 0, near: 0, pending: 0, after: 0, opened: 0, leaks: 0 };
  const noTap = async (when, q) => {
    const c = await p.evaluate(() => [...document.querySelectorAll('#r-step .tw')].map((e) => e.textContent));
    if (c.length) { n.leaks += c.length; bad(`${label}: ${when} помечено ${c} — ${q}`); }
  };
  for (;;) {
    await p.evaluate(() => { location.hash = '#/practice'; });
    await p.evaluate(() => { location.hash = '#/review'; });
    await p.waitForSelector('#r-step > div > *, #review-empty');
    if (await p.$('#review-empty')) break;
    await p.evaluate(() => import('./js/tap-words.js')); // перевод точно загружен: ноль не от того, что он не успел
    for (;;) {
      await p.waitForSelector('#r-step > div > *, #review-done');
      if (await p.$('#review-done')) break;
      const q = await p.evaluate(() => {
        const s = document.querySelector('#r-step');
        const text = s.querySelector('.typed-step .tf-text, .typed-step .tf-ru:only-of-type') ?? s.querySelector('.typed-step .tf-ru');
        const copy = text?.cloneNode(true); copy?.querySelectorAll('input, .gap').forEach((e) => e.remove());
        return { key: copy?.textContent ?? '', all: s.innerText.replace(/\s+/g, ' ').slice(0, 90), typed: !!s.querySelector('#typed, #upgrade-text') };
      });
      n.steps++;
      await noTap('до ответа', q.all);
      const key = plain(q.key);
      if (await p.$('#r-step #btn-hint')) { await p.click('#r-step #btn-hint'); n.hints++; await noTap('после подсказки', q.all); }
      if (await p.$('#r-step #upgrade-text')) {
        await p.fill('#upgrade-text', modelBy.get(key) ?? 'zzz'); await p.click('#r-step #btn-check');
        if (await p.$('#r-step #btn-match')) { n.pending++; await noTap('до самопроверки', q.all); await p.click('#r-step #btn-match'); }
      } else if (q.typed) {
        n.typed++;
        if (await p.$('#r-step .cloze-line')) n.gap++;
        if (nearBy.has(key)) {
          await p.fill('#typed', nearBy.get(key)); await p.click('#r-step #btn-check');
          if (!(await p.$('#r-step #feedback'))) { n.near++; await noTap('после «почти»', q.all); }
        }
        if (!(await p.$('#r-step #feedback'))) { await p.fill('#typed', 'zzz'); await p.click('#r-step #btn-check'); }
      } else if (await p.$('#r-step .opt')) await p.click('#r-step .opt >> nth=0');
      else if (await p.$('#r-step form input')) { // три формы глагола
        for (const x of await p.$$('#r-step form input')) await x.fill('zzz');
        await p.click('#r-step #btn-check');
      } else if (await p.$('#r-step #bank')) {
        while (await p.$('#r-step #bank button.tok')) await p.click('#r-step #bank button.tok >> nth=0');
        await p.click('#r-step #btn-check');
      } else if (await p.$('#r-step #arrange')) {
        while (await p.$('#r-step .arr-item:not(.picked)')) await p.click('#r-step .arr-item:not(.picked) >> nth=0');
        await p.click('#r-step #btn-check');
      } else throw new Error(`${label}: непонятное задание: ${q.all}`);
      await p.waitForSelector('#r-step #feedback');
      // пометки ставит MutationObserver — к следующему обращению к странице они уже стоят
      const tw = await p.evaluate(() => [...document.querySelectorAll('#r-step .tw')].map((e) => [e.textContent.toLowerCase(), e.dataset.card]));
      if (tw.length) {
        n.after++;
        for (const [w, id] of tw) pairs.set(`${w}\t${id}`, (pairs.get(`${w}\t${id}`) ?? 0) + 1);
        const first = p.locator('#r-step .tw >> nth=0');
        const id = await first.getAttribute('data-card');
        await first.click();
        await p.waitForFunction(() => document.querySelector('#card')?.open);
        if ((await p.getAttribute('#card', 'data-id')) !== id) bad(`${label}: открылась не та карточка: ${tw[0]}`); else n.opened++;
        await p.keyboard.press('Escape');
        await p.waitForFunction(() => !document.querySelector('#card').open);
      }
      await p.click('#r-step #btn-next');
    }
  }
  // все карточки получили ответ сегодня
  const left = await p.evaluate(async (ids) => {
    const t = (await import('./js/srs-store.js')).today();
    const { cards } = JSON.parse(localStorage.getItem('english-tutor-srs'));
    return ids.filter((id) => cards[id]?.last !== t);
  }, ids);
  if (left.length) bad(`${label}: не отвечены ${left.length} из ${ids.length}: ${left.slice(0, 5)}`);
  if (errors.length) bad(`${label}: ошибки страницы ${errors.join(' | ')}`);
  console.log(`${label}: карточек ${ids.length}, показов ${n.steps} (ввод ${n.typed}, из них с пропуском ${n.gap}; с подсказкой ${n.hints}; «почти» ${n.near}; самопроверок ${n.pending}); ` +
    `помечено до ответа ${n.leaks}; после ответа карточка открыта и совпала на ${n.opened} из ${n.after}`);
  await ctx.close();
}

const mine = MINE.map((c) => c.id);
const RUNS = [
  ['уроки', lessons.map((x) => x.id), 1], ['банк', bank.map((x) => x.id), 1],
  ['фразы, выбор', phrases, 1], ['фразы, ввод', phrases, 3],
  ['идиомы, выбор', idioms, 1], ['идиомы, ввод', idioms, 3],
  ['повседневные, выбор', everyday, 1], ['повседневные, ввод', everyday, 3],
  ['свои фразы', mine, 1], ['свои фразы, с коробки 3', mine, 3],
  ['слова (каждое шестое), коробка 1', words, 1], ['слова, коробка 2', words, 2], ['слова, ввод', words, 3],
  ['неправильные глаголы', G.decks().flatMap((d) => d.ids), 2],
  ...Object.entries(depth).flatMap(([k, ids]) => [[`глубина ${k}, коробка 1`, ids, 1], [`глубина ${k}, коробка 3`, ids, 3]]),
];
const only = process.env.ONLY?.split(',');
const queue = RUNS.filter(([label]) => !only || only.some((o) => label.startsWith(o)));
await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const r = queue.shift(); await walk(...r).catch((e) => bad(`${r[0]}: ${e.message.split('\n').slice(0, 4).join(' ')}`)); } }));
if (process.argv[2]) await writeFile(process.argv[2], [...pairs].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k}\t${c}`).join('\n'));
console.log(failed ? `Найдено: ${failed}` : 'Всё в порядке');
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
