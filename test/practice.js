// Банк предложений (js/practice.js): ключи, состав по видам, форма шагов, ответы проходят свою проверку,
// типичные ошибки не проходят, повторов с уроками нет, у каждого задания есть пояснение.
import { BANK, getPractice, practiceIds } from '../js/practice.js';
import { LESSONS } from '../js/lessons.js';
import VARIANTS from '../js/data/checkpoint.js';
import { TYPED, correctText, checkOrder, tokensOf, assemble } from '../js/check.js';
import { checkAnswer, words, normalize } from '../js/answer-check.js';
import { KINDS, poolOf, kindById } from '../js/mistakes.js';
import { describe } from '../js/quick.js';
import * as S from '../js/srs.js';
import { isStepId, isExerciseId } from '../js/card-id.js';
import { expandPattern } from './input-data.js';
import { formsOf } from '../js/word-forms.js';
import { lint, expandStep, LIMIT } from './practice-expand.mjs';
import { WRONG, RIGHT, NEAR } from './practice-cases.js';

const ru = (s) => /[а-яё]/i.test(s ?? '');
const VOCAB = ['word-form', 'collocation', 'idioms']; // виды без урока: у них свои проверки ниже
const ms = (list) => [...list].sort().join('\u0000');

export default function run({ check, fail }) {
  console.log('\nБанк предложений (test/practice.js)');
  let bad = 0;
  const oops = (m) => { fail(m); bad++; };

  const structure = KINDS.filter((k) => k.group === 'structure');
  check(BANK.map((b) => b.kind).join() === [...structure.map((k) => k.id), ...VOCAB].join() && BANK.every((b) => b.title === kindById(b.kind).title), 'виды банка — строение предложения, форма слова, сочетания и идиомы, названия те же');
  const lessonTexts = new Set(LESSONS.flatMap((l) => l.steps.filter((s) => s.goal !== 'read').flatMap((s) => [correctText(s), s.text, s.ru])).filter(Boolean).map(normalize));
  const seen = new Set();
  let variantsChecked = 0;

  for (const { kind, items } of BANK) {
    const list = Object.entries(items);
    if (list.length < 24) oops(`${kind}: заданий ${list.length}, нужно не меньше 24 (повтор ключа теряет задание)`);
    const typed = list.filter(([, s]) => s.goal === 'translate' || s.goal === 'transform').length;
    if (!VOCAB.includes(kind) && typed / list.length < 14 / 24) oops(`${kind}: с набором ответа ${typed} из ${list.length}, нужно не меньше 14 из 24`);
    for (const [key, step] of list) {
      const w = `b:${kind}:${key}`;
      if (!/^[a-z][a-z-]*$/.test(key)) oops(`${w}: ключ — слова латиницей через дефис, без номеров`);
      if (!(kind === 'word-form' ? ['wordform'] : ['order', 'cloze', 'translate', 'transform']).includes(step.goal)) { oops(`${w}: тип ${step.goal}`); continue; }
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
      if (step.goal === 'wordform') {
        if ((step.text.match(/___/g) ?? []).length !== 1) oops(`${w}: ровно один пропуск`);
        if (!/^[A-Z]+$/.test(step.base)) oops(`${w}: данное слово — заглавными`);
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
    'yesterday the bank sent me a email',
    'an letter from my bank arrived yesterday',
    'it was a dull dull meeting',
    'the bank has not yet confirmed the payment yet',
    'next week have a new HR manager starting next week',
    'we normally needs around three weeks to receive your visa',
    'we have only invited two candidates for an interviews',
    'the job posting offers a flexible working hours',
    'he drives a ten-years-old car',
    'we will probably not going to hire anybody until spring',
  ];
  for (const v of samples) if (!lint(v).length) fail(`проверка разворота пропускает «${v}»`);
  check(samples.every((v) => lint(v).length), 'каждый пример слепой проверки ловится');

  // ответы слепой проверки
  const run1 = (list, ok, name) => {
    const wrong = list.filter(([id, a]) => !ok(checkAnswer(getPractice(id).step, a)));
    for (const [id, a] of wrong) fail(`${id}: ${name}: «${a}»`);
    check(wrong.length === 0, `${name}: ${list.length}`);
  };
  run1(WRONG, (r) => !r.ok, 'неверные ответы не засчитываются');
  run1(RIGHT, (r) => r.ok && !r.near, 'верные ответы засчитываются');
  run1(NEAR, (r) => (r.ok && !!r.also) || (!r.ok && !!r.near), 'ответы с оговоркой: засчитаны с заметкой или просят ещё раз');

  wordForms({ check, fail });
  phraseBanks({ check, fail });
  shownAnswer({ check, fail });

  const all = BANK.flatMap((b) => practiceIds(b.kind));
  check(all.every((id) => isStepId(id) && isExerciseId(id) && S.isLive(id) && getPractice(id).step.kinds[0] === getPractice(id).kind), 'каждое задание — живая карточка-упражнение своего вида');
  check(BANK.every((b) => practiceIds(b.kind).every((id) => poolOf(b.kind).includes(id))), 'poolOf вида включает банк');
  check(all.every((id) => { const d = describe(id); return d && d.text && (VOCAB.includes(id.split(':')[1]) ? d.module === 'vocab' : d.module === 'order' && d.lessonId); }), 'у каждого задания есть описание и урок по теме');
  const ex = S.sourceOf(all[0]).exercise(all[0], { box: 2, lv: 2 });
  check(ex.type === 'step' && ex.step === getPractice(all[0]).step, 'повторение возвращает то же задание');
  check(TYPED.every((g) => g !== 'order') && S.sourceOf('b:statement:нет') && !S.isLive('b:statement:нет'), 'убранное из банка задание не считается живым');
}

// ---------- форма слова ----------
const STOP = new Set('a an the to of in on at for and or is are was were be been you your we our they their he she his her it its i my me with from that this if have has will can'.split(' '));
const content = (s) => new Set(words(s.replace('___', ' ')).filter((x) => !STOP.has(x)));
function wordForms({ check, fail }) {
  const items = Object.entries(BANK.find((b) => b.kind === 'word-form').items);
  check(items.length === 80 && poolOf('word-form').filter((id) => id.startsWith('b:')).length === 80, 'форма слова: 80 предложений, все в poolOf');
  const control = Object.values(VARIANTS).flatMap((v) => v.wordform);
  let bad = 0;
  const oops = (m) => { fail(m); bad++; };
  for (const [key, step] of items) {
    const w = `b:word-form:${key}`, note = step.note.toLowerCase();
    if (!note.includes(step.base.toLowerCase()) || !note.includes(step.answers[0])) oops(`${w}: в пояснении нет основы или ответа`);
    if (step.text.startsWith('___')) oops(`${w}: предложение начинается с пропуска`);
    if (!step.traps?.length || step.traps.length > 2) oops(`${w}: ловушек ${step.traps?.length ?? 0}, нужна одна или две`);
    for (const c of control) {
      if (c.base === step.base) oops(`${w}: основное слово ${step.base} уже есть в контрольной`);
      const a = content(step.text), b = content(c.text), same = [...a].filter((x) => b.has(x)).length;
      if (same / new Set([...a, ...b]).size > 0.4) oops(`${w}: похоже на предложение контрольной «${c.text}»`);
    }
    for (const a of step.answers) if (/iz(e|es|ed)$/.test(a) && !checkAnswer(step, a.replace(/iz(e|es|ed)$/, 'is$1')).ok) oops(`${w}: британское написание ${a} не принимается`);
  }
  check(bad === 0, 'форма слова: пояснения о своём слове, ловушки, британское написание, контрольная не повторяется');
}

// ---------- сочетания слов и идиомы ----------
/** Английская фраза, с которой начинается пояснение: «Take out a loan — …». */
const headOf = (note) => note.match(/^[^а-яё—:«»]+/i)?.[0].trim() ?? '';
const HEAD_STOP = new Set([...STOP, 'somebody', 'something', 'your', 'doing', 'good', 'somebody’s', "somebody's"]);
const stem = (w) => w.slice(0, 4);
/** Слова фразы идут в предложении по порядку, между соседними не больше двух чужих: take … off в «take a few days off» — другая фраза. */
const hasPhrase = (list, phrase) => list.some((w, i) => w === phrase[0] && phrase.slice(1).reduce((at, x) => {
  const k = at < 0 ? -1 : list.indexOf(x, at + 1);
  return k > 0 && k - at <= 3 ? k : -1;
}, i) >= 0);
function phraseBanks({ check, fail }) {
  const control = Object.values(VARIANTS).flatMap((v) => [...v.transform, ...v.cloze, ...v.wordform]);
  const full = control.map((c) => [c.text, ...c.answers.map((a) => (c.goal === 'transform' ? `${c.before} ${a} ${c.after}` : c.text.replace('___', a)))].map((t) => words(t)));
  for (const kind of ['collocation', 'idioms']) {
    let bad = 0;
    const oops = (m) => { fail(m); bad++; };
    const items = Object.entries(BANK.find((b) => b.kind === kind).items);
    const by = (g) => items.filter(([, s]) => s.goal === g).length;
    if (items.length !== 60 || ['cloze', 'transform', 'translate'].some((g) => by(g) !== 20)) oops(`${kind}: заданий ${items.length}, нужно по 20 каждого типа`);
    for (const [key, step] of items) {
      const w = `b:${kind}:${key}`, head = headOf(step.note), text = step.text ?? '';
      const right = words(correctText(step)).map(stem);
      const main = words(head).filter((x) => !HEAD_STOP.has(x));
      // пояснение начинается с фразы, которую спросили: её слова есть в верном предложении (формы неправильных глаголов — в пояснении)
      if (!main.length || !main.some((x) => right.includes(stem(x)))) oops(`${w}: пояснение начинается не с фразы задания: «${head}»`);
      if (step.goal === 'cloze' && !words(step.note).includes(step.answers[0])) oops(`${w}: в пояснении нет ответа ${step.answers[0]}`);
      if (step.goal === 'cloze' && text.startsWith('___')) oops(`${w}: предложение начинается с пропуска`);
      if (step.goal === 'cloze' && 1 + (step.accept?.length ?? 0) > 3) oops(`${w}: верных слов больше трёх, нужна другая фраза`);
      if (!step.traps?.length) oops(`${w}: нет ловушки`);
      if (step.traps?.some((t) => !t.exact)) oops(`${w}: ловушки только дословные`);
      const a = content(correctText(step));
      control.forEach((c, i) => {
        if (full[i].some((f) => main.length > 1 && hasPhrase(f, main))) oops(`${w}: фраза «${head}» есть в контрольной: ${c.text}`);
        const b = new Set(full[i].flat().filter((x) => !STOP.has(x))), same = [...a].filter((x) => b.has(x)).length;
        if (same / new Set([...a, ...b]).size > 0.4) oops(`${w}: похоже на предложение контрольной «${c.text}»`);
      });
    }
    check(bad === 0 && poolOf(kind).filter((id) => id.startsWith('b:')).length === 60, `${kindById(kind).title}: 60 предложений, пояснение о своей фразе, ловушки, контрольная не повторяется`);
  }
}

// ---------- все 200 лексических заданий: пояснение — про показанный ответ ----------
function shownAnswer({ check, fail }) {
  let n = 0, bad = 0;
  const oops = (m) => { fail(m); bad++; };
  const same = (a, b) => a === b || formsOf(a).has?.(b) || [...formsOf(a)].includes(b) || [...formsOf(b)].includes(a);
  for (const { kind, items } of BANK.filter((b) => VOCAB.includes(b.kind))) for (const [key, step] of Object.entries(items)) {
    n++;
    const w = `b:${kind}:${key}`, note = words(step.note), sample = words(correctText(step));
    if (step.goal === 'cloze' || step.goal === 'wordform') {
      if (step.answers.length !== 1 || !note.includes(step.answers[0])) oops(`${w}: пояснение не называет показанный ответ ${step.answers[0]}`);
      // остальные верные слова названы в пояснении («ещё говорят») или в своей заметке; написание -ise — то же слово
      for (const a of (step.accept ?? []).flatMap((p) => expandPattern(p))) {
        if (!note.includes(a) && a.replace(/is(e|es|ed)$/, 'iz$1') !== step.answers[0]) oops(`${w}: «${a}» принимается, но в пояснении не названо`);
      }
    } else {
      const lost = words(headOf(step.note)).filter((x) => !HEAD_STOP.has(x) && x !== 'not' && !sample.some((y) => same(x, y)));
      if (lost.length) oops(`${w}: в показанном ответе «${correctText(step)}» нет «${lost.join(', ')}» из пояснения`);
    }
    // ловушка не должна совпадать ни с одним засчитываемым ответом
    const good = [...step.answers, ...(step.accept ?? []), ...(step.also ?? []).flatMap((a) => a.answers)];
    for (const t of step.traps ?? []) for (const v of t.answers.flatMap((p) => expandPattern(p))) if (checkAnswer({ ...step, traps: [], answers: good, accept: [], also: [], near: [] }, v).ok) oops(`${w}: ловушка «${v}» засчитывается верной`);
  }
  check(n === 200 && bad === 0, `сочетания, идиомы, форма слова (${n}): пояснение о показанном ответе, другие верные слова названы, ловушки неверны`);
}
