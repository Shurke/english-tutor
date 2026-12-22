// UI-проверки модуля «Слова» и повторений: подключается из test/ui.js, получает браузер и помощники.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LISTS, decks, getWord } from '../js/words.js';

const SHOTS = join(tmpdir(), 'english-tutor-shots');
mkdirSync(SHOTS, { recursive: true });

export default async function run({ browser, URL0, newPage, phone }) {
  let failures = 0;
  const check = (cond, m) => { if (cond) console.log(`  ✓ ${m}`); else { failures++; console.log(`  ✗ ${m}`); } };
  const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]'); }, sel);
  const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const srsOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || 'null'));
  // «сегодня» в тех же числах, что у приложения (локальный день браузера = локальный день node: одна машина)
  const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const view = { ...phone, viewport: { width: 375, height: 667 } };

  /** Ответить на текущее упражнение; wrong — неверно. Возвращает true, если это было упражнение, и дальше по «Дальше». */
  async function answer(p, wrong = false) {
    const id = await p.evaluate(() => null);
    void id;
    const typed = await p.locator('#typed').count();
    if (await p.locator('#btn-show').count()) { // «Вспомните перевод»: оценка своими силами, разбора после неё нет
      await p.click('#btn-show');
      await p.click(wrong ? '#btn-forgot' : '#btn-knew');
      return wrong ? 'Неверно.' : 'Верно';
    }
    let word;
    if (typed) {
      // по переводу находим слово в данных
      const ru = await p.locator('.stem-text, .tf-hint').first().textContent(); // уровень 3: слово в предложении, перевод — под ним
      word = LISTS.flatMap((l) => l.items).find((x) => x.ru === ru).w;
      await p.fill('#typed', wrong ? 'zzzz' : `  ${word.toUpperCase()} `);
      await p.click('#btn-check');
    } else {
      // выбор: определяем верный вариант по данным
      const stem = (await p.locator('.stem-text').count()) ? await p.locator('.stem-text').textContent() : null;
      const all = LISTS.flatMap((l) => l.items);
      const opts = await p.locator('.opt').allTextContents();
      let right;
      if (stem && all.find((x) => x.w === stem)) right = all.find((x) => x.w === stem).ru; // en→ru
      else if (stem) right = all.find((x) => x.ru === stem).w; // ru→en
      else { // cloze: верно то слово, которое встречается в примере в какой-то форме
        const [before, after] = (await p.locator('.cloze').textContent()).split(/\u2003+/);
        right = opts.find((o) => all.find((x) => x.w === o && x.ex.startsWith(before) && x.ex.endsWith(after)));
      }
      const idx = wrong ? opts.findIndex((o) => o !== right) : opts.indexOf(right);
      await p.locator('.opt').nth(idx).click();
    }
    await p.waitForSelector('#feedback');
    const verdict = await p.textContent('#feedback .verdict');
    await p.click('#btn-next');
    return verdict;
  }

  console.log('Главный экран: блок «На сегодня»');
  {
    const p = await newPage(view);
    await p.goto(URL0);
    check(await visible(p, '#today-box'), 'блок «На сегодня» есть на главном экране');
    check((await p.textContent('#today-go')) === 'Начать занятие', 'без карточек — занятие дня');
    await p.goto(URL0 + '#/course');
    check((await p.locator('#modules a.row[data-module="words"] .status').textContent()) === '1500 слов', 'модуль «Слова» не начат: объём');
    // карточки: две просрочены, одна на завтра
    const t = today();
    await p.evaluate((t) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: {
      'w:allocate': { box: 1, due: t - 2, seen: 1, lapses: 0, last: t - 3 }, 'w:clarify': { box: 4, due: t, seen: 3, lapses: 0, last: t - 16 }, 'w:delegate': { box: 2, due: t + 1, seen: 1, lapses: 0, last: t - 2 } }, newDay: 0, newCount: 0 })), t);
    await p.reload();
    check(/Сегодня 2 слова и выражения на повторение/.test(await p.textContent('#today-box')), 'две карточки к повторению названы в объяснении занятия');
    check(await noOverflow(p), 'блок помещается в 375px');
    await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, 'words-home.png') });
    // всё повторено
    await p.evaluate((t) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: {
      'w:allocate': { box: 2, due: t + 3, seen: 1, lapses: 0, last: t }, 'w:clarify': { box: 4, due: t + 1, seen: 3, lapses: 0, last: t }, 'w:delegate': { box: 2, due: t + 1, seen: 1, lapses: 0, last: t } }, newDay: 0, newCount: 0 })), t);
    await p.reload();
    check((await p.textContent('#today-box')).includes('Повторять сегодня нечего'), 'если всё повторено — так и сказано');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Экран модуля «Слова»');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/course');
    await p.click('#modules a.row[data-module="words"]');
    await p.waitForSelector('.wlist-title'); // экран «Слова» грузится по требованию
    check((await p.locator('.wlist-title').count()) === 3, 'три списка: глаголы, существительные, прилагательные');
    check((await p.locator('[data-deck]').count()) === 75, '75 колод (по 25 в каждом списке)');
    check((await p.locator('[data-list="verbs"] [data-deck]').first().textContent()).includes('allocate'), 'у колоды видны первое и последнее слова');
    check(await noOverflow(p), 'список колод помещается в 375px');
    await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, 'words-module.png') });
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Новая колода от начала до конца');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/w/nouns-1');
    await p.waitForSelector('#w-step');
    const deck = decks('nouns')[0];
    const total = deck.ids.length;
    // знакомство: 20 карточек
    let shot = false;
    for (let k = 0; k < total; k++) {
      const it = getWord(deck.ids[k]);
      const word = (await p.locator('.stem-text').textContent()).trim();
      if (word !== it.w) { check(false, `знакомство: ожидалось «${it.w}», показано «${word}»`); break; }
      if (it.unc && k < 6) check(await visible(p, '.unc'), `${it.w}: для неисчисляемого есть пометка`);
      if (!shot) { shot = true; check((await p.locator('.wc-ex mark').textContent()).length > 0 && (await p.locator('.chips li').count()) >= 2, 'пример с выделенным словом и коллокации'); check(await noOverflow(p), 'знакомство помещается в 375px'); await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, 'words-intro.png') }); }
      await p.click('#btn-next');
    }
    check((await p.textContent('#w-count')).trim() === `21 / ${total * 4}`, `после знакомства счётчик «21 / ${total * 4}»`);
    check((await srsOf(p)) === null, 'пока урок не завершён, повторения не созданы');
    // упражнения: 60, одно — с ошибкой
    let verdicts = [], first = true, typedSeen = 0, choiceSeen = 0, clozeSeen = 0;
    for (let k = 0; k < total * 3; k++) {
      if (await p.locator('#typed').count()) typedSeen++; else if (await p.locator('.cloze').count()) { clozeSeen++; choiceSeen++; } else choiceSeen++;
      if (first) { check(!(await p.textContent('#w-step')).includes('null'), 'в упражнении нет лишнего текста «null»'); check(await noOverflow(p), 'упражнение помещается в 375px'); await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, 'words-ex.png') }); }
      verdicts.push(await answer(p, first));
      first = false;
    }
    check(verdicts[0] === 'Неверно.' && verdicts.slice(1).every((v) => v === 'Верно'), 'первый ответ неверный, остальные верные');
    check(typedSeen === total && clozeSeen >= 8 && choiceSeen === total * 2, `3 круга: ввод ${typedSeen}, выбор ${choiceSeen}, из них «вставить слово» ${clozeSeen}`);
    // повтор ошибки
    check(await visible(p, '.phase') && (await p.textContent('.phase')).includes('ошибки'), 'в конце повторяется упражнение с ошибкой');
    check((await answer(p)) === 'Верно', 'повтор пройден');
    await p.waitForSelector('#deck-done');
    check(/^\d+ из \d+ верно$/.test(await p.textContent('#deck-done')), 'итог колоды: сколько верно (была одна ошибка)');
    const st = await srsOf(p), t = today();
    const ids = Object.keys(st.cards);
    check(ids.length === total && ids.every((id) => st.cards[id].box === 1 && st.cards[id].due === t + 1), `все ${total} слов в повторениях: коробка 1, срок — завтра`);
    check(st.newCount === total && st.newDay === t, 'учтены новые слова за день');
    await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, 'words-done.png') });
    // лимит: вторая и третья колоды тоже вводятся, четвёртая — нет (40 в день)
    await p.goto(URL0 + '#/m/words');
    check((await p.locator('[data-deck="nouns-1"].done').count()) === 1, 'колода отмечена пройденной');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Лимит новых слов в день');
  {
    const p = await newPage(view);
    await p.goto(URL0);
    const t = today();
    const cards = {};
    for (const w of ['allocate', 'clarify']) cards['w:' + w] = { box: 1, due: t + 1, seen: 0, lapses: 0, last: t };
    await p.evaluate(([t, cards]) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards, newDay: t, newCount: 40 })), [t, cards]);
    await p.goto(URL0 + '#/w/adjectives-1');
    await p.reload();
    check((await p.textContent('#wscreen')).includes('Лимит на сегодня') && !(await p.locator('#w-step').count()), 'при исчерпанном лимите новая колода не открывается');
    await p.goto(URL0 + '#/m/words');
    check(await visible(p, '#new-left'), 'на экране модуля сказано про лимит');
    await p.context().close();
  }

  console.log('Повторение на сегодня');
  {
    const p = await newPage(view);
    await p.goto(URL0);
    const t = today();
    // 6 карточек: слова разных коробок (в т.ч. на ввод), одна на завтра, одна неизвестного источника
    const mk = (box, due) => ({ box, due, seen: 2, lapses: 0, last: t - 5 });
    const cards = {
      'w:allocate': mk(1, t - 3), 'w:clarify': mk(2, t - 1), 'w:deadline': mk(4, t), 'w:advice': mk(6, t),
      'w:vague': mk(3, t), 'w:minor': mk(1, t + 1), 'z:touch-base': mk(1, t - 9),
    };
    await p.evaluate(([cards]) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards, newDay: 0, newCount: 0 })), [cards]);
    await p.reload();
    check(/Сегодня 5 слов и выражений на повторение/.test(await p.textContent('#today-box')), 'на главном: 5 карточек (идиомы без источника и завтрашнее не считаются)');
    await p.goto(URL0 + '#/review');
    await p.waitForSelector('#r-step');
    check((await p.textContent('#r-count')).trim() === '1 / 5', 'сессия из 5 карточек');
    let first = true, typed = 0, choice = 0;
    const res = [];
    for (let k = 0; k < 5; k++) {
      if (await p.locator('#typed').count()) typed++; else choice++;
      res.push(await answer(p, first)); // первая карточка — с ошибкой
      first = false;
    }
    check(res[0] === 'Неверно.' && res.slice(1).every((v) => v === 'Верно'), 'ответы приняты');
    check(typed >= 2 && choice >= 1, `ввод и выбор перемешаны по коробкам: ввод ${typed}, выбор ${choice}`);
    check((await p.textContent('.phase')).includes('Ещё раз'), 'неверная карточка возвращается в конец сессии');
    await answer(p);
    await p.waitForSelector('#review-done');
    check((await p.textContent('#review-done')).includes('4 из 5'), 'итог: верно 4 из 5');
    const st = await srsOf(p);
    const byDue = Object.entries(st.cards).filter(([id]) => id.startsWith('w:') && id !== 'w:minor');
    check(byDue.length === 5 && byDue.every(([, c]) => c.last === t && c.seen === 3), 'прогресс записан для всех пяти');
    const w1 = Object.values(st.cards).find((c) => c.lapses); // порядок сессии чередуется, первой может быть любая
    check(Object.values(st.cards).filter((c) => c.lapses === 1).length === 1 && w1.box === 1 && w1.due === t + 1, 'ошибка: коробка 1, срок завтра');
    check(st.cards['z:touch-base'].due === t - 9, 'карточка неизвестного источника не тронута');
    const nxt = await p.textContent('#wscreen .sum');
    check(/завтра/i.test(nxt) && !(await p.locator('#review-next').count()), 'про завтрашние повторения сказано один раз, разделом');
    await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, 'words-review-done.png') });
    await p.click('#wscreen a:has-text("К практике")');
    await p.waitForSelector('#practice[data-ready]:not([hidden])');
    await p.click('#tabs [data-tab="home"]');
    await p.waitForSelector('#home[data-ready]:not([hidden])');
    check((await p.textContent('#today-box')).includes('Повторять сегодня нечего'), 'после сессии на главном повторять нечего');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Повторение: пустая очередь и ввод');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/review');
    check((await p.textContent('#wscreen')).includes('Появится, когда вы выучите первые слова') && (await p.locator('#review-start').textContent()) === 'Начать занятие' && (await p.getAttribute('#review-start', 'href')) === '#/today', 'без карточек экран повторения зовёт на главный шаг');
    await p.goto(URL0 + '#/m/words');
    await p.waitForSelector('[data-deck="verbs-1"]');
    check((await p.locator('#wscreen .wstats, #words-review').count()) === 0 && (await p.locator('[data-deck="verbs-1"] .go').count()) === 1, 'новичку без счётчиков и кнопки повторения, у колоды стрелка');
    await p.goto(URL0 + '#/review');
    const t = today();
    await p.evaluate((t) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { 'w:allocate': { box: 5, due: t + 1, seen: 5, lapses: 0, last: t - 30, s: 35, d: 5, lv: 2 } }, newDay: 0, newCount: 0 })), t);
    await p.reload();
    await p.waitForSelector('#review-empty');
    check((await p.textContent('#review-empty')).includes('Всё повторено') && (await p.textContent('#review-empty')).includes('Следующие повторения — завтра: 1.'), 'с карточками без очереди — «Всё повторено» и дата');
    check((await p.evaluate(() => getComputedStyle(document.querySelector('#review-empty')).textAlign)) === 'left', 'пустой экран по левому краю');
    await p.evaluate((t) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { 'w:allocate': { box: 5, due: t, seen: 5, lapses: 0, last: t - 30, s: 35, d: 5, lv: 2 } }, newDay: 0, newCount: 0 })), t);
    await p.reload();
    check(await visible(p, '#typed'), 'карточка из высокой коробки — ввод с клавиатуры');
    check(await p.evaluate(() => document.activeElement?.id === 'typed'), 'поле ввода в фокусе');
    await p.click('#btn-hint');
    check((await p.textContent('#hint')).includes('Первая буква: a'), 'подсказка — первая буква');
    await p.fill('#typed', 'allocate');
    await p.press('#typed', 'Enter');
    await p.waitForSelector('#feedback');
    check((await p.textContent('#feedback .verdict')).includes('с подсказкой'), 'верный ввод с подсказкой отмечен особо');
    check(await p.evaluate(() => document.querySelector('#feedback').getAttribute('role') === 'status'), 'ответ объявляется через role=status');
    await p.click('#btn-next');
    check((await p.textContent('.phase')).includes('Ещё раз'), 'карточка с подсказкой возвращается в конец сессии');
    await answer(p);
    // с подсказкой — не «вспомнил», но и не ошибка: коробка на месте, срок завтра
    const held = (await srsOf(p)).cards['w:allocate'];
    check((await p.textContent('#review-done')).includes('0 из 1') && held.box === 5 && held.lapses === 0 && held.due === t + 1, 'с подсказкой карточка остаётся в коробке и вернётся завтра');
    await p.context().close();
  }

  console.log('Тёмная тема и reduced-motion');
  {
    const p = await newPage({ ...view, colorScheme: 'dark', reducedMotion: 'reduce' });
    await p.goto(URL0 + '#/w/verbs-1');
    await p.waitForSelector('.wcard');
    check(await p.evaluate(() => getComputedStyle(document.querySelector('.enter')).animationName === 'none'), 'при reduce-motion анимации карточек отключены');
    check(await noOverflow(p), 'тёмная тема: без горизонтальной прокрутки');
    await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, 'words-dark.png') });
    await p.context().close();
  }

  return failures;
}
