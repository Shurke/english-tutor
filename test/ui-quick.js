// Быстрое занятие в браузере: заглушка, прохождение до итога, ошибка урока в повторении, темы слов.
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { LESSONS } from '../js/lessons.js';
import { tokensOf } from '../js/check.js';
import { dayOf } from '../js/srs.js';

const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Ответить на текущее задание любого типа; wrong — постараться ошибиться (для упражнений урока и «вспомните»). */
async function answerAny(p, wrong) {
  if (await p.locator('#btn-show').count()) {
    await p.click('#btn-show');
    return p.click(wrong ? '#btn-forgot' : '#btn-knew');
  }
  if (await p.locator('#form-0').count()) {
    await p.fill('#form-0', 'zzz'); await p.fill('#form-1', 'zzz'); await p.click('#btn-check');
  } else if (await p.locator('#typed').count()) {
    await p.fill('#typed', 'zzz'); await p.click('#btn-check');
  } else if (await p.locator('#bank').count()) {
    while (await p.locator('#bank button.tok').count()) await p.locator('#bank button.tok').last().click();
    await p.click('#btn-check');
  } else {
    await p.locator('.opt').first().click();
  }
  await p.waitForSelector('#feedback');
  await p.click('#btn-next');
}

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Быстрое занятие (test/ui-quick.js)');
  const p = await newPage(phone);
  await p.goto(URL0 + '#/quick');
  check((await p.locator('#quick-empty').count()) === 1, 'без пройденного — заглушка с первым шагом');

  // ошибка в уроке становится карточкой повторения
  const lesson = LESSONS[0];
  await p.goto(URL0 + '#/l/' + lesson.id);
  let k = 0;
  for (; lesson.steps[k].goal === 'read'; k++) await p.click('#btn-next');
  const step = lesson.steps[k];
  if (step.goal === 'order') {
    for (const w of tokensOf(step.answers[0]).reverse()) await p.locator('#bank button.tok', { hasText: new RegExp(`^${esc(w)}$`) }).first().click();
    await p.click('#btn-check');
  } else await p.click(`.opt[data-i="${(step.answer + 1) % step.options.length}"]`);
  const xid = `x:${lesson.id}:${k}`;
  let srs = await stored(p, 'english-tutor-srs');
  check(srs?.cards?.[xid]?.box === 1, 'ошибка в уроке — карточка x: на завтра');

  // она же в повторении показывается как то же упражнение
  const t = dayOf(new Date());
  srs.cards[xid].due = t;
  await p.evaluate((s) => localStorage.setItem('english-tutor-srs', JSON.stringify(s)), srs);
  await p.goto(URL0 + '#/review');
  await p.reload();
  await p.waitForSelector('#r-step .task');
  check((await p.locator('#r-step .opt, #r-step #bank').count()) > 0, 'в повторении — то же упражнение урока');

  // пройти занятие до итога: урок пройден, есть слова по сроку
  await p.evaluate(([id, t]) => {
    localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: { [id]: { stars: 3, runs: 1, at: 1 } } }));
    const cards = {};
    for (const [w, box] of [['allocate', 1], ['clarify', 3], ['deadline', 4]]) cards['w:' + w] = { box, due: t, seen: 1, lapses: 0, last: t - 3 };
    localStorage.setItem('english-tutor-srs', JSON.stringify({ cards, newDay: 0, newCount: 0 }));
    localStorage.setItem('english-tutor-quick-size', '10');
  }, [lesson.id, t]);
  await p.goto(URL0);
  await p.reload();
  check((await p.locator('#plan a[data-plan="quick"]').count()) === 0, 'на главном быстрого занятия нет: оно в «Практике»');
  await p.goto(URL0 + '#/practice');
  await p.click('#tools [data-tool="quick"]');
  await p.waitForSelector('#q-step .task');
  check((await p.textContent('#q-count')).trim() === '1 / 10', 'в занятии 10 заданий');
  let overflow = 0;
  for (let n = 0; n < 10; n++) {
    if (!(await noOverflow(p))) overflow++;
    if (n === 1) await p.screenshot({ path: join(tmpdir(), 'quick-task.png') });
    await answerAny(p, n % 2 === 0);
  }
  await p.waitForSelector('#quick-done');
  check(/Верно \d+ из 10/.test(await p.textContent('#quick-score')), 'итог: верно из всего');
  check((await p.locator('.q-blocks a.row').count()) > 0, 'ошибки по блокам со ссылками');
  check(overflow === 0 && await noOverflow(p), 'занятие помещается по ширине');
  await p.screenshot({ path: join(tmpdir(), 'quick-done.png') });
  const act = await stored(p, 'english-tutor-activity');
  check(Object.values(act.days).some((d) => d.c >= 10), 'занятие засчитано в цель дня и серию');

  await p.goto(URL0 + '#/progress/sections');
  await p.waitForSelector('#pg-topics');
  check((await p.locator('#pg-quick').count()) === 0, 'в «Прогрессе» нет дубля кнопки занятия');
  await p.goto(URL0 + '#/m/words');
  await p.waitForSelector('#topic');
  await p.selectOption('#topic', 'finance');
  check((await p.locator('.topic-words li').count()) > 5 && !(await p.locator('#w-lists').isVisible()), 'слова группируются по теме');
  check(await noOverflow(p), 'список темы помещается по ширине');
  await p.screenshot({ path: join(tmpdir(), 'quick-topic.png') });
  await p.goto(URL0 + '#/settings');
  await p.click('[data-quick="30"]');
  check((await p.evaluate(() => localStorage.getItem('english-tutor-quick-size'))) === '30', 'число заданий выбирается в настройках');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
