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
}
