// Скорость: только то, что не зависит от машины (миллисекунды — scripts/bench.mjs).
export default async function ({ newPage, URL0, phone, check }) {
  console.log('Скорость (test/ui-speed.js)');
  const view = { ...phone, viewport: { width: 390, height: 844 } };

  { // переходы: прежний экран остаётся, пока новый не готов
    const p = await newPage(view);
    let release;
    const gate = new Promise((r) => { release = r; });
    await p.route('**/js/story-ui.js', async (route) => { await gate; await route.continue(); });
    await p.goto(URL0 + '#/course');
    await p.evaluate(() => { location.hash = '#/story'; });
    await p.waitForTimeout(60);
    const at = () => p.evaluate(() => ({
      course: !document.querySelector('#course').hidden, tabs: !document.querySelector('#tabs').hidden,
      busy: !document.querySelector('#busy').hidden, text: document.querySelector('#wscreen').textContent,
    }));
    const early = await at();
    check(early.course && early.tabs && !early.busy && !early.text.includes('Загрузка'), 'пока экран грузится, виден прежний, без «Загрузка…»');
    await p.waitForTimeout(200);
    check((await at()).busy && (await at()).course, 'дольше 150 мс — тихая черта сверху, прежний экран на месте');
    // «назад», пока грузится: опоздавший экран не выскакивает поверх
    await p.evaluate(() => { location.hash = '#/practice'; });
    release();
    await p.waitForTimeout(400);
    const back = await p.evaluate(() => ({ practice: !document.querySelector('#practice').hidden, ws: !document.querySelector('#wscreen').hidden, busy: !document.querySelector('#busy').hidden }));
    check(back.practice && !back.ws && !back.busy, '«назад» во время загрузки: остаётся тот экран, куда вернулись');
    // двойное нажатие той же ссылки
    await p.evaluate(() => { location.hash = '#/story'; location.hash = '#/practice'; location.hash = '#/story'; });
    await p.waitForSelector('#wscreen:not([hidden]) h1, #wscreen:not([hidden]) h2');
    check(await p.evaluate(() => !document.querySelector('#main').hasAttribute('aria-busy') && document.querySelector('#tabs').hidden), 'после быстрых нажатий открыт последний выбранный экран');
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // ни на одном переходе не мелькает «Загрузка…»
    const p = await newPage(view);
    await p.goto(URL0);
    const flashed = [];
    for (const h of ['#/progress', '#/w', '#/story', '#/s/1', '#/today', '#/i', '#/reading', '#/irregular', '#/dictation']) {
      await p.evaluate(() => { location.hash = '#/'; });
      await p.waitForTimeout(100);
      const frames = await p.evaluate((h) => new Promise((done) => {
        let n = 0; const t0 = performance.now();
        const shown = () => [...document.querySelectorAll('.screen:not([hidden])')];
        location.hash = h;
        const tick = () => {
          const all = shown();
          if (!all.length || all.some((s) => !s.textContent.trim() || s.textContent.includes('Загрузка…'))) n++;
          performance.now() - t0 < 500 ? requestAnimationFrame(tick) : done(n);
        };
        requestAnimationFrame(tick);
      }), h);
      if (frames) flashed.push(`${h} ${frames}`);
    }
    check(!flashed.length, `переходы без кадров с пустым экраном или «Загрузка…» ${flashed.join(', ')}`);
    await p.context().close();
  }
  { // заранее: по касанию ссылки и в простое
    const asked = (p) => { const seen = []; p.on('request', (r) => seen.push(new URL(r.url()).pathname.replace(/^\/js\//, ''))); return seen; };
    const p = await newPage(view);
    await p.addInitScript(() => { window.requestIdleCallback = () => 0; });
    const seen = asked(p);
    await p.goto(URL0 + '#/practice');
    await p.waitForTimeout(300);
    check(!seen.includes('dictation-ui.js'), 'без простоя чужие экраны не грузятся');
    await p.dispatchEvent('a[href="#/dictation"]', 'pointerdown');
    await p.waitForTimeout(300);
    check(seen.includes('dictation-ui.js') && (await p.evaluate(() => location.hash)) === '#/practice', 'касание ссылки начинает грузить её экран ещё до перехода');
    await p.context().close();

    // Safari: requestIdleCallback нет — остальные экраны всё равно догружаются
    const q = await newPage(view);
    await q.addInitScript(() => { delete window.requestIdleCallback; window.requestIdleCallback = undefined; });
    const got = asked(q);
    await q.goto(URL0);
    const all = ['story-ui.js', 'words-ui.js', 'progress-ui.js', 'coach-ui.js', 'dictation-ui.js', 'topics-ui.js'];
    for (let i = 0; i < 80 && !all.every((f) => got.includes(f)); i++) await q.waitForTimeout(100);
    check(all.every((f) => got.includes(f)), `в простое догружаются остальные экраны ${all.filter((f) => !got.includes(f)).join(' ')}`);
    await q.context().close();
  }
  return 0;
}
