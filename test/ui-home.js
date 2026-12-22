// Главный экран в браузере (390×844): всё нужное выше сгиба, кнопка делает то, что на ней написано, урок продолжается.
import { dayOf } from '../js/srs.js';
import { LESSONS } from '../js/lessons.js';
import todayTask from './today-task.js';

export default async function run({ newPage, URL0, check, noOverflow }) {
  console.log('Главный экран (test/ui-home.js)');
  const p = await newPage({ viewport: { width: 390, height: 844 } });
  const home = async () => { await p.goto(URL0); await p.reload(); await p.waitForSelector('#home[data-ready]'); };
  const text = async (sel) => (await p.textContent(sel)).trim();
  const tab = async (name) => { await p.click(`#tabs [data-tab="${name}"]`); await p.waitForSelector(`#${name}[data-ready]:not([hidden])`); };

  /** Пункт 6: у всех строк главного стрелка справа и один левый край заголовков. */
  const aligned = async (label) => {
    const r = await p.evaluate(() => [...document.querySelectorAll('.screen:not([hidden]) a.row')].map((a) => ({
      left: a.querySelector('.txt b').getBoundingClientRect().left, go: !!a.querySelector(':scope > .go svg[data-name="chevron"]'),
    })));
    const xs = r.map((x) => x.left);
    check(r.every((x) => x.go) && Math.max(...xs) - Math.min(...xs) <= 1, `${label}: ${r.length} строк со стрелкой, левый край ${Math.min(...xs)}–${Math.max(...xs)}`);
  };
  await home();
  const fold = await p.evaluate(() => ({
    today: document.querySelector('#today-box').getBoundingClientRect().bottom,
    tabs: document.querySelector('#tabs').getBoundingClientRect().top,
  }));
  check(fold.today < fold.tabs, `новый ученик: «Сегодня» целиком выше нижнего меню (${Math.round(fold.today)} < ${Math.round(fold.tabs)})`);
  check((await p.textContent('#home h1')) === 'Сегодня' && /^[а-я]+, \d{1,2} [а-я]+$/.test(await text('#today-date')), 'заголовок «Сегодня» и дата');
  check((await p.locator('#home h2').allTextContents()).join() === 'Последние 7 дней' && (await p.locator('.week li').last().getAttribute('class')) === 'is-today', 'у нового ученика один раздел — «Последние 7 дней», сегодня справа');
  check((await text('#goal-text')) === 'Сегодня: 0 из 20 заданий' && (await p.locator('.week li').count()) === 7 && !(await p.locator('.week .pen').count()) && !(await p.locator('#week-days').count()), 'у нового ученика: семь точек и 0 из 20');
  const first = await p.evaluate(() => ({ pv: document.querySelector('#today-preview')?.getAttribute('href') ?? null, head: !!document.querySelector('#today-head') }));
  check(!first.head && (first.pv === null || first.pv === '#/today'), 'занятие: над кнопкой задание этого занятия или ничего');
  await tab('course');
  check((await p.locator('#course h2').allTextContents()).join() === 'База,Профессия,Продвинутый уровень', 'на «Курсе» три направления');
  const rows = await p.evaluate(() => [...document.querySelectorAll('#modules .row')].filter((r) => r.getBoundingClientRect().bottom <= document.querySelector('#tabs').getBoundingClientRect().top).length);
  check(rows >= 3, `на «Курсе» выше меню видно строк: ${rows}`);
  check((await p.locator('#modules .status[data-badge]').allTextContents()).every((s) => /\d/.test(s)) && (await text('[data-module="general"] .status')) === '12 уроков · 120 фраз'
    && !(await p.locator('#modules .dash i.done').count()) && !(await p.locator('#modules .row svg:not([data-name="chevron"])').count()), 'неначатые разделы: объём, серые чёрточки, без значков');
  await tab('practice');
  check((await p.locator('#tools [data-tool]').evaluateAll((els) => els.map((e) => e.dataset.tool))).join() === 'quick,review,dictation,my', '«Практика»: быстрое занятие, повторение, диктант, мои фразы (проверка текста — в «Профессии»)');
  await aligned('практика');
  await tab('course');
  await aligned('курс');
  await tab('home');
  check((await p.locator('#modules .row[data-module]').evaluateAll((els) => els.map((e) => e.dataset.module))).join() === 'order,grammar,general,words,letters,idioms,advanced,reading', 'модули по направлениям: база, профессия, продвинутый уровень');
  check((await p.locator('#today-cp').count()) <= 1 && (await p.locator('#home .offer').count()) === 0, 'в «Сегодня» не больше одной строки-предложения');

  /** Главный шаг один, метки «Дальше» нет, второстепенных не больше двух и они не дублируют главный. */
  const oneStep = async (label) => {
    const r = await p.evaluate(() => ({
      primary: document.querySelectorAll('#home .btn.primary').length, main: document.querySelector('#today-go').getAttribute('href'),
      items: [...document.querySelectorAll('#plan a:not([data-plan="story"])')].map((a) => a.getAttribute('href')), next: document.querySelectorAll('#home .next').length,
    }));
    check(r.primary === 1 && !r.next && r.items.length <= 2 && !r.items.includes(r.main), `${label}: один главный шаг (${r.main}; ещё ${r.items.join(', ') || '—'})`);
  };
  await oneStep('новый ученик');
  await p.goto(URL0 + '#/l/order-1'); // нижняя кнопка — край в край с текстом
  if (await p.locator('.dock').count()) {
    const edges = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return [r('.dock .btn').left - r('#step').left, r('.dock .btn').right - r('#step').right]; });
    check(edges.every((d) => Math.abs(d) < .5), `нижняя кнопка по ширине текста (${edges.join(', ')})`);
  }
  await home();
  check(await noOverflow(p), 'нет горизонтальной прокрутки');

  check((await text('#today-go')) === 'Начать занятие', 'кнопка: «Начать занятие»');
  check((await p.locator('#plan [data-plan="lesson"]').count()) === 0 && (await p.locator('#plan [data-plan="story"]').count()) === 0, 'новому ученику под занятием ничего: ни неначатого урока, ни сериала');
  await p.click('#today-go');
  await p.waitForSelector('#c-step');
  check(p.url().endsWith('#/today'), 'открывается занятие');

  await p.goto(URL0 + `#/l/${LESSONS[0].id}`);
  await p.click('#btn-next');
  const count = await text('#lesson-count');
  await home();
  const go = await text('#plan [data-plan="lesson"] b');
  check(go === 'Продолжить: Порядок слов', `начатый урок под занятием: ${go}`);
  await oneStep('начатый урок');
  await tab('course');
  check((await text('[data-module="order"] .status')) === '0 из 8 уроков', 'раздел в процессе');
  await tab('home');
  await p.click('#plan [data-plan="lesson"]');
  await p.waitForSelector('#step');
  check((await text('#lesson-count')) === count, `урок продолжается с того же шага (${count})`);

  const d = new Date(), t = dayOf(d);
  await p.evaluate((t) => {
    localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: 0, days: { [t]: { c: 8, l: 0 }, [t - 1]: { c: 5, l: 0 } } }));
    localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { 'w:allocate': { box: 1, due: t, seen: 1, lapses: 0, last: t - 1 } }, newDay: 0, newCount: 0 }));
  }, t);
  await home();
  check((await p.locator('.week .pen.tick').count()) >= 1 && /с занятиями$/.test(await text('#week-days')) && !(await p.textContent('#goal-slot')).includes('Серия'), 'с историей: галочки за дни, серии нет');
  check((await text('#goal-text')) === 'Сегодня: 8 из 20 заданий', 'сегодня: 8 из 20 заданий');
  const pv = await p.evaluate(() => ({ text: document.querySelector('#today-preview')?.textContent, gap: !!document.querySelector('#today-preview .gap') }));
  check(!pv.gap || !/allocate/i.test(pv.text), `повторение в занятии: ответ не раскрыт (${pv.text ?? 'только кнопка'})`);
  check(/Сегодня 1 слово и выражение на повторение/.test(await text('#today-box')), 'объяснение называет число повторений');
  await oneStep('есть повторения');
  await tab('course');
  check((await text('[data-module="words"] .status')) === 'Выучено 0 из 1500', 'статус слов');
  check((await p.locator('[data-module="words"] .dash.line').count()) === 1 && (await p.locator('[data-module="order"] .dash i').count()) === 8, 'у карточного раздела сплошная линия, у уроков — чёрточки');
  await p.evaluate((t) => localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: t, days: { [t]: { c: 24, l: 0 }, [t - 1]: { c: 5, l: 0 } } })), t);
  await home();
  check((await text('#goal-text')) === 'Сегодня: 24 задания, цель выполнена', 'цель выполнена — сказано словами');

  // перерыв, «почему», перелом
  await p.route('**/js/turnarounds.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const list = () => [{ id: 'a', wrong: 'We need to discuss about the plan.', right: 'We need to discuss the plan.', ru: 'Нужно обсудить план.', wrongDay: ${t - 18}, rightDay: ${t - 1} }];` }));
  await home();
  await p.locator('#turn').scrollIntoViewIfNeeded(); // перо проводит, когда блок на экране
  await p.waitForSelector('#turn .pen');
  check((await p.locator('#turn .pen.strike').count()) >= 1 && (await p.locator('#turn .pen.under').count()) >= 1 && (await text('.turn-when')).endsWith('верный ответ вчера'), '«Раньше с ошибкой, теперь верно»: зачёркнуто, подчёркнуто, даты словами');
  await p.setViewportSize({ width: 375, height: 844 });
  await p.waitForTimeout(150);
  check(await p.evaluate(() => [...document.querySelectorAll('#turn p > span[lang]')].every((s) => [...s.querySelectorAll(':scope > .pen')].every((x) => x.getBoundingClientRect().right <= innerWidth))) && await noOverflow(p), 'при другой ширине штрих перерисован и не выходит за экран');
  // прокрутка вкладки сохраняется, повторное нажатие — наверх
  await p.setViewportSize({ width: 390, height: 600 });
  await tab('course');
  await p.evaluate(() => window.scrollTo(0, 300));
  await tab('practice');
  await tab('course');
  await p.waitForFunction(() => Math.abs(window.scrollY - 300) < 2);
  await p.evaluate(() => document.querySelector('#modules [data-module="order"]').click()); // без подкрутки к строке
  await p.waitForSelector('#module:not([hidden])');
  check((await text('#module .back')) === 'Курс', '«назад» из модуля называется «Курс»');
  await p.click('#module .back');
  await p.waitForFunction(() => !document.querySelector('#course').hidden && Math.abs(window.scrollY - 300) < 2);
  check(true, 'возврат на «Курс» восстанавливает прокрутку');
  await p.click('#tabs [data-tab="course"]');
  await p.waitForFunction(() => window.scrollY === 0);
  check(true, 'повторное нажатие активной вкладки прокручивает наверх');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
  await todayTask({ newPage, URL0, check, noOverflow });
}
