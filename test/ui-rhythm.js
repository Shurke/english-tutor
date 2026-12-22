// Ритм ответа: быстрые нажатия, Enter, перо без движения, полоса занятия, перелёт слова, звуки и их переключатель.
import { LESSONS } from '../js/lessons.js';

export default async function run({ newPage, URL0, phone, check, noOverflow }) {
  console.log('Ритм ответа (test/ui-rhythm.js)');
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await p.goto(URL0);
  const show = (steps) => p.evaluate(async (list) => {
    const { renderStepExercise } = await import('./js/step-ui.js');
    const host = document.createElement('div');
    host.id = 't';
    document.body.replaceChildren(host);
    window.__got = [];
    let i = 0;
    const next = () => {
      host.replaceChildren();
      if (i < list.length) renderStepExercise(host, list[i++], { onAnswer: (ok) => window.__got.push(ok), onNext: next });
    };
    next();
  }, steps);
  const choose = { goal: 'choose', text: 'Я согласен.', options: ['I am agree.', 'I agree.'], answer: 1, explain: 'x' };

  // ответ и «Дальше» подряд, быстрее любой анимации
  await show([choose, choose, choose]);
  const t0 = Date.now();
  await p.evaluate(() => { for (let k = 0; k < 3; k++) { document.querySelector('.opt[data-i="0"]').click(); document.querySelector('#btn-next').click(); } });
  check((await p.evaluate(() => window.__got.join())) === 'false,false,false' && (await p.locator('#t > *').count()) === 0 && Date.now() - t0 < 1000, 'ответ и «Дальше» подряд не ломают ход');

  // Enter ведёт дальше; на экране вместо слов перо
  await show([choose, { goal: 'translate', ru: 'Да.', answers: ['Yes.'], explain: 'x' }]);
  await p.click('.opt[data-i="0"]');
  const seen = await p.evaluate(() => ({
    verdict: document.querySelector('.verdict').getBoundingClientRect().width,
    text: document.querySelector('#feedback').textContent,
    strike: !!document.querySelector('.opt.wrong .pen.strike'), under: !!document.querySelector('.opt.right .pen.under'),
    bar: getComputedStyle(document.querySelector('.opt.wrong')).backgroundColor === getComputedStyle(document.querySelector('.opt.right')).backgroundColor,
  }));
  check(seen.verdict <= 1 && seen.text.startsWith('Неверно.Правильно: I agree.') && seen.strike && seen.under && seen.bar, `неверный ответ: перо на вариантах, слова только для озвучки (${seen.text})`);
  await p.keyboard.press('Enter');
  await p.waitForSelector('#typed');
  await p.fill('#typed', 'yes');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#feedback.right');
  check((await p.locator('.dock #btn-next').count()) === 1, '«Дальше» в нижней панели');
  await p.keyboard.press('Enter');
  check((await p.locator('#t > *').count()) === 0, 'Enter проверяет и ведёт дальше');

  // перелёт слова прерывается следующим нажатием
  await show([{ goal: 'order', ru: 'Я согласен.', words: ['agree', 'I'], end: '.', answers: ['I agree.'], explain: 'x' }]);
  await p.evaluate(() => { const w = (i) => document.querySelector(`.tok[data-w="${i}"]`); for (const i of [0, 1, 0, 1, 1, 0]) w(i).click(); });
  check((await p.locator('#answer .tok').allTextContents()).join(' ') === 'I agree' && (await p.locator('#bank button').count()) === 0, 'быстрые нажатия по словам: предложение собрано верно');

  // полоса занятия
  const bar = await p.evaluate(async () => {
    const { sessionBar } = await import('./js/session-bar.js');
    const t = sessionBar('#/', 'c');
    document.body.append(t.header);
    t.set(0, 3); t.mark(true); t.set(1, 3); t.mark(false); t.set(2, 3);
    const dashes = [...t.el.querySelectorAll('i')].map((x) => x.className).join();
    const label = t.el.getAttribute('aria-label'), close = t.header.querySelector('a').getBoundingClientRect();
    t.set(10, 41);
    return { dashes, label, solid: t.el.querySelectorAll('i').length === 1, size: Math.min(close.width, close.height), count: t.el.textContent };
  });
  check(bar.dashes === 'right,wrong,cur' && bar.label === 'Задание 3 из 3' && bar.solid && bar.size >= 44 && bar.count === '11 / 41', `полоса занятия: ${JSON.stringify(bar)}`);

  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);

  // звук: контекст есть после касания, ошибок нет; переключатель пишет поле sounds
  await p.goto(URL0 + '#/settings');
  await p.reload(); // прежние проверки заменили содержимое страницы
  p.errors.length = 0; // и переход по адресу на такой странице — не ошибка приложения
  await p.waitForSelector('#sound-on');
  check(await p.isChecked('#sound-on'), 'звуки ответов по умолчанию включены');
  await p.click('#sound-on');
  check((await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-settings')).sounds)) === false, 'выключенные звуки записаны в настройки');
  await p.click('#sound-on');
  await p.evaluate(async () => { const s = await import('./js/sound.js'); s.penRight(); s.penWrong(); });
  check(await noOverflow(p), 'настройки без горизонтальной прокрутки');

  // названия занятия на экране нет, но озвучке оно есть
  await p.goto(URL0 + `#/l/${LESSONS[0].id}`);
  await p.waitForSelector('#step > *');
  check((await p.evaluate(() => document.querySelector('#lesson-title').getBoundingClientRect().width)) <= 1 && (await p.textContent('#lesson-title')) === LESSONS[0].title, 'название урока только для озвучки');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();

  // правки по снимкам: transform одной строкой, черта у стоящих верно, пропуск в выборе слова, рамка фокуса
  const s = await newPage({ ...phone, viewport: { width: 375, height: 667 } });
  await s.goto(URL0);
  const draw = (kind, data) => s.evaluate(async ([k, d]) => {
    const host = document.createElement('div');
    host.id = 'w-step';
    const main = document.createElement('main');
    main.append(host);
    document.body.replaceChildren(main);
    document.body.className = ''; // как на экране занятия: без вкладок
    const hooks = { onAnswer: () => {}, onNext: () => {} };
    if (k === 'step') (await import('./js/step-ui.js')).renderStepExercise(host, d, hooks);
    else {
      const W = await import('./js/words.js');
      const ex = W.makeExercise('w:allocate', d);
      window.__answer = ex.answer;
      (await import('./js/exercise-ui.js')).renderExercise(host, d === 'en-ru' ? W.toRecall(ex, 5, 'allocate') : ex, hooks);
    }
  }, [kind, data]);
  const oneLine = () => s.evaluate(() => {
    const line = document.querySelector('.tf-line'), sides = [...line.querySelectorAll('.tf-side')];
    return sides.length === 2 && sides.every((x) => getComputedStyle(x).display === 'inline') && line.getBoundingClientRect().height < 110;
  });
  await draw('step', { goal: 'transform', text: 'x', key: 'need', before: 'You', after: 'reply.', answers: ['need not'], explain: 'x' });
  check(await oneLine(), 'transform до ответа: начало, поле и конец в одной строке');
  await s.fill('#typed', 'need not');
  await s.press('#typed', 'Enter');
  check(await oneLine(), 'transform после ответа: одно предложение в строку');
  const ring = () => s.evaluate(() => [document.activeElement.id, getComputedStyle(document.activeElement).outlineStyle].join());
  check((await ring()) === 'btn-next,none', `после ответа с клавиатуры «Дальше» в фокусе без рамки (${await ring()})`);
  await s.keyboard.press('Tab');
  await s.keyboard.press('Shift+Tab');
  check((await ring()) !== 'btn-next,none' && (await ring()).startsWith('btn-next'), `после Tab рамка фокуса видна (${await ring()})`);

  await draw('step', { goal: 'arrange', task: 'x', items: ['A one.', 'B two.', 'C three.'], sentences: ['B two.', 'A one.', 'C three.'], explain: 'x' });
  for (const i of [0, 1, 2]) await s.click(`.arr-item[data-i="${i}"]`);
  await s.click('#btn-check');
  const lines = await s.evaluate(() => [...document.querySelectorAll('.arr-item')].map((b) => [!!b.querySelector('.pen.under'), !!b.querySelector('.arr-was .pen.strike')].join('/')));
  check(lines.join() === 'false/true,false/true,true/false', `arrange: черта только у стоящего верно, у переставленных зачёркнут номер (${lines})`);

  await draw('word', 'cloze');
  await s.click(`.opt[data-i="${await s.evaluate(() => (window.__answer + 1) % 4)}"]`);
  const gap = await s.evaluate(() => ({
    text: document.querySelector('.cloze .filled')?.textContent, under: !!document.querySelector('.cloze .filled .pen.under'),
    repeated: !!document.querySelector('#feedback .wc-ex'), height: document.documentElement.scrollHeight, y: window.scrollY,
  }));
  check(gap.text === 'allocated' && gap.under && !gap.repeated, `выбор слова: в пропуске верная форма, пример не повторён (${gap.text})`);
  // с Avenir Next — строго; без него (CI на Linux) запасной шрифт шире, допускаем одну лишнюю строку
  const avenir = await s.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d');
    const width = (font) => { c.font = font; return c.measureText('We have allocated more of this budget').width; };
    return width('32px "Avenir Next", monospace') !== width('32px monospace');
  });
  const limit = 667 + (avenir ? 0 : 32);
  check(gap.y === 0 && gap.height <= limit, `на 375×667 разбор помещается без прокрутки (${gap.height} из ${limit})`);

  await draw('word', 'en-ru');
  await s.click('#btn-show');
  check((await s.evaluate(() => getComputedStyle(document.querySelector('.answer-card .wc-tr')).fontSize)) === '20px', '«Вспомните перевод»: перевод 20px');

  await draw('step', { goal: 'upgrade', task: 'x', text: 'Send it.', must: [], models: ['Could you send it?'], checklist: ['x'] });
  await s.fill('#upgrade-text', 'Please send it.');
  await s.click('#btn-check');
  await s.click('#btn-nomatch');
  check((await s.locator('#upgrade-issues').count()) === 0, 'upgrade при ошибке: без замечаний строки проверки нет');
  check(s.errors.length === 0, `нет ошибок в консоли ${s.errors.join('; ')}`);
  await s.context().close();

  // без анимаций штрихи сразу на месте
  const q = await newPage({ ...phone, reducedMotion: 'reduce' });
  await q.goto(URL0);
  const anims = await q.evaluate(async () => {
    const { renderStepExercise } = await import('./js/step-ui.js');
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    renderStepExercise(host, { goal: 'choose', text: 'x', options: ['a b', 'c d'], answer: 1, explain: 'x' }, { onAnswer: () => {}, onNext: () => {} });
    host.querySelector('.opt').click();
    return { n: document.getAnimations().length, pens: host.querySelectorAll('.pen').length };
  });
  check(anims.n === 0 && anims.pens === 2, `reduced motion: два штриха без анимации (${JSON.stringify(anims)})`);
  await q.context().close();
}
