// Занятие дня в браузере (390×844): главный экран → задания → прерывание → ошибка возвращается → итог → ещё раз;
// и перелом: ошибка сегодня, верный ответ в другой день. COACH_SHOTS=папка — сохранить снимки экранов.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { LESSONS } from '../js/lessons.js';
import { tokensOf, capFirst, TYPED } from '../js/check.js';
import { dayOf } from '../js/srs.js';

const stepOf = (id) => (id?.startsWith('x:') ? LESSONS.find((l) => l.id === id.split(':')[1])?.steps[Number(id.split(':')[2])] : null);
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SHOTS = process.env.COACH_SHOTS;

/** Ответить на текущее задание; wrong — постараться ошибиться (у упражнений урока — наверняка). Нажимает «Дальше». */
async function answer(p, { wrong = false, shot = null } = {}) {
  const step = stepOf(await p.getAttribute('#c-step', 'data-id'));
  await p.waitForSelector('#c-step .task, #c-step #btn-show, #c-step .opt, #c-step #bank, #c-step #typed, #c-step #upgrade-text, #c-step #form-0, #c-step #arrange');
  if (shot) await shot();
  if (await p.locator('#btn-show').count()) {
    await p.click('#btn-show');
    return p.click(wrong ? '#btn-forgot' : '#btn-knew');
  }
  if (await p.locator('#form-0').count()) {
    await p.fill('#form-0', 'zzz'); await p.fill('#form-1', 'zzz'); await p.click('#btn-check');
  } else if (await p.locator('#typed').count()) {
    await p.fill('#typed', !wrong && step && TYPED.includes(step.goal) ? step.answers[0] : 'zzz qqq');
    await p.press('#typed', 'Enter');
  } else if (await p.locator('#upgrade-text').count()) {
    await p.fill('#upgrade-text', 'zzz qqq'); await p.click('#btn-check');
  } else if (await p.locator('#bank').count()) {
    if (!wrong && step?.answers) {
      for (const w of tokensOf(step.answers[0])) await p.locator('#bank button.tok').filter({ hasText: new RegExp(`^(${esc(w)}|${esc(capFirst(w))})$`) }).first().click();
    } else while (await p.locator('#bank button.tok').count()) await p.locator('#bank button.tok').last().click();
    await p.click('#btn-check');
  } else if (await p.locator('#arrange').count()) {
    const n = await p.locator('.arr-item').count();
    for (let i = 0; i < n; i++) await p.locator('.arr-item').nth(i).click();
    await p.click('#btn-check');
  } else {
    const i = step?.options ? (wrong ? (step.answer + 1) % step.options.length : step.answer) : 0;
    await p.click(`.opt[data-i="${i}"]`);
  }
  await p.waitForSelector('#feedback');
  await p.click('#btn-next');
}

export default async function run({ newPage, URL0, check, noOverflow, stored }) {
  console.log('Занятие дня (test/ui-coach.js)');
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const view = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
  const shots = async (p, name) => {
    if (!SHOTS) return;
    for (const scheme of ['light', 'dark']) {
      await p.emulateMedia({ colorScheme: scheme });
      await p.waitForTimeout(450);
      await p.screenshot({ path: join(SHOTS, `${name}-${scheme}.png`) });
    }
    await p.emulateMedia({ colorScheme: 'light' });
  };
  const text = async (p, sel) => (await p.textContent(sel)).trim();
  const home = async (p) => { await p.goto(URL0); await p.reload(); await p.waitForSelector('#home[data-ready]'); };
  const session = (p) => stored(p, 'english-tutor-session');

  // ---------- новый ученик ----------
  const p = await newPage(view);
  await home(p);
  check((await text(p, '#today-go')) === 'Начать занятие' && /Это первое занятие/.test(await text(p, '#today-box')), 'новый ученик: «Начать занятие» и объяснение');
  const composed = await session(p);
  const preview = await p.evaluate(() => document.querySelector('#today-preview')?.textContent ?? '');
  check(composed.i === 0, `занятие собрано и сохранено, над кнопкой: ${preview || 'только кнопка'}`);
  await shots(p, 'home');
  await p.click('#today-go');
  await p.waitForSelector('#c-step');
  const total = composed.items.length;
  check(p.url().endsWith('#/today') && (await text(p, '#c-count')) === `1 / ${total}` && (await p.getAttribute('#c-step', 'data-id')) === composed.items[0].id, `открывается то же занятие: 1 / ${total}`);
  check((await p.locator('#tabs').isHidden()) && await noOverflow(p), 'без нижнего меню и горизонтальной прокрутки');

  // ошибаемся в первом упражнении урока, которое попадётся, и запоминаем его
  let missed = null, back = null, seenNew = false;
  const shotKinds = new Set();
  for (let k = 0; k < 4; k++) {
    const role = await p.getAttribute('#c-step', 'data-role'), id = await p.getAttribute('#c-step', 'data-id');
    const label = await p.locator('#c-step > .phase').allTextContents();
    if (role === 'new') { seenNew = true; check(/^Нов(ое слово|ое выражение|ая фраза|ое сочетание)$/.test(label.join()), `новое подписано: ${label.join()}`); }
    if (role === 'probe') check(!label.length, 'обычное задание без подписи');
    const wrong = !missed && !!stepOf(id);
    if (wrong) missed = id;
    await answer(p, { wrong });
  }
  const mid = await session(p);
  check(mid.i === 4 && mid.results.length === 4, 'ход занятия сохраняется');
  const nextId = await p.getAttribute('#c-step', 'data-id'), count = await text(p, '#c-count');
  await p.reload();
  await p.waitForSelector('#c-step');
  check((await text(p, '#c-count')) === count && (await p.getAttribute('#c-step', 'data-id')) === nextId, `после перезагрузки — с того же задания (${count})`);
  await home(p);
  check((await text(p, '#today-go')) === 'Продолжить занятие' && (await session(p)).i === 4, 'на главном — «Продолжить занятие»');
  await p.click('#today-go');
  await p.waitForSelector('#c-step');

  for (let k = 0; k < 60 && !(await p.locator('#coach-done').count()); k++) {
    const role = await p.getAttribute('#c-step', 'data-role'), id = await p.getAttribute('#c-step', 'data-id');
    const label = await p.locator('#c-step > .phase').allTextContents();
    if (role === 'retry' && id === missed) back = label.join();
    if (role === 'new') seenNew = true;
    const kind = await p.evaluate(() => (document.querySelector('#c-step #bank') ? 'order' : document.querySelector('#c-step #typed') ? 'typed' : document.querySelector('#c-step .opt') ? 'choice' : null));
    let shot = null;
    if (kind && !shotKinds.has(kind)) { shotKinds.add(kind); shot = () => shots(p, `task-${kind}`); }
    await answer(p, { wrong: false, shot });
  }
  check(back === 'Ещё раз', `ошибка вернулась в этом же занятии (${missed})`);
  check(seenNew, 'новые слова были');
  const done = await session(p);
  const learner = await stored(p, 'english-tutor-learner');
  check(done.done && learner.sess.length === 1 && learner.sess[0].n === done.results.filter((r) => !r.retry).length, 'занятие записано в модель ученика один раз');
  const score = await text(p, '#coach-done');
  check(new RegExp(`^(\\d+ из ${learner.sess[0].n} верно|Без ошибок: ${learner.sess[0].n} из ${learner.sess[0].n})$`).test(score), `итог: ${score}`);
  check((await p.locator('.sum-back li, .sum-fixed li').count()) >= 1, 'ошибка названа: в «исправлено» или в «вернутся»');
  check((await p.locator('.sum-turned').count()) === 0, 'в первый день «раньше с ошибкой» нет');
  const log = await stored(p, 'english-tutor-log');
  const activity = await stored(p, 'english-tutor-activity');
  check(log.filter((r) => r[7] === 'coach').length === learner.sess[0].n && Object.values(activity.days)[0].c === learner.sess[0].n, 'каждый ответ записан и идёт в цель дня, повторы — нет');
  check(await noOverflow(p), 'итог без горизонтальной прокрутки');
  await shots(p, 'result');
  await p.reload();
  await p.waitForSelector('#coach-done');
  check((await stored(p, 'english-tutor-learner')).sess.length === 1, 'перезагрузка на итоге ничего не добавляет');

  // ---------- второй раз в день ----------
  await home(p);
  check((await text(p, '#today-go')) !== 'Начать занятие' && (await p.locator('#plan [data-plan="coach-more"]').count() + await p.locator('#today-go[data-action="coach-more"]').count()) === 1, 'после занятия: «Ещё N заданий»');
  await p.click('#plan [data-plan="coach-more"], #today-go[data-action="coach-more"]');
  await p.waitForSelector('#c-step');
  const second = await session(p);
  check(second.n === 2 && second.items.filter((x) => x.role !== 'again').length <= 10 && p.url().endsWith('#/today'), `второе занятие: ${second.items.length} заданий`);
  await answer(p);
  await p.reload();
  await p.waitForSelector('#c-step');
  check((await session(p)).n === 2 && (await session(p)).i === 1, 'перезагрузка продолжает второе занятие, а не собирает третье');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();

  // ---------- ошибка сегодня, верно на другой день ----------
  const q = await newPage(view);
  const lessonStep = 'x:gr-perfect:14'; // «…with this supplier ___ 2019.»
  const t = dayOf(new Date());
  const plant = async (day) => {
    await q.evaluate(([day, id]) => {
      const item = (x) => ({ id: x, role: 'review', module: 'grammar', type: 'cloze' });
      localStorage.setItem('english-tutor-session', JSON.stringify({ day, n: 1, key: '', items: [item('x:gr-perfect:13'), item(id)], i: 1, results: [{ id: 'x:gr-perfect:13', ok: 1 }] }));
    }, [day, lessonStep]);
    await q.goto(URL0 + '#/today');
    await q.reload();
    await q.waitForSelector('#typed');
  };
  await q.goto(URL0);
  await plant(t);
  await q.fill('#typed', 'from');
  await q.press('#typed', 'Enter');
  await q.click('#btn-next');
  for (let k = 0; k < 3 && !(await q.locator('#coach-done').count()); k++) await answer(q, { wrong: true }); // повтор ошибки
  const list = () => q.evaluate(async () => (await import('./js/turnarounds.js')).list());
  check((await list()).length === 0, 'в тот же день перелома нет');

  await q.clock.setFixedTime(new Date(Date.now() + 86400000));
  await plant(t + 1);
  await q.fill('#typed', 'since');
  await q.press('#typed', 'Enter');
  await q.click('#btn-next');
  await q.waitForSelector('#coach-done');
  const [turn] = await list();
  check(turn?.wrong === 'We have been working with this supplier from 2019.' && turn.right === 'We have been working with this supplier since 2019.' && turn.rightDay === turn.wrongDay + 1, `перелом записан: ${JSON.stringify(turn)}`);
  check((await q.textContent('.sum-turned')).includes('since 2019') && (await q.textContent('.sum-turned')).includes('Вчера здесь была ошибка'), 'и показан в итоге: раньше с ошибкой, теперь верно');
  await shots(q, 'result-fixed');
  check(q.errors.length === 0, `нет ошибок в консоли ${q.errors.join('; ')}`);
  await q.context().close();

  // ---------- проверка не уверена: в занятии вид ошибки не пишется, а задание вернётся ----------
  const u = await newPage(view);
  await u.goto(URL0);
  await u.evaluate((day) => {
    const item = (id) => ({ id, role: 'review', module: 'writing', type: 'translate' });
    localStorage.setItem('english-tutor-session', JSON.stringify({ day, n: 1, key: '', items: [item('x:request:13'), item('x:request:12')], i: 1, results: [{ id: 'x:request:13', ok: 0, unsure: 1 }] }));
  }, t);
  await u.goto(URL0 + '#/today');
  await u.reload();
  await u.waitForSelector('#typed');
  await u.fill('#typed', 'Could you send me the report by Friday afternoon?');
  await u.press('#typed', 'Enter');
  await u.waitForSelector('#feedback.unsure'); // нейтральный вид: не «Неверно»
  await u.click('#btn-next');
  const um = await stored(u, 'english-tutor-learner'), row = (await stored(u, 'english-tutor-log')).at(-1);
  const card = (await stored(u, 'english-tutor-srs')).cards['x:request:12'];
  check(!Object.values(um.kinds).some((k) => Object.values(k.w).some(([, e]) => e)) && !um.misses.length, 'не уверена: ни слабого места, ни записи «было неверно»');
  check(card?.lapses === 0 && card.due === t + 1 && row[2] === 0 && row[4] === 0, 'карточка вернётся без отметки об ошибке, в журнале — без стабильности');
  check((await u.getAttribute('#c-step', 'data-role')) === 'retry', 'в этом же занятии спросят ещё раз');
  await answer(u);
  await u.waitForSelector('#coach-done');
  check((await text(u, '#coach-done')) === 'Занятие окончено' && !/0 из 0/.test(await text(u, '#wscreen')), 'все ответы неуверенные: в счёт не идут, строки «0 из 0» нет');
  check(u.errors.length === 0, `нет ошибок в консоли ${u.errors.join('; ')}`);
  await u.context().close();

  // ---------- старый ученик: сохранение, записанное прежним приложением (test/srs-old.js, до v58) ----------
  await oldStudent({ newPage, URL0, check, noOverflow, stored, view, t, shots: SHOTS });

  // ---------- с накопленным прогрессом и после перерыва ----------
  const r = await newPage(view);
  await r.goto(URL0);
  await r.evaluate(async ([t, first]) => {
    const W = await import('./js/words.js');
    const ids = W.allDecks().flatMap((d) => d.ids).slice(0, 40);
    localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: Object.fromEntries(ids.map((id, i) => [id, { box: 1 + (i % 4), due: t - 6, seen: 3, lapses: i % 3 ? 0 : 1, last: t - 8 }])), newDay: 0, newCount: 0 }));
    localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: 0, days: { [t - 6]: { c: 20, l: 0 } } }));
    localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: { [first]: { stars: 3, runs: 1, at: 1 } } }));
  }, [t, LESSONS[0].id]);
  await home(r);
  check((await text(r, '#today-back')).startsWith('Вы не занимались 6 дней'), 'перерыв назван');
  check(/Сегодня \d+ (слов|слова)[а-я ]* на повторение: выбраны те, что пора освежить/.test(await text(r, '#today-box')) && !/40 слов/.test(await text(r, '#today-box')) && (await text(r, '#today-go')) === 'Начать занятие', 'с прогрессом: названо сегодняшнее, без общего числа');
  const shown = await r.locator('#today-preview').count() ? (await r.locator('#today-preview').textContent()) : null;
  await r.click('#today-go');
  await r.waitForSelector('#c-step');
  check(!shown || shown.startsWith((await r.textContent('#c-step .task')).slice(0, 10)), `на «Сегодня» только первое задание: ${shown ?? 'только кнопка'}`);
  await home(r);
  check((await r.locator('#plan [data-plan="lesson"]').count()) === 1 && (await r.locator('#plan [data-plan="story"]').count()) === 1, 'ниже — начатый урок и история');
  await shots(r, 'home-progress');
  check(r.errors.length === 0, `нет ошибок в консоли ${r.errors.join('; ')}`);
  await r.context().close();
}

async function oldStudent({ newPage, URL0, check, noOverflow, stored, view, t, shots }) {
  const W = await import('../js/words.js');
  const Old = await import('./srs-old.js');
  const state = Old.fresh();
  const ids = W.allDecks().flatMap((d) => d.ids).slice(0, 60);
  ids.forEach((id, i) => {
    Old.introduce(state, id, t - 40 + (i % 5));
    for (let k = 0, day = t - 38 + (i % 5); k < i % 5 && day < t; k++, day += Old.INTERVALS[state.cards[id].box]) Old.grade(state, id, (i + k) % 7 !== 0, day);
  });
  const progress = { lessons: { [LESSONS[0].id]: { stars: 3, runs: 1, at: 1 }, [LESSONS[1].id]: { stars: 2, runs: 1, at: 2 } } };
  const p = await newPage(view);
  await p.goto(URL0);
  await p.evaluate(([srs, progress, t]) => {
    localStorage.clear();
    localStorage.setItem('english-tutor-onboarded', '1');
    localStorage.setItem('english-tutor-srs', srs);
    localStorage.setItem('english-tutor-progress', progress);
    localStorage.setItem('english-tutor-activity', JSON.stringify({ goal: 20, celebrated: 0, days: { [t - 2]: { c: 20, l: 0 } } }));
  }, [JSON.stringify(state), JSON.stringify(progress), t]);
  const home = async () => { await p.goto(URL0); await p.reload(); await p.waitForSelector('#home[data-ready]'); };
  const shot = async (name) => {
    if (!shots) return;
    await p.waitForTimeout(450);
    await p.screenshot({ path: join(shots, `c2-${name}.png`) });
  };
  await home();
  check((await p.textContent('#today-go')).trim() === 'Начать занятие', 'старый ученик: на главном занятие дня');
  await shot('home');
  await p.click('#today-go');
  await p.waitForSelector('#c-step');
  for (let k = 0; k < 6; k++) await answer(p, { wrong: k === 1 });
  const id = await p.getAttribute('#c-step', 'data-id'), count = await p.textContent('#c-count');
  await p.click('#wscreen .bar .back'); // закрыть на середине
  await p.waitForSelector('#home[data-ready]:not([hidden])');
  check((await p.textContent('#today-go')).trim() === 'Продолжить занятие', 'закрыли на середине — «Продолжить»');
  await p.click('#today-go');
  await p.waitForSelector('#c-step');
  check((await p.getAttribute('#c-step', 'data-id')) === id && (await p.textContent('#c-count')) === count, `то же задание (${count})`);
  for (let k = 0; k < 60 && !(await p.locator('#coach-done').count()); k++) await answer(p);
  await p.waitForSelector('#coach-done');
  await shot('result');
  await home();
  const more = await p.textContent('[data-plan="coach-more"], [data-action="coach-more"]');
  check(/Ещё \d+ задани/.test(more), `на главном: ${more.trim()}`);
  await shot('home-done');
  const after = (await stored(p, 'english-tutor-srs')).cards;
  const lost = ids.filter((x) => !after[x] || after[x].seen < state.cards[x].seen || after[x].lapses < state.cards[x].lapses);
  const kept = await stored(p, 'english-tutor-progress');
  check(!lost.length && JSON.stringify(kept) === JSON.stringify(progress), `прогресс цел: ${ids.length} карточек и уроки (потеряно ${lost.length})`);
  check(await noOverflow(p), 'нет горизонтальной прокрутки');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
