// Браузерные проверки модуля «Продвинутая грамматика»: список уроков, входная проверка (пропуск урока и ошибка), arrange, весь урок.
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as K from '../js/check.js';
import { LESSONS, MODULES } from '../js/lessons.js';
import { playUpgrade } from './ui-input.js';

const typedLive = K.isExercise({ goal: 'cloze' }); // шаги с вводом есть в движке (ветка input)

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Продвинутая грамматика (test/ui-advanced.js)');
  const mod = MODULES.find((m) => m.id === 'advanced');
  const byId = (id) => mod.lessons.find((l) => l.id === id);
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });

  /** Ответить на упражнение шага верно (или неверно) и перейти дальше. */
  async function solve(st, wrong = false) {
    if (st.goal === 'read') return p.click('#btn-next');
    if (st.goal === 'upgrade') return playUpgrade(p, st, wrong);
    if (st.goal === 'arrange') {
      const order = wrong ? st.items : st.sentences;
      for (const s of order) await p.click(`.arr-item[data-i="${st.items.indexOf(s)}"]`);
      await p.click('#btn-check');
    } else if (['transform', 'cloze', 'wordform'].includes(st.goal)) {
      await p.fill('#typed', wrong ? 'zzz' : st.answers[0]);
      await p.click('#btn-check');
    } else await p.click(`.opt[data-i="${wrong ? (st.answer + 1) % st.options.length : st.answer}"]`);
    await p.waitForSelector('#feedback');
    await p.click('#btn-next');
  }

  await p.goto(URL0 + '#/course');
  check((await p.locator('#modules [data-module]').nth(6).getAttribute('data-module')) === 'advanced', 'на главном модуль в «Продвинутом уровне»');
  await p.goto(URL0 + '#/m/advanced');
  check((await p.locator('#lessons [data-lesson]').count()) === 10, 'в модуле 10 уроков');
  check(await noOverflow(p), 'список уроков помещается по ширине');

  // входная проверка без ошибок: урок отмечается пройденным без теории
  const par = byId('adv-paragraph');
  await p.goto(URL0 + '#/l/' + par.id);
  await p.waitForSelector('#precheck');
  check((await p.textContent('#precheck')).includes('Проверить, знаю ли я тему') && (await p.locator('.theory').count()) === 0, 'перед уроком — предложение проверить себя, теории нет');
  await p.click('#pre-start');
  const pre = par.steps.filter((s) => s.pre);
  let shot = false;
  for (const [n, st] of pre.entries()) {
    check((await p.textContent('#lesson-count')) === `${n + 1} / ${pre.length}`, `входная проверка: счётчик ${n + 1} / ${pre.length}`);
    if (st.goal === 'arrange' && !shot) {
      shot = true;
      for (const s of st.sentences.slice(0, 2)) await p.click(`.arr-item[data-i="${st.items.indexOf(s)}"]`);
      check((await p.locator('.arr-item.picked').count()) === 2 && (await p.locator('#btn-check:disabled').count()) === 1, 'arrange: нажатые предложения пронумерованы, «Проверить» ждёт всех');
      check(await noOverflow(p), 'arrange помещается по ширине на 390px');
      await p.screenshot({ path: join(tmpdir(), 'advgrammar-arrange.png') });
      await p.locator('.arr-item.picked').first().click();
      check((await p.locator('.arr-item.picked').count()) === 1 && (await p.locator('.arr-item.picked .arr-n').first().textContent()) === '1', 'нажатие по пронумерованному снимает номер, следующие сдвигаются');
      await p.locator('.arr-item.picked').first().click(); // всё снято, дальше решаем по порядку
    }
    await solve(st);
  }
  await p.waitForSelector('#pre-known');
  check(await noOverflow(p), 'итог проверки помещается по ширине');
  await p.click('#pre-known');
  await p.waitForSelector('#result:not([hidden])');
  const prog = await stored(p);
  check(prog.lessons[par.id]?.stars === 2 && (await p.textContent('#result-title')) === 'Урок отмечен пройденным', 'всё верно: урок пройден');
  await p.goto(URL0 + '#/m/advanced');
  await p.goto(URL0 + '#/l/' + par.id);
  await p.waitForSelector('.theory');
  check((await p.locator('#precheck').count()) === 0, 'у пройденного урока входной проверки нет, он идёт сразу');

  // ошибка во входной проверке: урок начинается как обычно, ошибка — карточка (чистая страница: урок ещё не пройден)
  const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await q.goto(URL0 + '#/l/' + par.id);
  await q.waitForSelector('#pre-start');
  await q.click('#pre-start');
  const ppre = par.steps.map((s, k) => [s, k]).filter(([s]) => s.pre);
  for (const [n, [st]] of ppre.entries()) {
    if (st.goal === 'arrange') {
      const order = n === 0 ? st.items : st.sentences;
      for (const s of order) await q.click(`.arr-item[data-i="${st.items.indexOf(s)}"]`);
      await q.click('#btn-check');
    } else await q.click(`.opt[data-i="${st.answer}"]`);
    await q.waitForSelector('#feedback');
    if (n === 0) check((await q.textContent('#feedback .correct')).startsWith('Правильно: '), 'неверный ответ в проверке: показан правильный');
    await q.click('#btn-next');
  }
  await q.waitForSelector('#pre-begin');
  check((await q.textContent('#precheck')).includes(`Верно ${ppre.length - 1} из ${ppre.length}`) && (await q.locator('#pre-known').count()) === 0, 'итог: «Верно N из M», отметить пройденным нельзя');
  const srs = await stored(q, 'english-tutor-srs');
  check(JSON.stringify(srs).includes(`x:${par.id}:${ppre[0][1]}`), 'ошибка проверки стала карточкой повторения');
  await q.click('#pre-begin');
  await q.waitForSelector('.theory');
  check((await q.textContent('#lesson-count')) === `1 / ${par.steps.length}` && !(await stored(q))?.lessons?.[par.id], 'урок начался с первого шага и не отмечен пройденным');
  await q.context().close();

  // один ответ засчитан кнопкой «Мой ответ тоже верный»: ошибок нет, но отметить тему пройденной нельзя
  const lesson = LESSONS.find((l) => l.steps.some((s) => s.pre && s.goal === 'transform') && l.steps.every((s) => !s.pre || ['transform', 'cloze', 'wordform', 'choose', 'fix'].includes(s.goal)));
  const d = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await d.goto(URL0 + '#/l/' + lesson.id);
  await d.waitForSelector('#pre-start');
  await d.click('#pre-start');
  let disputed = false;
  for (const st of lesson.steps.filter((s) => s.pre)) {
    if (st.goal === 'choose' || st.goal === 'fix') await d.click(`.opt[data-i="${st.answer}"]`);
    else {
      const mine = !disputed && st.goal === 'transform';
      await d.fill('#typed', mine ? 'zzz' : st.answers[0]);
      await d.press('#typed', 'Enter');
      await d.waitForSelector('#feedback');
      if (mine) { await d.click('#btn-mine'); disputed = true; }
    }
    await d.waitForSelector('#feedback');
    await d.click('#btn-next');
  }
  await d.waitForSelector('#pre-begin');
  check(disputed && (await d.textContent('#precheck')).includes('не смогли проверить') && (await d.locator('#pre-known').count()) === 0 && !(await stored(d))?.lessons?.[lesson.id], 'ответ по слову ученика: тема не отмечается, урок идёт как обычно');
  await d.click('#pre-begin');
  await d.waitForSelector('.theory');
  await d.context().close();

  // «Начать урок» без проверки
  await p.goto(URL0 + '#/l/adv-hedging');
  await p.click('#pre-skip');
  await p.waitForSelector('.theory');
  check((await p.locator('#precheck').count()) === 0, 'можно начать урок без проверки');

  // неверный arrange: показан верный порядок
  await p.goto(URL0 + '#/l/' + par.id);
  await p.waitForSelector('.theory'); // пройденный урок идёт сразу
  const ak = par.steps.findIndex((s) => s.goal === 'arrange');
  for (let k = 0; k < ak; k++) { if (par.steps[k].goal === 'read') await p.click('#btn-next'); else await solve(par.steps[k]); }
  const ast = par.steps[ak];
  for (const s of ast.sentences.slice().reverse()) await p.click(`.arr-item[data-i="${ast.items.indexOf(s)}"]`);
  await p.click('#btn-check');
  await p.waitForSelector('#feedback.wrong');
  check((await p.textContent('#feedback .correct')).includes(ast.sentences[0]) && (await p.locator('.arr-list.wrong').count()) === 1, 'неверный порядок: показан правильный абзац');

  if (typedLive) {
    // весь урок на три звезды (после пройденной проверки — пересдача с теорией)
    const les = byId('adv-modal');
    await p.goto(URL0 + '#/l/' + les.id);
    await p.click('#pre-skip');
    for (const st of les.steps) await solve(st);
    await p.waitForSelector('#result:not([hidden])');
    check((await stored(p)).lessons[les.id].stars === 3, 'урок с вводом проходится на три звезды');
  } else console.log('  · полный урок с вводом проверится после слияния ветки input');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
