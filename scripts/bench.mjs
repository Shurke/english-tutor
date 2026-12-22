// Замеры скорости (миллисекунды зависят от машины, поэтому не в тестах): node scripts/bench.mjs [папка приложения] [cpu=4]
// Сам поднимает сервер. Нужен Playwright, как для test/ui.js.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)));
const CPU = Number(process.argv[3] ?? 4);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  try {
    const body = await readFile(join(ROOT, p));
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const med = (a) => Math.round(a.sort((x, y) => x - y)[a.length >> 1]);

// ученик с историей: 1500 слов, из них к повторению часть, три месяца занятий
const words = [...(await readFile(join(ROOT, 'js/data/verbs.js'), 'utf8') + await readFile(join(ROOT, 'js/data/nouns.js'), 'utf8')
  + await readFile(join(ROOT, 'js/data/adjectives.js'), 'utf8')).matchAll(/\bw: ?['"]([a-z][a-z -]*)['"]/g)].map((m) => m[1]);
const day = Math.floor(Date.now() / 864e5);
const cards = Object.fromEntries(words.slice(0, 1500).map((w, i) => [`w:${w}`, { box: 1 + (i % 6), due: day + (i % 30) - 3, seen: 3 + (i % 6), lapses: i % 5 ? 0 : 2, last: day - 1 - (i % 5) }]));
const days = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [day - i - 1, { c: 6 + ((i * 7) % 24), l: 1 }]));
const STUDENT = { 'english-tutor-onboarded': '1', 'english-tutor-srs': JSON.stringify({ cards, newDay: 0, newCount: 0 }), 'english-tutor-activity': JSON.stringify({ goal: 20, celebrated: 0, days }) };
const NEW = { 'english-tutor-onboarded': '1' };

async function context(data, { sw = false } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: sw ? 'allow' : 'block' });
  await c.addInitScript((d) => {
    if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }
    window.__cls = 0; window.__long = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true });
    const t = () => { if (document.querySelector('#today a.btn')) window.__ready = performance.now(); else requestAnimationFrame(t); };
    requestAnimationFrame(t);
  }, data);
  return c;
}
async function throttle(page, net) {
  const s = await page.context().newCDPSession(page);
  await s.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  if (net) {
    await s.send('Network.enable');
    await s.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 1250000, uploadThroughput: 250000 });
  }
}

async function boot(label, data, { sw, net, newDay } = {}) {
  const ready = [], cls = [], reqs = [];
  for (let k = 0; k < 5; k++) {
    const c = await context(data, { sw });
    const p = await c.newPage();
    if (sw) { await p.goto(URL0); await p.waitForSelector('#home[data-ready]'); await p.waitForTimeout(3000); }
    if (newDay) await p.evaluate(() => localStorage.removeItem('et-home-cache'));
    await throttle(p, net);
    await p.goto(URL0);
    await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const r = await p.evaluate(() => [window.__ready, window.__cls, performance.getEntriesByType('resource').filter((e) => e.startTime < window.__ready).length]);
    ready.push(r[0]); cls.push(r[1]); reqs.push(r[2]);
    await c.close();
  }
  console.log(`${label.padEnd(52)} готово ${String(med(ready)).padStart(5)} мс   сдвиг ${Math.max(...cls).toFixed(3)}   запросов до готовности ${med(reqs)}`);
}

console.log(`cpu ×${CPU}, ${ROOT}`);
await boot('первый визит, 4G (60 мс, 10 Мбит)', NEW, { net: true });
await boot('установленное приложение, новичок', NEW, { sw: true });
await boot('установленное, 1500 карточек, тот же день', STUDENT, { sw: true });
await boot('установленное, 1500 карточек, новый день', STUDENT, { sw: true, newDay: true });

// переходы, мелькания, долгие задачи и пропуски кадров на длинных экранах
const c = await context(STUDENT);
const p = await c.newPage();
await p.goto(URL0);
await p.waitForSelector('#home[data-ready]');
await p.waitForTimeout(3000);
await throttle(p);
console.log('\nэкран        первый раз  снова  пустых кадров  долгие задачи, мс  сдвиг   пропущено кадров при прокрутке');
for (const h of ['#/', '#/course', '#/practice', '#/progress', '#/progress/sections', '#/w', '#/w/verbs-1', '#/m/order', '#/l/basics', '#/today', '#/review', '#/i', '#/story', '#/s/1', '#/reading', '#/settings']) {
  const times = [];
  let empty = 0, long = [], cls = 0;
  for (let pass = 0; pass < 2; pass++) {
    await p.evaluate((to) => { location.hash = to; }, h === '#/' ? '#/practice' : '#/');
    await p.waitForTimeout(700);
    const r = await p.evaluate((to) => new Promise((done) => {
      window.__long = []; window.__cls = 0;
      let blank = 0, ready = 0;
      const t0 = performance.now();
      location.hash = to;
      const tick = () => {
        const all = [...document.querySelectorAll('.screen:not([hidden])')];
        if (!all.length || all.some((s) => !s.textContent.trim() || s.textContent.includes('Загрузка…'))) blank++;
        if (!ready && !document.querySelector('#main[aria-busy]')) ready = performance.now() - t0;
        if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
        else done({ ms: ready, blank, long: window.__long, cls: window.__cls });
      };
      requestAnimationFrame(tick);
    }), h);
    times.push(r.ms);
    empty += r.blank; long = long.concat(r.long); cls = Math.max(cls, r.cls);
  }
  const scroll = await p.evaluate(() => new Promise((done) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (max < 200) return done('—');
    let y = 0, last = performance.now(), dropped = 0, frames = 0;
    const tick = (t) => {
      if (t - last > 25) dropped++;
      last = t; frames++; y += 60; scrollTo(0, y);
      if (y < max && frames < 180) requestAnimationFrame(tick); else done(`${dropped} из ${frames}`);
    };
    requestAnimationFrame(tick);
  }));
  console.log(`${h.padEnd(20)} ${String(Math.round(times[0])).padStart(4)} ${String(Math.round(times[1])).padStart(6)} ${String(empty).padStart(10)}      ${(long.join(' ') || '—').padEnd(18)} ${cls.toFixed(3)}   ${scroll}`);
}
await browser.close();
server.close();
