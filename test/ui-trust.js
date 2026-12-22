// UI: near, опечатка, другая форма, «Мой ответ тоже верный» и перевод под пропуском.
import { LESSONS } from '../js/lessons.js';
import { getWord } from '../js/words.js';

export default async function run({ newPage, URL0, phone, check }) {
  console.log('Доверие к проверке (test/ui-trust.js)');
  const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const stored = (key) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const card = async (id) => (await stored('english-tutor-srs')).cards[id];
  const lastLog = async () => (await stored('english-tutor-log'))?.at(-1); // строка тренера: [день, id, верно, …]
  const review = async (id, box, prepare) => {
    await p.goto(URL0 + '#/');
    await p.evaluate(([i, b, d]) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { [i]: { box: b, due: d, seen: 3, lapses: 0, last: d - 9, s: [0, 1, 3, 7, 16, 35, 80, 180][b], d: 5, lv: b <= 2 ? 1 : 2 } }, newDay: 0, newCount: 0 })), [id, box, today()]);
    await p.reload();
    if (prepare) await prepare();
    await p.evaluate(() => { location.hash = '#/review'; });
    await p.waitForSelector('.typed, .cloze');
  };
  const type = async (v) => { await p.fill('#typed', v); await p.press('#typed', 'Enter'); };

  // слово: другая форма, опечатка
  await review('w:allocate', 5);
  await type('allocated');
  await p.waitForSelector('#syn-note:not([hidden])');
  check((await p.textContent('#syn-note')).includes('начальной форме') && await p.locator('#feedback').count() === 0, 'другая форма слова: просьба начальной формы, не ошибка');
  await type('alocate');
  await p.waitForSelector('#feedback.right');
  let c = await card('w:allocate');
  check((await p.textContent('#feedback')).includes('Почти: опечатка') && (await p.textContent('#feedback .typo')).includes('alocate → allocate') && c.box === 5 && c.lapses === 0 && c.due === today() + 1, 'опечатка в слове: показана, карточка на месте');
  check((await lastLog())?.[2] === 1 && (await lastLog())?.[4] === 0, 'тренер: опечатка — слабый ответ');

  // слово: спорный ответ
  await review('w:allocate', 5);
  await type('distribute evenly');
  await p.waitForSelector('#btn-mine');
  check((await card('w:allocate')).seen === 3, 'до «Дальше» ошибка не записана');
  await p.click('#btn-mine');
  c = await card('w:allocate');
  const list = await stored('english-tutor-disputes');
  check(c.box === 5 && c.lapses === 0 && c.seen === 4 && list.length === 1 && list[0].id === 'w:allocate' && list[0].answer === 'distribute evenly', 'спорный ответ: без ошибки, карточка на месте, ответ сохранён');
  check((await lastLog())?.[2] === 1, 'тренер: спорный ответ записан как не ошибка');

  // шаг урока в повторении: ушёл без «Дальше» — ничего не записано; near — повторный ввод
  const lesson = LESSONS.find((l) => l.steps.some((s) => s.goal === 'cloze'));
  const n = lesson.steps.findIndex((s) => s.goal === 'cloze');
  const id = `x:${lesson.id}:${n}`;
  await review(id, 4);
  await type('zzz');
  await p.waitForSelector('#btn-mine');
  await p.evaluate(() => { location.hash = '#/'; });
  await p.waitForSelector('#home:not([hidden])');
  check((await card(id)).seen === 3, 'экран закрыт до «Дальше»: задание осталось без ответа');
  await review(id, 4, () => p.evaluate(async ([l, i]) => {
    const L = await import('./js/lessons.js');
    L.lessonById(l).steps[i].near = [{ answers: ['qqq'], say: 'Так тоже говорят, но нужно другое слово.' }];
  }, [lesson.id, n]));
  await type('qqq');
  await p.waitForSelector('#alt-note:not([hidden])');
  check((await p.inputValue('#typed')) === '' && await p.locator('#feedback').count() === 0, 'near: пояснение и повторный ввод');
  await type(lesson.steps[n].answers[0]);
  await p.waitForSelector('#feedback.right');
  c = await card(id);
  check(c.box === 4 && c.due === today() + 1, 'верный ответ после near: карточка на месте');
  check((await lastLog())?.[1] === id && (await lastLog())?.[2] === 1 && (await lastLog())?.[4] === 0, 'тренер: near — слабый ответ, не ошибка');

  // near, затем неверный ответ: это ошибка; near, затем верный — тренер пишет слабый ответ, не ошибку
  await review('w:allocate', 4, () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('english-tutor-srs')); s.cards['w:allocate'].lv = 3; localStorage.setItem('english-tutor-srs', JSON.stringify(s)); }));
  await p.reload();
  await p.waitForSelector('.cloze-line #typed');
  await type('assign');
  await p.waitForSelector('#alt-note:not([hidden])');
  await type('banana');
  await p.click('#btn-next');
  c = await card('w:allocate');
  check(c.lapses === 1, 'near, затем неверный ответ — ошибка записана');

  // две ошибки — два пояснения отдельными строками
  await review('x:request:12', 4);
  await type('Could you to send me the report until Friday?');
  await p.waitForSelector('#feedback.wrong');
  check(await p.locator('#feedback .why').count() === 2, 'две ошибки в ответе: два пояснения');

  // неуверенная причина: тренер получает unsure и не получает вид; уверенная — вид без unsure
  const sent = (input) => p.evaluate(async (v) => {
    const { renderTyped } = await import('./js/typed-ui.js');
    const L = await import('./js/lessons.js');
    const box = document.body.appendChild(document.createElement('div'));
    let got = null;
    renderTyped(box, L.lessonById('request').steps[12], { onAnswer: (ok, info) => { got = info; }, onNext: () => {} });
    const field = box.querySelector('input');
    field.value = v;
    field.closest('form')?.requestSubmit();
    (document.querySelector('#btn-next') ?? box.querySelector('#btn-next'))?.click();
    box.remove();
    return got;
  }, input);
  await p.goto(URL0 + '#/');
  await p.reload();
  const unsure = await sent('Could you send me the report by Friday afternoon?'), sure = await sent('Could you send me report by Friday?');
  check(unsure?.unsure === true && !unsure.kind && sure?.kind === 'article' && !('unsure' in sure), 'неуверенная причина: info.unsure без info.kind; уверенная — kind без unsure');

  // проверка не уверена: верный ответ не из списка — нейтральный вид, обе кнопки внизу; уверенная ошибка, ловушка и бессмыслица — как раньше
  const OTHER = 'Could you please hand the report to me by Friday?';
  const answer = async (v) => { await review('x:request:12', 4); await type(v); await p.waitForSelector('#feedback'); };
  const look = () => p.evaluate(() => {
    const inView = (el) => !!el && el.getBoundingClientRect().bottom <= window.innerHeight && el.getBoundingClientRect().top >= 0;
    const fb = document.querySelector('#feedback');
    return {
      cls: fb.className, verdict: fb.querySelector('.verdict').textContent, hidden: fb.querySelector('.verdict').classList.contains('sr-only'),
      text: fb.textContent, sample: fb.querySelector('.sample span')?.textContent ?? null,
      red: document.querySelectorAll('.typed-step .mk-cut, .typed-step .mk-add, .typed.wrong').length,
      two: !!document.querySelector('.dock.two #btn-mine') && inView(document.querySelector('#btn-mine')) && inView(document.querySelector('#btn-next')),
      wide: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await p.setViewportSize(viewport);
    await answer(OTHER);
    const v = await look();
    check(v.cls === 'feedback unsure' && !v.hidden && v.verdict.startsWith('Такого варианта нет в ответах') && !v.text.includes('Неверно') && !v.text.includes('Правильно:'), `${viewport.width}: верный ответ не из списка — нейтральный заголовок, не «Неверно»`);
    check(v.red === 0 && (await p.textContent('.typed-step .markup')) === OTHER, `${viewport.width}: ответ показан как напечатан, без красного`);
    check(!!v.sample && v.text.split(v.sample).length === 2 && v.two && !v.wide, `${viewport.width}: образец один раз, обе кнопки видны без прокрутки`);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  c = await card('x:request:12');
  check(c.seen === 3, 'нейтральный вид: до нажатия ничего не записано');
  const before = (await stored('english-tutor-disputes'))?.length ?? 0;
  await p.click('#btn-mine');
  c = await card('x:request:12');
  const after = await stored('english-tutor-disputes');
  check(after.length === before + 1 && after.at(-1).answer === OTHER && c.lapses === 0 && (await lastLog())?.[2] === 1, '«Мой ответ тоже верный» в нейтральном виде: те же записи, без ошибки');
  check((await p.textContent('#feedback .verdict')) === 'Засчитано.' && await p.locator('.dock .btn').count() === 1 && await p.locator('.dock.two, #feedback .sample').count() === 0, 'после нажатия — одна кнопка');
  await answer(OTHER);
  await p.click('#btn-next');
  c = await card('x:request:12');
  check(c.lapses === 0 && c.box === 4 && c.due === today() + 1 && (await lastLog())?.[2] === 0, '«Дальше» в нейтральном виде: не засчитано, но у карточки ничего не отнято — придёт завтра');
  for (const [name, v] of [['уверенная ошибка', 'Could you send me report by Friday?'], ['ловушка', 'Could you send me the report until Friday?'], ['бессмыслица', 'purple banana dances tomorrow']]) {
    await answer(v);
    const r = await look();
    check(r.cls === 'feedback wrong' && r.hidden && r.text.includes('Неверно') && !r.two && await p.locator('#feedback #btn-mine').count() === 1, `${name}: прежний вид`);
  }

  // одно правило: на всех шагах перевода и переделки уроков и банка нейтральный вид ⇔ info.unsure
  await p.goto(URL0 + '#/');
  await p.reload();
  const same = await p.evaluate(async () => {
    const { renderTyped } = await import('./js/typed-ui.js');
    const L = await import('./js/lessons.js'), P = await import('./js/practice.js');
    await import('./js/words.js');
    const steps = [...L.LESSONS.flatMap((l) => l.steps), ...P.BANK.flatMap((b) => Object.values(b.items))].filter((s) => ['translate', 'transform'].includes(s.goal));
    const box = document.body.appendChild(document.createElement('div'));
    const out = { steps: steps.length, shown: 0, neutral: 0, differ: [] };
    for (const step of steps) {
      const w = step.answers[0].split(/\s+/);
      for (const v of ['zzz', 'I do not know', w.slice(0, Math.ceil(w.length / 2)).join(' '), w.map((x, i) => (i === w.length >> 1 ? 'purple' : x)).join(' ')]) {
        box.replaceChildren();
        let got = null;
        renderTyped(box, step, { onAnswer: (ok, info) => { got = info; }, onNext: () => {} });
        box.querySelector('input').value = v;
        box.querySelector('form').requestSubmit();
        const fb = box.querySelector('#feedback');
        if (!fb) continue;
        const neutral = fb.classList.contains('unsure');
        box.querySelector('#btn-next').click();
        out.shown++;
        if (neutral) out.neutral++;
        if (neutral !== !!got.unsure) out.differ.push(`${v} ← ${step.answers[0]}`);
      }
    }
    box.remove();
    return out;
  });
  check(same.steps > 200 && same.shown > 700 && same.neutral > 50 && !same.differ.length, `вид и запись совпадают: шагов ${same.steps}, ответов ${same.shown}, нейтральных ${same.neutral}${same.differ.slice(0, 5).map((x) => ` | ${x}`).join('')}`);

  // перевод под пропуском
  const w = getWord('w:allocate');
  await p.goto(URL0 + '#/');
  // вид упражнения в повторении задан днём и числом показов: подбираем число, при котором это пропуск
  await review('w:allocate', 2, async () => { await p.evaluate(async (day) => {
    const { reviewExercise } = await import('./js/next-task.js');
    const state = JSON.parse(localStorage.getItem('english-tutor-srs')), card = state.cards['w:allocate'];
    while (card.seen < 200 && !reviewExercise('w:allocate', card, day).sentence) card.seen++;
    localStorage.setItem('english-tutor-srs', JSON.stringify(state));
  }, today()); await p.reload(); });
  check((await p.textContent('.xcard .stem-sub')) === w.exRu, 'под пропуском — перевод предложения');
  await p.click('.opt >> nth=0');
  check(await p.locator('#feedback .wc-exru').count() === 0, 'после ответа перевод второй раз не показан');

  // настройки
  await p.goto(URL0 + '#/settings');
  await p.waitForSelector('#disputes-card');
  check((await p.textContent('#disputes-card')).includes('Спорные ответы: 2') && await p.locator('#disputes-copy').count() === 1, 'в настройках — список спорных ответов');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'нет горизонтальной прокрутки');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
