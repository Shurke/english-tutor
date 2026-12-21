// Три направления на главном экране, выбор сфер («Примеры к словам»), первый запуск, «Прогресс» по направлениям.
export default async function ({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Направления (test/ui-tracks.js)');
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const texts = (p, sel) => p.locator(sel).allTextContents().then((a) => a.map((t) => t.trim()));
  {
    const p = await newPage(view);
    await p.goto(URL0);
    check((await texts(p, '#home h2')).join() === 'Сегодня,База,Профессия,Продвинутый уровень,Инструменты', 'заголовки: Сегодня, три направления, Инструменты');
    const rows = (id) => p.locator(`#track-${id} .row`).evaluateAll((els) => els.map((e) => e.dataset.module ?? e.dataset.trackRow));
    check((await rows('base')).join() === 'order,grammar,verbs,general,words', 'База: порядок слов, грамматика, неправильные глаголы, повседневный английский, слова');
    check((await rows('work')).join() === 'letters,idioms,check,sphere', 'Профессия: письма, идиомы, проверка текста, сфера');
    check((await rows('adv')).join() === 'advanced,reading,checkpoint', 'Продвинутый уровень: грамматика, чтение, контрольная');
    check((await p.locator('#tools [data-tool]').evaluateAll((e) => e.map((x) => x.dataset.tool))).join() === 'quick,my,dictation,progress,settings', 'в «Инструментах» нет того, что есть в направлениях');
    check((await p.locator('#home .card .card, #home .track .card').count()) === 0 && (await p.locator('.track').evaluateAll((e) => e.every((x) => getComputedStyle(x).borderTopWidth === '0px'))), 'направления разделены отступами, без рамок');
    check((await p.locator('[data-module="general"] b').textContent()) === 'Повседневный английский' && (await p.getAttribute('[data-module="general"]', 'href')) === '#/m/general', 'строка «Повседневный английский» ведёт на модуль общего английского');
    check((await p.locator('[data-track-row="sphere"] b').textContent()) === 'Примеры к словам' && (await p.locator('[data-track-row="sphere"] small').textContent()) === 'нейтральные деловые', 'строка «Примеры к словам», мелко: нейтральные деловые');
    check((await p.locator('#home .sub').first().textContent()) === 'Курс B2 → C1', 'подзаголовок главного: «Курс B2 → C1»');
    check(await noOverflow(p), 'главный без горизонтальной прокрутки');
    await p.click('[data-track-row="sphere"]');
    await p.waitForSelector('#spheres');
    check((await texts(p, '#wscreen h1, #wscreen h2')).join() === 'Примеры к словам' && (await p.locator('#wscreen h1').count()) === 1, 'на экране выбора один заголовок: h1 «Примеры к словам»');
    check(p.url().endsWith('#/spheres') && (await p.locator('#spheres input').count()) === 3, 'строка ведёт к выбору сфер: три пункта');
    check((await texts(p, '#spheres b')).join() === 'Разработка и IT,Рекрутмент и HR,Повседневная жизнь' && (await p.locator('#spheres .sub').first().textContent()).includes('быт'), 'пункты: IT, HR, повседневная жизнь с пояснением; «Общих примеров» нет');
    check((await p.textContent('#spheres-sample')).includes('Без выбора: нейтральные деловые примеры') && (await p.locator('#spheres-sample li').count()) === 1, 'ничего не отмечено — один нейтральный образец');
    await p.check('#sphere-tech');
    await p.waitForFunction(() => document.querySelectorAll('#spheres-sample li').length === 1 && document.querySelector('#spheres-sample').textContent.includes('Разработка и IT'));
    await p.check('#sphere-life');
    await p.waitForFunction(() => document.querySelectorAll('#spheres-sample li').length === 2);
    const sample = await p.textContent('#spheres-sample');
    check(sample.includes('escalate') && sample.includes('Повседневная жизнь') && !sample.includes('Без выбора'), 'образец: по строке на каждую отмеченную сферу, слово escalate');
    check((await p.textContent('#spheres-note')) === 'Если отмечено несколько, у каждого слова будет пример из одной из сфер' + '.' && !(await p.locator('#spheres-first, #spheres-status').count()), 'пояснение про несколько сфер; нет «Сохранено» и «Сначала слова»');
    check((await stored(p, 'english-tutor-settings')).spheres?.join() === 'tech,life' && await noOverflow(p), 'выбор применяется сразу');
    await p.goto(URL0);
    check((await p.locator('[data-track-row="sphere"] small').textContent()) === 'Разработка и IT, Повседневная жизнь', 'в строке «Примеры к словам» все выбранные сферы, и повседневная жизнь тоже');
    await p.goto(URL0 + '#/settings');
    check((await p.locator('#settings #spheres input').count()) === 3 && (await p.locator('#settings h3', { hasText: 'Примеры к словам' }).count()) === 1 && await p.isChecked('#sphere-tech'), '«Настройки»: тот же выбор сфер');
    await p.goto(URL0 + '#/progress');
    check((await texts(p, '.pg-track-title')).join() === 'База,Профессия,Продвинутый уровень', '«Прогресс» сгруппирован по трём направлениям');
    check((await p.locator('#pg-track-base #pg-words').count()) === 1 && (await p.locator('#pg-track-work #pg-idioms').count()) === 1 && (await p.locator('#pg-track-adv #pg-path').count()) === 1, 'слова в «Базе», идиомы в «Профессии», путь к C1 в «Продвинутом»');
    check(await noOverflow(p) && p.errors.length === 0, `без прокрутки и ошибок консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
  { // первый запуск
    const p = await newPage({ ...view, onboarding: true });
    await p.goto(URL0);
    await p.waitForSelector('#spheres');
    check(p.url().endsWith('#/spheres/first') && (await p.textContent('#wscreen h2')) === 'Ваша сфера', 'первый запуск: экран «Ваша сфера»');
    check((await p.textContent('#spheres-skip')) === 'Пропустить' && await noOverflow(p), 'кнопка «Пропустить», без прокрутки');
    await p.click('#spheres-skip');
    await p.waitForSelector('#home[data-ready]');
    await p.reload();
    await p.waitForSelector('#home[data-ready]');
    check(!p.url().includes('spheres') && (await p.locator('#track-base').count()) === 1, 'после пропуска экран не показывается повторно');
    await p.context().close();
  }
  { // есть прогресс — первый запуск не показываем
    const p = await newPage({ ...view, onboarding: true });
    await p.addInitScript(() => localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: { 'order-1': { stars: 3, runs: 1, at: 1 } } })));
    await p.goto(URL0);
    check(!p.url().includes('spheres') && (await p.locator('#track-base').count()) === 1, 'у ученика с прогрессом экран «Ваша сфера» не показывается');
    await p.context().close();
  }
}
