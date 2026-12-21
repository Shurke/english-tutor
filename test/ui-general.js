// UI-проверки модуля «Общий английский»: урок до конца и колода фраз. Подключается из test/ui.js.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LESSONS } from '../js/lessons.js';
import { tokensOf, capFirst } from '../js/check.js';
import PHRASES from '../js/data/phrases.js';
import { isTyped, playTyped, sessionOrder } from './ui-input.js';

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Общий английский (test/ui-general.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const shot = async (name) => { await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, `general-${name}.png`) }); };

  await p.goto(URL0 + '#/course');
  await p.click('#modules a.row[data-module="general"]');
  await p.waitForSelector('#phrases-link');
  const lessons = LESSONS.filter((l) => l.module === 'general');
  check((await p.locator('#lessons a.row[data-lesson]').count()) === lessons.length && (await p.locator('#phrases-link').count()) === 1, `в модуле ${lessons.length} уроков и фразы`);
  check(await noOverflow(p), 'модуль без горизонтальной прокрутки');
  await shot('module');

  const lesson = lessons[0];
  await p.click(`#lessons a.row[data-lesson="${lesson.id}"]`);
  for (const step of sessionOrder(lesson.steps)) {
    await p.waitForFunction(() => document.querySelector('#step')?.childElementCount > 0);
    if (step.goal === 'read') { await p.click('#btn-next'); continue; }
    if (isTyped(step)) { await playTyped(p, step); continue; }
    if (step.goal === 'write') {
      await p.fill('#write-text', step.model);
      await p.click('#btn-check');
      await p.waitForSelector('#model');
      check(await noOverflow(p), 'шаг write помещается в экран');
      await shot('write');
      await p.click('#btn-next');
      continue;
    }
    if (step.goal === 'order') {
      for (const w of tokensOf(step.answers[0])) await p.locator('#step .bank button:not([disabled])').filter({ hasText: new RegExp(`^(${w}|${capFirst(w)})$`.replace(/\?/g, '\\?')) }).first().click();
      await p.click('#btn-check');
    } else {
      await p.locator('#step .opt').nth(step.answer).click();
    }
    await p.waitForSelector('#feedback.right');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#result:not([hidden])');
  check((await stored(p)).lessons[lesson.id]?.stars === 3, 'урок пройден на три звезды');

  await p.goto(URL0 + '#/phrases');
  await p.waitForSelector('[data-deck]');
  check(await noOverflow(p), 'список ситуаций без горизонтальной прокрутки');
  await shot('decks');
  await p.click('[data-deck="chat"]');
  await p.waitForSelector('.wcard');
  const deck = PHRASES.filter((x) => x.situation === 'chat');
  await shot('intro');
  for (let i = 0; i < deck.length; i++) await p.click('#btn-next');
  for (let k = 0; k < deck.length * 2; k++) {
    let it;
    if (await p.locator('.cloze').count()) {
      const ru = await p.locator('.stem-sub').first().textContent();
      it = deck.find((x) => x.ru === ru);
      if (k === deck.length) await shot('cloze');
    } else {
      const ru = await p.locator('.stem-text').textContent();
      it = deck.find((x) => x.ru === ru);
    }
    await p.locator('.opt').filter({ hasText: it.en }).first().click();
    await p.waitForSelector('#feedback.right');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#deck-done');
  const srs = await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs')));
  check(Object.keys(srs.cards).filter((id) => id.startsWith('p:')).length === deck.length, `все ${deck.length} фраз в повторениях`);
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
