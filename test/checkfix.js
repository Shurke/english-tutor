// Проверка ввода с готовым началом и концом (js/answer-check.js: stripSides, js/check.js: joinParts) и сверка всех данных.
import { LESSONS } from '../js/lessons.js';
import { TYPED, joinParts, correctText } from '../js/check.js';
import { checkAnswer, sidesOf, words } from '../js/answer-check.js';
import BANK from '../js/data/checkpoint.js';
import * as E from '../js/everyday.js';

/** Все шаги с вводом из всех модулей: уроки, контрольная, повседневные сценарии. */
export function allTypedSteps() {
  const out = [];
  for (const l of LESSONS) l.steps.forEach((s, i) => { if (TYPED.includes(s.goal)) out.push({ where: `${l.id}#${i}`, step: s }); });
  const walk = (o, where) => {
    if (!o || typeof o !== 'object') return;
    if (TYPED.includes(o.goal) && Array.isArray(o.answers)) { out.push({ where, step: o }); return; }
    for (const [k, v] of Object.entries(o)) walk(v, `${where}.${k}`);
  };
  walk(BANK, 'checkpoint');
  for (const sc of E.SCENARIOS) sc.steps.forEach((st, i) => { if (TYPED.includes(st.goal)) out.push({ where: `everyday:${sc.id}#${i}`, step: st }); });
  return out;
}

export default function run({ check, fail }) {
  console.log('\nВвод с готовым началом и концом (test/checkfix.js)');
  const T = { goal: 'transform', text: 'I sent him the invoice.', key: 'to', before: 'I sent', after: '.', answers: ['the invoice to him'] };
  check(checkAnswer(T, 'i sent the invoice to him').ok, 'ответ с напечатанным началом засчитан (регистр)');
  check(checkAnswer(T, 'I sent the invoice to him.').ok, 'начало и точка в конце');
  check(checkAnswer(T, 'the invoice to him').ok, 'только вписываемое');
  check(checkAnswer(T, '  I  SENT  the invoice   to him ').ok, 'пробелы и регистр');
  check(!checkAnswer(T, 'I sent the invoice for him').ok, 'неверный остаётся неверным');
  const bad = checkAnswer(T, 'i sent the invoice for him');
  check(bad.core === 'the invoice for him' && !bad.diff.user.some((w) => /^i$|^sent$/i.test(w.t)), 'в «Ваш ответ» начало не показывается как ошибка');
  const T2 = { goal: 'transform', text: 'x', key: 'never', before: 'I', after: 'this error before.', answers: ['have never seen'] };
  check(checkAnswer(T2, 'I have never seen this error before.').ok && checkAnswer(T2, 'have never seen this error before').ok, 'начало и конец-слова срезаются');
  check(checkAnswer({ goal: 'cloze', text: 'Please explain the delay ___ the client.', answers: ['to'] }, 'Please explain the delay to the client.').ok, 'cloze: вся фраза засчитана');
  check(checkAnswer({ goal: 'cloze', text: 'It’s ___ time.', answers: ['high'] }, "it's high time").ok, 'апострофы типографские и прямые');
  check(checkAnswer({ goal: 'translate', ru: 'x', answers: ['I’m sorry.'] }, "i'm  sorry").ok, 'translate: апостроф, регистр, точка');
  check(joinParts(['I sent', 'the invoice to him', '.']) === 'I sent the invoice to him.', 'joinParts: без пробела перед точкой');
  check(joinParts(['He said', '“hello', '”', '?']) === 'He said “hello”?', 'joinParts: кавычки');
  check(joinParts(['(', 'see', 'below', ')']) === '(see below)', 'joinParts: скобки');
  check(correctText(T) === 'I sent the invoice to him.', 'correctText без пробела перед точкой');

  // все данные: «начало + ответ + конец» засчитывается; образец не дублирует слова начала и конца
  const items = allTypedSteps();
  check(items.length > 100, `шагов с вводом: ${items.length}`);
  let n = 0;
  for (const { where, step } of items) {
    const { pre, post } = sidesOf(step);
    for (const a of step.answers) {
      const full = [pre, a, post].filter(Boolean).join(' ');
      if (step.goal === 'cloze' || step.goal === 'wordform' || step.goal === 'transform') {
        n++;
        if (!checkAnswer(step, full).ok) fail(`${where}: «${full}» не засчитано`);
        if (!checkAnswer(step, a).ok) fail(`${where}: «${a}» не засчитано`);
      }
      const pw = words(pre), sw = words(post), aw = words(a);
      if (pw.length && aw.length > pw.length && pw.every((w, i) => aw[i] === w)) fail(`${where}: ответ «${a}» начинается словами начала «${pre}»`);
      if (sw.length && aw.length > sw.length && sw.every((w, i) => aw[aw.length - sw.length + i] === w)) fail(`${where}: ответ «${a}» заканчивается словами конца «${post}»`);
    }
  }
  check(n > 100, `проверено вводов «начало + ответ + конец»: ${n}`);
}
