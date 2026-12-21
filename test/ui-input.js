// UI шагов с вводом (transform, cloze, wordform, translate): верный ответ, неверный с подсветкой, «Мой вариант тоже верный»,
// клавиатура на iPhone (390×844), карточки фраз и идиом. Подключается из test/ui.js.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LESSONS } from '../js/lessons.js';
import { TYPED, tokensOf, capFirst } from '../js/check.js';
import PHRASES from '../js/data/phrases.js';
import { expandPhrase } from '../js/answer-check.js';

export const isTyped = (step) => TYPED.includes(step.goal);
/** Порядок шагов в ходе урока: write всегда последний (в данных он может стоять раньше шагов с вводом). */
export const sessionOrder = (steps) => [...steps.filter((s) => s.goal !== 'write'), ...steps.filter((s) => s.goal === 'write')];

/** Пройти шаг с вводом: верный ответ (answers[0]) или заведомо неверный; после ответа ждёт #feedback и жмёт «Дальше». */
export async function playTyped(p, step, wrong = false) {
  await p.waitForSelector('#typed');
  await p.fill('#typed', wrong ? 'zzz qqq' : step.answers[0]);
  await p.press('#typed', 'Enter');
  await p.waitForSelector('#feedback');
  await p.click('#btn-next');
}

/** Шаг upgrade: образец проходит must; wrong — ответ без нужной конструкции (сразу ошибка), иначе после образцов жмём «Совпало по смыслу». */
export async function playUpgrade(p, step, wrong = false) {
  await p.waitForSelector('#upgrade-text');
  await p.fill('#upgrade-text', wrong ? 'zzz qqq' : step.models[0]);
  await p.click('#btn-check');
  await p.waitForSelector('#feedback');
  if (!wrong) await p.click('#btn-match');
  await p.click('#btn-next');
}

/** Пройти шаг урока верно, каким бы он ни был (read, order, choose, fix, write, шаги с вводом). */
export async function playRight(p, step) {
  await p.waitForFunction(() => document.querySelector('#step')?.childElementCount > 0);
  if (step.goal === 'read') return p.click('#btn-next');
  if (isTyped(step)) return playTyped(p, step);
  if (step.goal === 'upgrade') return playUpgrade(p, step);
  if (step.goal === 'write') {
    await p.fill('#write-text', step.model);
    await p.click('#btn-check');
    await p.waitForSelector('#model');
    return p.click('#btn-next');
  }
  if (step.goal === 'order') {
    for (const w of tokensOf(step.answers[0])) await p.locator('#step .bank button:not([disabled])').filter({ hasText: new RegExp(`^(${w}|${capFirst(w)})$`.replace(/\?/g, '\\?')) }).first().click();
    await p.click('#btn-check');
  } else await p.click(`.opt[data-i="${step.answer}"]`);
  await p.waitForSelector('#feedback.right');
  return p.click('#btn-next');
}

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Шаги с вводом ответа (test/ui-input.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const shot = async (name) => { await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, `input-${name}.png`) }); };
  const lesson = LESSONS.find((l) => l.id === 'gr-modals');
  const first = lesson.steps.findIndex(isTyped);
  const typed = lesson.steps.slice(first); // transform, cloze, cloze, wordform
  const goTo = async (steps) => { // открыть урок и дойти до первого шага с вводом
    await p.goto(URL0 + `#/l/${lesson.id}`);
    for (const st of lesson.steps.slice(0, steps)) await playRight(p, st);
  };
  await goTo(first);

  // transform: верный ответ
  const tr = typed[0];
  await p.waitForSelector('#typed');
  check((await p.getAttribute('#typed', 'lang')) === 'en' && (await p.getAttribute('#typed', 'autocapitalize')) === 'off' && (await p.getAttribute('#typed', 'autocorrect')) === 'off', 'поле: lang=en, без автокоррекции и автокапитализации');
  check((await p.textContent('.tf-key b')).toLowerCase() === tr.key && (await p.textContent('.typed-step')).includes(tr.before), 'transform: ключевое слово и начало предложения показаны');
  await p.focus('#typed');
  await p.waitForTimeout(500);
  await shot('transform-focus');
  // клавиатура iPhone занимает ~336 px: и поле, и «Проверить» должны быть видны в оставшихся 508
  await p.setViewportSize({ width: 390, height: 508 });
  await p.focus('#typed');
  await p.waitForTimeout(700);
  const vis = await p.evaluate(() => ['#typed', '#btn-check'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }));
  check(vis[0] && vis[1], `при клавиатуре (508 px) видны поле и кнопка «Проверить»: ${vis}`);
  await shot('transform-keyboard');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.fill('#typed', tr.answers[0].toUpperCase() + ' ');
  await p.press('#typed', 'Enter'); // Enter = «Проверить»
  await p.waitForSelector('#feedback.right');
  check((await p.textContent('#feedback .verdict')) === 'Верно', 'Enter проверяет; регистр и пробелы прощаются');
  check(await p.isDisabled('#typed'), 'после ответа поле заблокировано');
  check(await noOverflow(p), 'transform: без горизонтальной прокрутки');
  await shot('transform-right');
  await p.click('#btn-next');

  // cloze: неверный ответ с подсветкой, потом верный
  const cl = typed[1];
  await p.waitForSelector('#typed');
  check((await p.locator('.cloze-line #typed').count()) === 1, 'cloze: поле стоит внутри предложения');
  await p.fill('#typed', 'zzz');
  await p.click('#btn-check');
  await p.waitForSelector('#feedback.wrong');
  check((await p.textContent('#feedback .correct')).startsWith('Правильно: ') && (await p.textContent('.cloze-line .mk-add')) === cl.answers[0], 'cloze: верное слово вписано в предложение');
  check((await p.textContent('.cloze-line .mk-cut')) === 'zzz' && (await p.locator('.cloze-line .mk-cut .pen.strike').count()) >= 1, 'cloze: слово ученика зачёркнуто ручкой');
  check((await p.textContent('#btn-mine')) === 'Мой ответ тоже верный', 'cloze: есть кнопка «Мой ответ тоже верный»');
  await shot('cloze-wrong');
  await p.click('#btn-next');
  const st = (await stored(p)) ?? {};
  const srs = await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || '{}'));
  check(Object.keys(srs.cards ?? {}).some((id) => id.startsWith(`x:${lesson.id}:${first + 1}`)), 'ошибка стала карточкой x: с номером шага');

  // остальные шаги: верно; затем итог с повтором ошибки
  for (const s of typed.slice(2)) await playTyped(p, s);
  await p.waitForSelector('#lesson-phase:not([hidden])'); // повтор ошибки в конце урока
  await playTyped(p, cl);
  await p.waitForSelector('#result:not([hidden])');
  check((await stored(p)).lessons[lesson.id].stars === 3 - 1, 'одна ошибка с первого раза — две звезды');
  await p.context().close();

  // translate: неверный → «Мой вариант тоже верный»; опечатка; потом «Дальше» без засчитывания
  {
    const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    const les = LESSONS.find((l) => l.id === 'request');
    const seq = sessionOrder(les.steps), at = seq.findIndex(isTyped);
    await q.goto(URL0 + `#/l/${les.id}`);
    for (const st of seq.slice(0, at)) await playRight(q, st); // до translate: всё верно
    const t1 = seq[at];
    await q.waitForSelector('#typed');
    check((await q.textContent('.tf-ru')) === t1.ru, 'translate: показан русский текст');
    await q.fill('#typed', 'Could you send me report by Friday');
    await q.press('#typed', 'Enter');
    await q.waitForSelector('#feedback.wrong');
    check((await q.locator('#btn-mine').count()) === 1 && (await q.locator('.typed-step .mk-add, .typed-step .markup.two').count()) >= 1, 'translate: пропущенное слово подсвечено, есть «Мой вариант тоже верный»');
    check((await q.textContent('#btn-mine')) === 'Мой вариант тоже верный', 'подпись кнопки');
    check((await q.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}').cards).length)) === 0, 'пока ученик не решил, ошибка не записана');
    await q.screenshot({ path: join(SHOTS, 'input-translate-wrong.png') });
    check(await noOverflow(q), 'translate: без горизонтальной прокрутки');
    await q.click('#btn-mine');
    check((await q.textContent('#feedback .verdict')) === 'Засчитано.' && (await q.locator('#btn-mine').count()) === 0 && (await q.locator('#feedback.right').count()) === 1, '«Мой вариант тоже верный»: ответ засчитан');
    await q.click('#btn-next');
    const srs2 = await q.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}'));
    check(Object.keys(srs2.cards).length === 0, 'засчитанный ответ не становится ошибкой');
    // второй translate: опечатка и «Дальше» без засчитывания
    const t2 = seq[at + 1];
    await q.waitForSelector('#typed');
    const word = t2.answers[0].split(' ').find((w) => w.replace(/\W/g, '').length >= 6);
    const typo = t2.answers[0].replace(word, word.slice(0, -1));
    await q.fill('#typed', typo);
    await q.press('#typed', 'Enter');
    await q.waitForSelector('#feedback.right');
    check((await q.locator('#feedback .typo').count()) === 1, `translate: опечатка в «${word}» прощается с пометкой`);
    await q.click('#btn-next');
    check(true, 'translate: конец');
    await q.context().close();
  }

  // неверный перевод без «Мой вариант»: «Дальше» записывает ошибку; повтор в конце
  {
    const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    const les = LESSONS.find((l) => l.id === 'g-weekend');
    const seq = sessionOrder(les.steps), at = seq.findIndex(isTyped);
    await q.goto(URL0 + `#/l/${les.id}`);
    for (const st of seq.slice(0, at)) await playRight(q, st);
    // write стоит в данных до translate, но в ходе урока идёт последним: сначала два translate
    await playTyped(q, seq[at], true);
    await playTyped(q, seq[at + 1]);
    await q.waitForSelector('#write-text'); // write — последний шаг основного круга
    check(true, 'write показан после шагов с вводом');
    await q.context().close();
  }

  // карточки фраз с коробки 3: в повторении есть перевод набором; «Мой вариант тоже верный» двигает коробку
  {
    const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    await q.goto(URL0);
    const cards = Object.fromEntries(PHRASES.slice(0, 30).map((x) => [`p:${x.id}`, { box: 5, due: 0, seen: 3, lapses: 0, last: 1 }]));
    await q.evaluate((c) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: c, newDay: 0, newCount: 0 })), cards);
    await q.goto(URL0 + '#/review');
    await q.reload(); // состояние повторений читается при загрузке
    let typedSeen = 0, mineId = null;
    for (let k = 0; k < 40 && !(await q.locator('#review-done').count()); k++) {
      await q.waitForFunction(() => document.querySelector('#r-step .dock, #r-step #typed, #r-step .opt, #review-done'));
      if (await q.locator('#review-done').count()) break;
      if (await q.locator('#typed').count()) {
        const ruText = await q.textContent('.tf-ru');
        const it = PHRASES.find((x) => x.ru === ruText);
        typedSeen++;
        if (typedSeen === 1) { // неверно, но «Мой вариант тоже верный»
          await q.fill('#typed', 'zzz qqq');
          await q.press('#typed', 'Enter');
          await q.waitForSelector('#feedback.wrong');
          check((await q.textContent('#feedback')).includes(it.en) || (await q.locator('.typed-step .markup').count()) >= 1, 'карточка фразы: показан правильный ответ');
          await q.click('#btn-mine');
          mineId = `p:${it.id}`;
        } else {
          await q.fill('#typed', expandPhrase(it.en)[0]);
          await q.press('#typed', 'Enter');
          await q.waitForSelector('#feedback.right');
        }
        await q.click('#btn-next');
      } else if (await q.locator('#btn-show').count()) {
        await q.click('#btn-show'); await q.click('#btn-knew');
      } else {
        await q.locator('.opt').first().click();
        await q.waitForSelector('#feedback');
        await q.click('#btn-next');
      }
    }
    check(typedSeen >= 1, `в повторении карточек фраз с коробки 3 есть перевод набором (${typedSeen})`);
    if (mineId) {
      const srs = await q.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs')));
      check(srs.cards[mineId].box === 5 && srs.cards[mineId].lapses === 0, 'после «Мой вариант тоже верный» ошибки нет, карточка на месте');
    }
    await q.context().close();
  }

  // сценарий со скриншота: «I sent him the invoice.», перед полем «I sent», после поля «.»
  {
    const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    const les = LESSONS.find((l) => l.id === 'objects');
    const at = les.steps.findIndex((s) => s.before === 'I sent');
    await q.goto(URL0 + `#/l/${les.id}`);
    for (const st of les.steps.slice(0, at)) await playRight(q, st);
    await q.waitForSelector('#typed');
    const pos = await q.evaluate(() => { const a = document.querySelector('#typed').getBoundingClientRect(), b = document.querySelector('.tf-end')?.getBoundingClientRect(); return b ? { sameRow: Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 12, right: b.left >= a.right - 1 } : null; });
    check(pos && pos.sameRow && pos.right, `конец «.» стоит сразу после поля в той же строке: ${JSON.stringify(pos)}`);
    await q.fill('#typed', 'i sent the invoice to him');
    await q.press('#typed', 'Enter');
    await q.waitForSelector('#feedback');
    check(await q.locator('#feedback.right').count() === 1, 'ответ с напечатанным началом «i sent» засчитан');
    await q.context().close();
    const w = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    await w.goto(URL0 + `#/l/${les.id}`);
    for (const st of les.steps.slice(0, at)) await playRight(w, st);
    await w.waitForSelector('#typed');
    await w.fill('#typed', 'i sent the invoice for him');
    await w.press('#typed', 'Enter');
    await w.waitForSelector('#feedback.wrong');
    check((await w.locator('.typed-step .mk-cut').allTextContents()).join(' ') === 'for', 'неверный ответ: зачёркнуто только «for», начало не тронуто');
    check((await w.locator('.typed-step .mk-add').allTextContents()).join(' ').startsWith('to'), 'на его месте зелёным вписано «to»');
    await w.context().close();
  }
}
