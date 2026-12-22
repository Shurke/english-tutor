// Банк предложений (js/practice.js): ключи, состав по видам, форма шагов, ответы проходят свою проверку,
// типичные ошибки не проходят, повторов с уроками нет, у каждого задания есть пояснение.
import { BANK, getPractice, practiceIds } from '../js/practice.js';
import { LESSONS } from '../js/lessons.js';
import { TYPED, correctText, checkOrder, tokensOf, assemble } from '../js/check.js';
import { checkAnswer, words, normalize } from '../js/answer-check.js';
import { KINDS, poolOf, kindById } from '../js/mistakes.js';
import { describe } from '../js/quick.js';
import * as S from '../js/srs.js';
import { isStepId, isExerciseId } from '../js/card-id.js';
import { expandPattern } from './input-data.js';
import { lint, expandStep, LIMIT } from './practice-expand.mjs';
import { WRONG, RIGHT, NEAR } from './practice-cases.js';

const ru = (s) => /[а-яё]/i.test(s ?? '');
const ms = (list) => [...list].sort().join('\u0000');

export default function run({ check, fail }) {
  console.log('\nБанк предложений (test/practice.js)');
  let bad = 0;
  const oops = (m) => { fail(m); bad++; };

  const structure = KINDS.filter((k) => k.group === 'structure');
  check(BANK.map((b) => b.kind).join() === structure.map((k) => k.id).join() && BANK.every((b) => b.title === kindById(b.kind).title), 'виды банка — виды строения предложения, названия те же');
  const lessonTexts = new Set(LESSONS.flatMap((l) => l.steps.filter((s) => s.goal !== 'read').flatMap((s) => [correctText(s), s.text, s.ru])).filter(Boolean).map(normalize));
  const seen = new Set();
  let variantsChecked = 0;

  for (const { kind, items } of BANK) {
    const list = Object.entries(items);
    if (list.length < 24) oops(`${kind}: заданий ${list.length}, нужно не меньше 24 (повтор ключа теряет задание)`);
    const typed = list.filter(([, s]) => s.goal === 'translate' || s.goal === 'transform').length;
    if (typed / list.length < 14 / 24) oops(`${kind}: с набором ответа ${typed} из ${list.length}, нужно не меньше 14 из 24`);
    for (const [key, step] of list) {
      const w = `b:${kind}:${key}`;
      if (!/^[a-z][a-z-]*$/.test(key)) oops(`${w}: ключ — слова латиницей через дефис, без номеров`);
      if (!['order', 'cloze', 'translate', 'transform'].includes(step.goal)) { oops(`${w}: тип ${step.goal}`); continue; }
      if (!ru(step.note ?? step.explain)) oops(`${w}: нет пояснения по-русски`);
      for (const t of [correctText(step), step.text, step.ru].filter(Boolean)) if (lessonTexts.has(normalize(t))) oops(`${w}: такое предложение уже есть в уроках: ${t}`);
      for (const t of new Set([correctText(step), step.text ?? step.ru].filter(Boolean).map(normalize))) {
        if (seen.has(t)) oops(`${w}: повтор внутри банка: ${t}`);
        seen.add(t);
      }
      if (step.goal === 'translate' && /[a-z]/i.test(step.ru)) oops(`${w}: в ru латиница`);

      if (step.goal === 'order') {
        if (!ru(step.ru) || /[a-z]/i.test(step.ru)) oops(`${w}: ru по-русски`);
        if (step.words.length < 4 || step.words.length > 14) oops(`${w}: слов ${step.words.length}`);
        for (const a of step.answers) {
          if (ms(tokensOf(a)) !== ms(step.words)) oops(`${w}: слова не совпадают с ответом «${a}»`);
          if (a.slice(-1) !== step.end || assemble(tokensOf(a), step.end) !== a) oops(`${w}: «${a}» не собирается из банка слов (знак, имя собственное)`);
          if (!checkOrder(step, tokensOf(a))) oops(`${w}: «${a}» не проходит проверку`);
        }
        if (checkOrder(step, step.words)) oops(`${w}: слова уже стоят по порядку`);
        continue;
      }

      if (step.goal === 'cloze') {
        if ((step.text.match(/___/g) ?? []).length !== 1) oops(`${w}: ровно один пропуск`);
        if (step.answers.length !== 1) oops(`${w}: в пропуске должен быть один защитимый ответ`);
      }
      if (step.goal === 'transform') {
        for (const a of step.answers) {
          const n = words(a).length;
          if (!words(a).includes(step.key) || n < 2 || n > 6) oops(`${w}: в «${a}» нужно слово ${step.key} и 2–6 слов`);
        }
      }
      for (const a of step.answers) if (!checkAnswer(step, a).ok) oops(`${w}: ответ «${a}» не проходит свою проверку`);
      for (const p of step.accept ?? []) {
        for (const v of expandPattern(p)) {
          variantsChecked++;
          if (!checkAnswer(step, v).ok) { oops(`${w}: accept «${v}» не проходит`); break; }
        }
      }
      for (const [name, groups] of [['near', step.near], ['traps', step.traps]]) {
        for (const g of groups ?? []) {
          if (!ru(g.say)) oops(`${w}: ${name} без say по-русски`);
          for (const v of g.answers.flatMap((p) => expandPattern(p))) {
            variantsChecked++;
            const r = checkAnswer(step, v);
            const got = name === 'near' ? r.near?.say : r.trap?.say;
            if (r.ok || got !== g.say) { oops(`${w}: ${name} «${v}» — ${r.ok ? 'засчитан верным' : 'не узнан'}`); break; }
          }
        }
      }
    }
  }
  check(bad === 0, `задания: ${BANK.reduce((n, b) => n + Object.keys(b.items).length, 0)}, шаблонов проверено вариантов ${variantsChecked}`);

  // полный разворот accept и near: признаки неграмотной строки и предел на задание
  let lines = 0, dirty = 0;
  for (const { kind, items } of BANK) {
    for (const [key, step] of Object.entries(items)) {
      const list = expandStep(step);
      lines += list.length;
      if (list.length > LIMIT) { fail(`b:${kind}:${key}: развёрнутых ответов ${list.length}, предел ${LIMIT}`); dirty++; }
      const hit = list.map(([, v]) => [v, lint(v)]).find(([, names]) => names.length);
      if (hit) { fail(`b:${kind}:${key}: «${hit[0]}» — ${hit[1].join(', ')}`); dirty++; }
    }
  }
  check(dirty === 0, `полный разворот: ${lines} строк, ни одной подозрительной`);
  // каждое правило обязано ловить свой пример из слепой проверки
  const samples = [
    ['a + гласный звук', 'yesterday the bank sent me a email'],
    ['an + согласный', 'an letter from my bank arrived yesterday'],
    ['повтор слова', 'it was a dull dull meeting'],
    ['повтор обстоятельства', 'the bank has not yet confirmed the payment yet'],
    ['повтор обстоятельства', 'next week have a new HR manager starting next week'],
    ['согласование', 'we normally needs around three weeks to receive your visa'],
    ['a + множественное', 'we have only invited two candidates for an interviews'],
    ['a + множественное', 'the job posting offers a flexible working hours'],
    ['a + множественное', 'he drives a ten-years-old car'],
    ['will + going to', 'we will probably not going to hire anybody until spring'],
  ];
  check(samples.every(([name, v]) => lint(v).includes(name)), 'каждое правило разворота срабатывает на своём примере');

  // ответы слепой проверки
  const run1 = (list, ok, name) => {
    const wrong = list.filter(([id, a]) => !ok(checkAnswer(getPractice(id).step, a)));
    for (const [id, a] of wrong) fail(`${id}: ${name}: «${a}»`);
    check(wrong.length === 0, `${name}: ${list.length}`);
  };
  run1(WRONG, (r) => !r.ok, 'неверные ответы не засчитываются');
  run1(RIGHT, (r) => r.ok && !r.near, 'верные ответы засчитываются');
  run1(NEAR, (r) => !r.ok && !!r.near, 'ответы с оговоркой принимаются мягко');

  const all = BANK.flatMap((b) => practiceIds(b.kind));
  check(all.every((id) => isStepId(id) && isExerciseId(id) && S.isLive(id) && getPractice(id).step.kinds[0] === getPractice(id).kind), 'каждое задание — живая карточка-упражнение своего вида');
  check(BANK.every((b) => practiceIds(b.kind).every((id) => poolOf(b.kind).includes(id))), 'poolOf вида включает банк');
  check(all.every((id) => { const d = describe(id); return d && d.module === 'order' && d.lessonId && d.text; }), 'у каждого задания есть описание и урок по теме');
  const ex = S.sourceOf(all[0]).exercise(all[0], { box: 2, lv: 2 });
  check(ex.type === 'step' && ex.step === getPractice(all[0]).step, 'повторение возвращает то же задание');
  check(TYPED.every((g) => g !== 'order') && S.sourceOf('b:statement:нет') && !S.isLive('b:statement:нет'), 'убранное из банка задание не считается живым');
}
