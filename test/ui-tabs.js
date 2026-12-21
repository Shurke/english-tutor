// Нижнее меню (390×844): четыре корневых экрана, скрытие внутри, safe-area, старые ссылки, скриншоты (светлая и тёмная темы).
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODULES } from '../js/lessons.js';

export default async function ({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Нижнее меню (test/ui-tabs.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const lesson = MODULES.find((m) => m.id === 'order').lessons[0];
  const day = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const barState = (p) => p.evaluate(() => {
    const bar = document.querySelector('#tabs');
    return { shown: !bar.hidden && getComputedStyle(bar).display !== 'none', on: [...bar.querySelectorAll('[aria-current="page"]')].map((a) => a.dataset.tab).join() };
  });
  const open = async (p, hash) => { await p.goto(URL0 + hash); return barState(p); };

  {
    const p = await newPage(view);
    await p.goto(URL0);
    check((await p.locator('#tabs a').allTextContents()).map((t) => t.trim()).join() === 'Сегодня,Курс,Практика,Прогресс', 'в меню четыре вкладки с подписями');
    check((await p.locator('#tabs a .i').evaluateAll((e) => e.map((x) => x.dataset.name))).join() === 'home,book,target,progress' && (await p.locator('#tabs .i').count()) === 4, 'у каждой вкладки значок из набора icons.js');

    for (const [hash, tab] of [['', 'home'], ['#/', 'home'], ['#/course', 'course'], ['#/practice', 'practice'], ['#/progress', 'progress']]) {
      const s = await open(p, hash);
      check(s.shown && s.on === tab, `адрес «${hash}»: меню видно, активна «${tab}»`);
    }
    const hidden = ['#/m/order', `#/l/${lesson.id}`, '#/quick', '#/review', '#/my', '#/dictation', '#/check', '#/settings', '#/m/general', '#/everyday', '#/spheres', '#/checkpoint', '#/placement', '#/progress/w:allocate', '#/irregular', '#/m/words'];
    const shown = [];
    for (const hash of hidden) if ((await open(p, hash)).shown) shown.push(hash);
    check(!shown.length, `внутри урока, сценария, карточек, теста, настроек меню скрыто ${shown.join(' ')}`);

    // переключение
    await p.goto(URL0);
    for (const [tab, h] of [['course', 'Курс'], ['practice', 'Практика'], ['progress', 'Прогресс'], ['home', 'Английский']]) {
      await p.click(`#tabs [data-tab="${tab}"]`);
      await p.waitForFunction((t) => document.querySelector(`#tabs [data-tab="${t}"]`).getAttribute('aria-current') === 'page' && !document.querySelector('#wscreen').textContent.includes('Загрузка…'), tab);
      const visibleH = await p.evaluate(() => [...document.querySelectorAll('.screen:not([hidden]) h1, .screen:not([hidden]) h2')][0]?.textContent);
      const screens = await p.evaluate(() => [...document.querySelectorAll('.screen:not([hidden])')].map((s) => s.id).join());
      check(visibleH === h && (await barState(p)).on === tab && screens === ({ course: 'course', practice: 'practice', progress: 'wscreen', home: 'home' })[tab], `вкладка «${tab}»: экран «${h}», одна активная вкладка`);
    }
    // стиль: акцент у активной, у остальных приглушённый цвет; нет эмодзи
    const col = await p.evaluate(() => {
      const c = (s) => getComputedStyle(document.querySelector(s)).color;
      return { on: c('#tabs [aria-current="page"]'), off: c('#tabs [data-tab="course"]'), accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), emoji: /\p{Extended_Pictographic}/u.test(document.querySelector('#tabs').textContent) };
    });
    check(col.on !== col.off && !col.emoji, `активная вкладка выделена цветом (${col.on} против ${col.off}), эмодзи нет`);

    // safe-area и размеры
    const sa = await p.evaluate(() => {
      const bar = document.querySelector('#tabs');
      const rules = [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => r.selectorText === '#tabs');
      const r = bar.getBoundingClientRect();
      return {
        css: rules.map((x) => x.cssText).join(' '), pos: getComputedStyle(bar).position, bottom: Math.round(r.bottom), vh: innerHeight,
        small: [...bar.querySelectorAll('a')].filter((a) => a.getBoundingClientRect().height < 44 || a.getBoundingClientRect().width < 44).length,
        bodyPad: [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((x) => x.selectorText === 'body.has-tabs').map((x) => x.cssText).join(' '),
      };
    });
    check(sa.pos === 'fixed' && sa.bottom === sa.vh, 'панель закреплена внизу экрана');
    check(/padding:[^;]*env\(safe-area-inset-bottom\)/.test(sa.css) && /padding-bottom:[^;]*env\(safe-area-inset-bottom\)/.test(sa.bodyPad), 'отступ снизу учитывает safe-area (у панели и у содержимого)');
    check(sa.small === 0, 'цели нажатия не меньше 44px');
    await p.click('#tabs [data-tab="course"]');
    await p.waitForSelector('#course[data-ready]:not([hidden])');
    await p.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await p.waitForTimeout(100);
    const cover = await p.evaluate(() => ({ last: [...document.querySelectorAll('#course .row')].pop().getBoundingClientRect().bottom, tabs: document.querySelector('#tabs').getBoundingClientRect().top }));
    check(cover.last <= cover.tabs, `последняя строка «Курса» не под панелью (${Math.round(cover.last)} ≤ ${Math.round(cover.tabs)})`);
    check(await noOverflow(p) && p.errors.length === 0, `без горизонтальной прокрутки и ошибок консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  { // содержимое вкладок
    const p = await newPage(view);
    await p.goto(URL0 + '#/practice');
    check((await p.locator('#practice .row b').allTextContents()).join() === 'Быстрое занятие,Повторение,Диктант,Мои фразы', '«Практика»: быстрое занятие, повторение, диктант, мои фразы');
    check((await p.textContent('#review-summary')) === 'Всё повторено', 'повторение без очереди: «Всё повторено»');
    await p.goto(URL0 + '#/course');
    check((await p.locator('#course h2').allTextContents()).join() === 'База,Профессия,Продвинутый уровень' && (await p.locator('#course [data-tool="check"]').count()) === 1 && (await p.locator('#practice [data-tool="check"]').count()) === 0, '«Курс»: три раздела; «Проверить мой текст» только в «Профессии»');
    const dup = await p.evaluate(() => { const h = [...document.querySelectorAll('#course a.row, #practice a.row')].map((a) => a.getAttribute('href')); return h.length - new Set(h).size; });
    check(dup === 0, 'ни одна ссылка не повторяется между «Курсом» и «Практикой»');
    await p.goto(URL0);
    check((await p.locator('#home .row[data-module], #home [data-tool]').count()) === 0, '«Сегодня» не повторяет «Курс» и «Практику»');
    check((await p.getAttribute('#open-settings', 'aria-label')) === 'Настройки' && (await p.locator('#tools [data-tool="settings"], #tools [data-tool="progress"]').count()) === 0, '«Настройки» — значок в шапке «Сегодня», в «Практике» их нет');
    await p.click('#open-settings');
    await p.waitForSelector('#settings:not([hidden])');
    check(!(await barState(p)).shown, 'настройки открываются из шапки, меню скрыто');
    await p.click('#settings .back');
    await p.waitForSelector('#home:not([hidden])');
    check((await barState(p)).on === 'home', 'из настроек «назад» ведёт на «Сегодня»');
    await p.context().close();
  }

  { // сводка «Сегодня»
    const p = await newPage(view);
    const t = day();
    await p.addInitScript(([t, id]) => {
      localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: 0, days: { [t]: { c: 8, l: 1 }, [t - 1]: { c: 5, l: 0 }, [t - 2]: { c: 5, l: 0 } } }));
      localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: { [id]: { stars: 3, runs: 1, at: 1 } } }));
    }, [t, lesson.id]);
    await p.goto(URL0);
    check((await p.locator('#summary [data-sum]').allTextContents()).join('|') === '8карточек сегодня|1урок пройден|3дня подряд', 'сводка: карточек сегодня, уроков пройдено, дней подряд');
    const flat = await p.evaluate(() => { const s = document.querySelector('#summary'); return getComputedStyle(s).borderTopWidth !== '0px' && !s.querySelector('div').style.border && getComputedStyle(s.querySelector('div')).borderTopWidth === '0px' && getComputedStyle(s.querySelector('div')).boxShadow === 'none'; });
    check(flat, 'сводка без карточек-рамок: цифры и подписи разделены линией сверху');
    await p.context().close();
  }

  { // урок не теряется при переходах между вкладками
    const p = await newPage(view);
    await p.goto(URL0 + `#/l/${lesson.id}`);
    await p.waitForSelector('#btn-next');
    check(!(await barState(p)).shown, 'в уроке меню скрыто');
    await p.click('#btn-next');
    const count = (await p.textContent('#lesson-count')).trim();
    await p.click('#lesson-exit');
    await p.waitForSelector('#module:not([hidden])');
    check(!(await barState(p)).shown, 'в списке уроков модуля меню скрыто');
    await p.goto(URL0 + '#/course');
    for (const tab of ['practice', 'progress', 'home']) await p.click(`#tabs [data-tab="${tab}"]`);
    await p.waitForSelector('#today-go');
    check((await p.textContent('#today-go')).startsWith('Продолжить: '), 'после переходов на «Сегодня»: «Продолжить»');
    await p.click('#today-go');
    await p.waitForSelector('#step');
    check((await p.textContent('#lesson-count')).trim() === count && !(await barState(p)).shown, `урок продолжается с того же шага (${count})`);
    await p.context().close();
  }

  { // старые ссылки и первый запуск
    const p = await newPage(view);
    check((await open(p, '#/m/zzz')).on === 'home', 'неизвестный модуль ведёт на «Сегодня»');
    await p.goto(URL0 + '#/m/general');
    check((await p.locator('#lessons [data-lesson]').count()) > 0 && (await p.locator('#everyday-link').count()) === 1, '#/m/general открывается, в нём вход в «Повседневный английский»');
    await p.goto(URL0 + '#/everyday');
    check((await p.locator('#wscreen h2, #wscreen h1').first().textContent()).includes('Повседневный') && !(await barState(p)).shown, '#/everyday открывается без меню');
    await p.goto(URL0 + '#/course');
    check((await p.getAttribute('[data-module="general"]', 'href')) === '#/m/general', 'строка «Повседневный английский» ведёт по everydayHref()');
    await p.context().close();
    const q = await newPage({ ...view, onboarding: true });
    await q.goto(URL0);
    await q.waitForSelector('#spheres');
    check(q.url().endsWith('#/spheres/first') && !(await barState(q)).shown, 'первый запуск: «Ваша сфера» без меню');
    await q.click('#spheres-skip');
    await q.waitForSelector('#home[data-ready]');
    check((await barState(q)).on === 'home', 'после пропуска — «Сегодня» с меню');
    await q.context().close();
  }

  // скриншоты четырёх вкладок, светлая и тёмная темы
  for (const scheme of ['light', 'dark']) {
    const p = await newPage({ ...view, colorScheme: scheme });
    const t = day();
    await p.addInitScript(([t, id]) => {
      localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: 0, days: { [t]: { c: 8, l: 1 }, [t - 1]: { c: 5, l: 0 }, [t - 2]: { c: 5, l: 0 } } }));
      localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: { [id]: { stars: 3, runs: 1, at: 1 } } }));
    }, [t, lesson.id]);
    await p.goto(URL0);
    for (const tab of ['home', 'course', 'practice', 'progress']) {
      await p.click(`#tabs [data-tab="${tab}"]`);
      await p.waitForFunction((n) => document.querySelector(`#tabs [data-tab="${n}"]`).getAttribute('aria-current') === 'page' && !document.querySelector('#wscreen').textContent.includes('Загрузка…'), tab);
      await p.waitForTimeout(150);
      await p.screenshot({ path: join(SHOTS, `tabs-${scheme}-${tab}.png`) });
    }
    check(await noOverflow(p), `скриншоты (${scheme}) сохранены в ${SHOTS}/tabs-${scheme}-*.png`);
    await p.context().close();
  }
}
