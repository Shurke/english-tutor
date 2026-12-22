// UI «Повседневного английского»: блоки, сценарий целиком (слова, диалог с озвучкой, фразы, практика), повторение. Подключается из test/ui.js.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scenarioById, BLOCKS } from '../js/everyday.js';
import { tokensOf, capFirst } from '../js/check.js';
import { isTyped, playTyped } from './ui-input.js';

/** Пройти шаг практики верно (экран практики рисует в #w-step, а не в #step, как урок). */
async function playRight(p, step) {
  await p.waitForFunction(() => document.querySelector('#w-step')?.childElementCount > 0);
  if (step.goal === 'read') return p.click('#btn-next');
  if (isTyped(step)) return playTyped(p, step);
  if (step.goal === 'order') {
    for (const w of tokensOf(step.answers[0])) await p.locator('#w-step .bank button:not([disabled])').filter({ hasText: new RegExp(`^(${w}|${capFirst(w)})$`.replace(/\?/g, '\\?')) }).first().click();
    await p.click('#btn-check');
  } else await p.click(`.opt[data-i="${step.answer}"]`);
  await p.waitForSelector('#feedback.right');
  return p.click('#btn-next');
}

// Подмена озвучки: два английских голоса, реплики «играются» сразу и записываются в window.__spoken
const FAKE_VOICES = `
  window.__spoken = [];
  const VOICES = [{ name: 'Alex', lang: 'en-US', localService: true }, { name: 'Samantha', lang: 'en-US', localService: true }];
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => VOICES, cancel() {}, addEventListener() {},
    speak(u) { window.__spoken.push({ text: u.text, voice: u.voice && u.voice.name, rate: u.rate });
      setTimeout(() => { u.onstart && u.onstart({}); setTimeout(() => u.onend && u.onend({}), 5); }, 5); } } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };`;
const NO_VOICES = `Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [], cancel() {}, addEventListener() {}, speak() {} } }); window.SpeechSynthesisUtterance = function (t) { this.text = t; };`;

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Повседневный английский (test/ui-everyday.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const sc = scenarioById('home-repair');
  const prefix = `e:${sc.id}:`;
  const srsCards = (p) => p.evaluate((pre) => Object.keys(JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}').cards).filter((k) => k.startsWith(pre)), prefix);

  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await p.addInitScript(FAKE_VOICES);
  const shot = async (name) => { await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, `everyday-${name}.png`) }); };

  // ---------- блоки ----------
  await p.goto(URL0 + '#/course');
  await p.click('#modules a.row[data-module="general"]');
  await p.waitForSelector('#everyday-link');
  check((await p.textContent('#everyday-link b')) === 'Сценарии с диалогами', 'в «Повседневном английском» есть строка «Сценарии с диалогами»');
  await p.click('#everyday-link');
  await p.waitForSelector('[data-block]');
  check((await p.locator('[data-block]').count()) === 8, 'восемь блоков в списке');
  check((await p.locator('[data-block] .end', { hasText: 'скоро' }).count()) <= 5, 'у блоков без данных стоит «скоро», заполненные блоки без «скоро»');
  check(await noOverflow(p), 'список блоков без горизонтальной прокрутки');
  await shot('blocks');

  await p.click('[data-block="home"]');
  await p.waitForSelector('[data-scenario]');
  check((await p.locator('[data-scenario]').count()) === 4, 'в блоке «Быт и дом» четыре сценария');
  await shot('block');
  await p.goto(URL0 + '#/everyday/leisure');
  await p.waitForSelector('[data-scenario]');
  check((await p.locator('[data-scenario]').count()) === 4 && (await p.locator('#soon').count()) === 0, 'в блоке «Досуг» четыре сценария, без заглушки');
  check((await p.locator('#wscreen [data-lesson="g-weekend"]').count()) === 1 && (await p.locator('#wscreen [data-deck="plans"]').count()) === 1, 'в блоке «Досуг» есть старый урок и фразы');
  check(await noOverflow(p), 'блок «Досуг» без горизонтальной прокрутки');

  // ---------- слова ----------
  await p.goto(URL0 + `#/everyday/home/${sc.id}`);
  await p.waitForSelector('[data-part]');
  check((await p.locator('[data-part]').count()) === 4, 'в сценарии четыре части');
  await shot('scenario');
  await p.click('[data-part="words"]');
  await p.waitForSelector('.wcard');
  await shot('words-intro');
  for (let i = 0; i < sc.vocab.length; i++) await p.click('#btn-next');
  for (let k = 0; k < sc.vocab.length; k++) {
    await p.waitForSelector('#w-step .opt');
    let right;
    if (await p.locator('.cloze').count()) {
      const ru = await p.textContent('.stem-sub');
      right = sc.vocab.find((v) => v.ru === ru).en;
      if (k === 1) await shot('words-cloze');
    } else {
      const lang = await p.getAttribute('.stem', 'lang'), text = await p.textContent('.stem-text');
      const it = sc.vocab.find((v) => (lang === 'en' ? v.en : v.ru) === text);
      right = lang === 'en' ? it.ru : it.en;
    }
    await p.locator('.opt').filter({ hasText: new RegExp(`^${right.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
    await p.waitForSelector('#feedback.right');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#deck-done');
  check((await srsCards(p)).length === sc.vocab.length, `все ${sc.vocab.length} слов в повторениях`);
  check(p.errors.length === 0, `нет ошибок в консоли после слов ${p.errors.join('; ')}`);

  // ---------- диалог ----------
  await p.goto(URL0 + `#/everyday/home/${sc.id}/dialog`);
  await p.waitForSelector('#dlg-play');
  check((await p.locator('#dlg-text').count()) === 0, 'сначала только на слух: текста нет');
  await shot('dialog-listen');
  await p.click('#dlg-play');
  await p.waitForFunction((n) => window.__spoken.length === n, sc.dialog.lines.length);
  const spoken = await p.evaluate(() => window.__spoken.slice());
  const voiceOf = (who) => new Set(spoken.filter((_, i) => sc.dialog.lines[i][0] === who).map((x) => x.voice));
  check(spoken.every((x, i) => x.text === sc.dialog.lines[i][1]) && voiceOf('A').size === 1 && voiceOf('B').size === 1 && [...voiceOf('A')][0] !== [...voiceOf('B')][0], 'реплики озвучены по порядку двумя разными голосами');
  await p.waitForFunction(() => document.querySelector('#dlg-play').textContent === 'Слушать');
  await p.click('#dlg-slow');
  await p.waitForFunction((n) => window.__spoken.length === n * 2, sc.dialog.lines.length);
  const rates = await p.evaluate(() => window.__spoken.map((x) => x.rate));
  check(rates[0] > rates.at(-1) && rates.at(-1) < 0.8, 'медленная скорость ниже обычной');
  await p.click('#btn-questions');
  for (const [i, q] of sc.dialog.questions.entries()) {
    await p.waitForSelector('#dlg-q-count');
    check((await p.textContent('#dlg-q-count')) === `Вопрос ${i + 1} из ${sc.dialog.questions.length}`, `вопрос ${i + 1}: счётчик`);
    await p.click(`.opt[data-i="${q.answer}"]`);
    await p.waitForSelector('#feedback.right');
    if (i === 0) await shot('dialog-question');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#dlg-text');
  check((await p.locator('.dlg-line').count()) === sc.dialog.lines.length, 'после вопросов виден текст диалога');
  check((await p.locator('.dlg-ru:visible').count()) === 0, 'переводы скрыты');
  await p.click('.dlg-line[data-line="0"] .dlg-text');
  check((await p.textContent('.dlg-line[data-line="0"] .dlg-ru')) === sc.dialog.lines[0][2], 'нажатие на реплику показывает перевод');
  check(await noOverflow(p), 'текст диалога без горизонтальной прокрутки');
  await shot('dialog-text');
  check((await stored(p, 'english-tutor-everyday')).scenarios[sc.id].dialog > 0, 'диалог отмечен пройденным');
  await p.click('#btn-next-part');
  await p.waitForSelector('.wcard');
  check(p.url().endsWith(`/${sc.id}/phrases`), 'после диалога — фразы');

  // ---------- фразы ----------
  await shot('phrases-intro');
  for (let i = 0; i < sc.functional.length; i++) await p.click('#btn-next');
  for (let k = 0; k < sc.functional.length * 2; k++) {
    await p.waitForSelector('#w-step .opt, #w-step #typed');
    if (await p.locator('#typed').count()) {
      const ru = await p.textContent('.tf-ru');
      await p.fill('#typed', sc.functional.find((f) => f.ru === ru).en);
      await p.press('#typed', 'Enter');
      if (k === sc.functional.length) await shot('phrases-typed');
    } else {
      const ru = await p.textContent('.stem-text');
      await p.locator('.opt').filter({ hasText: sc.functional.find((f) => f.ru === ru).en }).first().click();
    }
    await p.waitForSelector('#feedback.right');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#deck-done');
  check((await srsCards(p)).length === sc.vocab.length + sc.functional.length, 'фразы тоже в повторениях');

  // ---------- практика ----------
  await p.goto(URL0 + `#/everyday/home/${sc.id}/practice`);
  for (const [k, step] of sc.steps.entries()) {
    await p.waitForFunction(() => document.querySelector('#w-step')?.childElementCount > 0);
    if (step.goal === 'reply' && k === 0) { check(await noOverflow(p) && (await p.locator('.reply-line').count()) === 1, 'шаг reply: реплика собеседника и ответы'); await shot('practice-reply'); }
    await playRight(p, step);
  }
  await p.waitForSelector('#practice-done');
  check((await p.textContent('#practice-done')).startsWith('Без ошибок') && (await stored(p, 'english-tutor-everyday')).scenarios[sc.id].practice === 3, 'практика без ошибок: результат сохранён');
  await shot('practice-done');

  await p.goto(URL0 + `#/everyday/home/${sc.id}`);
  await p.waitForSelector('[data-part]');
  check((await p.locator('[data-part].done').count()) === 4 && (await p.textContent('#scenario-note')).startsWith('Все части пройдены'), 'все четыре части отмечены пройденными');
  check((await stored(p, 'english-tutor-everyday')).scenarios[sc.id].done > 0, 'сценарий сохранён как пройденный');
  await p.goto(URL0 + '#/everyday/home');
  await p.waitForSelector('[data-scenario]');
  check((await p.locator(`[data-scenario="${sc.id}"].done`).count()) === 1, 'в блоке сценарий отмечен пройденным');
  await p.goto(URL0 + '#/m/general');
  await p.waitForSelector('#everyday-link');
  check((await p.textContent('#everyday-link small')) === 'Пройдено сценариев: 1', 'в «Повседневном английском» виден счётчик');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();

  // ---------- ошибка в практике и повторение ----------
  {
    const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    await q.addInitScript(FAKE_VOICES);
    await q.goto(URL0 + `#/everyday/home/${sc.id}/practice`);
    await q.waitForSelector('.opt');
    await q.click(`.opt[data-i="${(sc.steps[0].answer + 1) % sc.steps[0].options.length}"]`);
    await q.waitForSelector('#feedback.wrong');
    check((await srsCards(q)).includes(`${prefix}s0`), 'ошибка в практике стала карточкой повторения');
    await q.evaluate((pre) => {
      const c = { box: 1, due: 0, seen: 1, lapses: 0, last: 0 };
      localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { [`${pre}leak`]: c, [`${pre}f1`]: c, [`${pre}s0`]: c }, newDay: 0, newCount: 0 }));
    }, prefix);
    await q.goto(URL0 + '#/review');
    await q.reload(); // состояние повторений читается при запуске
    await q.waitForSelector('#r-step .opt');
    check((await q.textContent('#r-count')).trim() === '1 / 3', 'карточки e: попали в повторение');
    for (let i = 0; i < 3; i++) {
      await q.waitForSelector('#r-step .opt, #r-step #typed');
      if (await q.locator('#r-step #typed').count()) { await q.fill('#typed', 'zzz'); await q.press('#typed', 'Enter'); } else await q.locator('#r-step .opt').first().click();
      await q.waitForSelector('#feedback');
      await q.click('#btn-next');
    }
    check(q.errors.length === 0, `нет ошибок в консоли при повторении ${q.errors.join('; ')}`);
    await q.context().close();
  }

  // ---------- без английской озвучки ----------
  {
    const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    await q.addInitScript(NO_VOICES);
    await q.goto(URL0 + `#/everyday/home/${sc.id}/dialog`);
    await q.waitForSelector('#dlg-novoice');
    check((await q.locator('#dlg-play').isDisabled()) && (await q.locator('.dlg-line').count()) === sc.dialog.lines.length, 'без голоса диалог показан текстом, кнопка «Слушать» выключена');
    await q.click('#btn-questions');
    await q.waitForSelector('#dlg-q-count');
    for (const qq of sc.dialog.questions) { await q.click(`.opt[data-i="${qq.answer}"]`); await q.waitForSelector('#feedback.right'); await q.click('#btn-next'); }
    await q.waitForSelector('#btn-next-part');
    check(q.errors.length === 0, 'без озвучки нет ошибок в консоли');
    await q.context().close();
  }
}
