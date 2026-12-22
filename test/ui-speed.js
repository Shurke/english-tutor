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
  return 0;
}
