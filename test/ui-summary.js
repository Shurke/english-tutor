// Экран итога (js/summary-ui.js) в настоящих занятиях: что написано — то и было. SUMMARY_SHOTS=<папка> — ещё и снимки.
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { LESSONS } from '../js/lessons.js';
import { dayOf } from '../js/srs.js';
import { SCENARIOS } from '../js/everyday.js';
import { MOCK as VOICE } from './ui-dictation.js';

export default async function run({ newPage, URL0, phone, check, noOverflow, playStep, stored }) {
  const SHOTS = process.env.SUMMARY_SHOTS;
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const t = dayOf(new Date());
  // до цели дня остался один ответ: она выполнится в этом занятии
  const nearGoal = (p) => p.evaluate((day) => localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 10, celebrated: 0, days: { [day]: { c: 9, l: 0 } } })), t);
  const quiet = async (p, what) => check((await p.locator('.sum-goal').count()) === 1 && (await p.locator('.toast').count()) === 0, `${what}: цель дня строкой, плашки нет`);
  const shot = async (p, name) => {
    if (!SHOTS) return;
    for (const [scheme, w, h, tag] of [['light', 390, 844, 'light-390'], ['dark', 390, 844, 'dark-390'], ['light', 375, 667, 'light-375']]) {
      await p.emulateMedia({ colorScheme: scheme });
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(1500);
      await p.screenshot({ path: join(SHOTS, `${name}-${tag}.png`) });
    }
    await p.emulateMedia({ colorScheme: 'light' });
    await p.setViewportSize(view.viewport);
  };
  const facts = (p, root) => p.evaluate((r) => {
    const el = document.querySelector(r), all = (s) => [...el.querySelectorAll(s)];
    return {
      title: el.querySelector('.sum-title')?.textContent, fixed: all('.sum-fixed li').length, back: all('.sum-back li').length,
      more: all('.sum-back .sum-ru').map((x) => x.textContent).find((x) => x.startsWith('И ещё')) ?? '',
      own: all('.sum-own li').length, ownTitle: el.querySelector('.sum-own h3')?.textContent ?? '',
      goal: el.querySelector('.sum-goal')?.textContent ?? '', toasts: document.querySelectorAll('.toast').length,
      lines: (() => { const b = el.querySelector('.sum-next'); return b ? b.getBoundingClientRect().height : 0; })(),
      primary: all('.btn.primary').length, pens: all('.sum-fixed .pen').length, text: el.textContent,
    };
  }, root);

  console.log('Экран итога (test/ui-summary.js)');
  const L = LESSONS.find((l) => l.module === 'order');
  const graded = L.steps.map((s, i) => [s, i]).filter(([s]) => s.goal !== 'read' && s.goal !== 'write');
  const total = graded.length;

  // урок: wrong — номера заданий, отвеченных неверно с первого раза; reloadAt — прервать на этом шаге
  async function play(p, wrong, reloadAt = -1, retryWrong = false) {
    await p.goto(URL0 + '#/m/order'); // после итога адрес остаётся адресом урока
    await p.goto(URL0 + '#/l/' + L.id);
    await p.waitForSelector('#step .dock, #step .opt, #step #bank, #step #typed');
    if (await p.locator('#pre-full').count()) await p.click('#pre-full');
    for (let i = 0; i < L.steps.length; i++) {
      if (i === reloadAt) { await p.reload(); await p.waitForSelector('#lesson:not([hidden])'); }
      const g = graded.findIndex(([, k]) => k === i);
      await playStep(p, L.steps[i], wrong.includes(g));
    }
    for (const g of wrong) await playStep(p, graded[g][0], retryWrong);
    await p.waitForSelector('#result:not([hidden]) #result-next');
  }

  {
    const p = await newPage(view);
    await play(p, [0, 1]);
    let f = await facts(p, '#result');
    check(f.title === `${total - 2} из ${total} верно` && f.fixed === 2 && f.back === 0 && f.text.includes('Завтра они вернутся ещё раз'), `урок с ошибками: ${f.title}, исправлено ${f.fixed}, показанное не повторяется списком`);
    check(f.primary === 1 && f.pens >= 2 && await noOverflow(p), 'одна главная кнопка, верное подчёркнуто ручкой');
    check((await p.locator('#result-next').getAttribute('href'))?.startsWith('#/') && (await p.locator('#result-list').count()) === 1, 'следующий шаг и тихая ссылка «К урокам»');
    await shot(p, 'lesson-mistakes');

    // повтор того же урока без ошибок: вчерашние «вернутся завтра» сюда не переносятся
    await play(p, []);
    f = await facts(p, '#result');
    check(f.title === 'Урок пройден без ошибок' && f.fixed === 0 && f.back === 0 && !f.text.includes('Вернутся'), 'повтор урока без ошибок: только факт');
    check(f.own > 0 && f.own <= 3 && f.ownTitle === 'Ваши предложения', `без ошибок: свои предложения (${f.own})`);
    await p.setViewportSize({ width: 375, height: 667 });
    check((await facts(p, '#result')).lines <= 60, 'главная кнопка итога в одну строку на 375');
    await p.setViewportSize(view.viewport);
    await shot(p, 'lesson-clean');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
  {
    const p = await newPage(view);
    const wrong = graded.map((_, g) => g).slice(0, -1);
    await play(p, wrong);
    const f = await facts(p, '#result');
    check(f.title === `1 из ${total} верно` && f.fixed === 5 && f.back === wrong.length - 5 && f.text.includes('Ещё вернутся завтра'), `почти всё неверно: ${f.title}, исправлено не больше пяти, в списке остальные ${f.back}`);
    await shot(p, 'lesson-almost-all-wrong');
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await play(p, [0], graded[1][1]); // прервали после первой ошибки и открыли урок заново
    const f = await facts(p, '#result');
    check(f.title === `${total - 1} из ${total} верно` && f.back === 1 && f.fixed === 0, `прерванный урок: счёт и «вернутся» верны, исправленного без своего ответа нет (${f.title}, ${f.back}, ${f.fixed})`);
    await p.context().close();
  }

  // «Завтра они вернутся ещё раз» — правда и когда повтор верный, и когда снова неверный; у давно выученных тоже
  for (const retryWrong of [false, true]) {
    const p = await newPage(view);
    await p.goto(URL0);
    const ids = [0, 1].map((g) => `x:${L.id}:${graded[g][1]}`);
    const old = { box: 5, s: 35, d: 5, due: t + 30, seen: 4, lapses: 0, last: t - 5 };
    await p.evaluate((c) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: c, newDay: 0, newCount: 0 })), Object.fromEntries(ids.map((id) => [id, old])));
    await p.reload();
    await play(p, [0, 1], -1, retryWrong);
    const cards = (await stored(p, 'english-tutor-srs')).cards;
    const f = await facts(p, '#result');
    check(ids.every((id) => cards[id].due === t + 1), `повтор ${retryWrong ? 'неверный' : 'верный'}: обе карточки на завтра`);
    check(retryWrong ? f.back === 2 && f.fixed === 0 && f.text.includes('Вернутся завтра') : f.fixed === 2 && f.back === 0 && f.text.includes('Завтра они вернутся ещё раз'),
      retryWrong ? `снова неверно: обе в списке «Вернутся завтра», свои верные — ниже (${f.own})` : 'исправлены: сказано, что завтра вернутся');
    await p.context().close();
  }

  // повторение из трёх карточек
  {
    const p = await newPage(view);
    await p.goto(URL0);
    const card = { box: 2, due: t, seen: 1, lapses: 0, last: t - 3 };
    await p.evaluate((c) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: c, newDay: 0, newCount: 0 })), { 'w:allocate': card, 'w:defer': card, 'w:escalate': card });
    await nearGoal(p);
    await p.goto(URL0 + '#/review');
    await p.reload();
    let missed = false;
    for (let k = 0; k < 8; k++) {
      await p.waitForSelector('#r-step #typed, #r-step .opt, #r-step #btn-show, #review-done');
      if (await p.locator('#review-done').count()) break;
      if (await p.locator('#btn-show').count()) { await p.click('#btn-show'); await p.click(missed ? '#btn-knew' : '#btn-forgot'); missed = true; continue; }
      if (await p.locator('#typed').count()) { await p.fill('#typed', 'qqq'); await p.press('#typed', 'Enter'); } else await p.locator('#r-step .opt').first().click();
      await p.click('#btn-next');
    }
    await p.waitForSelector('#wscreen .sum-next:visible');
    const f = await facts(p, '#wscreen');
    const due = Object.values((await stored(p, 'english-tutor-srs')).cards).filter((c) => c.due === t + 1).length;
    const again = await p.locator('#wscreen .sum-fixed li').count(); // показанное там в списке не повторяется
    check(!/We(’|')ve allocate /.test(await p.locator('#wscreen .sum-right').allTextContents().then((x) => x.join(' '))), 'в исправленном предложении слово в нужной форме');
    check(/^(\d из 3 верно|Без ошибок: 3 из 3)$/.test(f.title) && f.back + again === due, `повторение из трёх: ${f.title}, названы ровно те, чей срок завтра (${f.back + again} из ${due})`);
    check(/Следующие повторения/.test(f.text) === (due === 0), 'строка о следующих повторениях — только когда нет «Вернутся завтра»');
    await quiet(p, 'повторение');
    await shot(p, 'review');
    await p.context().close();
  }

  // колода, диктант, контрольная
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/w/verbs-1');
    for (let k = 0; k < 400; k++) {
      await p.waitForSelector('#w-step #btn-next, #w-step #typed:not([disabled]), #w-step .opt:not([disabled]), #w-step #btn-show, #deck-done');
      if (await p.locator('#deck-done').count()) break;
      if (await p.locator('#w-step #btn-next').count()) await p.click('#w-step #btn-next');
      else if (await p.locator('#btn-show').count()) { await p.click('#btn-show'); await p.click('#btn-knew'); }
      else if (await p.locator('#typed:not([disabled])').count()) { await p.fill('#typed', 'qqq'); await p.press('#typed', 'Enter'); }
      else await p.locator('#w-step .opt').first().click();
    }
    await p.waitForSelector('#wscreen .sum-next:visible');
    const f = await facts(p, '#wscreen');
    check(/из \d+/.test(f.title) && !f.text.includes('добавлено в повторения') && f.primary === 1, `колода: ${f.title}, без повтора про «завтра»`);
    check(f.goal === 'Дневная цель выполнена' && f.toasts === 0, 'цель дня — строкой под фактом, без плашки');
    await shot(p, 'deck');
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await p.addInitScript(VOICE); // на CI (Linux) английского голоса нет
    await p.goto(URL0);
    await nearGoal(p);
    await p.goto(URL0 + '#/dictation');
    await p.reload();
    await p.click('#dict-start');
    for (let k = 0; k < 30; k++) {
      await p.waitForSelector('#dict-input, #dict-done');
      if (await p.locator('#dict-done').count()) break;
      await p.fill('#dict-input', 'we will send the report');
      await p.press('#dict-input', 'Enter');
      await p.click('#btn-next');
    }
    await p.waitForSelector('.sum-next:visible');
    check((await p.locator('.sum-back li p.dict-err').count()) > 0 && !(await p.textContent('.sum')).includes('Вернутся завтра'), 'диктант: частые ошибки, без обещаний про завтра');
    await quiet(p, 'диктант');
    await shot(p, 'dictation');
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await p.goto(URL0);
    const card = { box: 2, due: t, seen: 1, lapses: 0, last: t - 3 };
    await p.evaluate((c) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: c, newDay: 0, newCount: 0 })), { 'w:allocate': card, 'w:defer': card });
    await nearGoal(p);
    await p.goto(URL0 + '#/quick');
    await p.reload();
    for (let k = 0; k < 60; k++) {
      await p.waitForSelector('#q-step #typed:not([disabled]), #q-step .opt:not([disabled]), #q-step #btn-show, #q-step #btn-next, #q-step #bank, #q-step #btn-check:not([disabled]), #q-step textarea:not([disabled]), #q-step .form-field, #quick-done');
      if (await p.locator('#quick-done').count()) break;
      if (await p.locator('#q-step #btn-next').count()) await p.click('#q-step #btn-next');
      else if (await p.locator('#btn-show').count()) { await p.click('#btn-show'); await p.click('#btn-forgot'); }
      else if (await p.locator('#q-step .opt:not([disabled])').count()) await p.locator('#q-step .opt').first().click();
      else if (await p.locator('#q-step #bank').count()) { while (await p.locator('#bank button.tok').count()) await p.locator('#bank button.tok').first().click(); await p.click('#btn-check'); }
      else { for (const f of await p.locator('#q-step input[type=text]:not([disabled]), #q-step textarea:not([disabled])').all()) await f.fill('qqq'); await p.click('#q-step #btn-check'); }
    }
    await p.waitForSelector('#wscreen .sum-next:visible');
    const f = await facts(p, '#wscreen');
    check(/из \d+/.test(f.title) && f.primary === 1, `быстрое занятие: ${f.title}`);
    await shot(p, 'quick');
    check((await p.locator('.toast').count()) === 0, 'быстрое занятие: плашки нет');
    await p.context().close();
  }
  {
    const p = await newPage(view);
    const sc = SCENARIOS.find((s) => s.steps.some((x) => x.goal !== 'read' && x.goal !== 'write'));
    await p.goto(URL0 + `#/everyday/${sc.block}/${sc.id}/practice`);
    const exercises = sc.steps.filter((x) => x.goal !== 'read' && x.goal !== 'write');
    let n = 0;
    for (const st of sc.steps) await playStep(p, st, st.goal !== 'read' && st.goal !== 'write' && n++ === 0);
    await playStep(p, exercises[0]);
    await p.waitForSelector('#wscreen .sum-next:visible');
    const f = await facts(p, '#wscreen');
    check(f.title === `${exercises.length - 1} из ${exercises.length} верно` && f.fixed === 1, `практика: ${f.title}, исправлено ${f.fixed}`);
    await shot(p, 'practice');
    await p.context().close();
  }
  if (SHOTS) {
    const p = await newPage(view);
    await p.goto(URL0 + '#/checkpoint');
    await p.click('#cp-start');
    for (let k = 0; k < 30; k++) { await p.click('#cp-skip'); }
    await p.waitForSelector('.cp-text');
    for (let k = 0; k < 5; k++) await p.click(`.opt[data-q="${k}"][data-i="0"]`);
    await p.click('#cp-finish');
    await p.waitForSelector('#cp-result');
    await shot(p, 'checkpoint');
    await p.context().close();
  }
}
