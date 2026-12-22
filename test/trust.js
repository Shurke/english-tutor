// Проверка ответов: шаблоны accept/near/traps, написание, разбор ошибки, карточки слов, спорные ответы.
import * as A from '../js/answer-check.js';
import * as D from '../js/dictation.js';

export default async function run({ check }) {
  console.log('Доверие к проверке (test/trust.js)');
  const all = (list, step) => list.filter((x) => !A.checkAnswer(step, x).ok);
  const none = (list, step) => list.filter((x) => A.checkAnswer(step, x).ok);
  const rep = (name, bad) => check(!bad.length, `${name}${bad.length ? `: ${bad.join(' | ')}` : ''}`);

  const tr = {
    goal: 'translate', answers: ['Could you send me the report before Friday?'],
    accept: ['[could|can|would] you [please|] send me the report [by|before] Friday [please|]'],
    near: [{ answers: ['send me the report [by|before] Friday [please|]'], say: 'Это просьба, но нужен вежливый вопрос.' }],
    traps: [{ answers: ['could you send to me [the|] report [before|till] Friday'], say: 'send me, без to.' }],
  };
  rep('шаблон: варианты, пропуски, вложенность', all(['Can you send me the report by Friday?', 'Would you please send me the report before Friday?', 'Could you send me the report before Friday, please?'], tr));
  check(A.matchAny('a very big deal', ['a [[very|really] big|huge] deal']) && A.matchAny('a huge deal', ['a [[very|really] big|huge] deal']) && !A.matchAny('a very huge deal', ['a [[very|really] big|huge] deal']), 'шаблон: вложенные варианты');
  check(A.matchAny('reports', ['report[s|]']) && A.matchAny('report', ['report[s|]']), 'шаблон: скобка внутри слова');
  const long = Array(30).fill('[a|b|c|]').join(' ');
  const t0 = Date.now();
  check(A.matchAny(Array(30).fill('b').join(' '), [long]) && !A.matchAny('d', [long]) && Date.now() - t0 < 1000, 'шаблон с миллиардами сочетаний проверяется без раскрытия');
  const near = A.checkAnswer(tr, 'Send me the report by Friday.');
  check(!near.ok && near.near?.say && !near.diag, 'near: не верно и не ошибка');
  const trap = A.checkAnswer(tr, 'Could you send to me report before Friday?');
  check(!trap.ok && trap.trap?.say === 'send me, без to.' && !trap.typo, 'trap: типичная ошибка со своим объяснением');
  check(A.checkAnswer(tr, 'Can you sent me the report by Friday').best === 'Can you send me the report by Friday?', 'ближайший вариант — к фразе ученика, а не answers[0]');

  const s = (answer) => ({ goal: 'transform', answers: [answer] });
  const pairs = [['We need to organise the programme.', 'We need to organize the program'], ['our favourite colour', 'our favorite color'], ['the centre cancelled it', 'the center canceled it'],
    ['We analysed the behaviour', 'we analyzed the behavior'], ['pay by cheque', 'pay by check'], ['a follow-up email', 'a follow up e-mail'], ['followup', 'follow up'], ['a long-term plan', 'a long term plan'],
    ['I have 3 meetings and 25 emails', 'I have three meetings and twenty-five emails'], ['OK, okay', 'okay ok'], ['you’d better go', 'you had better go'], ['the report’s ready', 'the report is ready'], ['the team’s finished', 'the team has finished']];
  rep('британское = американское, дефис, числа, OK, сокращения', pairs.flatMap(([a, b]) => [[a, b], [b, a.replace(/’s (ready|finished)/, '’s $1')]]).filter(([u, a]) => !/’s (ready|finished)/.test(a) && !A.matchAny(u, [a])).map((p) => p.join(' ≠ ')));
  const keep = ['advise advice', 'practice practise', 'size siz', 'prize prise', 'exercise exercize', 'surprise surprize', 'promise promize', 'four for', 'hour hor', 'rise rize', 'wise wize', 'our or', 'tour tor', 'setup upset', 'increase increaze', 'premise premize', 'otherwise otherwize'];
  rep('похожие слова не склеены', keep.filter((p) => A.matchAny(...p.split(' ').map((w, i) => (i ? [w] : w)))));

  rep('артикль, предлог, время и порядок слов — по-прежнему ошибка', none(['I sent report to him', 'I sent a report to him', 'I sent the report for him', 'I send the report to him', 'I sent to him the report', 'I sent the report'], s('I sent the report to him')));

  const diag = (answer, input, extra = {}) => A.checkAnswer({ ...s(answer), ...extra }, input).diag;
  const d = (kind, say, got) => got?.kind === kind && (say === null ? !got.say : got.say === say);
  check(d('article', 'Пропущен артикль перед report.', diag('I sent the report today', 'I sent report today')), 'разбор: пропущен артикль');
  check(d('article', 'Здесь артикль «the», а не «a».', diag('I sent the report today', 'I sent a report today')), 'разбор: не тот артикль');
  check(d('preposition', 'Здесь нужно «at», а не «in».', diag('We met at the airport', 'We met in the airport')), 'разбор: предлог');
  check(d('order', 'Слова верные, порядок другой: «have never».', diag('I have never seen it', 'I never have seen it')), 'разбор: порядок слов');
  check(d('form', 'Нужна другая форма: «works», а не «work».', diag('She works here', 'She work here')), 'разбор: форма слова');
  check(d('missing', 'Пропущено «to» перед go.', diag('I want to go home', 'I want go home')), 'разбор: пропущенное to');
  check(d('extra', 'В образце нет «big».', diag('I sent the report', 'I sent the big report')), 'разбор: лишнее слово — только правда об образце');
  check(d('word', 'Не совпало с образцом. Сравните с ним свой вариант.', diag('She works here', 'He lives there')), 'разбор: причина не ясна — не гадаем');
  check(diag('might not have received', 'may not have received', { key: 'MIGHT' }).kind === 'key', 'разбор: нет ключевого слова');
  await import('../js/words.js'); // словарь для различения опечатки и другого слова
  check(d('spelling', 'Опечатка в слове «receive».', diag('We will receive it', 'We will recieve it')) && d('word', 'В образце здесь «affect», а у вас «effect».', diag('We will affect it', 'We will effect it')), 'разбор: опечатка — только если такого слова нет');

  check(D.compare('We organised 3 follow-ups', 'We organized three follow ups').perfect && D.compare('The client is here', 'The client’s here').perfect && D.compare('The client’s here', 'The client is here').perfect, 'диктант: те же равенства');
  check(!D.compare('I sent report', 'I sent the report').perfect, 'диктант: артикль — ошибка');

  const W = await import('../js/words.js');

  // ---- отвлекающие слова: во всех трёх видах ровно один верный вариант ----
  const { rngFrom } = await import('../js/quick.js');
  const bad = [], noRu = [];
  let n = 0;
  for (const l of W.LISTS) for (const it of l.items) {
    if (!it.exRu) noRu.push(it.w);
    for (const kind of ['en-ru', 'ru-en', 'cloze']) for (const seed of [1, 2, 3]) {
      const ex = W.makeExercise(W.wid(it.w), kind, rngFrom(seed + n++));
      const chosen = ex.options.map((o) => l.items.find((x) => (ex.optLang === 'ru' ? x.ru : x.w) === o));
      if (chosen.length !== 4 || chosen.some((a, i) => chosen.some((b, j) => i < j && W.interchangeable(a, b)))) bad.push(`${it.w}/${ex.kind}`);
      if (ex.sentence && !ex.sentenceRu) noRu.push(it.w);
    }
  }
  rep(`ни один вариант не взаимозаменяем с другим (${W.totalWords()} слов)`, bad.slice(0, 5));
  rep('перевод есть у каждого примера', noRu.slice(0, 5));

  // ---- две ошибки и обороты (trust-5) ----
  const L = await import('../js/lessons.js');
  const says = (id, i, v) => { const r = A.checkAnswer(L.lessonById(id).steps[i], v); return { ok: r.ok, list: [r.trap?.say ?? r.diag?.say, r.diag?.also?.say].filter(Boolean), r }; };
  const two = says('request', 12, 'Could you to send me the report until Friday?');
  check(two.list.length === 2 && /by/.test(two.list[0]) && /без to/.test(two.list[1]), 'две ошибки: ловушка узнана рядом с другой, второе пояснение о другой');
  const art = says('meeting', 13, 'Unfortunately, I have to reschedule meeting on next week.');
  check(art.r.diag.say && art.r.diag.also?.say && art.r.diag.kind && art.r.diag.also.kind, 'две ошибки: у каждой свой вид и пояснение');
  const expect = [['followup', 13, 'Did you have a chance to look on our proposal?', /«at» или «over»/], ['request', 13, 'I will appreciate it if you will confirm receipt.', /без will/],
    ['disagree', 13, 'Perhaps we should to consider other option.', /без to/], ['escalate', 13, 'Please look on this issue urgent.', /urgently/], ['intro', 12, 'Let me to introduce myself: I am head of sales.', /После let/],
    ['decline', 13, 'Thank you for invitation, but I will not can attend.', /модальных/], ['clarify', 13, 'Do I understand correct that the deadline is Friday?', /correctly/],
    ['clarify', 13, 'Do I understand correctly that deadline will be on Friday?', /В образце здесь «the deadline is», а у вас «deadline will be»/], ['g-home', 11, 'The heating in our apartment does not working.', /нужен be/]];
  rep('обороты с понятной причиной', expect.filter(([id, i, v, re]) => !says(id, i, v).list.some((x) => re.test(x))).map((x) => `${x[2]} → ${says(x[0], x[1], x[2]).list.join(' // ')}`));
  check(!says('escalate', 13, 'Please look on this issue urgent.').list.some((x) => /не ставят/.test(x)), 'on this issue — не «перед this предлог не ставят»');
  check(says('request', 12, 'Yesterday our dog ate a shoe near the river.').list.join() === 'Не совпало с образцом. Сравните с ним свой вариант.', 'ответ далёк от верного — не гадаем');

  // ---- слово в предложении (inSentence) ----
  const noTr = [], wrongSay = [];
  for (const l of W.LISTS) for (const it of l.items) {
    const x = W.inSentence(W.wid(it.w));
    if (x && !x.step.sentenceRu) noTr.push(it.w);
    if (x && x.step.answers.some((a) => !A.checkAnswer(x.step, a).ok)) wrongSay.push(it.w);
  }
  rep('слово в предложении: у каждого есть перевод, ответы принимаются', [...noTr, ...wrongSay].slice(0, 5));
  const sent = W.inSentence('w:allocate').step, say = (v) => A.checkAnswer(sent, v);
  const hit = sent.answers[0];
  check(say(hit).ok && say('assign').near?.say.includes('другое слово') && say('assigned').near && say(hit === 'allocated' ? 'allocating' : 'allocated').near?.say.includes('форма') && say(`${hit.slice(0, 2)}${hit.slice(3)}`).typo?.want === hit && !say('banana').ok && !say('banana').near, 'слово в предложении: синоним и другая форма — near, опечатка — мягко, ошибка — ошибка');
  check(!W.isRealForm('lax', 'laxs') && !W.isRealForm('analysis', 'analysiss') && !W.isRealForm('agenda', 'agendaed') && W.isRealForm('agenda', 'agendas') && W.isRealForm('erode', 'eroded'), 'формой слова считается только настоящая');
  const pr = W.inSentence('w:prioritize')?.step;
  check(pr && A.checkAnswer(pr, pr.answers[0].replace('iz', 'is')).ok, 'слово в предложении: британское написание');

  // ---- отвлекающие у идиом, фраз и повседневного английского: значения не совпадают ----
  const I = await import('../js/idioms.js'), G = await import('../js/phrases.js'), E = await import('../js/everyday.js');
  const same = [];
  const probe = (name, make, ids, find) => ids.forEach((id, k) => {
    for (const kind of ['cloze', 'ru-en']) {
      const ex = make(id, kind, rngFrom(k + 7));
      const picked = ex?.options?.map((o) => find(o)).filter(Boolean) ?? [];
      if (picked.some((a, i) => picked.some((b, j) => i < j && W.sameRu(a.ru, b.ru)))) same.push(`${name}:${id}`);
    }
  });
  const idioms = (await import('../js/data/idioms.js')).default, phrases = (await import('../js/data/phrases.js')).default;
  probe('идиомы', I.makeExercise, idioms.map((x) => I.iid(x.id)), (o) => idioms.find((x) => x.en === o));
  probe('фразы', G.makeExercise, phrases.map((x) => G.phid(x.id)), (o) => phrases.find((x) => x.en === o));
  const items = E.SCENARIOS.flatMap((s) => [...s.vocab, ...s.functional]);
  probe('everyday', E.makeExercise, items.map((x) => x.key), (o) => items.find((x) => x.en === o));
  rep('у идиом и фраз варианты с разными значениями', same.slice(0, 5));

  // ---- настоящее слово — не опечатка ----
  const t = (answer, input) => A.checkAnswer({ goal: 'translate', ru: 'x', answers: [answer] }, input);
  rep('настоящее слово не засчитывается как опечатка', [['Please advise me.', 'Please advice me'], ['Please accept it.', 'Please except it'], ['I met the principal.', 'I met the principle'],
    ['Our personnel left.', 'Our personal left'], ['It was formally done.', 'It was formerly done'], ['I went through it.', 'I went though it'], ['Send the reports.', 'Send the report'],
    ['He received it.', 'He receives it'], ['It is an effect of this.', 'It is an affect of this']].filter(([a, i]) => t(a, i).ok).map((x) => x[1]));
  check(t('We will receive it.', 'We will recieve it').ok === false && t('Please find attached the file.', 'Please find atached the file').typo?.want === 'attached', 'настоящая опечатка по-прежнему прощается');

  // ---- карточка слова ----
  const { checkWord, synonymHit } = await import('../js/synonyms.js');
  const word = (w) => W.makeExercise(W.wid(w), 'type');
  check(['prioritise', 'to prioritize', 'Prioritize.'].every((x) => checkWord(word('prioritize'), x).status === 'right') && checkWord(word('allocate'), 'the allocate').status === 'right', 'слово: британское написание, to / a / an / the');
  check(checkWord(word('allocate'), 'allocated').status === 'form' && checkWord(word('allocate'), 'alocate').typo?.want === 'allocate' && checkWord(word('allocate'), 'assign').status === 'synonym' && checkWord(word('allocate'), 'banana').status === 'wrong', 'слово: другая форма, опечатка, синоним, ошибка');
  const nouns = W.LISTS.flatMap((l) => l.items.flatMap((a) => l.items.filter((b) => a.w < b.w && W.sameRu(a.ru, b.ru)).map((b) => [a.w, b.w])));
  check(nouns.length > 0 && nouns.every(([a, b]) => synonymHit(a, b) && synonymHit(b, a)), `слова с общим значением считаются синонимами (пар: ${nouns.length})`);
}
