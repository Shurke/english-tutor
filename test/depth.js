// «Глубина слов»: данные (js/data/depth.js) и логика (js/depth.js). Подключается из test/run.js.
import D from '../js/data/depth.js';
import verbs from '../js/data/verbs.js';
import nouns from '../js/data/nouns.js';
import adjectives from '../js/data/adjectives.js';
import * as X from '../js/depth.js';
import * as S from '../js/srs.js';
import { rngFrom, describe, confusable, buildSession } from '../js/quick.js';
import { checkAnswer } from '../js/answer-check.js';

const GAPS = (t) => t.split('___').length - 1;
const dup = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
// формы семейства однокоренные: общие первые 3 буквы основы встречаются в форме; явные исключения — здесь
const ROOT_EXCEPT = new Set(['able:ability', 'proud:pride', 'use:usable']);

export default async function run({ check, fail }) {
  console.log('Глубина слов: данные и логика (test/depth.js)');
  const words = new Set([...verbs, ...nouns, ...adjectives].map((x) => x.w));

  // ---------- объём ----------
  check(D.colloc.length === 200, `коллокаций 200 (${D.colloc.length})`);
  check(D.family.length === 120, `семейств 120 (${D.family.length})`);
  check(D.pair.length === 60, `пар 60 (${D.pair.length})`);
  check(D.register.length === 100, `регистровых пар 100 (${D.register.length})`);
  for (const k of ['colloc', 'family', 'pair', 'register']) check(!dup(D[k].map((x) => x.id)).length, `${k}: id уникальны ${dup(D[k].map((x) => x.id)).join(', ')}`);

  // ---------- коллокации ----------
  const badC = D.colloc.filter((c) => GAPS(c.text) !== 1 || !c.answers.length || c.wrong.length < 2 || c.answers.some((a) => c.wrong.includes(a))
    || !c.ru || !c.note || (c.word !== null && !words.has(c.word)) || new Set([...c.answers, ...c.wrong]).size !== c.answers.length + c.wrong.length);
  check(!badC.length, `коллокации: один пропуск, answers не пересекаются с wrong, перевод и подвох есть, word из списков ${badC.map((c) => c.id).join(', ')}`);
  check(D.colloc.filter((c) => c.word).length >= 60, `у коллокаций часто есть слово из списков (${D.colloc.filter((c) => c.word).length})`);
  check(D.colloc.every((c) => !/[а-яё]/i.test(c.text) && c.answers.concat(c.wrong).every((w) => !/[а-яё]/i.test(w))), 'коллокации: английский текст без кириллицы');

  // живые сочетания не должны считаться ошибкой
  const LIVE = ['do-a-presentation', 'do-a-speech', 'do-a-test', 'do-a-budget', 'do-a-deal', 'make-a-contract', 'take-a-loan', 'give-an-impression', 'plan-a-meeting'];
  const wrongly = D.colloc.flatMap((c) => c.wrong.map((w) => c.text.replace('___', w).replace(/\W+/g, '-'))).filter((x) => LIVE.includes(x));
  check(!wrongly.length, `в wrong нет живых сочетаний ${wrongly.join(', ')}`);

  // ---------- семейства ----------
  const formsOf = (f) => Object.values(f.forms);
  const badF = D.family.filter((f) => formsOf(f).length < 2 || formsOf(f).some((w) => !w.toLowerCase().includes(f.base.slice(0, 3).toLowerCase()) && !ROOT_EXCEPT.has(`${f.base}:${w}`)));
  check(!badF.length, `формы семейства однокоренные (3 буквы или исключение) ${badF.map((f) => f.id).join(', ')}`);
  const badS = D.family.flatMap((f) => f.sentences.map((s) => ({ f, s }))).filter(({ f, s }) => GAPS(s.text) !== 1 || s.base !== f.base.toUpperCase()
    || !formsOf(f).includes(s.answers[0]) || s.answers.slice(1).some((a) => !a.toLowerCase().includes(f.base.slice(0, 3).toLowerCase())) || s.answers.includes(f.base));
  check(!badS.length, `предложения семейств: один пропуск, base в верхнем регистре, показанный ответ — форма семейства, остальные однокоренные и не основа ${badS.map(({ f }) => f.id).join(', ')}`);
  check(D.family.every((f) => f.sentences.length >= 2 && f.sentences.length <= 3), 'у каждого семейства 2–3 предложения');

  // ---------- пары ----------
  const badP = D.pair.filter((p) => p.words.length < 2 || p.words.length > 3 || !p.diff || p.items.length < 3 || p.items.length > 4
    || p.items.some((i) => GAPS(i.text) !== 1 || !p.words.includes(i.answer)));
  check(!badP.length, `пары: 2–3 слова, объяснение, 3–4 предложения, один пропуск, ответ входит в words ${badP.map((p) => p.id).join(', ')}`);
  const unusedWord = D.pair.filter((p) => p.words.some((w) => !p.items.some((i) => i.answer === w)));
  check(!unusedWord.length, `в предложениях пары встречается каждое слово пары ${unusedWord.map((p) => p.id).join(', ')}`);

  // ---------- регистр ----------
  const badR = D.register.filter((r) => !r.plain || !r.formal.length || !r.ex || !r.exFormal || !r.note || r.formal.includes(r.plain) || r.ex === r.exFormal);
  check(!badR.length, `регистр: все поля есть, формальное не равно нейтральному ${badR.map((r) => r.id).join(', ')}`);
  const typed = D.register.filter((r) => X.formalSpan({ ...r }));
  check(typed.length >= 70, `в регистре ввод возможен для большинства (${typed.length} из 100)`);

  // ---------- карточки d: и колоды ----------
  const ids = X.KINDS.flatMap(X.idsOf);
  check(ids.length === 480 && X.total() === 480, `карточек d: 480 (${ids.length})`);
  check(ids.every((id) => /^d:[cfpr]:\S/.test(id) && id.length <= 80), 'id карточек: d:<вид>:<id>, укладываются в формат srs');
  check(new Set(ids).size === ids.length, 'id карточек уникальны');
  check(X.decks('colloc').length === 14 && X.decks('colloc')[13].ids.length === 5 && X.decks('family').length === 8 && X.decks('pair').length === 4 && X.decks('register').length === 7, 'колоды по 15 внутри каждого вида');
  check(X.deckById('pair-2')?.ids.length === 15 && !X.deckById('pair-9'), 'deckById находит колоду');
  check(S.isLive('d:c:make-a-decision') && !S.isLive('d:c:nope') && S.sourceOf('d:p:affect-effect') !== undefined, 'источник d: подключён к srs');
  const lab = S.sourceOf('d:c:make-a-decision').label('d:c:make-a-decision');
  check(lab.text === 'make a decision' && lab.sub === 'принять решение', 'подпись карточки: фраза и перевод');

  // ---------- упражнения ----------
  const rng = rngFrom(7);
  let bad = [], shapes = 0;
  for (const id of ids) {
    for (const box of [1, 2, 3, 5]) {
      const ex = S.sourceOf(id).exercise(id, { box, rng });
      if (ex?.type === 'step') {
        const st = ex.step, it = X.getItem(id);
        const okStep = box >= 3 && X.typedOk(it) && GAPS(st.text) === 1 && st.answers.length && st.answers.every((a) => checkAnswer(st, a).ok)
          && (st.goal !== 'wordform' || (st.base && st.answers.every((a) => a.toUpperCase() !== st.base))) && (st.note || st.hint) && ex.reveal;
        if (okStep) shapes++; else bad.push(`${id}/${box}/step`);
        continue;
      }
      const fine = ex && ex.type === 'choice' && ex.options.length >= 2 && ex.options.length <= 4 && new Set(ex.options).size === ex.options.length
        && ex.answer >= 0 && ex.options[ex.answer] && ex.reveal && (ex.reveal.note || ex.reveal.ex || ex.reveal.also?.length) && (ex.sentence || ex.stem);
      if (!fine) bad.push(`${id}/${box}`); else shapes++;
    }
  }
  check(!bad.length && shapes === ids.length * 4, `коробки 1–2 — выбор (2–4 варианта, пояснение), с 3-й — ввод со своими ответами ${bad.slice(0, 3).join(', ')}`);
  const stepCount = ids.filter((id) => S.sourceOf(id).exercise(id, { box: 3, rng }).type === 'step').length;
  check(stepCount >= 440, `с коробки 3 ввод почти у всех карточек (${stepCount} из 480)`);
  const cs = X.makeExercise('d:c:make-a-decision', 'type', rngFrom(1)).step;
  check(cs.goal === 'cloze' && checkAnswer(cs, 'Reach').ok && checkAnswer(cs, 'make').ok && !checkAnswer(cs, 'do').ok, 'ввод коллокации: принимаются все answers, регистр не важен, калька — нет');
  const same = new Map();
  for (const c of D.colloc) same.set(c.text, [...(same.get(c.text) ?? []), c]);
  const clash = D.colloc.filter((c) => same.get(c.text).some((o) => o !== c && o.answers.some((a) => c.wrong.includes(a))));
  check(!clash.length, `кальки не совпадают с ответом соседней коллокации с тем же text ${clash.map((c) => c.id).join(', ')}`);
  const twins = [...same.values()].filter((g) => g.length > 1);
  check(twins.length >= 14, `коллокаций с одинаковым text: ${twins.length} групп`);
  const ts = X.makeExercise('d:c:take-a-risk', 'type', rngFrom(1)).step;
  check(ts.alts?.length >= 1 && ts.alts.some((a) => a.answers.includes('pose') || a.answers.includes('run')), 'у коллокации с общим text в шаге есть alts соседних значений');
  check(ts.alts.every((a) => a.answers.every((x) => !ts.answers.includes(x))) && !checkAnswer(ts, 'pose').ok, 'ответ соседа не засчитывается как верный');
  const rs = X.makeExercise('d:r:get', 'type', rngFrom(1)).step;
  check(['obtain', 'receive'].every((a) => checkAnswer(rs, a).ok) && !checkAnswer(rs, 'fetch').ok, 'регистр: при вводе засчитывается любой вариант из formal');
  check(D.register.filter((r) => r.plain === 'about').length === 2 && X.getItem('d:r:about-regarding') && X.getItem('d:r:about-approximately'), 'about разделено на две пары');
  const ws = X.makeExercise('d:f:decide', 'type', rngFrom(1)).step;
  check(ws.goal === 'wordform' && ws.base === 'DECIDE' && !checkAnswer(ws, ws.base.toLowerCase()).ok, 'ввод формы слова: wordform, основа не принимается');
  // о расстоянии верны оба слова: в выборе второго не предлагаем, при вводе принимаем
  const far = D.pair.find((p) => p.words.includes('farther'));
  for (let i = 0; i < far.items.length; i++) {
    const rng2 = () => { let first = true; const rest = rngFrom(i + 1); return () => (first ? (first = false, (i + 0.5) / far.items.length) : rest()); };
    const c = X.makeExercise(`d:p:${far.id}`, 'choice', rng2()), t = X.makeExercise(`d:p:${far.id}`, 'type', rng2()).step;
    if (c.options[c.answer] !== 'farther') continue;
    check(!c.options.includes('further') && checkAnswer(t, 'further').ok && checkAnswer(t, 'farther').ok && !checkAnswer(t, 'far').ok, `расстояние: ${t.text}`);
  }
  // официальный стиль: три своих неверных варианта; формы слова: пояснение к каждому предложению
  const E = await import('../js/data/depth-extra.js');
  const badWrong = D.register.filter((r) => { const w = E.WRONG[r.id]?.split('|') ?? []; return w.length !== 3 || new Set(w).size !== 3 || w.some((x) => r.formal.includes(x)); });
  check(!badWrong.length, `у официального стиля три неверных варианта${badWrong.length ? `, кроме: ${badWrong.map((r) => r.id).join(', ')}` : ''}`);
  const badWhy = D.family.filter((f) => E.WHY[f.id]?.length !== f.sentences.length || E.WHY[f.id].some((w) => !/^(noun|adj|adv|neg): \S/.test(w)));
  check(!badWhy.length, `формы слова: пояснение к каждому предложению${badWhy.length ? `, кроме: ${badWhy.map((f) => f.id).join(', ')}` : ''}`);
  // в пояснении стоит то самое слово, что и в ответе
  const offWhy = D.family.flatMap((f) => f.sentences.map((s, i) => [s.answers[0], E.WHY[f.id]?.[i] ?? ''])).filter(([a, w]) => !w.toLowerCase().includes(a.toLowerCase()));
  check(!offWhy.length, `в пояснении есть сам ответ${offWhy.length ? `, кроме: ${offWhy.map((x) => x.join(' — ')).join('; ')}` : ''}`);
  const ps = X.makeExercise('d:p:its-it_s', 'type', rngFrom(1)).step;
  check(ps.answers.every((a) => checkAnswer(ps, a.replace("'", '’')).ok), 'пара its/it\'s: кривой апостроф принимается');

  // верный вариант выбора — из answers/forms, неверные — из wrong
  const cx = X.makeExercise('d:c:make-a-decision', 'choice', rngFrom(1));
  check(['make', 'reach', 'take'].includes(cx.options[cx.answer]) && cx.options.filter((o) => !['make', 'reach', 'take'].includes(o)).every((o) => ['do', 'accept'].includes(o)), 'коллокация: верный из answers, остальные из wrong');
  check(cx.sentence.before === '' && cx.sentence.after === ' a decision' && cx.stemSub === 'принять решение', 'коллокация: пропуск в тексте, перевод подсказкой');
  const fx = X.makeExercise('d:f:decide', 'choice', rngFrom(2));
  check(fx.options.length === 4 && fx.prompt.includes('DECIDE') && fx.options.includes(fx.options[fx.answer]), 'семейство: четыре формы, подсказка DECIDE');
  const px = X.makeExercise('d:p:ensure-insure-assure', 'choice', rngFrom(3));
  check(px.options.length === 3 && px.options.every((o) => ['ensure', 'insure', 'assure'].includes(o)), 'тройка: три слова пары как варианты');
  const rx = X.makeExercise('d:r:get', 'choice', rngFrom(4));
  check(rx.options.length === 4 && ['obtain', 'receive'].includes(rx.options[rx.answer]) && !rx.options.filter((_, i) => i !== rx.answer).some((o) => ['obtain', 'receive'].includes(o)), 'регистр: официальный вариант из четырёх, без второго верного среди неверных');
  check(rx.reveal.note.includes('obtain') && rx.reveal.ex.includes('obtain'), 'после ответа — пояснение и пример');

  // ввод: шаги со вводом готовятся, но подключаются после слияния с input (TYPED_READY)
  check(X.TYPED_READY && X.TYPED_BOX === 3, 'ввод — с коробки 3');
  check(X.modeForBox(3, X.getItem('d:c:make-a-decision')) === 'type', 'коробка 3: ввод');
  check(X.modeForBox(2, X.getItem('d:c:make-a-decision')) === 'choice', 'коробки 1–2: только выбор');

  // ---------- повторение и быстрое занятие ----------
  const d = describe('d:c:make-a-decision');
  check(d && d.module === 'depth' && d.text === 'make a decision', 'describe: задание «Быстрого занятия» по карточке d:');
  check(confusable(describe('d:c:make-a-decision'), describe('d:c:do-research')), 'make-коллокация и do-коллокация идут рядом как путаемая пара');
  const state = S.fresh();
  for (const id of ids.slice(0, 10)) S.introduce(state, id, 100);
  const st = S.stats(state, 101, 'd:');
  check(st.total === 10 && st.dueToday === 10, 'карточки d: считаются в статистике и в «на сегодня»');
  check(S.dueCount(state, 101) === 10 && S.dueIds(state, 101).every((id) => id.startsWith('d:')), 'карточки d: входят в «Повторение на сегодня»');
  const sess = buildSession({ state, today: 101, done: new Set(), count: 10, seed: 3 });
  check(sess.length === 10 && sess.filter((it) => it.module === 'depth').length >= 7 && sess.every((it) => it.module === 'depth' || it.fresh), 'быстрое занятие подбирает карточки d: (кроме доли нового)');
}
