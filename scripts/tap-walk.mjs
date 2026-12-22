// Перевод по нажатию не подсказывает: проходит в самом приложении (#/review) все задания банка и все сочетания слов,
// считает помеченные слова до ответа (должно быть 0), после ответа открывает карточку.
//   node scripts/tap-walk.mjs [файл для списка «слово → карточка»]      Нужен Playwright, как для test/ui.js.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANK } from '../js/practice.js';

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
const NEW = ['word-form', 'collocation', 'idioms']; // банк из v104
const bank = BANK.filter((b) => NEW.includes(b.kind)).flatMap(({ kind, items }) => Object.entries(items).map(([key, step]) => ({ id: `b:${kind}:${key}`, kind, step })));
const DP = await import('../js/depth.js');
const depthIds = DP.decks('colloc').flatMap((d) => d.ids);

const pairs = new Map(); // «слово → карточка» из открытых после ответа
let failed = 0;
const bad = (m) => { failed++; console.log(`✗ ${m}`); };

async function walk(label, ids, box) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(URL0);
  await p.evaluate(async ({ ids, box }) => {
    const t = (await import('./js/srs-store.js')).today();
    localStorage.setItem('english-tutor-onboarded', '1');
    localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: Object.fromEntries(ids.map((id) => [id, { box, due: t, seen: 2, lapses: 0, last: t - 1 }])), newDay: 0, newCount: 0 }));
  }, { ids, box });
  await p.goto(URL0 + '#/course'); await p.reload();
  const n = { steps: 0, before: 0, near: 0, nearSteps: 0, after: 0, withAfter: 0, opened: 0, wrong: 0 };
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
        const text = s.querySelector('.typed-step .tf-ru, .typed-step .tf-text, .cloze');
        const copy = text?.cloneNode(true); copy?.querySelectorAll('input, .gap').forEach((e) => e.remove());
        return { key: copy?.textContent ?? '', tw: [...s.querySelectorAll('.tw')].map((e) => e.textContent), typed: !!s.querySelector('#typed') };
      });
      n.steps++;
      const item = bank.find((x) => plain(x.step.goal === 'translate' ? x.step.ru : x.step.text) === plain(q.key));
      if (q.tw.length) { n.before += q.tw.length; bad(`${label}: до ответа помечено ${q.tw} — ${q.key}`); }
      if (q.typed) {
        const near = item?.step.near?.[0]?.answers[0];
        if (near) {
          await p.fill('#typed', near); await p.click('#btn-check');
          if (!(await p.$('#r-step #feedback'))) { // «почти»: пояснение и повторный ввод
            n.nearSteps++;
            const c = await p.locator('#r-step .tw').count();
            if (c) { n.near += c; bad(`${label}: после «почти» помечено ${c} — ${q.key}`); }
          }
        }
        if (!(await p.$('#r-step #feedback'))) {
          await p.fill('#typed', item ? item.step.answers[0] : 'zzz'); await p.click('#btn-check');
        }
      } else if (await p.$('#r-step .opt')) await p.click('#r-step .opt >> nth=0');
      else throw new Error(`${label}: непонятное задание: ${await p.innerText('#r-step')}`);
      await p.waitForSelector('#r-step #feedback');
      if (await p.$('#r-step .verdict:not(.sr-only)') || await p.$('#r-step .feedback.wrong')) n.wrong++;
      const tw = await p.evaluate(() => [...document.querySelectorAll('#r-step .tw')].map((e) => [e.textContent.toLowerCase(), e.dataset.card]));
      n.after += tw.length;
      if (tw.length) {
        n.withAfter++;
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
  // все карточки получили ответ сегодня (у части сочетаний предложение общее, по тексту их не различить)
  const left = await p.evaluate(async (ids) => {
    const t = (await import('./js/srs-store.js')).today();
    const { cards } = JSON.parse(localStorage.getItem('english-tutor-srs'));
    return ids.filter((id) => cards[id]?.last !== t).length;
  }, ids);
  if (left) bad(`${label}: не отвечены ${left} из ${ids.length}`);
  if (errors.length) bad(`${label}: ошибки страницы ${errors.join(' | ')}`);
  console.log(`${label}: заданий ${ids.length}, показов ${n.steps}, без ответа ${left}; помечено до ответа ${n.before}; попыток «почти» ${n.nearSteps}, помечено после них ${n.near}; ` +
    `после ответа помечено ${n.after} (на ${n.withAfter} показах), карточек открыто и совпало ${n.opened}; неверных ответов скрипта ${n.wrong}`);
  await ctx.close();
}

await walk('банк v104', bank.map((x) => x.id), 1);
await walk('сочетания, выбор', depthIds, 1);
await walk('сочетания, ввод', depthIds, 3);
if (process.argv[2]) await writeFile(process.argv[2], [...pairs].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k}\t${c}`).join('\n'));
console.log(failed ? `Найдено: ${failed}` : 'Всё в порядке');
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
