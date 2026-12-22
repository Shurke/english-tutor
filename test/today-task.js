// «Сегодня»: над кнопкой задание с тем, что в нём сделать, или название того, что откроется. HOME_SHOTS=папка — снимки состояний.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { dayOf } from '../js/srs.js';
import { MODULES } from '../js/lessons.js';
import { newSession, advance } from '../js/check.js';
import { KEY, snapshot } from '../js/lesson-resume.js';

const SHOTS = process.env.HOME_SHOTS;
const order = MODULES.find((m) => m.id === 'order');
const straight = (x) => x.replace(/’/g, "'");

export default async function run({ newPage, URL0, check, noOverflow }) {
  console.log('«Сегодня»: что откроется (test/today-task.js)');
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const p = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const home = async () => { await p.goto(URL0); await p.reload(); await p.waitForSelector('#home[data-ready]'); };
  const shot = async (name) => { if (SHOTS) { await p.waitForTimeout(450); await p.screenshot({ path: join(SHOTS, `${name}.png`) }); } };
  const t = dayOf(new Date());
  const store = (entries) => p.evaluate((e) => { localStorage.clear(); localStorage.setItem('english-tutor-onboarded', '1'); for (const [k, v] of Object.entries(e)) localStorage.setItem(`english-tutor-${k}`, JSON.stringify(v)); }, entries);
  await p.goto(URL0);

  // ---------- каждое задание каждого источника: инструкция и предложение те же, что на его экране ----------
  const all = await p.evaluate(async (day) => {
    const S = await import('./js/srs.js');
    const CS = await import('./js/coach-session.js'); // подключает все источники
    const { renderExercise } = await import('./js/exercise-ui.js');
    const { LESSONS } = await import('./js/lessons.js');
    const W = await import('./js/words.js'), I = await import('./js/idioms.js');
    const ids = [
      ...LESSONS.flatMap((l) => l.steps.map((_, k) => `x:${l.id}:${k}`)),
      ...W.allDecks().flatMap((d) => d.ids).filter((_, k) => k % 25 === 0),
      ...I.decks().flatMap((d) => d.ids).filter((_, k) => k % 4 === 0),
      ...Array.from({ length: 30 }, (_, k) => `g:${k}`),
    ].filter(S.isLive);
    const host = document.body.appendChild(document.createElement('div'));
    const bad = [], tasks = new Set();
    let shown = 0, none = 0;
    for (const id of ids) for (const box of id.startsWith('x:') ? [1] : [1, 2, 3, 5]) {
      const s = { day, n: 1, i: 0, items: [{ id, role: 'review' }] }, card = { box, lv: Math.min(box, 3), seen: 1 };
      const pv = CS.previewFor(s, { [id]: card });
      if (!pv) { none++; continue; }
      renderExercise(host, CS.exerciseFor(s, 0, card), { onAnswer() {}, onNext() {} });
      const plain = (x) => x.replace(/’/g, "'");
      const screen = plain(host.textContent), task = host.querySelector('.task')?.textContent ?? '';
      const parts = pv.gap ? [pv.en.slice(0, pv.gap[0]), pv.en.slice(pv.gap[1])] : [pv.en ?? pv.ru];
      if (!pv.task || !task.startsWith(pv.task) || !parts.every((x) => screen.includes(plain(x))) || (pv.ru && !screen.includes(plain(pv.ru)))) bad.push(`${id}/${box}: ${pv.task} | ${parts} | ${pv.ru} ≠ ${screen.slice(0, 120)}`);
      tasks.add(pv.task);
      shown++;
    }
    host.remove();
    return { bad: bad.slice(0, 5), shown, none, tasks: [...tasks] };
  }, t);
  check(all.bad.length === 0 && all.shown > 500, `инструкция и предложение совпадают с экраном задания: ${all.shown} заданий, без предложения ${all.none} ${all.bad.join('; ')}`);
  check(['Составьте предложение', 'Вставьте в предложение одно слово', 'Переведите на английский', 'Дополните', 'Найдите ошибку и выберите исправленное предложение'].every((x) => all.tasks.includes(x)), `инструкции: ${all.tasks.join(' · ')}`);

  // ---------- собранные занятия: «Сегодня» → первое задание ----------
  const lessonIds = await p.evaluate(async () => (await import('./js/lessons.js')).LESSONS.flatMap((l) => l.steps.map((s, k) => (s.answers || s.options ? `x:${l.id}:${k}` : null))).filter(Boolean));
  const bad = [];
  let withPv = 0, without = 0;
  for (let n = 0; n < 24; n++) {
    const cards = Object.fromEntries(lessonIds.filter((_, k) => k % 24 === n).slice(0, 8).map((id, k) => [id, { box: 1 + (k % 3), due: t - 1 - ((k + n) % 5), seen: 2, lapses: 1, last: t - 6 }]));
    await store(n ? { srs: { cards, newDay: 0, newCount: 0 } } : {});
    await home();
    const pv = await p.evaluate(() => {
      const a = document.querySelector('#today-preview');
      if (!a) return null;
      const line = a.querySelector('.pv-en, .pv-only');
      return { task: a.querySelector('.pv-task').textContent, parts: [...line.childNodes].filter((x) => !x.classList?.contains('gap')).map((x) => x.textContent) };
    });
    if (!pv) { without++; continue; }
    withPv++;
    if (n === 1) await shot('coach');
    await p.click('#today-preview');
    await p.waitForSelector('#c-step .task');
    const screen = straight(await p.textContent('#c-step'));
    if (!(await p.textContent('#c-step .task')).startsWith(pv.task) || !pv.parts.every((x) => screen.includes(straight(x)))) bad.push(`${n}: ${JSON.stringify(pv)} ≠ ${screen.slice(0, 120)}`);
  }
  check(!bad.length && withPv >= 8, `занятия: по нажатию открывается показанное задание (с предложением ${withPv}, без ${without}) ${bad.slice(0, 3).join('; ')}`);

  // ---------- повторение главным шагом ----------
  await store({ srs: { cards: Object.fromEntries(lessonIds.slice(0, 6).map((id) => [id, { box: 2, due: t - 1, seen: 2, lapses: 0, last: t - 3 }])), newDay: 0, newCount: 0 } });
  await home();
  const review = await p.evaluate(async () => {
    const { previewFor } = await import('./js/home-preview.js');
    const { buildPlan } = await import('./js/plan.js');
    const { renderToday } = await import('./js/home-ui.js');
    const plan = buildPlan({ due: 6 });
    renderToday(document.querySelector('#today'), plan, previewFor(plan.main));
    return document.querySelector('#today-preview .pv-task')?.textContent;
  });
  await shot('review');
  const line = await p.textContent('#today-preview .pv-en, #today-preview .pv-only');
  await p.click('#today-go');
  await p.waitForSelector('#r-step .task');
  const rs = straight(await p.textContent('#r-step'));
  check(!!review && (await p.textContent('#r-step .task')).startsWith(review) && line.split(/\s{2,}/).every((x) => rs.includes(straight(x.trim()))), `повторение: первая карточка та же (${review}: ${line})`);

  // ---------- урок: случай со снимка ----------
  const done = (k) => Object.fromEntries(order.lessons.slice(0, k).map((l, i) => [l.id, { stars: 3, runs: 1, at: i + 1 }]));
  const coachDone = { v: 1, kinds: {}, served: {}, sess: [{ day: t, n: 20, ok: 20, kinds: [] }], sec: 0, seeded: t, misses: [] };
  await store({ learner: coachDone, progress: { lessons: done(3) } });
  await home();
  const view = () => p.evaluate(() => ({
    done: document.querySelector('#today-done')?.textContent ?? '', title: document.querySelector('#today-head h2')?.textContent,
    lines: [...document.querySelectorAll('#today-head p')].map((x) => x.textContent), go: document.querySelector('#today-go').textContent, preview: !!document.querySelector('#today-preview'),
  }));
  let v = await view();
  check(v.title === 'Вопросы и косвенные вопросы' && v.lines[0] === 'Урок 4 из 8 · Порядок слов' && v.lines[1] === `Например: ${order.lessons[3].summary}` && !v.preview, `урок: название, номер и о чём он (${v.title}; ${v.lines[0]})`);
  check(v.go === 'Начать урок' && v.done === 'Занятие на сегодня закончено.', `неначатый урок: «${v.go}», «${v.done}»`);
  const en = await p.evaluate(() => [...document.querySelectorAll('#today-head p:last-child [lang="en"]')].map((x) => x.textContent).join(''));
  check(en === order.lessons[3].summary, `пример урока: «Например:» по-русски, фраза с lang=en (${en})`);
  await shot('lesson-done');
  await p.click('#today-go');
  await p.waitForSelector('#lesson:not([hidden])');
  check((await p.textContent('#lesson-title')) === v.title, 'открывается тот же урок');
  const half = newSession(order.lessons[3]);
  advance(half); advance(half);
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, snapshot(half)]);
  await home();
  v = await view();
  check(v.go === 'Продолжить урок' && v.title === order.lessons[3].title, `урок открыт на середине: «${v.go}»`);
  check(await noOverflow(p), 'нет горизонтальной прокрутки');

  // ---------- остальные главные шаги: название и что внутри ----------
  const show = (ctx) => p.evaluate(async (ctx) => {
    const { buildPlan } = await import('./js/plan.js');
    const { renderToday } = await import('./js/home-ui.js');
    if (ctx.deck) { // настоящая колода
      const w = await import('./js/words.js');
      const deck = w.allDecks()[ctx.deck.index];
      ctx.deck = { href: `#/w/${deck.id}`, kind: 'words', list: deck.listId, n: deck.n, size: deck.ids.length, first: ctx.deck.first, sample: deck.ids.slice(0, 3).map((id) => w.getWord(id).w) };
    }
    renderToday(document.querySelector('#today'), buildPlan(ctx), null);
    const head = document.querySelector('#today-head');
    return { title: head?.querySelector('h2').textContent, lines: head ? [...head.querySelectorAll('p')].map((x) => x.textContent) : [], go: document.querySelector('#today-go').textContent };
  }, ctx);
  const cases = [
    ['deck', { deck: { index: 2 }, newLeft: 40 }, 'Новые слова: глаголы, колода 3', /^[a-z -]+(, [a-z -]+){2}$/, 'Начать знакомство'],
    ['deck-first', { deck: { index: 0, first: true }, newLeft: 40 }, 'Новые слова: глаголы, колода 1', /, /, 'Изучить первые 20 слов'],
    ['reading', { reading: { href: '#/r/x', name: 'The new policy', n: 3, total: 24, level: 'B2+', started: false } }, 'The new policy', /^Текст 3 из 24 · B2\+$/, 'Читать'],
    ['checkpoint', { checkpoint: 'due' }, 'Контрольная', /^15–20 минут$/, 'Начать'],
    ['quick', { quick: 20 }, 'Быстрое занятие', /^До 20 карточек вперемешку$/, 'Начать'],
    ['coach-more', { coach: { done: true, count: 10 } }, 'Дополнительное занятие', /^10 заданий$/, 'Начать'],
  ];
  for (const [name, ctx, title, inside, go] of cases) {
    const r = await show(ctx);
    check(r.title === title && inside.test(r.lines.join()) && r.go === go && (await noOverflow(p)), `${name}: ${r.title} — ${r.lines.join()} — «${r.go}»`);
    await shot(name);
  }
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
