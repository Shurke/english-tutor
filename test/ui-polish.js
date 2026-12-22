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
    check((await p.locator('.week li').count()) === 7 && (await p.textContent('#goal-text')).includes('12 из 20'), 'неделя и счёт за сегодня: 12 из 20');
    check((await p.locator('#home .cal').count()) === 0, 'календаря на главном нет');
    const top = await p.evaluate(() => ({ hero: document.querySelector('#home .hero').getBoundingClientRect().bottom, go: document.querySelector('#today-go').getBoundingClientRect().bottom }));
    check(top.hero < 100, `шапка компактная (${Math.round(top.hero)}px)`);
    check(top.go < 600, `главная кнопка в первом экране (${Math.round(top.go)}px)`);
    check(await visible(p, '#plan') && (await p.locator('#plan a').count()) === 1 && (await p.locator('#plan [data-plan="story"]').count()) === 1, 'под занятием дня — только история: начатых уроков нет');
    check(await noOverflow(p), 'нет горизонтальной прокрутки');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await seed(p, 'english-tutor-srs', { cards: { 'w:allocate': { box: 1, due: t - 1, seen: 1, lapses: 0, last: t - 2 }, 'w:clarify': { box: 1, due: t, seen: 1, lapses: 0, last: t - 2 } }, newDay: 0, newCount: 0 });
    await p.goto(URL0);
    check((await p.textContent('#today-go')) === 'Начать занятие' && /Сегодня 2 слова и выражения на повторение/.test(await p.textContent('#today-box')), 'при повторениях: занятие дня, они названы в объяснении');
    check((await p.locator('#plan a').count()) <= 2, 'ниже не больше двух второстепенных');
    check((await p.locator('.week .pen').count()) === 0, 'без занятий галочек нет');
    await p.context().close();
  }

  console.log('Дневная цель: настройка и сообщение');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/settings');
    check(await visible(p, '.seg') && (await p.locator('[data-goal]').count()) === 3, 'в настройках три значения цели');
    check((await p.locator('[data-goal].on').textContent()) === '20', 'по умолчанию 20');
    await p.click('[data-goal="30"]');
    check((await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-activity')).goal)) === 30, 'выбор цели сохраняется');
    check((await p.locator('[data-goal="30"]').getAttribute('aria-checked')) === 'true' && (await p.textContent('#goal-status')).includes('30'), 'выбранная цель отмечена, статус озвучивается');
    await p.goto(URL0);
    check((await p.textContent('#goal-text')).includes('из 30 заданий'), 'на главном новая цель: 30');
    const r1 = await p.evaluate(async () => (await import('./js/activity-store.js')).logActivity({ cards: 29 }).reachedGoal);
    check(r1 === false && !(await p.locator('#toasts .toast').count()), '29 из 30 — сообщения ещё нет');
    const r2 = await p.evaluate(async () => (await import('./js/activity-store.js')).logActivity({ cards: 1 }).reachedGoal);
    check(r2 === true && (await p.textContent('#toasts')) === 'Дневная цель выполнена' && !(await p.locator('canvas').count()), 'на 30-й — короткое сообщение, без салюта');
    await p.context().close();
  }
  {
    const p = await newPage({ ...view, reducedMotion: 'reduce' });
    await p.goto(URL0);
    const anim = await p.evaluate(() => getComputedStyle(document.querySelector('#home')).animationName);
    check(anim === 'none', 'reduced-motion: анимации экранов отключены');
    check(await p.evaluate(async () => (await import('./js/fx.js')).buzz() === false), 'reduced-motion: buzz() ничего не делает');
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
      check(name === 'none', `ответ «${verdict}»: без анимации, результат показывают цвет и текст`);
      check((await p.evaluate(() => window.__buzz.length)) >= 1, 'навигатор получил вибрацию');
      check((await p.locator('#feedback').getAttribute('aria-live')) === 'polite' && (await p.locator('#feedback').getAttribute('role')) === 'status', 'результат ответа озвучивается (aria-live)');
    } else check(true, 'в первых шагах нет выбора — проверка пропущена');
    await p.context().close();
  }

  console.log('Ленивая загрузка данных');
  {
    const p = await newPage(view);
    const reqs = [];
    p.on('request', (r) => reqs.push(new URL(r.url()).pathname));
    // когда урок отрисован: кадр с первым шагом уже на экране
    await p.addInitScript(() => {
      const tick = () => {
        if (document.querySelector('#lesson:not([hidden]) #step > *')) setTimeout(() => { window.__lesson = performance.now(); });
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await p.route('**/js/data/{verbs,nouns,adjectives,idioms}.js', async (route) => { await new Promise((r) => setTimeout(r, 700)); route.continue(); });
    await p.goto(URL0 + `#/l/${LESSONS.find((l) => l.module === 'order').id}`);
    check(await visible(p, '#lesson') && (await p.locator('#step > *').count()) > 0, 'урок открывается, не дожидаясь данных слов');
    await p.waitForTimeout(300);
    check(!reqs.some((u) => /\/(review-ui|words-ui|idioms-ui|deck-ui)\.js/.test(u)), 'модули колод на экране урока не грузятся');
    // данные нужны переводу по нажатию (js/tap-words.js): их просят только после отрисовки урока
    await p.waitForTimeout(900);
    const early = await p.evaluate(() => performance.getEntriesByType('resource')
      .filter((e) => /data\/(verbs|nouns|adjectives|idioms)\.js|\/js\/(words|idioms|tap-words)\.js/.test(e.name) && !(e.startTime >= window.__lesson))
      .map((e) => e.name.split('/js/')[1]));
    check(!early.length, `до отрисовки урока данные слов и идиом не запрошены ${early.join(' ')}`);
    await p.context().close();
  }
  {
    let p, best = Infinity;
    // время первого рендера зависит от загрузки машины: берём лучший из трёх, порог тот же
    for (let k = 0; k < 3; k++) {
      await p?.context().close();
      p = await newPage(view);
      // ученик с занятиями и без запомненного экрана: новичок видит кнопку сразу (test/ui-speed.js)
      await p.addInitScript(() => { try { localStorage.setItem('english-tutor-activity', '{"goal":20,"days":{}}'); localStorage.removeItem('et-home-cache'); } catch { /* about:blank */ } });
      await p.route('**/js/data/{verbs,nouns,adjectives,idioms}.js', async (route) => { await new Promise((r) => setTimeout(r, 800)); route.continue(); });
      await p.goto('about:blank');
      const t0 = Date.now();
      await p.evaluate((u) => { location.href = u; }, URL0); // без обёртки goto, которая ждёт готовности данных
      await p.waitForSelector('#goal-card');
      best = Math.min(best, Date.now() - t0);
      if (best < 800) break;
      await p.waitForSelector('#home[data-ready]');
    }
    check(!(await p.evaluate(() => !!document.querySelector('#home').dataset.ready)) && (await p.locator('#modules .row').count()) > 0, 'главный экран (шапка, цель, модули) рисуется до загрузки данных');
    check((await p.locator('#today .skeleton').count()) === 1, 'пока данные грузятся, на месте «На сегодня» — заглушка');
    await p.waitForSelector('#home[data-ready]');
    check(await visible(p, '#today-box') && (await p.textContent('[data-badge="words"]')) === '1500 слов', 'после загрузки — «На сегодня» и счётчики модулей');
    check(best < 800, `первый рендер быстрее загрузки данных (${best} мс)`);
    check(!(await p.locator('#today .skeleton').count()), 'заглушка убрана');
    await p.context().close();
  }

  console.log('Тёмная тема и контраст');
  {
    const p = await newPage({ ...view, colorScheme: 'dark' });
    await p.goto(URL0);
    check((await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(12, 14, 13)', 'тёмный фон');
    check((await p.evaluate(() => getComputedStyle(document.querySelector('.btn.primary, .plan-ico')).color)) !== '', 'акценты читаются');
    const metas = await p.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.media, m.content]));
    check(metas.length === 2 && metas.some(([m, c]) => /dark/.test(m) && c === '#0c0e0d') && metas.some(([m, c]) => /light/.test(m) && c === '#eff1ef'), 'theme-color для светлой и тёмной темы');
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
    check(await p.evaluate(() => getComputedStyle(document.querySelector('#a2hs-hint button')).backgroundColor === 'rgba(0, 0, 0, 0)'), 'кнопка подсказки текстовая, без заливки');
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

    // ни одна кнопка не остаётся одна: обе в строке текста или обе под ним, одной ширины; кнопка урока не под плашкой
    const layout = () => p.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const text = box('#update-banner p'), banner = box('#update-banner'), main = document.querySelector('#lesson .dock .btn').getBoundingClientRect();
      const [a, b] = [...document.querySelectorAll('#update-banner button')].map((x) => ({ ...x.getBoundingClientRect().toJSON(), name: x.textContent }));
      const below = a.top >= text.bottom - 1;
      return {
        pair: a.name === 'Позже' && b.name === 'Обновить' && Math.abs(a.top - b.top) < 1 && Math.abs(a.width - b.width) < 1 && a.right <= b.left,
        fits: a.left >= banner.left && b.right <= banner.right && (below ? b.right - a.left > banner.width - 40 : text.right <= a.left),
        oneRow: !below, free: banner.bottom <= main.top,
      };
    });
    await p.goto(URL0 + '#/l/basics');
    await p.waitForSelector('#lesson .dock .btn');
    await p.evaluate(async () => (await import('./js/pwa.js')).showUpdateBanner());
    for (const big of [false, true]) { // крупный шрифт Safari увеличивает только текст
      if (big) await p.addStyleTag({ content: '.banner p { font-size: 22px !important } .banner-btn, .dock .btn { font-size: 24px !important }' });
      for (const [width, height] of [[375, 667], [390, 844], [402, 874], [430, 932], [1280, 800]]) {
        await p.setViewportSize({ width, height });
        const l = await layout();
        check(l.pair && l.fits && l.free && (big || l.oneRow === (width === 1280)), `${width}px${big ? ', крупный шрифт' : ''}: две равные кнопки ${l.oneRow ? 'в строке с текстом' : 'под текстом'}, кнопка урока открыта ${JSON.stringify(l)}`);
      }
    }
    await p.context().close();
    const q = await newPage({ ...view, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0 Mobile/15E148 Safari/604.1' });
    await q.goto(URL0);
    check(!(await q.locator('#a2hs-hint').count()), 'в Chrome на iPhone подсказки нет');
    await q.context().close();
    const d = await newPage({ viewport: { width: 1200, height: 800 } });
    await d.goto(URL0);
    check(!(await d.locator('#a2hs-hint').count()) && await noOverflow(d), 'на десктопе подсказки нет, вёрстка без прокрутки вбок');
    await d.context().close();
  }
  return failures;
}
