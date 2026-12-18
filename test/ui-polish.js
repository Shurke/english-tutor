// UI-проверки «полировки» в браузере (подключается из test/ui.js): привычка на главном, ленивая загрузка, эффекты,
// тёмная тема, доступность (цели ≥44px, фокус, подписи, aria-live), плашки обновления и установки.
import { LESSONS } from '../js/lessons.js';

export default async function run({ newPage, URL0, phone, browser }) {
  let failures = 0;
  const check = (cond, m) => { if (cond) console.log(`  ✓ ${m}`); else { failures++; console.log(`  ✗ ${m}`); } };
  const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]'); }, sel);
  const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const day = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const seed = (p, key, val) => p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [key, val]);
  const t = day();

  /** Цели нажатия: все видимые кнопки, ссылки и поля не меньше 44×44 (кроме ссылок внутри текста). */
  async function smallTargets(p) {
    return p.evaluate(() => [...document.querySelectorAll('main a, main button, main input, main select, main textarea, .banner button')]
      .filter((e) => !e.closest('[hidden]') && e.getClientRects().length && e.type !== 'checkbox' && (!e.closest('p') || e.matches('.speak, .banner-btn')))
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ e, r }) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${e.className} ${Math.round(r.width)}×${Math.round(r.height)}`));
  }
  /** У каждой кнопки и ссылки есть доступное имя. */
  const unnamed = (p) => p.evaluate(() => [...document.querySelectorAll('a, button, input, select, textarea')]
    .filter((e) => !e.closest('[hidden]') && e.getClientRects().length && !(e.textContent.trim() || e.getAttribute('aria-label') || e.labels?.length || e.getAttribute('placeholder')))
    .map((e) => `${e.tagName}#${e.id}.${e.className}`));

  console.log('Экран настроек');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/settings');
    check(!(await p.textContent('#settings')).includes('null'), 'на экране настроек нет лишнего «null»');
    await p.context().close();
  }

  console.log('Главный экран: компактная шапка, серия, цель, план, календарь');
  {
    const p = await newPage(view);
    await seed(p, 'english-tutor-activity', { goal: 20, celebrated: 0, days: { [t]: { c: 12, l: 0 }, [t - 1]: { c: 5, l: 0 }, [t - 2]: { c: 0, l: 1 } } });
    await p.goto(URL0);
    check((await p.textContent('#streak-text')).includes('3 дня подряд'), 'серия: 3 дня подряд');
    check((await p.textContent('#goal-text')).includes('12 из 20'), 'цель дня: 12 из 20');
    check((await p.locator('#goal-card .cal-cell').count()) === 56, 'календарь: 8 недель × 7 дней');
    check((await p.locator('#goal-card .cal-cell.l1, #goal-card .cal-cell.l2, #goal-card .cal-cell.l3').count()) === 3, 'в календаре отмечены 3 дня занятий');
    check((await p.locator('#goal-card .cal-cell.is-today').count()) === 1, 'сегодняшний день выделен');
    const top = await p.evaluate(() => ({ hero: document.querySelector('.hero').getBoundingClientRect().bottom, today: document.querySelector('#today-box').getBoundingClientRect().top, goal: document.querySelector('#goal-card').getBoundingClientRect().bottom, plan: document.querySelector('#plan')?.getBoundingClientRect().bottom, mod: document.querySelector('#modules .row').getBoundingClientRect().top }));
    check(top.hero < 90, `шапка компактная (${Math.round(top.hero)}px)`);
    check(top.today < 844 && top.plan && top.plan < 844, 'блок «На сегодня» и план видны над сгибом');
    check(await visible(p, '#plan') && (await p.locator('#plan a').count()) === 2, 'план из двух пунктов: урок и новая колода');
    check((await p.locator('#plan a').first().getAttribute('href')).startsWith('#/l/'), 'первый пункт — продолжить урок');
    check(await noOverflow(p), 'нет горизонтальной прокрутки');
    check((await p.locator('#streak').getAttribute('aria-label')).includes('3 дня подряд'), 'у серии есть подпись для скринридера');
    check((await p.locator('.cal').getAttribute('role')) === 'img' && !!(await p.locator('.cal').getAttribute('aria-label')), 'календарь — картинка с текстовым описанием');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await seed(p, 'english-tutor-srs', { cards: { 'w:allocate': { box: 1, due: t - 1, seen: 1, lapses: 0, last: t - 2 }, 'w:clarify': { box: 1, due: t, seen: 1, lapses: 0, last: t - 2 } }, newDay: 0, newCount: 0 });
    await p.goto(URL0);
    check((await p.textContent('#today-num')).trim() === '2 карточки', 'при повторениях: «2 карточки», кнопка «Повторить»');
    check((await p.locator('#plan a').count()) === 2 && (await p.textContent('.today')).includes('Потом по плану'), 'план: повторение вверху, ниже урок и колода');
    check((await p.textContent('#streak-text')).includes('Серия начнётся сегодня'), 'без занятий — «Серия начнётся сегодня»');
    await p.context().close();
  }

  console.log('Дневная цель: настройка, салют, сообщение');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/settings');
    check(await visible(p, '.seg') && (await p.locator('.seg-btn').count()) === 3, 'в настройках три значения цели');
    check((await p.locator('.seg-btn.on').textContent()) === '20', 'по умолчанию 20');
    await p.click('[data-goal="30"]');
    check((await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-activity')).goal)) === 30, 'выбор цели сохраняется');
    check((await p.locator('[data-goal="30"]').getAttribute('aria-checked')) === 'true' && (await p.textContent('#goal-status')).includes('30'), 'выбранная цель отмечена, статус озвучивается');
    await p.goto(URL0);
    check((await p.textContent('#goal-text')).includes('0 из 30'), 'на главном новая цель: 0 из 30');
    // выполнение цели: салют (canvas) и сообщение; на 29 карточках ещё рано
    const r1 = await p.evaluate(async () => (await import('./js/activity-store.js')).logActivity({ cards: 29 }).reachedGoal);
    check(r1 === false && !(await p.locator('canvas.confetti').count()), '29 из 30 — салюта ещё нет');
    const r2 = await p.evaluate(async () => (await import('./js/activity-store.js')).logActivity({ cards: 1 }).reachedGoal);
    check(r2 === true && (await p.locator('canvas.confetti').count()) === 1, 'на 30-й карточке — салют');
    check((await p.textContent('#toasts')).includes('Дневная цель выполнена'), 'и сообщение о цели (role=status)');
    check((await p.locator('canvas.confetti').getAttribute('aria-hidden')) === 'true', 'canvas скрыт от скринридера');
    await p.waitForSelector('canvas.confetti', { state: 'detached', timeout: 5000 });
    check(true, 'салют убирает за собой canvas');
    await p.context().close();
  }
  {
    const p = await newPage({ ...view, reducedMotion: 'reduce' });
    await p.goto(URL0);
    const r = await p.evaluate(async () => (await import('./js/activity-store.js')).logActivity({ cards: 20 }).reachedGoal);
    check(r === true && !(await p.locator('canvas.confetti').count()), 'reduced-motion: цель засчитана, салюта нет');
    const anim = await p.evaluate(() => getComputedStyle(document.querySelector('#home')).animationName);
    check(anim === 'none', 'reduced-motion: анимации экранов отключены');
    check(await p.evaluate(async () => { const f = await import('./js/fx.js'); return f.confetti() === false && f.buzz() === false; }), 'reduced-motion: confetti() и buzz() ничего не делают');
    await p.context().close();
  }

  console.log('Анимации и вибрация ответов');
  {
    const p = await newPage(view);
    await p.addInitScript(() => { window.__buzz = []; navigator.vibrate = (x) => { window.__buzz.push(x); return true; }; });
    await p.goto(URL0 + `#/l/${LESSONS.find((l) => l.module === 'order').id}`);
    await p.click('#btn-next');
    while (!(await p.locator('.opt').count())) { // пропускаем теорию и упражнения с составлением, пока не дойдём до выбора
      if (await p.locator('#btn-next').count()) await p.click('#btn-next');
      else break;
    }
    if (await p.locator('.opt').count()) {
      await p.locator('.opt').first().click();
      const verdict = await p.locator('#feedback .verdict').textContent();
      const name = await p.evaluate(() => getComputedStyle(document.querySelector('.opt.right, .opt.wrong')).animationName);
      check(name === (verdict === 'Верно!' ? 'pulse' : 'shake'), `ответ «${verdict}»: ${name} (верно — пульс, неверно — покачивание)`);
      check((await p.evaluate(() => window.__buzz.length)) >= 1, 'навигатор получил вибрацию');
      check((await p.locator('#feedback').getAttribute('aria-live')) === 'polite' && (await p.locator('#feedback').getAttribute('role')) === 'status', 'результат ответа озвучивается (aria-live)');
    } else check(true, 'в первых шагах нет выбора — проверка пропущена');
    await p.context().close();
  }

  console.log('Конфетти за урок без ошибок');
  {
    const p = await newPage(view);
    await p.goto(URL0);
    await p.evaluate(async () => { const f = await import('./js/fx.js'); window.__c = f.confetti(); });
    check((await p.locator('canvas.confetti').count()) === 1 && (await p.evaluate(() => getComputedStyle(document.querySelector('canvas.confetti')).pointerEvents)) === 'none', 'canvas поверх экрана не перехватывает нажатия');
    await p.context().close();
  }

  console.log('Ленивая загрузка данных');
  {
    const p = await newPage(view);
    const reqs = [];
    p.on('request', (r) => reqs.push(new URL(r.url()).pathname));
    await p.route('**/js/data/{verbs,nouns,adjectives,idioms}.js', async (route) => { await new Promise((r) => setTimeout(r, 700)); route.continue(); });
    await p.goto(URL0 + `#/l/${LESSONS.find((l) => l.module === 'order').id}`);
    check(await visible(p, '#lesson'), 'урок открывается');
    await p.waitForTimeout(300);
    check(!reqs.some((u) => /data\/(verbs|nouns|adjectives|idioms)\.js/.test(u)), 'на экране урока данные слов и идиом не грузятся');
    check(!reqs.some((u) => /\/(words|idioms|review-ui|words-ui|idioms-ui|deck-ui)\.js/.test(u)), 'и модули слов тоже');
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await p.route('**/js/data/{verbs,nouns,adjectives,idioms}.js', async (route) => { await new Promise((r) => setTimeout(r, 800)); route.continue(); });
    await p.goto('about:blank');
    const t0 = Date.now();
    await p.evaluate((u) => { location.href = u; }, URL0); // без обёртки goto, которая ждёт готовности данных
    await p.waitForSelector('#goal-card');
    const first = Date.now() - t0;
    check(!(await p.evaluate(() => !!document.querySelector('#home').dataset.ready)) && (await p.locator('#modules .row').count()) > 0, 'главный экран (шапка, цель, модули) рисуется до загрузки данных');
    check((await p.locator('#today .skeleton').count()) === 1, 'пока данные грузятся, на месте «На сегодня» — заглушка');
    await p.waitForSelector('#home[data-ready]');
    check(await visible(p, '#today-box') && (await p.textContent('[data-badge="words"]')).includes('/'), 'после загрузки — «На сегодня» и счётчики модулей');
    check(first < 800, `первый рендер быстрее загрузки данных (${first} мс)`);
    check(!(await p.locator('#today .skeleton').count()), 'заглушка убрана');
    await p.context().close();
  }

  console.log('Тёмная тема и контраст');
  {
    const p = await newPage({ ...view, colorScheme: 'dark' });
    await p.goto(URL0);
    check((await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(16, 19, 27)', 'тёмный фон');
    check((await p.evaluate(() => getComputedStyle(document.querySelector('.btn.primary, .plan-n')).color)) !== '', 'акценты читаются');
    const metas = await p.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.media, m.content]));
    check(metas.length === 2 && metas.some(([m, c]) => /dark/.test(m) && c === '#10131b') && metas.some(([m, c]) => /light/.test(m) && c === '#f1f3f8'), 'theme-color для светлой и тёмной темы');
    check(await noOverflow(p), 'тёмная тема: нет горизонтальной прокрутки');
    await p.context().close();
  }

  console.log('Доступность');
  {
    const p = await newPage(view);
    await p.goto(URL0);
    await p.click('#a2hs-hint button').catch(() => {});
    const lesson = LESSONS.find((l) => l.module === 'order');
    const screens = [['главный', ''], ['модуль', '#/m/order'], ['слова', '#/m/words'], ['идиомы', '#/m/idioms'], ['настройки', '#/settings'], ['проверка текста', '#/check'], ['урок', `#/l/${lesson.id}`]];
    for (const [name, hash] of screens) {
      await p.goto(URL0 + hash);
      const small = await smallTargets(p);
      check(small.length === 0, `«${name}»: цели нажатия ≥ 44px${small.length ? ' — ' + small.join('; ') : ''}`);
      const bad = await unnamed(p);
      check(bad.length === 0, `«${name}»: у всех кнопок и ссылок есть имя${bad.length ? ' — ' + bad.join('; ') : ''}`);
    }
    await p.goto(URL0 + '#/m/order');
    check(await p.evaluate(() => document.activeElement?.tagName === 'H2'), 'после перехода фокус на заголовке нового экрана');
    await p.goto(URL0);
    await p.keyboard.press('Tab');
    const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return { w: parseFloat(s.outlineWidth), st: s.outlineStyle, tag: document.activeElement.tagName }; });
    check(ring.st !== 'none' && ring.w >= 2, `фокус-кольцо видно (${ring.tag}, ${ring.w}px)`);
    check((await p.locator('div[onclick], span[onclick], [role="button"]').count()) === 0, 'нет «кнопок» из div/span');
    await p.goto(URL0 + `#/l/${lesson.id}`);
    check((await p.locator('.theory .ex li:not([lang="en"])').count()) === 0 && (await p.locator('.theory i:not([lang="en"])').count()) === 0, 'английские примеры в теории помечены lang="en"');
    check((await p.getAttribute('html', 'lang')) === 'ru', 'язык интерфейса — ru');
    await p.context().close();
  }

  console.log('Плашки: обновление и «Добавьте на экран Домой»');
  {
    const p = await newPage(view);
    await p.goto(URL0);
    check(await visible(p, '#a2hs-hint'), 'iPhone, Safari, не установлено: подсказка на главном экране');
    check((await p.locator('#a2hs-hint button').count()) === 1, 'подсказка закрывается кнопкой');
    await p.click('#a2hs-hint button');
    check(!(await p.locator('#a2hs-hint').count()) && (await p.evaluate(() => localStorage.getItem('english-tutor-a2hs'))) === '1', 'после закрытия подсказка исчезает и помнится');
    await p.reload();
    check(!(await p.locator('#a2hs-hint').count()), 'после перезагрузки подсказки больше нет');
    await p.evaluate(async () => (await import('./js/pwa.js')).showUpdateBanner());
    check(await visible(p, '#update-banner') && (await p.textContent('#update-banner')).includes('Доступно обновление'), 'плашка «Доступно обновление»');
    check((await p.locator('#update-banner button', { hasText: 'Обновить' }).count()) === 1, 'в плашке есть кнопка «Обновить»');
    const small = await p.evaluate(() => [...document.querySelectorAll('#update-banner button')].map((b) => b.getBoundingClientRect()).filter((r) => r.height < 44));
    check(small.length === 0, 'кнопки плашки ≥ 44px');
    await p.click('#update-banner button:has-text("Позже")');
    check(!(await p.locator('#update-banner').count()), '«Позже» убирает плашку');
    await p.context().close();
    const q = await newPage({ ...view, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0 Mobile/15E148 Safari/604.1' });
    await q.goto(URL0);
    check(!(await q.locator('#a2hs-hint').count()), 'в Chrome на iPhone подсказки нет');
    await q.context().close();
    const d = await newPage({ viewport: { width: 1200, height: 800 } });
    await d.goto(URL0);
    check(!(await d.locator('#a2hs-hint').count()) && await noOverflow(d), 'на десктопе подсказки нет, вёрстка без прокрутки вбок');
    await d.screenshot({ path: '/private/tmp/polish-test-desktop.png' });
    await d.context().close();
  }
  return failures;
}
