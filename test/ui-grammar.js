// Браузерные проверки модуля «Грамматика»: урок, колода неправильных глаголов, повторение с вводом форм.
import { MODULES } from '../js/lessons.js';
import { tokensOf } from '../js/check.js';
import { isTyped, playTyped } from './ui-input.js';
import { getVerb, decks, example, variants } from '../js/irregular.js';

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Грамматика (test/ui-grammar.js)');
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const lesson = MODULES.find((m) => m.id === 'grammar').lessons[0];

  await p.goto(URL0 + '#/m/grammar');
  check((await p.locator('#lessons [data-lesson]').count()) === 12 && (await p.locator('#verbs-link').count()) === 1, '12 уроков и ссылка на неправильные глаголы');
  check(await noOverflow(p), 'экран модуля помещается по ширине');

  await p.click(`[data-lesson="${lesson.id}"]`);
  for (const st of lesson.steps) {
    if (st.goal === 'read') { await p.click('#btn-next'); continue; }
    if (isTyped(st)) { await playTyped(p, st); continue; }
    if (st.goal === 'order') {
      for (const w of tokensOf(st.answers[0])) await p.locator('#bank button.tok').filter({ hasText: w }).and(p.getByText(w, { exact: true })).first().click();
      await p.click('#btn-check');
    } else await p.click(`.opt[data-i="${st.answer}"]`);
    await p.click('#btn-next');
  }
  await p.waitForSelector('#result:not([hidden])');
  check((await stored(p)).lessons[lesson.id].stars === 3, 'урок грамматики проходится на три звезды');

  // колода глаголов
  const deck = decks().find((d) => d.group.id === 'abc');
  await p.goto(URL0 + '#/irregular');
  await p.waitForSelector(`[data-deck="${deck.id}"]`);
  check(await noOverflow(p), 'список колод глаголов помещается по ширине');
  await p.click(`[data-deck="${deck.id}"]`);
  await p.waitForSelector('#w-step .xcard');
  for (let i = 0; i < deck.ids.length; i++) await p.click('#btn-next');

  /** Ответить на текущее упражнение верно. */
  async function answer() {
    if (await p.locator('#form-0').count()) {
      const base = (await p.textContent('.xcard .stem-text')).trim();
      const v = getVerb('g:' + base);
      await p.fill('#form-0', variants(v.past)[0]);
      await p.press('#form-0', 'Enter'); // переводит во второе поле
      await p.fill('#form-1', variants(v.pp)[0]);
      await p.press('#form-1', 'Enter');
      return 'forms';
    }
    const [before, after] = await p.locator('.cloze').evaluate((e) => [e.firstChild.textContent, e.lastChild.textContent].map((s) => s.replace(/’/g, "'")));
    const v = deck.ids.map(getVerb).find((x) => example(x).before === before && example(x).after === after);
    await p.getByRole('button', { name: example(v).hit, exact: true }).click();
    return 'choose';
  }
  const kinds = new Set();
  for (let i = 0; i < deck.ids.length * 2; i++) {
    kinds.add(await answer());
    await p.waitForSelector('#feedback.right');
    if (i === deck.ids.length) check(await noOverflow(p), 'ввод форм помещается по ширине');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#deck-done');
  check(kinds.size === 2, 'в колоде есть выбор формы и ввод форм');
  const srs = await stored(p, 'english-tutor-srs');
  check(deck.ids.every((id) => srs.cards[id]?.box === 1), 'глаголы колоды попали в повторения');

  // повторение из коробки 2: ввод, ошибка возвращает в коробку 1
  await p.evaluate((id) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { [id]: { box: 2, due: 0, seen: 1, lapses: 0, last: 0 } }, newDay: 0, newCount: 0 })), deck.ids[0]);
  await p.goto(URL0 + '#/review');
  await p.reload();
  await p.waitForSelector('#form-0');
  await p.fill('#form-0', 'zzz');
  await p.fill('#form-1', 'zzz');
  await p.click('#btn-check');
  check((await p.textContent('#feedback .correct')).includes(getVerb(deck.ids[0]).base), 'при ошибке показаны все три формы');
  check((await stored(p, 'english-tutor-srs')).cards[deck.ids[0]].box === 2 && await p.locator('#btn-mine').count() === 1, 'до «Дальше» ошибка не записана: ответ можно отстоять');
  await p.click('#btn-next');
  check((await stored(p, 'english-tutor-srs')).cards[deck.ids[0]].box === 1, 'ошибка возвращает глагол в коробку 1');
  // экран «Прогресс»: раздел глаголов и карточка из трудных
  await p.goto(URL0 + '#/progress/sections');
  await p.reload();
  await p.waitForSelector('#pg-verbs');
  // в трудное попадают слова от двух ошибок
  await p.evaluate((id) => { const s = JSON.parse(localStorage.getItem('english-tutor-srs')); s.cards[id].lapses = 2; localStorage.setItem('english-tutor-srs', JSON.stringify(s)); }, deck.ids[0]);
  await p.goto(URL0 + '#/progress');
  await p.reload();
  await p.click(`[data-weak="${deck.ids[0]}"]`);
  await p.waitForSelector('#card[open] .verb-forms');
  check((await p.textContent('#card .verb-forms')).startsWith(getVerb(deck.ids[0]).base), 'трудный глагол открывается из «Прогресса» карточкой');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
