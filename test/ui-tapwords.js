import BANK from '../js/data/checkpoint.js';
import * as C from '../js/checkpoint.js';
import { dayOf } from '../js/srs.js';

// Перевод по нажатию: слова из словаря в пояснениях и примерах; в задании до ответа выключено.
export default async function ({ newPage, URL0, phone, check, noOverflow }) {
  console.log('Перевод по нажатию (test/ui-tapwords.js)');
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const words = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent), sel);
  const cardTitle = () => p.evaluate(() => document.querySelector('#card').getAttribute('aria-label'));
  const gone = () => p.waitForFunction(() => !document.querySelector('#card')?.open);
  await p.goto(URL0 + '#/l/questions');
  await p.waitForSelector('#lesson .theory, #precheck');
  if (await p.$('#precheck')) await p.click('#precheck .btn:not(.primary), #precheck .btn >> nth=1');
  await p.waitForSelector('.theory .tw');

  const found = await p.evaluate(async () => {
    const { lookup } = await import('./js/tap-words.js');
    return ['amended', 'amend', 'went', 'deadlines', 'qwertyx', 'the'].map((w) => lookup(w));
  });
  check(found[0] === 'w:amend' && found[1] === 'w:amend' && found[2] === 'g:go' && found[3] === 'w:deadline', `формы слова находят карточку (${found})`);
  check(found[4] === null && found[5] === null, 'чего нет в словаре — не находится');

  // служебные глаголы и заведомо не те значения; своя карточка служебный глагол не открывает
  const skipped = await p.evaluate(async () => {
    const { lookup } = await import('./js/tap-words.js');
    const own = new Map(['did', 'was', 'check'].map((w) => [w, ['u:' + w]]));
    const all = 'be am is are was were been being have has had having do does did done doing can could may might will would shall should must';
    return {
      service: all.split(' ').filter((w) => lookup(w, own, {}) !== null),
      wrong: ['check', 'clear', 'mistake', 'regards', 'going', 'forward', 'minutes', 'fine', 'let\u2019s',
        'get', 'gets', 'got', 'getting', 'gotten', 'due', 'finance', 'results', 'costs', 'meeting', 'left', 'anyway', 'address', 'addresses'].filter((w) => lookup(w, new Map(), {}) !== null),
      right: [lookup('check', own, {}), lookup('found', own, {}), lookup('declined', own, {}), lookup('let', own, {}), lookup('founded', own, {})],
    };
  });
  check(!skipped.service.length, `служебные и модальные глаголы не открываются (${skipped.service})`);
  check(!skipped.wrong.length, `слова с не тем значением не открываются (${skipped.wrong})`);
  const verbs = await p.evaluate(async () => {
    const { lookup } = await import('./js/tap-words.js');
    return ['addressed', 'addressing'].map((w) => lookup(w, new Map(), {}));
  });
  check(verbs.join() === 'w:address,w:address', `addressed и addressing открываются (${verbs})`);
  check(skipped.right.join() === 'u:check,g:find,w:decline,g:let,w:found', `своя «check», found → find, declined → decline (${skipped.right})`);

  // черта — один раз на карточку, под первым появлением
  const marks = () => p.evaluate(() => {
    const all = [...document.querySelectorAll('#lesson .tw')], first = new Map();
    for (const el of all) if (!first.has(el.dataset.card)) first.set(el.dataset.card, el);
    return {
      repeats: all.length - first.size,
      wrong: all.filter((el) => (getComputedStyle(el).textDecorationLine === 'underline') !== (first.get(el.dataset.card) === el)).map((el) => el.textContent),
    };
  });
  const m = await marks();
  check(m.repeats > 0 && !m.wrong.length, `черта только под первым появлением (повторов ${m.repeats}, не так: ${m.wrong})`);

  const theory = await words('.theory .tw');
  check(theory.length > 0 && !theory.includes('the'), `в правиле помечены только словарные слова (${theory.slice(0, 6)})`);
  await p.click('.theory .tw >> nth=0');
  await p.waitForFunction(() => document.querySelector('#card')?.open);
  check((await cardTitle()).length > 0 && (await p.evaluate(() => location.hash)) === '#/l/questions', 'нажатие открывает карточку, урок на месте');
  await noOverflow(p, 'карточка из правила');
  await p.keyboard.press('Escape');
  await gone();

  // задание: до ответа ни одного помеченного слова
  await p.click('#btn-next');
  await p.waitForSelector('#step .bank, #step .opts');
  const task = () => p.evaluate(() => document.querySelectorAll('#step .tw').length);
  check((await task()) === 0, 'в задании до ответа нажимать нечего');
  // доходим до задания с исправлением: его предложение до ответа закрыто, после — открыто
  for (let i = 0; i < 4 && !(await p.$('#step .wrong-sentence')); i++) {
    if (await p.$('#step .bank')) {
      for (const t of await p.$$('#step #bank .tok:not(.ghost)')) await t.click();
      await p.click('#btn-check');
    } else if (await p.$('#step .opts')) await p.click('#step .opt >> nth=0');
    await p.click('#btn-next');
    await p.waitForSelector('#step .bank, #step .opts, #step .theory');
    if (!(await p.$('#feedback'))) check((await p.evaluate(() => document.querySelectorAll('#step .opts .tw, #step .bank .tw, #step .wrong-sentence .tw').length)) === 0, 'новое задание снова закрыто');
  }
  check(!!(await p.$('#step .wrong-sentence')) && (await task()) === 0, 'предложение с ошибкой до ответа без перевода');
  await p.click('#step .opt >> nth=0');
  await p.waitForSelector('#feedback');
  await p.waitForSelector('#step .wrong-sentence .tw');
  check(true, 'после ответа слова задания нажимаются');
  await p.click('#step .wrong-sentence .tw >> nth=0');
  await p.waitForFunction(() => document.querySelector('#card')?.open);
  await p.keyboard.press('Escape');
  await gone();
  check(await p.evaluate(() => document.activeElement?.id === 'btn-next'), 'фокус остаётся на «Дальше»');

  // пример в карточке ведёт к другой карточке; своё слово в нём не помечено
  await p.goto(URL0 + '#/progress/w%3Aamend');
  await p.waitForSelector('#wscreen .wc-ex .tw, #wscreen .wc-ex');
  await p.waitForTimeout(300);
  check(!(await words('#wscreen .wcard .stem .tw')).length, 'заголовок карточки не помечен');
  check((await words('#wscreen .wc-ex .tw')).length > 0 && !(await words('#wscreen .wcard .tw')).some((w) => /^amend/i.test(w)), 'в своём примере слово не ведёт на ту же карточку');

  // урок по ссылке: слова нажимаются сразу, без очереди простоя
  const q = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await q.addInitScript(() => {
    window.requestIdleCallback = () => 0;
    window.__walks = 0; // обходы текста, сделанные переводом
    const walker = document.createTreeWalker.bind(document);
    document.createTreeWalker = (...a) => { if (new Error().stack.includes('tap-words')) window.__walks++; return walker(...a); };
  });
  await q.goto(URL0 + '#/l/basics');
  await q.waitForSelector('#lesson .theory .tw', { timeout: 5000 });
  check(true, 'урок по ссылке: слова помечены без простоя');
  const walks = () => q.evaluate(() => window.__walks);
  await q.waitForTimeout(200);
  const before = await walks();
  await q.waitForTimeout(300);
  check((await walks()) === before, `свои правки второго прохода не вызывают (${before})`);

  // набор текста со счётчиком слов: страница не обходится
  await q.goto(URL0 + '#/r/feedback-chain');
  await q.click('#rd-questions');
  for (let i = 0; i < 12 && !(await q.$('#rd-to-summary')); i++) {
    await q.click('#rd-step .opt >> nth=0');
    await q.click('#rd-step .dock .btn.primary');
  }
  await q.click('#rd-to-summary');
  await q.waitForSelector('#rd-sum-text');
  await q.waitForTimeout(200);
  const typed = await walks();
  await q.locator('#rd-sum-text').pressSequentially('We have a new plan for the project and the budget.');
  check((await walks()) === typed, 'набор текста не вызывает обхода');

  // своё предложение: разбор уже показан, но ученик ещё решает — слова задания закрыты
  await q.goto(URL0 + '#/course');
  const model = await q.evaluate(async () => {
    const { lessonById } = await import('./js/lessons.js');
    const { newSession } = await import('./js/check.js');
    const Resume = await import('./js/lesson-resume.js');
    const session = newSession(lessonById('request'));
    session.i = session.queue.findIndex((k) => session.lesson.steps[k].goal === 'upgrade');
    Resume.write(session);
    return session.lesson.steps[session.queue[session.i]].models[0];
  });
  await q.goto(URL0 + '#/l/request');
  await q.fill('#upgrade-text', model);
  await q.click('#btn-check');
  await q.waitForSelector('#btn-match');
  await q.waitForSelector('#feedback .up-models .tw'); // разбор помечен — значит, проход был
  check((await q.locator('#step .tf-text .tw').count()) === 0, 'пока ученик решает «Совпало / Нет», задание без перевода');
  await q.click('#btn-match');
  await q.waitForSelector('#step .tf-text .tw', { timeout: 5000 });
  check(true, 'после решения слова задания нажимаются');
  check(!q.errors.length, `ошибок в консоли нет ${q.errors.join(' | ')}`);
  await q.context().close();

  // перевод не загрузился: без него экран тот же — ни перезагрузки, ни сообщения (js/reload.js — только для экранов)
  const f = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  let asked = 0, loads = 0;
  await f.route('**/js/tap-words.js', (route) => { asked++; return route.abort(); });
  await f.goto(URL0 + '#/l/basics');
  f.on('load', () => { loads++; });
  await f.waitForSelector('#lesson .theory');
  await f.waitForTimeout(2500); // и после отрисовки, и из очереди простоя
  const quiet = () => f.evaluate(() => !document.querySelector('#btn-reload') && !sessionStorage.getItem('english-tutor-reload'));
  check(asked > 0 && !loads && (await quiet()) && (await f.locator('#lesson .theory').isVisible()) && !(await f.locator('.tw').count()),
    `tap-words не загрузился: урок на месте, без перезагрузки и сообщения (запросов ${asked}, перезагрузок ${loads})`);
  await f.evaluate(() => { location.hash = '#/progress'; });
  await f.waitForSelector('#wscreen:not([hidden]) h1');
  check(!loads && (await quiet()), 'следующий экран открывается как обычно');
  await f.context().close();

  await kinds({ newPage, URL0, phone, check });
}

// Каждый вид задания из повторения, теста слов и разбора контрольной: до окончательного ответа нажимать нечего.
async function kinds({ newPage, URL0, phone, check }) {
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const t = dayOf(new Date());
  const count = (root) => p.evaluate((r) => document.querySelectorAll(`${r} .tw`).length, root);
  /** Записать состояние на странице без приложения (иначе оно запишет своё поверх) и открыть экран. */
  const open = async (items, hash, sel) => {
    await p.goto(URL0 + 'manifest.webmanifest');
    await p.evaluate((o) => {
      localStorage.clear();
      localStorage.setItem('english-tutor-onboarded', '1');
      for (const [k, v] of Object.entries(o)) localStorage.setItem(k, JSON.stringify(v));
    }, items);
    await p.goto(URL0 + hash);
    await p.waitForSelector(sel);
    await p.evaluate(() => import('./js/tap-words.js'));
  };
  const srs = (id, box) => ({ 'english-tutor-srs': { cards: { [id]: { box, due: t, seen: 2, lapses: 0, last: t - 1 } }, newDay: 0, newCount: 0 } });
  /** Открыть первое помеченное слово: та ли карточка. */
  const opens = async (root) => {
    await p.waitForSelector(`${root} .tw`);
    const id = await p.getAttribute(`${root} .tw >> nth=0`, 'data-card');
    await p.click(`${root} .tw >> nth=0`);
    await p.waitForFunction(() => document.querySelector('#card')?.open);
    const got = await p.getAttribute('#card', 'data-id');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('#card').open);
    return got === id;
  };

  // фраза с пропуском в примере: значение, пропуск, подсказка по буквам и вторая попытка.
  // Берём первую, у которой вне пропуска есть словарное слово — иначе «после ответа» проверять не на чем
  await p.goto(URL0);
  const { id, step } = await p.evaluate(async () => {
    const { decks, getPhrase } = await import('./js/phrases.js');
    const { recallStep } = await import('./js/recall.js');
    const { lookup } = await import('./js/tap-words.js');
    const { checkAnswer } = await import('./js/answer-check.js');
    for (const id of decks().flatMap((d) => d.ids)) {
      const step = recallStep(getPhrase(id));
      if (step.goal === 'cloze' && step.near && !checkAnswer(step, step.near.at(-1).answers[0]).ok && (step.text.match(/[A-Za-z]+/g) ?? []).some((w) => lookup(w))) return { id, step };
    }
    return {};
  });
  await open(srs(id, 3), '#/review', '#r-step #typed');
  check(step.goal === 'cloze' && (await count('#r-step')) === 0, 'фраза с пропуском: до ответа перевода нет');
  await p.click('#r-step #btn-hint');
  check((await count('#r-step')) === 0, 'фраза с пропуском: после подсказки перевода нет');
  await p.fill('#typed', step.near.at(-1).answers[0]);
  await p.click('#r-step #btn-check');
  check(!(await p.$('#r-step #feedback')) && (await count('#r-step')) === 0, 'фраза с пропуском: вторая попытка, перевода нет');
  await p.fill('#typed', 'zzz');
  await p.click('#r-step #btn-check');
  check(await opens('#r-step'), 'фраза с пропуском: после ответа открывается та карточка');

  // своя фраза без примера: перевод набором по русскому
  const mine = [{ id: 'u:a1', en: 'keep me posted', ru: 'держите меня в курсе', ex: '', wrong: '', created: 1, intro: t - 9 }];
  await open({ ...srs('u:a1', 3), 'english-tutor-my': mine }, '#/review', '#r-step #typed');
  await p.click('#r-step #btn-hint');
  check((await count('#r-step')) === 0, 'перевод набором: задание и подсказка без перевода');
  await p.fill('#typed', 'zzz');
  await p.click('#r-step #btn-check');
  await p.waitForSelector('#r-step #feedback');
  check((await count('#r-step .tf-ru')) === 0, 'перевод набором: русское задание не помечается');

  // слово: выбор из вариантов и ввод с подсказкой
  for (const box of [1, 2, 3]) {
    await open(srs('w:amend', box), '#/review', '#r-step .opt, #r-step #typed');
    if (await p.$('#r-step #btn-hint')) await p.click('#r-step #btn-hint');
    check((await count('#r-step')) === 0, `слово, коробка ${box}: до ответа перевода нет`);
    if (await p.$('#r-step #typed')) { await p.fill('#typed', 'zzz'); await p.click('#r-step #btn-check'); } else await p.click('#r-step .opt >> nth=0');
    await p.waitForSelector('#r-step #feedback');
    check(await opens('#r-step'), `слово, коробка ${box}: после ответа открывается та карточка`);
  }

  // тест слов меряет, что ученик знает: перевода нет весь тест, ни в вопросе, ни в вариантах, ни в итоге
  await open({}, '#/placement', '#pl-start');
  await p.click('#pl-start');
  let shown = 0, back = 0, marked = 0;
  while (await p.waitForSelector('#pl-word, #pl-result').then(() => p.$('#pl-word'))) {
    marked += await count('#wscreen');
    if (await p.getAttribute('#pl-word', 'lang') === 'ru') back++;
    if (shown++ % 5 === 4) await p.click('#pl-no'); else await p.click('#pl-body .opt >> nth=0');
  }
  await p.waitForTimeout(100);
  marked += await count('#wscreen');
  check(shown > 0 && back > 0 && !marked, `тест слов: ${shown} вопросов (обратных ${back}), помеченных слов ${marked}`);

  // разбор контрольной, «Не знаю»: все задания всех вариантов
  for (const variant of Object.keys(BANK)) {
    const items = C.itemsOf(BANK[variant]);
    await open({
      'english-tutor-checkpoint': [{ day: t, variant, transform: 0, cloze: 0, wordform: 0, reading: 100 }],
      'english-tutor-checkpoint-answers': [{ day: t, variant, a: items.map((it) => (it.step ? '' : null)), done: true, replay: true }],
    }, `#/checkpoint/work/${t}`, '#cp-body #typed');
    let n = 0, early = 0, after = 0, wrong = 0;
    while (await p.waitForSelector('#cp-body > div > *, #cp-worked').then(() => p.$('#cp-body'))) {
      early += await count('#cp-body');
      if (await p.$('#cp-body #btn-skip')) await p.click('#cp-body #btn-skip');
      else if (await p.$('#cp-body .opt')) await p.click('#cp-body .opt >> nth=0');
      else if (await p.$('#cp-body #bank')) {
        while (await p.$('#cp-body #bank button.tok')) await p.click('#cp-body #bank button.tok >> nth=0');
        await p.click('#cp-body #btn-check');
      // задания выбираются случайно, цикл знает все виды
      } else if (await p.$('#cp-body #upgrade-text')) {
        await p.fill('#cp-body #upgrade-text', 'zzz qqq');
        await p.click('#cp-body #btn-check');
      } else if (await p.$('#cp-body #arrange')) {
        while (await p.$('#cp-body #arrange .arr-item:not(.picked)')) await p.click('#cp-body #arrange .arr-item:not(.picked) >> nth=0');
        await p.click('#cp-body #btn-check');
      } else break;
      await p.waitForSelector('#cp-body #feedback');
      n++;
      if (await count('#cp-body')) { after++; if (!(await opens('#cp-body'))) wrong++; }
      await p.click('#cp-body #btn-next');
    }
    check(n > 0 && !early && after > 0 && !wrong && !!(await p.$('#cp-worked')),
      `разбор контрольной ${variant}: заданий ${n}, до ответа помечено ${early}, карточки после «Не знаю» на ${after}, не тех ${wrong}`);
  }
  check(!p.errors.length, `ошибок в консоли нет ${p.errors.join(' | ')}`);
  await p.context().close();
}
