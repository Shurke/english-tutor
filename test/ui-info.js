// onAnswer получает info.given и info.expected: по одному прогону на каждый вид шага и упражнения по слову.
export default async function run({ newPage, URL0, phone, check }) {
  console.log('Что записывается об ответе (test/ui-info.js)');
  const p = await newPage(phone);
  await p.goto(URL0);
  /** Нарисовать упражнение в пустом блоке; ответы складываются в window.__got. */
  const show = (kind, data) => p.evaluate(async ([k, d]) => {
    const host = document.createElement('div');
    host.id = 't';
    document.querySelector('#t')?.remove();
    document.body.replaceChildren(host);
    window.__got = [];
    const hooks = { onAnswer: (ok, info) => window.__got.push({ ok, ...info }), onNext: () => {} };
    if (k === 'step') (await import('./js/step-ui.js')).renderStepExercise(host, d, hooks);
    else (await import('./js/exercise-ui.js')).renderExercise(host, d, hooks);
  }, [kind, data]);
  const got = async (name, ok, given, expected) => {
    const r = await p.evaluate(() => window.__got);
    check(r.length === 1 && r[0].ok === ok && r[0].given === given && r[0].expected === expected, `${name}: ${JSON.stringify(r)}`);
  };
  const type = async (sel, v) => { await p.fill(sel, v); await p.press(sel, 'Enter'); };
  const next = () => p.click('#btn-next');
  const opts = { options: ['I am agree.', 'I agree.'], answer: 1, explain: 'x' };

  for (const goal of ['choose', 'fix', 'reply']) {
    await show('step', { goal, text: 'Я согласен.', bad: 'I am agree.', line: 'Do you agree?', ...opts });
    await p.click('.opt[data-i="0"]');
    await got(goal, false, 'I am agree.', 'I agree.');
  }
  await show('step', { goal: 'order', ru: 'Я согласен.', words: ['agree', 'I'], end: '.', answers: ['I agree.'], explain: 'x' });
  for (const i of [0, 1]) await p.click(`#bank .tok[data-w="${i}"]`);
  await p.click('#btn-check');
  await got('order', false, 'Agree I.', 'I agree.');
  await show('step', { goal: 'arrange', task: 'По порядку', items: ['Two.', 'One.'], sentences: ['One.', 'Two.'], explain: 'x' });
  for (const i of [0, 1]) await p.click(`.arr-item[data-i="${i}"]`);
  await p.click('#btn-check');
  await got('arrange', false, 'Two. One.', 'One. Two.');

  const typed = [
    ['translate', { ru: 'Я согласен.', answers: ['I agree.'] }, 'I agreed', 'I agree.'],
    ['cloze', { text: 'I ___ with you.', answers: ['agree'] }, 'agrees', 'agree'],
    ['wordform', { text: 'We reached an ___.', base: 'AGREE', answers: ['agreement'] }, 'agree', 'agreement'],
    ['transform', { text: 'I think so too.', key: 'agree', before: 'I', after: 'with you.', answers: ['agree'] }, 'am agree', 'agree'],
  ];
  for (const [goal, data, wrong, right] of typed) {
    await show('step', { goal, explain: 'x', ...data });
    await type('#typed', wrong);
    check((await p.evaluate(() => window.__got.length)) === 0, `${goal}: до «Дальше» неверный ответ не отдан`);
    await next();
    await got(goal, false, wrong, right);
  }
  await show('step', { goal: 'translate', explain: 'x', ru: 'Я согласен.', answers: ['I agree.'] });
  await type('#typed', 'i agree');
  await got('translate верно', true, 'i agree', 'I agree.');
  await show('step', { goal: 'upgrade', task: 'Перепишите', text: 'Send it.', must: [], models: ['Could you send it?'], checklist: ['x'] });
  await p.fill('#upgrade-text', 'Please send it.');
  await p.click('#btn-check');
  await p.click('#btn-nomatch');
  await got('upgrade', false, 'Please send it.', 'Could you send it?');

  const reveal = { title: 'allocate', ru: 'выделять' };
  const word = (extra) => ({ id: 'w:allocate', prompt: 'Задание', reveal, ...extra });
  await show('word', word({ type: 'choice', stem: 'выделять', options: ['allocate', 'defer'], answer: 0, optLang: 'en' }));
  await p.click('.opt[data-i="1"]');
  await got('выбор слова', false, 'defer', 'allocate');
  await show('word', word({ type: 'choice', stem: 'allocate', options: ['выделять', 'откладывать'], answer: 0 }));
  await p.click('.opt[data-i="1"]');
  await got('выбор перевода: по-английски записать нечего', false, undefined, undefined);
  await show('word', word({ type: 'type', stem: 'выделять', answer: 'allocate', accept: ['allocate'], hint: 'a…' }));
  await type('#typed', 'zzz');
  await next();
  await got('ввод слова', false, 'zzz', 'allocate');
  await show('word', word({ type: 'forms', correct: 'went, gone', stem: 'идти', fields: [{ label: 'Past', accept: ['went'] }, { label: 'Participle', accept: ['gone'] }] }));
  await p.fill('#form-0', 'goed');
  await type('#form-1', 'gone');
  await next();
  await got('формы глагола', false, 'goed, gone', 'went, gone');
  await show('word', word({ type: 'recall', stem: 'выделять' }));
  await p.click('#btn-show');
  await p.click('#btn-knew');
  await got('«Помню»: только expected', true, undefined, 'allocate');

  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);

  // колода: первый ответ пишется в журнал модели ученика, сроки карточек не заводятся
  await p.goto(URL0 + '#/w/verbs-1');
  await p.reload();
  await p.waitForSelector('#w-step #btn-next');
  while (!(await p.locator('#w-step .opt').count())) await p.click('#w-step #btn-next');
  await p.click('#w-step .opt >> nth=0');
  const rec = await p.evaluate(async () => {
    const { LOG_KEY } = await import('./js/learner.js');
    return { log: JSON.parse(localStorage.getItem(LOG_KEY) || '[]'), cards: Object.keys(JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}').cards) };
  });
  check(rec.log.length === 1 && rec.log[0][1].startsWith('w:') && rec.log[0][7] === 'deck' && rec.cards.length === 0, `колода: ответ записан, срок не заведён ${JSON.stringify(rec)}`);
  await p.context().close();
}
