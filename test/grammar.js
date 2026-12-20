// Модуль «Грамматика»: данные уроков и неправильных глаголов, логика карточек. Без зависимостей.
import { readFileSync } from 'node:fs';
import { MODULES, LESSONS } from '../js/lessons.js';
import * as K from '../js/check.js';
import * as S from '../js/srs.js';
import verbs from '../js/data/irregular.js';
import * as V from '../js/irregular.js';

/** Для сравнения вариантов: сокращения, that и двойные написания не делают предложения разными. */
const same = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/won't/g, 'will not').replace(/can't/g, 'can not').replace(/n't\b/g, ' not')
  .replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/'re\b/g, ' are').replace(/'m\b/g, ' am')
  .replace(/\bthat\b/g, '').replace(/learnt/g, 'learned').replace(/[.,!?]/g, '').replace(/\s+/g, ' ').trim();
const ms = (w) => [...w].sort().join('|');

export default function run({ check, fail }) {
  console.log('\nГрамматика (test/grammar.js)');
  const L = LESSONS.filter((l) => l.module === 'grammar');
  check(MODULES.some((m) => m.id === 'grammar') && L.length === 12, `уроков грамматики: ${L.length}`);
  check(new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, 'id уроков всех модулей уникальны');
  let count = 0;
  const bad = (msg) => { fail(msg); count++; };
  const seen = new Set(LESSONS.filter((l) => l.module === 'order').map((l) => l.id));
  const questions = new Set();
  let exercises = 0;
  for (const l0 of L) {
    const l = { ...l0, steps: l0.steps.filter((s) => !K.TYPED.includes(s.goal)) }; // шаги с вводом в конце проверяет test/input-data.js
    if (l.steps.length < 10 || l.steps.length > 14) bad(`${l.id}: шагов ${l.steps.length}`);
    if (l.steps[0].goal !== 'read') bad(`${l.id}: нет теории в начале`);
    const review = l.steps.filter((s) => s.review);
    if (review.length < 2 || review.length > 3 || review.some((s) => !seen.has(s.review))) bad(`${l.id}: нужно 2–3 упражнения на повторение прошлых уроков`);
    seen.add(l.id);
    l.steps.forEach((st, k) => {
      const w = `${l.id}, шаг ${k + 1}`;
      if (st.goal === 'read') return;
      exercises++;
      if (!/[а-яё]/i.test(st.explain ?? '')) bad(`${w}: нет пояснения`);
      if (st.goal === 'order') {
        const key = st.ru;
        if (questions.has(key)) bad(`${w}: повтор задания`); else questions.add(key);
        for (const a of st.answers) if (ms(K.tokensOf(a)) !== ms(st.words) || K.assemble(K.tokensOf(a), st.end) !== a) bad(`${w}: «${a}» не собирается из банка`);
        if (K.checkOrder(st, st.words)) bad(`${w}: банк уже в верном порядке`);
        return;
      }
      const key = st.bad ?? st.text + st.options.join();
      if (questions.has(key)) bad(`${w}: повтор задания`); else questions.add(key);
      if (!(st.answer >= 0 && st.answer < st.options.length) || st.options.length < 3) return bad(`${w}: мало вариантов или answer вне диапазона`);
      if (new Set(st.options.map(same)).size !== st.options.length) bad(`${w}: варианты различаются только сокращением или that`);
      if (st.goal === 'fix' && st.options.some((o) => same(o) === same(st.bad))) bad(`${w}: ошибочное предложение среди вариантов`);
      if (st.goal === 'choose' && !/[а-яё]/i.test(st.text)) bad(`${w}: задание не по-русски`);
    });
  }
  check(count === 0, `данные уроков: ${exercises} упражнений`);

  console.log('неправильные глаголы');
  const start = count;
  check(verbs.length >= 140 && verbs.length <= 170, `глаголов: ${verbs.length}`);
  check(new Set(verbs.map((v) => v.base)).size === verbs.length, 'глаголы не повторяются');
  for (const v of verbs) {
    if (!['base', 'past', 'pp', 'ru', 'ex', 'group'].every((k) => v[k])) { bad(`${v.base}: не все поля`); continue; }
    if (![v.past, v.pp].every((f) => /^[a-z]+(\/[a-z]+)*$/.test(f)) || !/[а-яё]/i.test(v.ru)) bad(`${v.base}: формы или перевод`);
    const [a, b, c] = [v.base, v.past.split('/')[0], v.pp.split('/')[0]];
    const group = a === b && b === c ? 'AAA' : b === c ? 'ABB' : a === c ? 'ABA' : a === b ? 'AAB' : 'ABC';
    if (v.base !== 'be' && group !== v.group) bad(`${v.base}: группа ${v.group}, по формам ${group}`);
    const m = v.ex.match(/\{(.+?)\}/g);
    if (m?.length !== 1) { bad(`${v.base}: в примере нужна одна форма в {скобках}`); continue; }
    const { hit } = V.example(v);
    if (![...v.past.split('/'), ...v.pp.split('/')].includes(hit)) bad(`${v.base}: в примере «${hit}» — не past и не participle`);
    const { right, wrong } = V.formOptions(v);
    if (wrong.length < 2 || wrong.includes(right)) bad(`${v.base}: мало отвлекающих форм`);
    const ex = V.makeExercise(V.gid(v.base), 'choose');
    if (ex.options.filter((o) => o === ex.correct).length !== 1 || ex.options[ex.answer] !== right) bad(`${v.base}: верный вариант не один`);
  }
  check(count === start, 'поля, группы и примеры глаголов');
  const wrongOf = (base) => V.formOptions(V.getVerb(V.gid(base))).wrong;
  check(wrongOf('cost').includes('costed') && wrongOf('put').includes('putted') && wrongOf('teach').includes('teached'), 'среди отвлекающих типичные ошибки');
  check(V.decks().flatMap((d) => d.ids).length === verbs.length && V.decks().every((d) => d.ids.length <= V.DECK_SIZE), `колод: ${V.decks().length}, все глаголы разложены`);
  const acc = (base, i) => V.makeExercise(V.gid(base), 'forms').fields[i].accept;
  check(V.isFormCorrect(acc('learn', 0), ' Learnt ') && V.isFormCorrect(acc('learn', 0), 'learned') && V.isFormCorrect(acc('be', 0), 'was/were') && V.isFormCorrect(acc('get', 1), 'got'), 'принимаются допустимые варианты форм');
  check(!V.isFormCorrect(acc('send', 0), 'sended') && !V.isFormCorrect(acc('write', 0), 'written') && !V.isFormCorrect(acc('be', 0), 'was been') && !V.isFormCorrect(acc('send', 0), ''), 'неверные формы отвергаются');
  check(V.kindForBox(1) === 'choose' && V.kindForBox(2) === 'forms' && V.kindForBox(7) === 'forms', 'с коробки 2 — ввод форм');
  const state = S.fresh();
  S.introduce(state, V.gid('send'), 100);
  check(S.dueCount(state, 101) === 1 && S.sourceOf('g:send').exercise('g:send', { box: 1 }).type === 'choice', 'глаголы попадают в повторение (источник g:)');
  check(readFileSync(new URL('../js/review-ui.js', import.meta.url), 'utf8').includes("'./irregular.js'"), 'ежедневное повторение подключает глаголы');
}
