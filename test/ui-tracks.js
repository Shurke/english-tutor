// Три направления на главном экране, выбор сфер («Примеры к словам»), первый запуск, «Прогресс» по направлениям.
export default async function ({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Направления (test/ui-tracks.js)');
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const texts = (p, sel) => p.locator(sel).allTextContents().then((a) => a.map((t) => t.trim()));
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/course');
    check((await texts(p, '#course h2')).join() === 'База,Профессия,Продвинутый уровень', 'заголовки «Курса»: три направления');
    const rows = (id) => p.locator(`#track-${id} .row`).evaluateAll((els) => els.map((e) => e.dataset.module ?? e.dataset.trackRow));
    check((await rows('base')).join() === 'order,grammar,verbs,general,words', 'База: порядок слов, грамматика, неправильные глаголы, повседневный английский, слова');
    check((await rows('work')).join() === 'letters,idioms,check', 'Профессия: письма, идиомы, проверка текста');
    check((await rows('adv')).join() === 'advanced,reading,checkpoint', 'Продвинутый уровень: грамматика, чтение, контрольная');
    check((await p.textContent('#course-story b')) === 'Not Lost Yet' && (await p.locator('#course-story b').evaluate((e) => getComputedStyle(e).fontSize)) === '24px'
      && (await p.locator('#course-story').evaluate((e) => e.getBoundingClientRect().bottom < document.querySelector('#track-base').getBoundingClientRect().top)), 'сериал — отдельной строкой первым, над «Базой»');
    check((await p.locator('#tools [data-tool]').evaluateAll((e) => e.map((x) => x.dataset.tool))).join() === 'quick,review,dictation,my', 'в «Практике» нет того, что есть в направлениях');
    check((await p.locator('#course .card .card, #course .track .card').count()) === 0 && (await p.locator('.track').evaluateAll((e) => e.every((x) => getComputedStyle(x).borderTopWidth === '0px'))), 'направления разделены отступами, без рамок');
    check((await p.locator('[data-module="general"] b').textContent()) === 'Повседневный английский' && (await p.getAttribute('[data-module="general"]', 'href')) === '#/m/general', 'строка «Повседневный английский» ведёт на модуль');
    check(await noOverflow(p), 'главный без горизонтальной прокрутки');
    check(!(await p.locator('[data-track-row="sphere"]').count()), '«Примеры к словам» нет в «Курсе»: это настройка');
    await p.goto(URL0 + '#/spheres');
    await p.waitForSelector('#spheres');
    check((await texts(p, '#wscreen h1, #wscreen h2')).join() === 'Примеры к словам' && (await p.locator('#wscreen h1').count()) === 1, 'на экране выбора один заголовок: h1 «Примеры к словам»');
    check(p.url().endsWith('#/spheres') && (await p.locator('#spheres input').count()) === 3, 'экран выбора сфер: три пункта');
    check((await texts(p, '#spheres b')).join() === 'Разработка и IT,Рекрутмент и HR,Повседневная жизнь' && (await p.locator('#spheres .sub').last().textContent()).includes('быт'), 'пункты: IT, HR, повседневная жизнь с пояснением; «Общих примеров» нет');
    check((await p.textContent('#spheres-sample')).includes('Будут примеры из обычной деловой переписки') && (await p.locator('#spheres-sample li').count()) === 1, 'ничего не отмечено — один деловой образец');
    await p.check('#sphere-tech');
    await p.waitForFunction(() => document.querySelectorAll('#spheres-sample li').length === 1 && document.querySelector('#spheres-sample').textContent.includes('Разработка и IT'));
    check((await p.locator('.tick-row .pen.tick').count()) === 1, 'у выбранной сферы галочка ручкой');
    check(new Set(await p.locator('.tick-row').evaluateAll((e) => e.map((x) => Math.round(x.getBoundingClientRect().height)))).size <= 2
      && (await p.locator('.tick-slot').evaluateAll((e) => e.every((x) => x.offsetWidth === 24 && getComputedStyle(x).borderTopStyle === 'solid'))), 'у каждой строки квадрат 24px');
    await p.check('#sphere-life');
    await p.waitForFunction(() => document.querySelectorAll('#spheres-sample li').length === 2);
    const sample = await p.textContent('#spheres-sample');
    check(sample.includes('escalate') && sample.includes('Повседневная жизнь') && !sample.includes('Будут примеры'), 'образец: по строке на каждую отмеченную сферу, слово escalate');
    check(!(await p.locator('#spheres-first, #spheres-status').count()), 'нет «Сохранено» и «Сначала слова»');
    check((await stored(p, 'english-tutor-settings')).spheres?.join() === 'tech,life' && await noOverflow(p), 'выбор применяется сразу');
    await p.goto(URL0 + '#/settings');
    check((await p.locator('#settings h3').allTextContents()).join() === 'Тема,Сколько заданий в день,Быстрое занятие,Примеры к словам,Звук,Ваши данные', '«Настройки»: группы по порядку');
    check(await p.locator('#settings h3').evaluateAll((e) => e.every((x) => x.offsetHeight < 40)), 'заголовки групп без лишних отступов');
    check((await p.locator('#data-group #backup-save').count()) === 1 && (await p.locator('#data-group #btn-clear').count()) === 1, 'копия и очистка — в «Ваших данных»');
    check((await p.locator('#settings #spheres input').count()) === 3 && (await p.locator('#settings h3', { hasText: 'Примеры к словам' }).count()) === 1 && await p.isChecked('#sphere-tech'), '«Настройки»: тот же выбор сфер');
    await p.goto(URL0 + '#/progress/sections');
    check((await texts(p, '.pg-track-title')).join() === 'База,Профессия,Продвинутый уровень', '«Прогресс» сгруппирован по трём направлениям');
    check((await p.locator('#pg-track-base #pg-words').count()) === 1 && (await p.locator('#pg-track-work #pg-idioms').count()) === 1 && (await p.locator('#pg-track-adv #pg-lessons-adv').count()) === 1, 'слова в «Базе», идиомы в «Профессии», уроки в «Продвинутом»');
    check(await noOverflow(p) && p.errors.length === 0, `без прокрутки и ошибок консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
  for (const width of [390, 375]) { // первый запуск: три коротких экрана
    const p = await newPage({ ...view, viewport: { width, height: 844 }, onboarding: true });
    await p.goto(URL0);
    await p.waitForSelector('.first-sentence');
    const skip = () => p.locator('#first-skip').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top < 80 && innerWidth - r.right < 30 && r.height >= 44; });
    check(p.url().endsWith('#/spheres/first') && await skip(), `${width}: первый запуск, «Пропустить» справа вверху`);
    const boxes = await p.locator('.first-word').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, r.top]; }));
    check(boxes.length === 5 && boxes.every(([w, h]) => w >= 44 && h >= 44) && new Set(boxes.map((b) => b[2])).size === 1, `${width}: пять слов в одну строку, цели не меньше 44px`);
    check(await noOverflow(p) && !(await p.locator('#first-next').count()), `${width}: без прокрутки, «Дальше» появится после верного нажатия`);
    // как на устройстве без Avenir (и в CI): широкий запасной шрифт
    await p.addStyleTag({ content: 'html *, html [lang="en"] { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
    await p.evaluate(() => { location.hash = '#/'; location.hash = '#/spheres/first'; });
    await p.waitForSelector('.first-sentence');
    await p.waitForTimeout(100);
    check(new Set(await p.locator('.first-word').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))).size === 1 && await noOverflow(p), `${width}: с широким шрифтом тоже одна строка`);
    await p.click('.first-word >> text=agree');
    check((await p.textContent('#first-note')) === 'Это слово на месте. Посмотрите, где два глагола подряд.', 'другое слово: подсказка');
    await p.click('.first-word >> text=am');
    check((await p.locator('.first-word .pen.strike').count()) === 1 && (await p.textContent('#first-note')).startsWith('Agree уже глагол, am не нужно.'), 'верно: am зачёркнуто ручкой, объяснение');
    check((await p.locator('.first-right .pen.under').count()) === 2 && (await p.locator('.first-sentence').textContent()) === 'I am agree with you.' && await noOverflow(p), `${width}: остальное предложение подчёркнуто зелёным`);
    await p.click('#first-next');
    check((await p.textContent('.firstrun h1')) === 'О чём вам нужны примеры?' && await skip(), 'второй экран: выбор сферы');
    await p.check('#sphere-hr');
    await p.waitForFunction(() => document.querySelector('#spheres-sample').textContent.includes('Рекрутмент и HR'));
    check((await stored(p, 'english-tutor-settings')).spheres?.join() === 'hr' && await noOverflow(p), 'выбор сохранён, образец поменялся');
    // подпись на узком экране и с широким шрифтом может занять две строки: важно, что это флажки, в них легко попасть и всё видно
    const rows = await p.locator('.tick-row').evaluateAll((e) => e.map((row) => {
      const box = row.getBoundingClientRect(), hit = row.querySelector('input[type="checkbox"]')?.getBoundingClientRect();
      const inside = (r) => r.left >= box.left - .5 && r.right <= box.right + .5 && r.top >= box.top - .5 && r.bottom <= box.bottom + .5;
      const range = document.createRange();
      const whole = [...row.querySelectorAll('.txt, .txt b, .txt .sub, .tick-slot')].every((el) => {
        range.selectNodeContents(el);
        return el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1 && [el.getBoundingClientRect(), ...range.getClientRects()].every(inside);
      });
      return { target: !!hit && hit.width >= 44 && hit.height >= 44, whole };
    }));
    check((await p.locator('.pick-note').textContent()) === 'Можно выбрать несколько или ни одной.' && rows.length === 3 && await p.getByRole('checkbox').count() === 3 && await p.getByRole('checkbox', { checked: true }).count() === 1, `${width}: три флажка, отмечен один`);
    check(rows.every((r) => r.target), `${width}: область нажатия каждой строки не меньше 44px`);
    check(rows.every((r) => r.whole) && await noOverflow(p), `${width}: подписи и квадраты целиком, ничего не обрезано`);
    await p.click('#first-next');
    check((await p.textContent('.firstrun h1')) === 'С чего начать?' && (await p.getAttribute('#first-placement', 'href')) === '#/placement'
      && (await p.locator('#first-placement').evaluate((e) => e.offsetHeight)) <= 60 && (await p.getAttribute('#first-words', 'href')) === '#/w/verbs-1' && (await p.locator('.firstrun .btn.primary').count()) === 1 && await skip(), 'третий экран: тест слов, первые слова, просмотр');
    await p.click('#first-look');
    await p.waitForSelector('#home[data-ready]');
    await p.reload();
    await p.waitForSelector('#home[data-ready]');
    check(!p.url().includes('spheres') && !(await p.locator('#plan [data-plan="story"]').count()) && p.errors.length === 0, `второй раз не показывается; новичку сериал на «Сегодня» не предлагаем ${p.errors.join('; ')}`);
    await p.context().close();
  }
  { // есть прогресс — первый запуск не показываем
    const p = await newPage({ ...view, onboarding: true });
    await p.addInitScript(() => localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: { 'order-1': { stars: 3, runs: 1, at: 1 } } })));
    await p.goto(URL0);
    check(!p.url().includes('spheres') && (await p.locator('#track-base').count()) === 1, 'у ученика с прогрессом вводные экраны не показываются');
    check((await p.textContent('#plan [data-plan="story"] b')) === 'Not Lost Yet', 'после первого урока сериал — строкой на «Сегодня»');
    await p.context().close();
  }
}
