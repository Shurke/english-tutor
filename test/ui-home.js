// Главный экран в браузере (390×844): всё нужное выше сгиба, кнопка делает то, что на ней написано, урок продолжается.
import { dayOf } from '../js/srs.js';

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
  check((await p.locator('#home h2').allTextContents()).join() === 'Сегодня' && (await p.locator('#summary:visible').count()) === 0, 'на «Сегодня» один заголовок, у нового ученика сводки нет');
  check((await text('#goal-text')) === 'Сегодня 0 из 20 карточек' && (await p.locator('#goal-card .meter').count()) === 1, 'у нового ученика: 0 из 20 и полоска');
  check((await p.locator('#home', { hasText: 'Карточки — слова' }).count()) === 1 && (await p.locator('.goal-unit').count()) === 1, 'что такое карточки — сказано один раз');
  await tab('course');
  check((await p.locator('#course h2').allTextContents()).join() === 'База,Профессия,Продвинутый уровень', 'на «Курсе» три направления');
  const rows = await p.evaluate(() => [...document.querySelectorAll('#modules .row')].filter((r) => r.getBoundingClientRect().bottom <= document.querySelector('#tabs').getBoundingClientRect().top).length);
  check(rows >= 3, `на «Курсе» выше меню видно строк: ${rows}`);
  check((await p.locator('#modules .sec-bar').count()) === 0 && (await p.locator('#modules .status').allTextContents()).every((s) => /^\d+ (урок|слов|выражени|текст)[а-я]*( · 120 фраз)?$/.test(s))
    && (await text('[data-module="general"] .status')) === '12 уроков · 120 фраз', 'неначатые разделы: объём без полоски и без «Не начато»');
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
      items: [...document.querySelectorAll('#plan a')].map((a) => a.getAttribute('href')), next: document.querySelectorAll('#home .next').length,
    }));
    check(r.primary === 1 && !r.next && r.items.length <= 2 && !r.items.includes(r.main), `${label}: один главный шаг (${r.main}; ещё ${r.items.join(', ') || '—'})`);
  };
  await oneStep('новый ученик');
  check(await noOverflow(p), 'нет горизонтальной прокрутки');

  check((await text('#today-go')) === 'Изучить первые 20 слов', 'кнопка: «Изучить первые 20 слов»');
  await p.click('#today-go');
  await p.waitForSelector('#w-step');
  check(p.url().endsWith('#/w/verbs-1') && (await text('#w-step .phase')).includes('20 слов'), 'открывается колода из 20 слов');

  await home();
  await p.click('#plan [data-plan="lesson"]');
  await p.waitForSelector('#btn-next');
  await home();
  check((await text('#plan [data-plan="lesson"] b')) === 'Начать: Порядок слов', 'открыли и вышли — урок ещё не начат');
  await p.click('#plan [data-plan="lesson"]');
  await p.click('#btn-next');
  const count = await text('#lesson-count');
  await home();
  const go = await text('#today-go');
  check(go.startsWith('Продолжить: Порядок слов') && go.includes('Урок 1 из 8 · '), `после первого шага кнопка: ${go}`);
  await oneStep('начатый урок');
  await tab('course');
  check((await text('[data-module="order"] .status')) === 'В процессе · 0 из 8 уроков', 'раздел в процессе');
  await tab('home');
  await p.click('#today-go');
  await p.waitForSelector('#step');
  check((await text('#lesson-count')) === count, `урок продолжается с того же шага (${count})`);

  const d = new Date(), t = dayOf(d);
  await p.evaluate((t) => {
    localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: 0, days: { [t]: { c: 8, l: 0 }, [t - 1]: { c: 5, l: 0 } } }));
    localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { 'w:allocate': { box: 1, due: t, seen: 1, lapses: 0, last: t - 1 } }, newDay: 0, newCount: 0 }));
  }, t);
  await home();
  check((await text('#streak-text')) === 'Серия: 2 дня' && (await p.locator('#goal-card .meter').count()) === 1, 'с историей: серия и полоска цели');
  check((await text('#today-go')) === 'Повторить 1 карточку', 'кнопка называет число повторений');
  check((await p.locator('#summary [data-sum]').allTextContents()).join('|') === '8карточек сегодня|2дня подряд', 'сводка: только ненулевые числа, без уроков (их нет)');
  await oneStep('есть повторения');
  await tab('course');
  check((await text('[data-module="words"] .status')) === 'Выучено 0 из 1500', 'статус слов');
  check((await p.locator('#modules .sec-bar').count()) === 2, 'полоска только у начатых разделов');
  const icons = await p.locator('#modules .ico svg, #tools .ico svg').evaluateAll((els) => els.map((e) => e.dataset.name));
  check(icons.length === 16 && new Set(icons).size === 16, `значки разделов и инструментов не повторяются: ${icons.join(', ')}`);
  await p.evaluate((t) => localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: t, days: { [t]: { c: 24, l: 0 }, [t - 1]: { c: 5, l: 0 } } })), t);
  await home();
  check((await text('#goal-text')) === 'Цель на сегодня выполнена · серия 2 дня' && !(await p.locator('#streak-text').count()), 'цель выполнена: серия в той же строке');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
