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
    check(!(await p.evaluate(() => document.documentElement.dataset.nav)), 'прежний экран не проигрывает переход, пока новый грузится');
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

  { // а появившийся новый — проигрывает
    const p = await newPage(view);
    await p.goto(URL0 + '#/course');
    await p.evaluate(() => { location.hash = '#/story'; });
    check((await (await p.waitForFunction(() => !document.querySelector('#wscreen').hidden && document.documentElement.dataset.nav)).jsonValue()) === 'fwd', 'новый экран приходит с переходом «вглубь»');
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
  const shifts = (p) => p.addInitScript(() => {
    window.__cls = 0;
    // момент появления кнопки: считаем то, что запрошено до него
    const seen = () => { if (document.querySelector('#today-go')) window.__ready = performance.now(); else requestAnimationFrame(seen); };
    requestAnimationFrame(seen);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  for (const [w, h] of [[390, 844], [375, 667]]) { // первое открытие: кнопка сразу, без больших данных, ничего не прыгает
    const p = await newPage({ ...phone, viewport: { width: w, height: h } });
    await shifts(p);
    let release;
    const gate = new Promise((r) => { release = r; });
    await p.route('**/js/home-data.js', async (route) => { await gate; await route.continue(); });
    const reqs = [];
    p.on('request', (r) => reqs.push(r.url()));
    await p.goto('about:blank');
    await p.evaluate((u) => { location.href = u; }, URL0); // без обёртки goto, которая ждёт расчёта
    await p.waitForSelector('#today-go');
    const n = await p.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.startTime < window.__ready).length);
    check(n <= 65, `${w}px: до кнопки «Начать занятие» не больше 65 запросов (${n})`);
    check(!reqs.some((u) => /data\/(verbs|nouns|adjectives|idioms|everyday|depth)|answer-check/.test(u)), `${w}px: большие данные до кнопки не запрошены`);
    const top = () => p.evaluate(() => Math.round(document.querySelector('#today-go').getBoundingClientRect().top));
    const before = await top();
    // блок стоит целиком: ни предложения, ни пустого места под него — кнопка сразу под датой
    const gap = () => p.evaluate(() => Math.round(document.querySelector('#today-go').getBoundingClientRect().top - document.querySelector('#today-date').getBoundingClientRect().bottom));
    check((await gap()) < 60, `${w}px: над кнопкой нет пустоты (${await gap()}px)`);
    release();
    await p.waitForSelector('#home[data-ready]');
    check((await p.locator('#today-box .preview').count()) === 0 && (await top()) === before, `${w}px: расчёт пришёл, блок не изменился`);
    await p.click('#tabs [data-tab="course"]');
    await p.click('#tabs [data-tab="home"]');
    await p.waitForSelector('#home[data-ready]');
    check((await top()) === before, `${w}px: и после возврата на «Сегодня» кнопка там же`);
    check((await p.evaluate(() => window.__cls)) < 0.001, `${w}px: «Сегодня» без сдвига вёрстки (${await p.evaluate(() => window.__cls.toFixed(3))})`);
    // второй запуск в тот же день: экран из памяти, целиком и тоже без сдвига
    await p.reload();
    await p.waitForTimeout(300);
    check((await p.locator('#today-go').count()) === 1 && (await p.evaluate(() => window.__cls)) < 0.001, `${w}px: после перезапуска «Сегодня» сразу целиком`);
    for (const [hash, sel] of [['#/course', '#course[data-ready]'], ['#/progress', '#wscreen h1, #wscreen h2'], ['#/l/basics', '#step > *']]) {
      await p.goto(URL0 + hash);
      await p.waitForSelector(sel);
      await p.waitForTimeout(400);
      const cls = await p.evaluate(() => window.__cls);
      check(cls < 0.001, `${w}px: ${hash} без сдвига вёрстки (${cls.toFixed(3)})`);
    }
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }
  { // ученик с занятиями в новый день: запомненного экрана нет, и всё равно ничего не прыгает
    const p = await newPage(view);
    await shifts(p);
    await p.addInitScript(() => {
      try { localStorage.setItem('english-tutor-activity', '{"goal":20,"days":{}}'); localStorage.removeItem('et-home-cache'); } catch { /* нет хранилища */ }
    });
    await p.route('**/js/home-data.js', async (route) => { await new Promise((r) => setTimeout(r, 300)); await route.continue(); });
    await p.goto(URL0);
    await p.waitForTimeout(300);
    const cls = await p.evaluate(() => window.__cls);
    check(cls < 0.001 && (await p.evaluate(() => getComputedStyle(document.querySelector('#goal-slot')).opacity)) === '1', `без запомненного экрана «Сегодня» тоже без сдвига (${cls.toFixed(3)})`);
    await p.context().close();
  }
  // Голоса нет или список ещё не пришёл (Linux в CI, iPhone сразу после запуска): getVoices пуст, voiceschanged не приходит.
  // Экраны со звуком всё равно рисуются сразу, а сообщение появляется позже, ничего не сдвигая.
  const NO_VOICES = `
    window.__voices = [];
    const listeners = [];
    window.__addVoice = () => { window.__voices = [{ name: 'Alex', lang: 'en-US', localService: true }]; listeners.forEach((f) => f()); };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => window.__voices, cancel() {}, speak() {},
      addEventListener(type, f) { if (type === 'voiceschanged') listeners.push(f); }, removeEventListener() {} } });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };`;
  {
    const p = await newPage(view);
    await p.addInitScript(NO_VOICES);
    await shifts(p);
    await p.goto(URL0);
    const cls = () => p.evaluate(() => window.__cls);
    const frames = (hash) => p.evaluate((h) => new Promise((done) => {
      let n = 0; const t0 = performance.now();
      location.hash = h;
      const tick = () => {
        const all = [...document.querySelectorAll('.screen:not([hidden])')];
        if (!all.length || all.some((s) => !s.textContent.trim())) n++;
        performance.now() - t0 < 500 ? requestAnimationFrame(tick) : done(n);
      };
      requestAnimationFrame(tick);
    }), hash);
    for (const [hash, ready] of [['#/dictation', '#dict-start'], ['#/everyday/home/home-repair/dialog', '#dlg-play'], ['#/reading', '#wscreen h2'], ['#/s/1', '#st-body p']]) {
      await p.evaluate(() => { location.hash = '#/'; });
      await p.waitForTimeout(300);
      const n = await frames(hash);
      check(!n && (await p.locator(ready).count()) > 0, `без голосов ${hash}: экран сразу, пустых кадров ${n}`);
    }

    await p.goto(URL0 + '#/practice');
    await p.click('[data-tool="dictation"]');
    await p.waitForSelector('#dict-start');
    check((await p.locator('.dict-seg button').count()) === 2 && (await p.locator('#dict-novoice').count()) === 0, 'диктант: заголовок и выбор длины сразу, про голос пока молчим');
    const top = () => p.evaluate(() => [...document.querySelectorAll('#wscreen h2, .dict-seg, #dict-start')].map((e) => Math.round(e.getBoundingClientRect().top)).join());
    await p.waitForTimeout(400);
    const before = await top(), was = await cls();
    await p.waitForSelector('#dict-novoice');
    check((await p.locator('#dict-start').isDisabled()) && (await top()) === before && (await cls()) - was < 0.001, 'диктант: сообщение об отсутствии голоса пришло без сдвига, «Начать» выключена');
    await p.evaluate(() => window.__addVoice());
    await p.waitForSelector('#dict-novoice', { state: 'detached' });
    check(!(await p.locator('#dict-start').isDisabled()), 'диктант: голос пришёл поздно — «Начать» снова доступна');

    // новая загрузка: голос из прошлой проверки уже запомнен страницей
    await p.evaluate(() => { location.hash = '#/everyday/home/home-repair/dialog'; });
    await p.reload();
    await p.waitForSelector('#dlg-play');
    const audioTop = () => p.evaluate(() => Math.round(document.querySelector('.dlg-audio').getBoundingClientRect().top));
    await p.waitForTimeout(400);
    const at = await audioTop(), then = await cls();
    await p.waitForSelector('#dlg-novoice');
    check((await p.locator('#dlg-play').isDisabled()) && (await p.locator('#dlg-text li').count()) > 3 && (await audioTop()) === at && (await cls()) - then < 0.001, 'диалог: без голоса под кнопками появляется текст, ничего не сдвигая');
    await p.evaluate(() => window.__addVoice());
    await p.waitForSelector('#dlg-novoice', { state: 'detached' });
    check(!(await p.locator('#dlg-play').isDisabled()) && (await p.locator('#dlg-text').count()) === 0, 'диалог: голос пришёл поздно — снова на слух');
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }
  return 0;
}
