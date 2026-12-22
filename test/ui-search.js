// Поиск в браузере: лупа и клавиши, выдача, переходы, недавние, телефон и компьютер.
export default async function ({ newPage, URL0, phone, check, noOverflow }) {
  console.log('Поиск (test/ui-search.js)');
  const open = (p) => p.evaluate(() => !!document.querySelector('#search')?.open);
  const hash = (p) => p.evaluate(() => location.hash);
  const titles = (p) => p.locator('#search .se-item b').allTextContents();
  const type = async (p, q) => { await p.fill('#search-input', q); };
  const lit = (p) => p.evaluate(() => getComputedStyle(document.querySelector('.se-item[aria-selected=true]')).backgroundColor !== 'rgba(0, 0, 0, 0)');

  {
    const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    const reqs = [];
    p.on('request', (r) => reqs.push(r.url()));
    await p.addInitScript(() => { window.requestIdleCallback = () => 0; });
    await p.goto(URL0);
    check(!reqs.some((u) => /js\/search-(data|ui)\.js/.test(u)), 'индекс и окно поиска не входят в первую загрузку');
    await p.click('#home [data-search]');
    check(await open(p) && (await p.evaluate(() => document.activeElement.id)) === 'search-input', 'лупа на «Сегодня»: окно открыто, курсор в поле');
    await p.waitForSelector('#search-note:not(:empty)');
    check((await p.locator('.se-item').count()) === 0, 'пока ничего не открывали — только подсказка, что искать');
    await type(p, 'compromize');
    await p.waitForSelector('.se-item');
    check((await titles(p))[0] === 'compromise', 'слово находится с опечаткой');
    check((await p.getAttribute('.se-item', 'aria-selected')) === 'true', 'первая находка выбрана: Enter откроет её');
    check(!(await lit(p)), 'на телефоне первая строка не подсвечена, пока её не выбирали');
    const box = await p.locator('#search-input').boundingBox();
    check(box.y > 844 - 80 && box.height >= 44, 'на телефоне поле внизу');
    await p.setViewportSize({ width: 390, height: 460 }); // клавиатура заняла низ
    await p.waitForTimeout(150);
    const up = await p.locator('#search-input').boundingBox();
    check(up.y + up.height <= 460, 'поле остаётся над клавиатурой');
    await type(p, 'a');
    check(await p.evaluate(() => { const l = document.querySelector('#search-list'); return l.scrollHeight > l.clientHeight && getComputedStyle(l).overflowY === 'auto'; }) && (await noOverflow(p)), 'список прокручивается, по ширине ничего не выходит');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.press('#search-input', 'ArrowDown');
    check(await lit(p), 'после стрелки выбранная строка видна');
    const second = await p.getAttribute('.se-item[aria-selected=true]', 'data-href');
    await p.press('#search-input', 'Enter');
    await p.waitForSelector('#card[open]');
    check(second.startsWith('#/progress/') && await open(p) && !(await hash(p)).startsWith('#/progress/'), 'стрелка и Enter открывают выбранное: слово — карточкой поверх поиска');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#card[open]', { state: 'detached' });
    await type(p, 'диктант');
    await p.press('#search-input', 'Enter');
    await p.waitForSelector('#wscreen:not([hidden])');
    check(!(await open(p)) && (await hash(p)) === '#/dictation', 'Enter на разделе закрывает поиск и открывает экран');

    await p.evaluate(() => { location.hash = '#/l/basics'; });
    await p.waitForSelector('#step > *');
    await p.evaluate(() => { location.hash = '#/course'; });
    await p.waitForSelector('#course[data-ready]');
    await p.click('#course [data-search]');
    await p.waitForSelector('.se-item');
    check((await p.textContent('.se-head')) === 'Недавнее' && (await titles(p))[0] === 'Порядок S–V–O и подлежащее' && (await titles(p)).length === 3, `лупа на «Курсе»: пустой поиск показывает недавние страницы (${await titles(p)})`);
    await p.press('#search-input', 'Escape');
    check(!(await open(p)) && (await hash(p)) === '#/course', 'Esc закрывает, экран на месте');
    await p.click('#course [data-search]');
    await p.click('.se-close');
    check(!(await open(p)), '«Отмена» закрывает');
    await p.click('#course [data-search]');
    await p.goBack();
    await p.waitForTimeout(300);
    check(!(await open(p)), '«назад» закрывает окно');

    // серии: сюжет неоткрытых не раскрыт
    await p.goto(URL0 + '#/course');
    await p.click('[data-search]:visible');
    await type(p, 'бюро находок');
    check(!(await titles(p)).includes('An Umbrella, Green'), 'неоткрытая серия не находится по анонсу');
    await type(p, 'umbrella');
    check((await p.textContent('.se-item:has-text("An Umbrella") small')) === 'Серия 1', 'неоткрытая серия — только название');
    await p.click('.se-close');
    await p.evaluate(() => {
      localStorage.setItem('english-tutor-story', JSON.stringify({ v: 1, eps: { 1: { pos: 0, done: false, day: 1 } } }));
      localStorage.setItem('english-tutor-my', JSON.stringify([{ id: 'u:abc', en: 'circle the wagons', ru: 'занять оборону', created: 1 }]));
    });
    await p.reload();
    await p.click('[data-search]:visible');
    await type(p, 'бюро находок');
    await p.waitForSelector('.se-item:has-text("An Umbrella")');
    check(true, 'открытая серия находится и по анонсу');
    await type(p, 'qzqzqz');
    const gap = await p.evaluate(() => document.querySelector('.se-bar').getBoundingClientRect().top - document.querySelector('#search-note').getBoundingClientRect().bottom);
    check((await p.textContent('#search-note')) === 'Ничего не нашлось.' && gap >= 0 && gap <= 12, `«Ничего не нашлось» — сразу над полем (${Math.round(gap)}px)`);
    await type(p, 'занять оборону');
    check((await titles(p)).includes('circle the wagons'), 'свои фразы тоже находятся');

    await type(p, 'звук');
    await p.click('.se-item:has-text("Звуки ответов")');
    await p.waitForSelector('#settings:not([hidden]) h3');
    await p.waitForTimeout(300);
    const top = await p.evaluate(() => [...document.querySelectorAll('#settings h3')].find((x) => x.textContent === 'Звук').getBoundingClientRect().top);
    check((await hash(p)) === '#/settings' && top >= 0 && top < 844 / 2, `настройка открывается на своей группе (${Math.round(top)})`);
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }

  { // компьютер: клавиши, окно сверху
    const p = await newPage({ viewport: { width: 1280, height: 800 } });
    await p.goto(URL0 + '#/practice');
    await p.keyboard.press('Control+KeyK');
    check(await open(p), 'Ctrl+K открывает поиск');
    await p.keyboard.press('Control+KeyK');
    check(!(await open(p)), 'и закрывает');
    await p.keyboard.press('Meta+KeyK');
    check(await open(p), '⌘K тоже');
    await p.keyboard.press('Escape');
    await p.keyboard.press('/');
    check(await open(p) && (await p.inputValue('#search-input')) === '', '«/» открывает поиск и в поле не попадает');
    await p.keyboard.type('and/or');
    check((await p.inputValue('#search-input')) === 'and/or', 'в поле «/» печатается как обычно');
    await p.waitForTimeout(300);
    const win = await p.locator('#search').boundingBox();
    check(win.width <= 560 && win.y < 200 && (await p.locator('#search-input').boundingBox()).y < win.y + 40, 'на компьютере — окно с полем сверху');
    check(await lit(p), 'при мыши первая строка подсвечена сразу');
    await p.mouse.click(40, 700);
    check(!(await open(p)), 'нажатие мимо окна закрывает');
    await p.goto(URL0 + '#/check');
    await p.locator('#check textarea').first().focus();
    await p.keyboard.press('/');
    check(!(await open(p)), 'в поле на экране «/» — просто знак');
    check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
    await p.context().close();
  }
  return 0;
}
