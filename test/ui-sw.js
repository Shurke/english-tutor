// Сервис-воркер на настоящих страницах: переход с прежнего воркера (v87, отдавал из кэша и перепроверял по сети),
// потом обычное обновление. Свой сервер: ему можно «выложить» другую версию сайта.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const PROGRESS = JSON.stringify({ version: 1, lessons: { basics: { stars: 3, at: 1 } } });

export default async function ({ browser, phone, check }) {
  console.log('Обновление и офлайн (test/ui-sw.js)');
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  // воркер v87 как он есть на сайте: ответ из кэша, а следом фоновая перепроверка
  const legacy = `${sw.slice(0, sw.indexOf('self.addEventListener(\'activate\''))}
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => e.respondWith(caches.open(VERSION).then(async (c) => {
  const hit = await c.match(e.request, { ignoreSearch: true });
  const net = fetch(e.request).then((r) => { c.put(e.request, r.clone()); return r; }).catch(() => hit);
  if (hit) { e.waitUntil(net); return hit; }
  return net;
})));`;
  let build = 87, hits = [];
  let down = false; // «нет сети»: сервер рвёт соединение (офлайн браузера не всегда действует на запросы воркера)
  // с какой сборки progress-ui просит у dom.js новый экспорт (как новый typed-ui.js у старого check.js) и с какой он есть
  let asks = Infinity, gives = Infinity;
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = path.endsWith('/') ? `${path}index.html` : path;
    hits.push(file);
    if (down) { req.socket.destroy(); return; }
    try {
      let body = await readFile(join(ROOT, file));
      if (file === '/sw.js') body = (build === 87 ? legacy : sw).replace(/const VERSION = '[^']+'/, `const VERSION = 'english-tutor-v${build}'`);
      else if (extname(file) === '.js') {
        if (file === '/js/progress-ui.js' && build >= asks) body = `import { fresh as _fresh } from './dom.js';\n${body}`;
        if (file === '/js/dom.js' && build >= gives) body = `${body}\nexport const fresh = 1;`;
        body = `${body}\n// сборка ${build}\n`;
      }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;

  const ctx = await browser.newContext({ ...phone, serviceWorkers: 'allow' });
  await ctx.addInitScript((progress) => {
    if (localStorage.getItem('english-tutor-onboarded')) return;
    localStorage.setItem('english-tutor-onboarded', '1');
    localStorage.setItem('english-tutor-progress', progress);
  }, PROGRESS);
  const errors = [];
  const openPage = async () => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url);
    await p.waitForSelector('#home[data-ready]');
    return p;
  };
  // версия n стоит и работает: её кэш на месте, новых воркеров в очереди нет, страница под управлением
  const cached = (p, n) => p.waitForFunction(async (v) => {
    const r = await navigator.serviceWorker.getRegistration();
    return !!r && !r.installing && !r.waiting && r.active?.state === 'activated' && !!navigator.serviceWorker.controller && (await caches.has(v));
  }, `english-tutor-v${n}`);
  const buildOf = (p, file) => p.evaluate(async (f) => Number(/сборка (\d+)\s*$/.exec(await (await fetch(f)).text())?.[1]), file);
  // Прежний воркер перезаписывает свой кэш свежим на каждый запрос: «выкладываем» новую версию, когда страница
  // догрузила всё своё (экраны в простое), иначе в старом кэше окажется новый файл — он уже в памяти страницы.
  const quiet = async (p) => { for (let n = -1; n !== hits.length;) { n = hits.length; await p.waitForTimeout(1500); } };
  const update = (p) => p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  const progress = (p) => p.evaluate(() => localStorage.getItem('english-tutor-progress'));

  const old = await openPage();
  // Переход с v87 идёт на странице самого первого визита: она открылась без воркера, он забрал её потом
  // (плашка обязана появиться и там); следующее обновление — на странице, открытой уже под воркером.
  await cached(old, 87);
  for (const [from, to] of [[87, 88], [88, 89]]) {
    const page = from === 87 ? old : await openPage();
    await quiet(page);
    build = to;
    await update(page);
    await cached(page, to);
    await page.locator('#update-banner').waitFor({ timeout: 5000 }).catch(() => {});
    const name = from === 87 ? 'переход с v87' : 'следующее обновление';
    check((await page.locator('#update-banner').count()) === 1, `${name}: открытой странице предлагают обновиться`);
    check((await buildOf(page, 'js/story-ui.js')) === from, `${name}: открытая страница до перезагрузки получает модули своей версии`);
    await page.reload();
    await page.waitForSelector('#home[data-ready]');
    check((await buildOf(page, 'js/story-ui.js')) === to && (await buildOf(page, 'js/app.js')) === to, `${name}: после перезагрузки — новая версия`);
    check((await progress(page)) === PROGRESS, `${name}: прогресс цел`);
    if (from === 88) {
      hits = [];
      await page.reload();
      await page.waitForSelector('#home[data-ready]');
      await page.waitForTimeout(1500);
      const extra = hits.filter((f) => f !== '/sw.js');
      check(!extra.length, `повторное открытие не ходит по сети, кроме самого sw.js ${extra.slice(0, 5).join(' ')}`);
      await ctx.setOffline(true);
      await page.reload();
      await page.waitForSelector('#home[data-ready]');
      await page.evaluate(() => { location.hash = '#/l/basics'; });
      await page.waitForSelector('#step > *');
      await page.evaluate(() => { location.hash = '#/story'; });
      await page.waitForSelector('#wscreen:not([hidden]) h1, #wscreen:not([hidden]) h2');
      check((await progress(page)) === PROGRESS, 'без сети открываются главный экран, урок и сериал');
      await ctx.setOffline(false);
    }
    await page.close();
  }
  const last = await openPage();
  const names = await last.evaluate(() => caches.keys());
  check(names.includes('english-tutor-v89') && !names.includes('english-tutor-v87'), `кэш версии, которую никто не держит, удалён (${names.join(', ')})`);
  check(!errors.length, `ошибок на страницах нет ${errors.join(' | ')}`);
  await ctx.close();

  // ---------- модуль экрана не загрузился ----------
  // Страница без прогрева: экран «Прогресс» грузится только по переходу. Считаем перезагрузки.
  const fresh = async (version) => {
    build = version;
    const c = await browser.newContext({ ...phone, serviceWorkers: 'allow' });
    await c.addInitScript((value) => {
      window.requestIdleCallback = () => 0;
      if (localStorage.getItem('english-tutor-onboarded')) return;
      localStorage.setItem('english-tutor-onboarded', '1');
      localStorage.setItem('english-tutor-progress', value);
    }, PROGRESS);
    const p = await c.newPage();
    await p.goto(url);
    await p.waitForSelector('#home[data-ready]');
    await cached(p, version);
    await p.reload();
    await p.waitForSelector('#home[data-ready]');
    const count = { reloads: 0 };
    p.on('load', () => { count.reloads++; });
    return { c, p, count };
  };
  const openProgress = async (p) => {
    await p.evaluate(() => { location.hash = '#/progress'; });
    await p.waitForTimeout(3000);
    return (await p.innerText('#wscreen')).replace(/\s+/g, ' ');
  };

  // обновление при открытой странице, а в списке закреплённых её нет
  const stale = async (from, to) => {
    const t = await fresh(from);
    build = to;
    await update(t.p);
    await cached(t.p, to);
    // Старая страница получает файлы новой версии. На iPhone так было, когда её не оказалось в списке закреплённых;
    // здесь то же даёт удалённый старый кэш (список воркер держит и в памяти).
    await t.p.evaluate(async (v) => { await caches.delete(`english-tutor-v${v}`); }, from);
    check((await buildOf(t.p, 'js/dom.js')) === to, 'старой странице отдаются файлы новой версии');
    return t;
  };

  asks = gives = 202;
  let t = await stale(201, 202);
  let text = await openProgress(t.p);
  check(!text.includes('Не удалось') && (await t.p.locator('#wscreen h1').count()) === 1 && (await buildOf(t.p, 'js/dom.js')) === 202,
    `старая страница после обновления: «Прогресс» открылся без сообщения об ошибке (${text.slice(0, 60)})`);
  check(t.count.reloads === 1 && (await progress(t.p)) === PROGRESS, `перезагрузка ровно одна, прогресс цел (перезагрузок: ${t.count.reloads})`);
  await t.c.close();

  asks = 204; gives = Infinity; // сломано и в новой версии
  t = await stale(203, 204);
  text = await openProgress(t.p);
  await t.p.waitForTimeout(2000);
  check(t.count.reloads === 1 && text.includes('Не удалось открыть экран.') && !text.includes('связь') && (await t.p.locator('#btn-reload').count()) === 1,
    `модуль сломан и в новой версии: одна перезагрузка, потом сообщение с кнопкой, цикла нет (перезагрузок: ${t.count.reloads})`);
  check((await progress(t.p)) === PROGRESS, 'прогресс цел');
  await t.c.close();

  asks = gives = Infinity; // без сети и без этого файла в кэше
  t = await fresh(205);
  await t.p.evaluate(async () => { await (await caches.open('english-tutor-v205')).delete('js/progress-ui.js'); });
  down = true;
  await t.c.setOffline(true);
  text = await openProgress(t.p);
  check(t.count.reloads <= 1 && text.includes('Проверьте связь') && (await t.p.locator('#btn-reload').count()) === 1 && (await progress(t.p)) === PROGRESS,
    `без сети и без файла в кэше: сообщение про связь, не больше одной перезагрузки (перезагрузок: ${t.count.reloads})`);
  down = false;
  await t.c.close();

  server.close();
  return 0;
}
