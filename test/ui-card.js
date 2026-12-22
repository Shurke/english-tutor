// Карточка слова поверх экрана: из «Прогресса», поиска и итогов; закрытие, фокус, «назад», свайп, место на компьютере.
export default async function ({ newPage, URL0, phone, check, noOverflow }) {
  console.log('Карточка слова (test/ui-card.js)');
  const open = (p) => p.evaluate(() => !!document.querySelector('#card')?.open);
  const hash = (p) => p.evaluate(() => location.hash);
  const seed = (p, ids) => p.addInitScript((ids) => {
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
    const cards = Object.fromEntries(ids.map((id, i) => [id, { box: 2, due: day + 3 + i, seen: 2, lapses: 0, last: day }]));
    localStorage.setItem('english-tutor-srs', JSON.stringify({ cards, newDay: 0, newCount: 0 }));
    localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, days: { [day]: { c: 3, l: 0 } } }));
  }, ids);
  const wall = (id) => `.wall-word[data-id="${id}"]`;
  const gone = (p) => p.waitForFunction(() => !document.querySelector('#card').open);
  const shown = (p) => p.waitForFunction(() => document.querySelector('#card')?.open);
  const IDS = ['w:amend', 'i:heads-up', 'g:go', ...['allocate', 'deadline', 'budget'].map((w) => `w:${w}`)];

  {
    const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    await seed(p, IDS);
    await p.addInitScript(() => { window.requestIdleCallback = () => 0; });
    const reqs = [];
    p.on('request', (r) => reqs.push(r.url()));
    await p.goto(URL0);
    check(!reqs.some((u) => /card-(ui|content)\.js|card\.css/.test(u)), 'код и стили карточки не входят в первую загрузку');

    // пока данные не пришли — ни окна, ни «Загрузка…»
    let release;
    const gate = new Promise((r) => { release = r; });
    await p.route('**/css/card.css', async (route) => { await gate; await route.continue(); });
    await p.goto(URL0 + '#/progress');
    await p.waitForSelector(wall('w:amend'));
    await p.evaluate(() => { window.__screen = document.querySelector('#wscreen').firstChild; });
    await p.click(wall('w:amend'));
    await p.waitForTimeout(300);
    check(!(await open(p)) && (await hash(p)) === '#/progress', 'пока карточка не готова, пустого окна нет и экран на месте');
    release();
    await shown(p);
    const text = await p.textContent('#card');
    check(/amend/.test(text) && /вносить поправки/.test(text) && /Словосочетания/.test(text) && /Повторение через 3 дня\./.test(text), `слово, перевод, сочетания и когда повторение`);
    check((await p.locator('#card .wc-ex').count()) === 1, 'есть пример');
    check(await p.evaluate(() => ('speechSynthesis' in window) === !!document.querySelector('#card .speak')), 'кнопка звука — если браузер умеет говорить');
    check(await p.evaluate(() => document.querySelector('#card').contains(document.activeElement)), 'фокус внутри окна');
    await p.waitForTimeout(250); // въезд окна
    const box = await p.locator('#card').boundingBox();
    check(Math.abs(box.y + box.height - 844) < 2 && box.width === 390 && (await noOverflow(p)), `на телефоне — снизу во всю ширину ${JSON.stringify(box)}`);
    check((await p.locator('#card .cd-close').boundingBox()).height >= 44, 'крестик не меньше 44px');

    await p.keyboard.press('Escape');
    await gone(p);
    check((await hash(p)) === '#/progress' && await p.evaluate(() => window.__screen === document.querySelector('#wscreen').firstChild), 'Esc закрывает, экран под окном не перерисован');
    check(await p.evaluate((s) => document.activeElement === document.querySelector(s), wall('w:amend')), 'фокус вернулся на слово');

    // рамка вокруг слова: после касания её нет, после клавиатуры есть
    const ring = (id) => p.evaluate((s) => getComputedStyle(document.querySelector(s)).outlineStyle, wall(id));
    await p.tap(wall('w:budget'));
    await shown(p);
    await p.click('#card .cd-close');
    await gone(p);
    check((await ring('w:budget')) === 'none' && await p.evaluate((s) => document.activeElement === document.querySelector(s), wall('w:budget')), 'после касания фокус вернулся без рамки');
    await p.waitForTimeout(150); // событие close и возврат фокуса приходят следом за закрытием
    await p.focus(wall('w:allocate'));
    await p.keyboard.press('Enter');
    await shown(p);
    await p.keyboard.press('Escape');
    await gone(p);
    await p.waitForTimeout(150);
    check((await ring('w:allocate')) !== 'none', 'после клавиатуры рамка видна');

    await p.click(wall('i:heads-up'));
    await shown(p);
    await p.goBack();
    await gone(p);
    check((await hash(p)) === '#/progress', '«назад» закрывает карточку и остаётся на экране');

    await p.click(wall('w:deadline'));
    await shown(p);
    await p.mouse.click(195, 30);
    await gone(p);
    check((await hash(p)) === '#/progress', 'нажатие мимо закрывает');
    await p.click(wall('w:deadline'));
    await shown(p);
    await p.click('#card .cd-close');
    await gone(p);
    // после трёх закрытий в истории не осталось лишних записей: одно «назад» уводит с «Прогресса»
    await p.goBack();
    await p.waitForFunction(() => location.hash !== '#/progress');
    check(true, 'закрытые карточки не копятся в истории');
    await p.goto(URL0 + '#/progress');
    await p.waitForSelector(wall('w:amend'));

    // свайп: карточка идёт за пальцем; короткий возвращает, длинный закрывает; страница не прокручивается
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] });
    await p.click(wall('w:amend'));
    await shown(p);
    await p.waitForTimeout(200);
    const top = () => p.evaluate(() => Math.round(document.querySelector('#card').getBoundingClientRect().top));
    const from = await top(), scroll = await p.evaluate(() => window.scrollY);
    await touch('touchStart', from + 10);
    for (const d of [10, 25, 40]) await touch('touchMove', from + 10 + d);
    const mid = await top();
    check(mid - from >= 30 && mid - from <= 41, `карточка идёт за пальцем (${mid - from}px)`);
    await p.waitForTimeout(150);
    await touch('touchEnd');
    await p.waitForTimeout(250);
    check(await open(p) && (await top()) === from, 'короткий свайп — карточка возвращается');
    await touch('touchStart', from + 10);
    for (const d of [40, 90, 160]) await touch('touchMove', from + 10 + d);
    await touch('touchEnd');
    await gone(p);
    check((await p.evaluate(() => window.scrollY)) === scroll, 'длинный свайп закрывает, страница под окном не прокрутилась');

    // из поиска: поверх выдачи, без перехода
    await p.evaluate(() => { location.hash = '#/course'; });
    await p.waitForSelector('#course[data-ready]');
    await p.click('#course [data-search]');
    await p.fill('#search-input', 'amend');
    await p.click('.se-item >> nth=0');
    await shown(p);
    check((await hash(p)) === '#/course' && /вносить поправки/.test(await p.textContent('#card')), 'из поиска открывается карточка, а не страница');
    await p.goBack();
    await gone(p);
    check(await p.evaluate(() => document.querySelector('#search').open && document.querySelector('#search-input').value === 'amend'), 'закрыли — выдача поиска на месте');
    await p.click('.se-close');

    // итоги занятия: слово с карточкой нажимается, предложение упражнения — нет
    await p.evaluate(async () => {
      const { summary } = await import('./js/summary-ui.js');
      const host = document.querySelector('#wscreen');
      host.hidden = false; document.querySelector('#course').hidden = true;
      summary({ host, total: 2, right: 1, close: '#/', own: { sentences: false, list: [{ id: 'w:amend', text: 'amend', ru: 'вносить поправки' }] },
        back: [{ id: 'x:basics:1', en: 'We sent it.', ru: '' }, { id: 'w:budget', en: 'budget', ru: 'бюджет' }] });
    });
    check((await p.locator('#wscreen [data-card]').count()) === 2, 'в итогах нажимаются только слова');
    await p.click('#wscreen [data-card="w:budget"]');
    await shown(p);
    check(/budget/.test(await p.textContent('#card')), 'из итогов открывается карточка');
    await p.keyboard.press('Escape');
    await gone(p);

    // адрес страницы по-прежнему работает
    await p.goto(URL0 + '#/progress/w%3Aamend');
    await p.waitForSelector('#wscreen .wcard');
    check(!(await open(p)), 'адрес #/progress/<id> открывает страницу');
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  // настоящее занятие до итогов: главная кнопка видна целиком и нажимается
  for (const [w, h] of [[390, 844], [375, 667], [1280, 800]]) {
    const p = await newPage(w < 700 ? { ...phone, viewport: { width: w, height: h } } : { viewport: { width: w, height: h } });
    await p.addInitScript(() => {
      const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
      if (!localStorage.getItem('english-tutor-srs')) localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { 'w:amend': { box: 1, due: day, seen: 1, lapses: 0, last: day - 1 } }, newDay: 0, newCount: 0 }));
    });
    await p.goto(URL0 + '#/review');
    for (let i = 0; i < 12 && !(await p.locator('.sum-next').count()); i++) {
      await p.waitForSelector('#wscreen .opt, #wscreen input[type=text], #wscreen textarea, #wscreen #btn-next, .sum-next');
      if (await p.locator('.sum-next').count()) break;
      if (await p.locator('#wscreen #btn-next').count()) await p.click('#wscreen #btn-next');
      else if (await p.locator('#wscreen .opt').count()) await p.click('#wscreen .opt >> nth=0');
      else { await p.fill('#wscreen input[type=text], #wscreen textarea', 'amend'); await p.keyboard.press('Enter'); }
      await p.waitForTimeout(150);
    }
    await p.waitForSelector('.sum-next', { state: 'visible' });
    await p.waitForTimeout(300);
    const free = await p.evaluate(() => {
      const b = document.querySelector('.sum-next'), r = b.getBoundingClientRect();
      const hit = (y) => b.contains(document.elementFromPoint(r.left + r.width / 2, y));
      return r.top >= 0 && r.bottom <= innerHeight && hit(r.top + 3) && hit(r.bottom - 3) && document.querySelector('#tabs').hidden;
    });
    check(free, `${w}×${h}: главная кнопка итогов видна целиком, меню её не накрывает`);
    await p.context().close();
  }

  { // компьютер: окно у места нажатия
    const p = await newPage({ viewport: { width: 1280, height: 800 } });
    await seed(p, IDS);
    await p.goto(URL0 + '#/progress');
    for (const id of ['w:amend', 'w:budget']) {
      const at = await p.locator(wall(id)).boundingBox();
      await p.click(wall(id));
      await shown(p);
      await p.waitForTimeout(200);
      const box = await p.locator('#card').boundingBox();
      const near = Math.abs(box.y - (at.y + at.height) - 8) < 3 || Math.abs(at.y - (box.y + box.height) - 8) < 3 || box.y + box.height > 800 - 14;
      check(box.width === 400 && near && box.x >= 12 && box.y >= 12 && box.y + box.height <= 789, `${id}: окно рядом со словом и целиком на экране`);
      await p.keyboard.press('Escape');
      await gone(p);
    }
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }
  return 0;
}
