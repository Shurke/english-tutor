// Вид занятия тренера: итог, «тренировать нечего», пояснения на «Сегодня», чёрточки полосы, плашка о цели.
// LOOK_SHOTS=<папка> — снимки.
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { LESSONS } from '../js/lessons.js';
import { dayOf } from '../js/srs.js';

export default async function run({ newPage, URL0, phone, check, noOverflow, playStep }) {
  console.log('Вид занятия тренера (test/ui-coachlook.js)');
  const SHOTS = process.env.LOOK_SHOTS;
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const t = dayOf(new Date());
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
  const lesson = LESSONS.find((l) => l.module === 'order');
  const ids = lesson.steps.map((s, i) => (s.goal === 'read' || s.goal === 'write' ? null : `x:${lesson.id}:${i}`)).filter(Boolean).slice(0, 8);
  const stepOf = (id) => lesson.steps[Number(id.split(':')[2])];

  // занятие из упражнений урока; wrong — номера, отвеченные неверно с первого раза
  async function session(p, wrong) {
    await p.goto(URL0);
    await p.evaluate(([day, list]) => {
      localStorage.setItem('english-tutor-session', JSON.stringify({ day, n: 1, key: '', i: 0, results: [], items: list.map((id) => ({ id, role: 'review', module: 'order', type: 'order' })) }));
      localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 10, celebrated: 0, days: { [day]: { c: 11 - list.length, l: 0 } } }));
    }, [t, ids]);
    await p.goto(URL0 + '#/today');
    await p.reload();
    // пока занятие не начато, оно собирается заново: первое задание отвечаем после подмены хода
    await p.evaluate(([day, list]) => localStorage.setItem('english-tutor-session', JSON.stringify({ day, n: 1, key: '', i: 1, results: [{ id: list[0], ok: 1 }], items: list.map((id) => ({ id, role: 'review', module: 'order', type: 'order' })) })), [t, ids]);
    await p.reload();
    const missed = new Set();
    for (let k = 0; k < 40; k++) {
      await p.waitForSelector('#c-step .task, #c-step .opt, #c-step #bank, #coach-done');
      if (await p.locator('#coach-done').count()) break;
      const id = await p.getAttribute('#c-step', 'data-id'), g = ids.indexOf(id);
      const bad = wrong.includes(g) && !missed.has(id);
      if (bad) missed.add(id);
      await playStep(p, stepOf(id), bad);
    }
    await p.waitForSelector('.sum-next:visible');
  }
  const facts = (p) => p.evaluate(() => {
    const el = document.querySelector('#wscreen'), n = (s) => el.querySelectorAll(s).length;
    return { title: el.querySelector('#coach-done')?.textContent, fixed: n('.sum-fixed li'), own: n('.sum-own li'), back: n('.sum-back li'), primary: n('.btn.primary'),
      goal: n('.sum-goal'), toasts: document.querySelectorAll('.toast').length, lessonLink: n('#coach-lesson') };
  });

  for (const [name, wrong] of [['coach-mistakes', [1, 2]], ['coach-clean', []], ['coach-almost-all-wrong', [1, 2, 3, 4, 5, 6, 7]]]) {
    const p = await newPage(view);
    await session(p, wrong);
    const f = await facts(p);
    const n = ids.length;
    check(f.title === (wrong.length ? `${n - wrong.length} из ${n} верно` : `Без ошибок: ${n} из ${n}`), `${name}: ${f.title}`);
    check(wrong.length ? f.fixed === Math.min(5, wrong.length) && f.own === 0 : f.own > 0 && f.fixed === 0 && f.back === 0,
      `${name}: исправлено ${f.fixed}, свои ${f.own}, в списке ${f.back}`);
    check(f.primary === 1 && f.goal === 1 && f.toasts === 0 && await noOverflow(p), `${name}: одна главная кнопка, цель строкой, плашки нет`);
    const due = await p.evaluate((list) => list.map((id) => JSON.parse(localStorage.getItem('english-tutor-srs') || '{}').cards?.[id]?.due), wrong.map((g) => ids[g]));
    check(due.every((d) => d === t + 1), `${name}: «вернутся завтра» правда (${due.map((d) => d - t).join()})`);
    await shot(p, name);
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  // плашка во время занятия не накрывает крестик и полосу
  for (const width of [390, 375]) {
    const p = await newPage({ ...view, viewport: { width, height: 667 } });
    await p.goto(URL0 + '#/today');
    await p.waitForSelector('#c-step');
    const free = await p.evaluate(async () => {
      (await import('./js/fx.js')).toast('Дневная цель выполнена');
      const toast = document.querySelector('.toast').getBoundingClientRect();
      return ['#wscreen .bar .back', '#wscreen .sbar-line'].every((s) => document.querySelector(s).getBoundingClientRect().bottom <= toast.top);
    });
    check(free, `${width}: плашка ниже крестика и полосы`);
    for (const n of [17, 30, 40]) {
      const w = await p.evaluate(async (k) => {
        const { sessionTrack } = await import('./js/session-bar.js');
        const track = sessionTrack('tmp-count');
        document.querySelector('#wscreen .sbar').replaceWith(track.el);
        track.set(3, k);
        return track.el.querySelector('i').getBoundingClientRect().width;
      }, n);
      check(w >= (n === 40 ? 4 : 6), `${width}: ${n} чёрточек по ${w.toFixed(1)}px`);
    }
    await p.context().close();
  }

  // тренировать нечего
  {
    const p = await newPage(view);
    await p.goto(URL0);
    await p.evaluate((day) => localStorage.setItem('english-tutor-session', JSON.stringify({ day, n: 1, key: '', items: [], i: 0, results: [], done: true })), t);
    await p.goto(URL0 + '#/today');
    await p.waitForSelector('#coach-empty');
    await p.waitForFunction(() => document.querySelector('#coach-empty .btn').textContent !== 'На главный экран').catch(() => {});
    const e = await p.evaluate(() => {
      const box = document.querySelector('#coach-empty');
      return { align: getComputedStyle(box).textAlign, card: box.classList.contains('card'), label: box.querySelector('.btn').textContent };
    });
    check((e.align === 'left' || e.align === 'start') && !e.card && e.label !== 'На главный экран', `«тренировать нечего»: по левому краю, без карточки, кнопка «${e.label}»`);
    await p.context().close();
  }

  // «Сегодня»: новый, после перерыва, обычный день
  const card = (due, last) => ({ box: 2, due, seen: 3, lapses: 0, last });
  const words = ['w:allocate', 'w:defer', 'w:escalate', 'w:clarify', 'w:submit', 'w:assess', 'w:delegate', 'w:outline'];
  for (const [name, gap] of [['home-new', null], ['home-back', 6], ['home-day', 1]]) {
    const p = await newPage(view);
    await p.goto(URL0);
    if (gap) {
      await p.evaluate(([c, day, g]) => {
        localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: c, newDay: 0, newCount: 0 }));
        localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: 0, days: { [day - g]: { c: 20, l: 0 } } }));
      }, [Object.fromEntries(words.map((w) => [w, card(t - 1, t - gap - 2)])), t, gap]);
      await p.reload();
    }
    await p.waitForSelector('#home[data-ready] .today-facts li');
    const h = await p.evaluate(() => {
      const list = document.querySelector('.today-facts'), go = document.querySelector('#today-go').getBoundingClientRect();
      const items = [...list.children];
      return { first: items[0].textContent, n: items.length, left: items.every((x) => ['left', 'start'].includes(getComputedStyle(x).textAlign) && Math.abs(x.getBoundingClientRect().left - go.left) < 1),
        marker: getComputedStyle(list).listStyleType };
    });
    check(/^Около \d+ минут/.test(h.first) && h.left && h.marker === 'none', `${name}: «${h.first}», ${h.n} строк по левому краю`);
    await shot(p, name);
    await p.context().close();
  }
}
