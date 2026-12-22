// Перенос плиток в «Составьте предложение» (js/drag.js): мышь и касания, прокрутка, отмена, одинаковые слова.
// Подключается из test/ui.js. Касания — через протокол Chromium: они, как настоящие, прокручивают страницу.
export default async function ({ newPage, URL0, phone, check }) {
  console.log('Перенос плиток (test/ui-drag.js)');
  const WORDS = 'the report we sent to the client yesterday was better than the old one'.split(' ');
  const step = (words) => ({ goal: 'order', ru: 'Проверка переноса.', words, answers: [`${words.join(' ').replace(/^./, (c) => c.toUpperCase())}.`], end: '.', explain: 'Пояснение.' });

  /** Страница с одним упражнением order из своих слов; tall — чтобы было что прокручивать. */
  async function open(words, opts = {}, tall = false) {
    const p = await newPage({ ...phone, viewport: { width: 390, height: 844 }, ...opts });
    await p.goto(URL0 + '#/l/questions');
    await p.waitForSelector('#lesson:not([hidden]) #step > *');
    await p.evaluate(async ({ s, tall }) => {
      const { renderStepExercise } = await import('./js/step-ui.js');
      const host = document.querySelector('#step');
      host.replaceChildren();
      renderStepExercise(host, s, { onAnswer: (ok, info) => { window.__answer = { ok, given: info.given }; }, onNext: () => {} });
      await import('./js/drag.js');
      if (tall) document.querySelector('#main').style.paddingBottom = '900px';
      window.scrollTo(0, 0);
    }, { s: step(words), tall });
    await p.waitForTimeout(250); // появление шага
    return p;
  }
  const bankTok = (w) => `#bank button.tok[data-w="${w}"]`;
  const ansTok = (w) => `#answer button.tok[data-w="${w}"]`;
  const tok = (w) => `.tok[data-w="${w}"]:not(.ghost)`;
  const order = (p) => p.evaluate(() => [...document.querySelectorAll('#answer .tok')].map((b) => +b.dataset.w));
  // плитка после нажатия или переноса ещё летит: мерить и нажимать можно только когда долетела
  const landed = (p, sel) => p.waitForFunction((s) => !document.querySelector(s)?.getAnimations().length, sel);
  const rect = async (p, sel) => (await landed(p, sel), p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: r.right }; }, sel));
  /** Точка в поле ответа: перед словом w, после слова w или в пустом поле. */
  const before = async (p, w) => { const r = await rect(p, ansTok(w)); return { x: r.x + 4, y: r.cy }; };
  const after = async (p, w) => { const r = await rect(p, ansTok(w)); return { x: r.r + 30, y: r.cy }; };
  const emptySpot = async (p) => { const r = await rect(p, '#answer'); return { x: r.x + 30, y: r.y + 22 }; };
  const bankSpot = async (p) => { const r = await rect(p, '#bank'); return { x: r.cx, y: r.y + r.h - 10 }; };
  const clean = (p) => p.evaluate(() => !document.querySelector('.lifted, .drag-gap, .drag-home, .dragging')
    && [...document.querySelectorAll('#answer .tok, #bank, #bank .tok, .end-mark')].every((e) => !e.style.transform && !e.style.transition));

  async function mouseDrag(p, sel, to, { release = true } = {}) {
    const a = await rect(p, sel);
    await p.mouse.move(a.cx, a.cy);
    await p.mouse.down();
    await p.mouse.move((a.cx + to.x) / 2, (a.cy + to.y) / 2, { steps: 4 });
    await p.mouse.move(to.x, to.y, { steps: 4 });
    if (release) await p.mouse.up();
  }
  async function finger(p) {
    const cdp = await p.context().newCDPSession(p);
    const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 1]) => ({ x, y, id })) });
    return {
      send,
      async drag(sel, to, { hold = 0, release = true } = {}) {
        const a = await rect(p, sel);
        await send('touchStart', [[a.cx, a.cy]]);
        if (hold) await p.waitForTimeout(hold);
        for (let i = 1; i <= 10; i++) {
          await send('touchMove', [[a.cx + (to.x - a.cx) * i / 10, a.cy + (to.y - a.cy) * i / 10]]);
          await p.waitForTimeout(16);
        }
        if (release) await send('touchEnd', []);
        await p.waitForTimeout(60);
      },
    };
  }

  { // мышь
    const p = await open(WORDS);
    await mouseDrag(p, bankTok(1), await emptySpot(p));
    check(`${await order(p)}` === '1', 'мышью: плитка из банка в пустое поле');
    check((await p.textContent(ansTok(1))) === 'Report' && (await p.locator('#bank .slot .ghost').count()) === 1, 'первое слово — с заглавной, в банке пустое место');
    await p.waitForTimeout(200);
    await mouseDrag(p, bankTok(0), await before(p, 1));
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '0,1' && (await p.textContent(ansTok(1))) === 'report', 'в начало предложения: порядок в DOM и заглавная переехали');
    await mouseDrag(p, bankTok(2), await after(p, 1));
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '0,1,2' && (await p.evaluate(() => document.querySelector('#answer').lastElementChild.className)) === 'end-mark', 'в конец предложения, точка остаётся последней');
    await mouseDrag(p, ansTok(2), await before(p, 0));
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '2,0,1', 'перестановка внутри предложения');
    await mouseDrag(p, ansTok(0), await bankSpot(p));
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '2,1' && (await p.locator(bankTok(0)).count()) === 1, 'перенос обратно в банк');

    // пока несут: соседи раздвинуты, DOM не меняется, плитка поднята
    await p.evaluate(() => {
      window.__dom = 0;
      new MutationObserver((l) => { window.__dom += l.filter((m) => m.type === 'childList').length; }).observe(document.querySelector('#step'), { childList: true, subtree: true });
    });
    const a = await rect(p, bankTok(3));
    await p.mouse.move(a.cx, a.cy);
    await p.mouse.down();
    await p.mouse.move(a.cx + 10, a.cy, { steps: 2 });
    const picked = await p.evaluate(() => window.__dom);
    const to = await before(p, 1);
    await p.mouse.move(to.x, to.y, { steps: 5 });
    await p.waitForTimeout(160);
    const carried = await rect(p, bankTok(3));
    check(Math.abs(carried.cx - to.x) < 1 && Math.abs(carried.cy - to.y) < 1, 'плитка идёт за курсором без отставания');
    check(await p.evaluate(() => {
      const gap = document.querySelector('.drag-gap').getBoundingClientRect(), next = document.querySelector('#answer [data-w="1"]').getBoundingClientRect();
      return next.left >= gap.right - 1 || next.top >= gap.bottom - 1;
    }), 'сосед отодвинулся и освободил место');
    check(await p.evaluate(() => {
      const el = document.querySelector('.lifted'), float = document.createElement('i');
      float.style.boxShadow = 'var(--e-float)';
      document.body.append(float);
      const same = !!el && getComputedStyle(el).boxShadow === getComputedStyle(float).boxShadow;
      float.remove();
      return same;
    }), 'несомая плитка приподнята тенью (--e-float)');
    check((await p.evaluate(() => window.__dom)) === picked, 'во время движения DOM не меняется');

    await p.keyboard.press('Escape');
    await p.mouse.up();
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '2,1' && (await p.locator(bankTok(3)).count()) === 1 && await clean(p), 'Esc возвращает плитку, отпускание после него ничего не нажимает');

    await p.click(bankTok(3));
    check(`${await order(p)}` === '2,1,3', 'нажатие после переноса работает как раньше');
    await p.waitForTimeout(200);
    const c = await rect(p, ansTok(3));
    await p.mouse.move(c.cx, c.cy);
    await p.mouse.down();
    await p.mouse.move(c.cx + 3, c.cy + 2);
    await p.mouse.up();
    check(`${await order(p)}` === '2,1', 'сдвиг меньше 6px — это нажатие');
    await p.focus(bankTok(3));
    await p.keyboard.press('Enter');
    check(`${await order(p)}` === '2,1,3', 'с клавиатуры — нажатием');

    await mouseDrag(p, ansTok(3), await before(p, 2), { release: false });
    await p.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
    check(await clean(p) && `${await order(p)}` === '2,1,3', 'свернули приложение посреди переноса — плитка на месте');
    await p.mouse.up();
    await mouseDrag(p, ansTok(3), await before(p, 2), { release: false });
    await p.evaluate(() => { location.hash = '#/practice'; });
    await p.waitForSelector('#practice:not([hidden])');
    await p.mouse.move(100, 100);
    await p.mouse.up();
    check(!p.errors.length && (await p.locator('.lifted, .drag-gap').count()) === 0, `уход со страницы посреди переноса ничего не ломает ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // одинаковые слова, вторая строка, проверка ответа
    const p = await open(WORDS);
    for (let i = 0; i < 8; i++) await p.click(bankTok(i));
    await p.waitForTimeout(200);
    const rows = () => p.evaluate(() => new Set([...document.querySelectorAll('#answer .tok')].map((b) => Math.round(b.getBoundingClientRect().top))).size);
    check((await rows()) >= 2, 'предложение занимает две строки');
    await mouseDrag(p, bankTok(11), await before(p, 6)); // третье «the» — во вторую строку
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '0,1,2,3,4,5,11,6,7', `во вторую строку, одинаковые слова не путаются (${await order(p)})`);
    await mouseDrag(p, ansTok(11), await before(p, 0));
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '11,0,1,2,3,4,5,6,7' && (await p.textContent(ansTok(0))) === 'the', 'из второй строки в начало');
    await mouseDrag(p, ansTok(11), await bankSpot(p));
    await p.waitForTimeout(200);
    check((await p.locator(bankTok(11)).count()) === 1 && `${await order(p)}` === '0,1,2,3,4,5,6,7', 'своё «the» вернулось на своё место в банке');
    for (let i = 8; i < WORDS.length - 1; i++) await p.click(bankTok(i));
    await p.waitForTimeout(200);
    check(await p.isDisabled('#btn-check'), '«Проверить» ждёт последнее слово');
    await mouseDrag(p, bankTok(WORDS.length - 1), await after(p, WORDS.length - 2));
    check(await p.isEnabled('#btn-check'), 'последнее слово перенесли — можно проверить');
    await p.waitForTimeout(200);
    await p.click('#btn-check');
    const got = await p.evaluate(() => window.__answer);
    check(got?.ok && got.given.toLowerCase() === `${WORDS.join(' ')}.`, `ответ тот же, что при нажатиях (${got?.given})`);
    check((await p.locator('#bank, .tok').count()) === 0, 'после ответа переносить нечего');
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // касания
    const p = await open(WORDS, {}, true);
    const t = await finger(p);
    await t.drag(bankTok(1), await emptySpot(p), { hold: 200 });
    check(`${await order(p)}` === '1', 'пальцем: удержать и перенести вверх');
    check((await p.evaluate(() => window.scrollY)) === 0, 'перенос не прокручивает страницу');
    await p.waitForTimeout(200);
    const side = await rect(p, ansTok(1));
    await t.drag(bankTok(0), await emptySpot(p), { hold: 200 });
    await p.waitForTimeout(200);
    await t.drag(ansTok(0), { x: side.cx + 130, y: side.cy }); // без удержания, вбок
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '1,0', `пальцем: горизонтальный сдвиг берёт плитку сразу (${await order(p)})`);

    const a = await rect(p, bankTok(4));
    await t.send('touchStart', [[a.cx, a.cy]]);
    await t.send('touchEnd', []);
    await p.waitForTimeout(150);
    check(`${await order(p)}` === '1,0,4', 'касание — нажатие, как раньше');
    await p.waitForTimeout(200);

    await t.drag(bankTok(5), await before(p, 1), { hold: 200, release: false });
    const m = await rect(p, bankTok(9));
    const held = await rect(p, bankTok(5));
    await t.send('touchStart', [[held.cx, held.cy, 1], [m.cx, m.cy, 2]]);
    await t.send('touchEnd', [[held.cx, held.cy, 1]]);
    await p.waitForTimeout(100);
    check((await p.locator('.lifted').count()) <= 1 && (await p.locator(bankTok(9)).count()) === 1, 'второй палец не мешает и не нажимает');
    await t.send('touchEnd', []);
    await p.waitForTimeout(200);
    check(await clean(p), 'после второго пальца всё на своих местах');

    const was = `${await order(p)}`;
    await t.drag(tok(1), await bankSpot(p), { hold: 200, release: false });
    await t.send('touchCancel', []);
    await p.waitForTimeout(200);
    check(`${await order(p)}` === was && await clean(p), 'pointercancel возвращает плитку на место');

    const b = await rect(p, bankTok(7));
    await t.drag(bankTok(7), { x: b.cx, y: b.cy - 260 }); // быстрый вертикальный сдвиг
    await p.waitForTimeout(400);
    check((await p.evaluate(() => window.scrollY)) > 60, 'быстрая вертикальная прокрутка с плитки остаётся прокруткой');
    check(`${await order(p)}` === was && await clean(p), 'и ничего не переносит и не нажимает');
    check(await p.evaluate(() => {
      const s = getComputedStyle(document.querySelector('#bank .tok'));
      return s.userSelect === 'none' && !document.querySelector('#bank').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    }), 'долгое нажатие не выделяет текст и не открывает меню');
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // долгое нажатие без сдвига и выделение текста
    const p = await open(WORDS);
    const held = () => p.evaluate(() => document.documentElement.classList.contains('tile-held'));
    const selects = (s) => p.evaluate((s) => getComputedStyle(document.querySelector(s)).userSelect, s);
    /** Жест пальцем событиями: браузер после них click не присылает — как iOS после долгого касания. */
    const pointer = (sel, type) => p.evaluate(([sel, type]) => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 77, pointerType: 'touch', isPrimary: true, button: 0, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
    }, [sel, type]);
    const click = (w) => p.evaluate((w) => { document.querySelector(`button.tok[data-w="${w}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); }, w);

    await pointer(bankTok(1), 'pointerdown');
    await p.waitForTimeout(250);
    check(await held() && (await selects('#btn-check')) === 'none' && (await selects('.task')) === 'none', 'пока палец на плитке, ничего не выделяется');
    await pointer(tok(1), 'pointerup');
    check(`${await order(p)}` === '1' && await clean(p) && !(await held()), 'долгое нажатие без click — всё равно нажатие');
    check((await selects('.task')) !== 'none' && (await selects('#btn-check')) === 'none', 'после этого текст задания выделяется, подписи кнопок — нет');

    await p.waitForTimeout(800);
    await pointer(bankTok(2), 'pointerdown');
    await p.waitForTimeout(250);
    await pointer(tok(2), 'pointerup');
    await click(2);
    check(`${await order(p)}` === '1,2', `click вслед за долгим нажатием не возвращает слово (${await order(p)})`);
    await p.click(ansTok(2));
    check(`${await order(p)}` === '1', 'следующее нажатие — обычное');

    for (const [name, cancel] of [['pointercancel', () => pointer(tok(3), 'pointercancel')], ['Esc', () => p.keyboard.press('Escape')],
      ['свёрнутое приложение', () => p.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))]]) {
      await pointer(bankTok(3), 'pointerdown');
      await p.waitForTimeout(250);
      const was = await held();
      await cancel();
      check(was && !(await held()) && await clean(p) && `${await order(p)}` === '1', `отмена (${name}) снимает запрет выделения`);
    }

    const t = await finger(p); // настоящее долгое касание: слово ставится один раз
    const a = await rect(p, bankTok(4));
    await t.send('touchStart', [[a.cx, a.cy]]);
    await p.waitForTimeout(1100);
    await t.send('touchEnd', []);
    await p.waitForTimeout(200);
    check(`${await order(p)}` === '1,4' && !(await held()), `касание 1,1 с — одно нажатие (${await order(p)})`);
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // стык с переводом по нажатию (js/tap-words.js): плитки слово не переводят
    const p = await open(WORDS);
    const known = await p.evaluate(async (words) => {
      const { lookup } = await import('./js/tap-words.js');
      return words.map((w, i) => (lookup(w) ? i : -1)).filter((i) => i >= 0);
    }, WORDS);
    const marked = () => p.evaluate(() => document.querySelectorAll('#step :is(.bank, .answer, .markup) :is(.tw, [data-card]), #step .tok[data-card]').length);
    const card = () => p.evaluate(() => !!document.querySelector('#card')?.open);
    const i = known[0], rest = WORDS.map((_, k) => k).filter((k) => k !== i);
    check(known.length > 0, `среди плиток есть словарные слова (${known.map((k) => WORDS[k])})`);
    await p.click(bankTok(i));
    await p.click(ansTok(i));
    await mouseDrag(p, bankTok(i), await emptySpot(p));
    await p.waitForTimeout(400);
    await mouseDrag(p, ansTok(i), await bankSpot(p));
    await p.waitForTimeout(400);
    const t = await finger(p);
    await t.drag(bankTok(i), await emptySpot(p), { hold: 200 });
    await p.waitForTimeout(400);
    const a = await rect(p, ansTok(i));
    await t.send('touchStart', [[a.cx, a.cy]]);
    await p.waitForTimeout(1100);
    await t.send('touchEnd', []);
    await p.waitForTimeout(600);
    check(!(await card()) && (await marked()) === 0 && `${await order(p)}` === '', 'нажатие, перенос и долгое касание плитки не открывают перевод');
    for (const k of [...Array(WORDS.length).keys()]) await p.click(bankTok(k));
    await p.waitForTimeout(200);
    await p.click('#btn-check');
    await p.waitForSelector('#feedback');
    await p.waitForTimeout(400);
    check((await p.locator('#answer.markup').count()) === 1 && (await marked()) === 0, `после ответа слова собранного предложения не помечены, как и без переноса (${rest.length + 1} слов)`);
    await p.click('#answer');
    await p.waitForTimeout(300);
    check(!(await card()) && !p.errors.length, `и нажатие по нему ничего не открывает ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // плитку взяли, пока она летит после нажатия: события внутри страницы, чтобы момент был точным
    const p = await open(WORDS);
    await p.click(bankTok(1));
    for (const [type, how] of [['mouse', 'мышью'], ['touch', 'пальцем'], ['touch', 'удержанием']]) {
      for (const wait of [0, 30, 60, 100]) {
        await p.click(bankTok(3));
        await landed(p, ansTok(3));
        const r = await p.evaluate(async ({ type, wait, hold }) => {
          const q = (s) => document.querySelector(s), ms = (n) => new Promise((r) => setTimeout(r, n));
          const box = (e) => e.getBoundingClientRect();
          const centre = (e) => { const b = box(e); return [b.x + b.width / 2, b.y + b.height / 2]; };
          q('#answer button.tok[data-w="3"]').click(); // слово летит обратно в банк
          await ms(wait);
          const el = q('#bank button.tok[data-w="3"]');
          const flying = el.getAnimations().length;
          const c = centre(el), grab = [10, 6], at = [c[0] + grab[0], c[1] + grab[1]]; // берём не за середину
          const ev = (t, [x, y]) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 41, isPrimary: true, pointerType: type, button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
          ev('pointerdown', at);
          let held = null;
          if (hold) { await ms(190); held = [Math.abs(centre(el)[0] - at[0]) <= box(el).width / 2, Math.abs(centre(el)[1] - at[1]) <= box(el).height / 2]; }
          const near = [at[0] - 12, at[1] - 2];
          ev('pointermove', near);
          const now = centre(el), off = Math.hypot(now[0] + grab[0] - near[0], now[1] + grab[1] - near[1]);
          const first = q('#answer button.tok[data-w="1"]').getBoundingClientRect();
          const to = [first.x + 4 + grab[0], first.y + first.height / 2 + grab[1]];
          ev('pointermove', to);
          ev('pointerup', to);
          return { flying, off, held };
        }, { type, wait, hold: how === 'удержанием' });
        const got = `${await order(p)}`;
        check((how === 'удержанием' || r.flying > 0) && r.off < 1 && (!r.held || r.held.every(Boolean)) && got === '3,1',
          `${how} в полёте, через ${wait} мс: под указателем (${r.off.toFixed(1)}px) и встала на место (${got})`);
        if (got.includes('3')) { await landed(p, ansTok(3)); await p.click(ansTok(3)); }
        await landed(p, bankTok(3));
      }
    }
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // без движения — плитка встаёт сразу
    const p = await open(WORDS, { reducedMotion: 'reduce' });
    await mouseDrag(p, bankTok(1), await emptySpot(p));
    check(await p.evaluate(() => !document.getAnimations().some((a) => a.effect?.target?.closest?.('#step'))) && `${await order(p)}` === '1', '«Уменьшение движения»: встаёт сразу');
    await p.context().close();
  }
}
