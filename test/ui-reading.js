// UI-проверки модуля «Чтение» (390×844): раздел на главном, список, чтение с переводом по нажатию, «В мои фразы»,
// вопросы с ошибкой → карточка «r:», итог, резюме с проверкой и чек-листом, прогресс. Озвучка замокана.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as R from '../js/reading.js';

const MOCK = () => {
  window.__spoken = [];
  const mock = { getVoices: () => [{ lang: 'en-US', name: 'Mock', localService: true }], speak: (u) => window.__spoken.push(u.text), cancel() {}, addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: mock, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
};

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Чтение (test/ui-reading.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const T = R.textById('vendor-delay');
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await p.addInitScript(MOCK);
  const shot = async (name) => { await p.waitForTimeout(250); await p.screenshot({ path: join(SHOTS, `reading-${name}.png`) }); };
  const text = async (sel) => (await p.textContent(sel)).trim();

  // ---- главный и список ----
  await p.goto(URL0 + '#/course');
  await p.waitForSelector('#course[data-ready]');
  check((await text('[data-module="reading"] b')) === 'Чтение' && (await text('[data-module="reading"] .status')) === '24 текста' && (await p.locator('[data-module="reading"] .dash.line i').evaluate((e) => e.getBoundingClientRect().width)) === 0, 'в программе есть «Чтение»: «24 текста», линия пустая');
  check((await p.locator('[data-module="reading"] .ico svg').getAttribute('data-name')) === 'reading', 'у модуля своя иконка');
  await p.click('[data-module="reading"]');
  await p.waitForSelector('[data-list="b2"] .row');
  check((await p.locator('[data-list="b2"] .row').count()) === 8 && (await p.locator('[data-list="c1"] .row').count()) === 16, 'список: 8 текстов B2+ и 16 текстов C1');
  check((await text('.rd-level[data-level="b2"]')).includes('прочитано 0 из 8') && (await p.locator('.rd-done').count()) === 0, 'отметок «прочитан» пока нет');
  check(await noOverflow(p), 'список без горизонтальной прокрутки');
  await shot('list');

  // ---- чтение ----
  await p.click(`[data-text="${T.id}"]`);
  await p.waitForSelector('#rd-text');
  check(location0(await p.url()) === `#/r/${T.id}` && (await text('#wscreen h2')) === T.title, 'открылся текст по адресу #/r/<id>');
  const fs = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.rd-p:not(.rd-head)')); return { size: parseFloat(c.fontSize), lh: parseFloat(c.lineHeight) / parseFloat(c.fontSize) }; });
  check(fs.size >= 18 && fs.lh >= 1.5, `крупный шрифт и межстрочный (${fs.size}px, ×${fs.lh.toFixed(2)})`);
  check((await p.locator('.rd-speak').count()) === T.paras.filter((x) => !R.isHead(x)).length && (await p.locator('.rd-head .rd-speak').count()) === 0, 'кнопка озвучки у каждого абзаца, кроме шапок писем');
  const w = await p.evaluate(() => { const b = document.querySelector('.rd-speak').getBoundingClientRect(); return [b.width, b.height]; });
  check(w[0] >= 44 && w[1] >= 44, 'кнопка озвучки не меньше 44×44');
  await p.locator('.rd-speak').first().click();
  const said = await p.evaluate(() => window.__spoken);
  check(said.length === 1 && said[0].startsWith('Hi Luis') && !said[0].includes('\n'), 'озвучен абзац целиком');
  check((await p.locator('.rd-w.gl').count()) === T.gloss.length, `выражения gloss выделены (${T.gloss.length})`);
  await shot('text');

  // выражение из gloss
  const g = T.gloss.find((x) => x.en === 'expedite');
  await p.locator(`.rd-w.gl[data-gloss="${g.en}"]`).click();
  check((await text('#rd-pop-en')) === 'expedite' && (await text('#rd-pop-ru')) === g.ru, 'выражение: перевод во всплывающей строке');
  check((await p.locator('.rd-w.sel').count()) === 1 && (await p.locator('#rd-add').isVisible()), 'выбранное слово выделено, есть «В мои фразы»');
  await shot('pop');
  await p.click('#rd-add');
  await p.waitForSelector('#my-form');
  const f = await p.evaluate(() => ({ en: document.getElementById('my-en').value, ru: document.getElementById('my-ru').value, ex: document.getElementById('my-ex').value }));
  check(f.en === 'expedite' && f.ru === g.ru && f.ex === 'We are doing everything we can to expedite your order.', `форма «Моих фраз»: фраза, перевод и пример-предложение (${f.ex})`);
  await p.click('#my-save');
  await p.waitForSelector('#my-list .my-row');
  check((await p.locator('#my-list .my-row').count()) === 1 && JSON.parse(await p.evaluate(() => localStorage.getItem('english-tutor-my')))[0]?.en === 'expedite', 'фраза сохранена в «Моих фразах»');

  // слово вне gloss
  await p.goto(URL0 + `#/r/${T.id}`);
  await p.waitForSelector('#rd-text');
  await p.locator('.rd-w:not(.gl)', { hasText: /^racks$/ }).first().click();
  check((await text('#rd-pop-en')) === 'racks' && (await text('#rd-pop-ru')).includes('перевода нет'), 'слово вне gloss: без перевода, ученик впишет сам');
  await p.click('#rd-add');
  await p.waitForSelector('#my-form');
  check((await p.inputValue('#my-en')) === 'racks' && (await p.inputValue('#my-ru')) === '' && (await p.inputValue('#my-ex')).includes('racks'), 'в форме пустой перевод и пример из текста');
  await p.click('#my-cancel');
  await p.goto(URL0 + `#/r/${T.id}`);
  await p.waitForSelector('#rd-text');
  await p.locator('.rd-w:not(.gl)').first().click();
  await p.click('#rd-pop-close');
  check(await p.locator('#rd-pop').isHidden(), 'строка с переводом закрывается');
  check(await noOverflow(p), 'текст без горизонтальной прокрутки');

  // ---- вопросы ----
  await p.click('#rd-questions');
  await p.waitForSelector('#rd-step .opt');
  check((await text('#rd-count')) === `1 / ${T.questions.length}` && (await p.locator('#rd-again summary').isVisible()), 'вопросы: счётчик и «Показать текст»');
  await shot('question');
  let mistakes = [];
  for (let i = 0; i < T.questions.length; i++) {
    await p.waitForFunction((n) => document.getElementById('rd-count')?.textContent.startsWith(`${n} /`), i + 1);
    const q = T.questions[i];
    const pick = i === 2 ? (q.answer + 1) % 4 : q.answer; // третий вопрос — намеренная ошибка
    if (i === 2) mistakes.push(i);
    await p.locator(`.opt[data-i="${pick}"]`).click();
    await p.waitForSelector('#feedback');
    if (i === 2) check((await text('#feedback')).includes('Не совсем') && (await p.locator('.opt.right').count()) === 1, 'неверный ответ: правильный показан и объяснён');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#rd-score');
  const n = T.questions.length;
  check((await text('#rd-score')) === `Верно: ${n - 1} из ${n}` && (await text('#rd-wrong')).includes('вернутся в повторении'), 'итог вопросов: верно N из M, ошибка вернётся');
  const srs = await stored(p, 'english-tutor-srs');
  check(srs.cards[`r:${T.id}:2`]?.box === 1 && Object.keys(srs.cards).filter((k) => k.startsWith('r:')).length === 1, 'ошибочный вопрос — карточка r: в коробке 1');
  const prog = await stored(p, 'english-tutor-reading');
  check(prog.done[T.id].right === n - 1 && prog.done[T.id].total === n, 'прогресс сохранён в english-tutor-reading');
  check(await noOverflow(p), 'итог без горизонтальной прокрутки');

  // ---- резюме ----
  await p.click('#rd-to-summary');
  await p.waitForSelector('#rd-sum-text');
  check(await p.locator('#rd-sum-check').isDisabled(), 'пока слов мало, «Проверить» недоступна');
  await p.fill('#rd-sum-text', 'Karen asks the supplier when the racks will arrive. Luis first answers vaguely, but later he gives a window and offers a partial delivery.');
  check(await p.locator('#rd-sum-check').isEnabled(), 'после 8 слов можно проверять');
  await p.reload();
  await p.waitForSelector('#rd-sum-text', { state: 'attached' }).catch(() => {});
  check((await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-reading')).drafts['vendor-delay'])).startsWith('Karen asks'), 'черновик резюме сохраняется сам');
  await p.goto(URL0 + `#/r/${T.id}`);
  await p.waitForSelector('#rd-questions');
  await p.click('#rd-questions');
  await p.waitForSelector('#rd-step .opt');
  for (let i = 0; i < n; i++) { await p.locator(`.opt[data-i="${T.questions[i].answer}"]`).click(); await p.click('#btn-next'); }
  await p.waitForSelector('#rd-score');
  check((await stored(p, 'english-tutor-reading')).done[T.id].right === n, 'повторное прохождение улучшило результат');
  await p.click('#rd-to-summary');
  await p.waitForSelector('#rd-sum-text');
  check((await p.inputValue('#rd-sum-text')).startsWith('Karen asks'), 'черновик подставлен в поле');
  await p.fill('#rd-sum-text', 'Karen asks the supplier when the racks will arrive. Luis first answers vaguely, but later he give a window and offers a partial delivery.');
  await p.click('#rd-sum-check');
  await p.waitForSelector('#rd-points');
  check((await p.locator('#analysis').count()) === 1 && (await p.locator('#rd-models blockquote').count()) === T.summary.length, 'показаны проверка текста и образцы резюме');
  check((await p.locator('#rd-points input[type=checkbox]').count()) === T.points.length && (await text('#rd-points-count')) === `Отмечено: 0 из ${T.points.length}`, 'чек-лист по ключевым мыслям');
  await p.locator('#rd-points input').first().check();
  check((await text('#rd-points-count')) === `Отмечено: 1 из ${T.points.length}`, 'ученик сам отмечает пункты');
  check(await noOverflow(p), 'резюме без горизонтальной прокрутки');
  await shot('summary');
  await p.click('#rd-finish');
  await p.waitForSelector('[data-list="b2"] .row');
  check((await text(`[data-text="${T.id}"] .rd-done`)) === `прочитан, ${n} из ${n}`, 'в списке: «прочитан, N из M»');
  check((await stored(p, 'english-tutor-reading')).done[T.id].summary === true && !(await stored(p, 'english-tutor-reading')).drafts[T.id], 'резюме отмечено, черновик убран');
  check((await text('.rd-level[data-level="c1"]')).includes('прочитано 1 из 16'), 'счётчик по уровню');
  await p.goto(URL0 + '#/course');
  await p.waitForSelector('#course[data-ready]');
  check((await text('[data-module="reading"] .status')) === 'В процессе · 1 из 24 текстов' && (await p.locator('[data-module="reading"] .dash.line i').evaluate((e) => e.getBoundingClientRect().width)) > 0, 'на «Курсе»: «В процессе · 1 из 24 текстов» и зелёная часть линии');

  // ---- повторение ошибки ----
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('english-tutor-srs')); for (const id of Object.keys(s.cards)) { if (!id.startsWith('r:')) delete s.cards[id]; else s.cards[id].due = 0; } localStorage.setItem('english-tutor-srs', JSON.stringify(s)); localStorage.removeItem('english-tutor-my'); });
  await p.goto(URL0 + '#/review');
  await p.reload();
  await p.waitForSelector('#r-step .opt');
  check((await text('#r-step .task')).includes(`«${T.title}»`) && (await p.locator('#r-step .opt').count()) === 4, 'в повторении: тот же вопрос с названием текста');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();

  // ---- без озвучки ----
  const q = await newPage({ ...phone, viewport: { width: 375, height: 667 } });
  await q.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); });
  await q.goto(URL0 + '#/r/office-move');
  await q.waitForSelector('#rd-text');
  check((await q.locator('.rd-speak').count()) === 0 && (await noOverflow(q)), 'без голоса кнопок озвучки нет, текст помещается в 375px');
  await q.goto(URL0 + '#/r/no-such');
  await q.waitForSelector('[data-list="b2"] .row');
  check((await q.evaluate(() => location.hash)) === '#/reading', 'неизвестный текст ведёт к списку');
  await q.context().close();
}

const location0 = (u) => new URL(u).hash;
