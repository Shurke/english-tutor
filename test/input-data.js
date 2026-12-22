// Данные шагов с вводом (transform, cloze, wordform, translate): состав по модулям, форма и однозначность ответов,
// подбор в «Быстрое занятие» и перевод карточек фраз и идиом набором.
import { LESSONS } from '../js/lessons.js';
import { TYPED, isExercise } from '../js/check.js';
import * as A from '../js/answer-check.js';
import * as Q from '../js/quick.js';
import * as S from '../js/srs.js';
import { xid, getStep } from '../js/lesson-cards.js';
import PHRASES from '../js/data/phrases.js';
import IDIOMS from '../js/data/idioms.js';
import * as G from '../js/phrases.js';
import * as I from '../js/idioms.js';
import { SCENARIOS, typedExercise, getItem, vid } from '../js/everyday.js';
import CHECKPOINT from '../js/data/checkpoint.js';
import { BANK } from '../js/practice.js';

/** Раскрыть шаблон «[a|b c|]» (trust-format.md) во все строки; бросает ошибку на непарных скобках и «|» вне скобок. */
export function expandPattern(p, limit = 20000) {
  let i = 0;
  const seq = (depth) => {
    const alts = [];
    let cur = [''];
    while (i < p.length) {
      const c = p[i];
      if (c === '[') {
        i++;
        const inner = seq(depth + 1);
        cur = cur.flatMap((x) => inner.map((y) => x + y));
        if (cur.length > limit) throw new Error('слишком много вариантов');
        continue;
      }
      if (c === ']') { if (!depth) throw new Error('лишняя ]'); i++; return [...alts, ...cur]; }
      if (c === '|') { if (!depth) throw new Error('| вне скобок'); alts.push(...cur); cur = ['']; i++; continue; }
      cur = cur.map((x) => x + c);
      i++;
    }
    if (depth) throw new Error('нет ]');
    return [...alts, ...cur];
  };
  return [...new Set(seq(0).map((s) => s.replace(/\s+/g, ' ').replace(/ ([,.?!:;])/g, '$1').trim()))];
}

const ru = (s) => /[а-яё]/i.test(s ?? '');
const lat = (s) => /[a-z]/i.test(s ?? '');
// слова, у которых ответ не начинается с тех же трёх букв, что base (явные исключения)
const ROOT_EXCEPTIONS = new Set([]);

export default function run({ check, fail }) {
  console.log('\nШаги с вводом: данные (test/input-data.js)');
  let bad = 0;
  const oops = (m) => { fail(m); bad++; };

  const byModule = (m) => LESSONS.filter((l) => l.module === m);
  const typedOf = (l) => l.steps.filter((s) => TYPED.includes(s.goal));
  const expected = { grammar: [12, 4], order: [8, 3], letters: [12, 2], general: [12, 2] };
  for (const [m, [lessons, per]] of Object.entries(expected)) {
    const L = byModule(m);
    check(L.length === lessons, `${m}: ${lessons} уроков`);
    for (const l of L) {
      const t = typedOf(l);
      if (t.length !== per) oops(`${l.id}: шагов с вводом ${t.length}, нужно ${per}`);
      // они стоят в конце урока: старые номера шагов не сдвинуты
      const firstAt = l.steps.findIndex((s) => TYPED.includes(s.goal));
      if (l.steps.slice(firstAt).some((s) => !TYPED.includes(s.goal))) oops(`${l.id}: шаги с вводом должны идти подряд в конце`);
      if (m === 'grammar' && !t.some((s) => s.goal === 'transform')) oops(`${l.id}: нужен хотя бы один transform`);
      if (m === 'order' && !t.some((s) => s.goal === 'transform') || m === 'order' && !t.some((s) => s.goal === 'cloze')) oops(`${l.id}: нужны transform и cloze`);
      if ((m === 'letters' || m === 'general') && t.some((s) => s.goal !== 'translate')) oops(`${l.id}: только translate`);
      if (m === 'grammar' && t.some((s) => s.goal === 'translate')) oops(`${l.id}: translate в грамматике не нужен`);
    }
  }
  check(bad === 0, 'состав: по модулям и в конце уроков');

  const seen = new Set();
  let n = 0;
  for (const l of LESSONS) {
    l.steps.forEach((s, k) => {
      if (!TYPED.includes(s.goal)) return;
      n++;
      const w = `${l.id}, шаг ${k + 1} (${s.goal})`;
      if (!isExercise(s)) oops(`${w}: не упражнение`);
      if (!ru(s.note)) oops(`${w}: нужна note по-русски`);
      if (!Array.isArray(s.answers) || !s.answers.length) return oops(`${w}: нет answers`);
      if (new Set(s.answers.map(A.normalize)).size !== s.answers.length) oops(`${w}: повторы в answers`);
      if (s.answers.some((a) => ru(a) || !lat(a) || /^\s|\s$|\s{2}/.test(a))) oops(`${w}: ответы только на английском, без лишних пробелов`);
      s.answers.forEach((a) => { if (!A.checkAnswer(s, a).ok) oops(`${w}: ответ «${a}» не проходит собственную проверку`); });
      const id = s.text ?? s.ru;
      if (seen.has(id)) oops(`${w}: повтор задания`); seen.add(id);
      const words = (a) => A.words(a).length;
      if (s.goal === 'transform') {
        if (!lat(s.text) || ru(s.text)) oops(`${w}: text на английском`);
        if (!/^[a-z]+$/.test(s.key ?? '')) return oops(`${w}: key — одно слово строчными`);
        if (typeof s.before !== 'string' || typeof s.after !== 'string') oops(`${w}: нужны before и after (можно пустые)`);
        for (const a of s.answers) {
          if (!A.words(a).includes(s.key)) oops(`${w}: ключевое слово ${s.key} должно входить в ответ «${a}» без изменений`);
          const k = words(a);
          if (k < 2 || k > 6) oops(`${w}: в «${a}» слов ${k}, нужно 2–6`);
        }
        if (A.normalize(s.text).includes(s.answers.map(A.normalize)[0]) && words(s.answers[0]) > 3) oops(`${w}: ответ дословно в исходном предложении`);
      } else if (s.goal === 'cloze') {
        if ((s.text.match(/___/g) ?? []).length !== 1) oops(`${w}: ровно один пропуск ___`);
        if (!s.answers.every((a) => /^[A-Za-z’']+$/.test(a))) oops(`${w}: ответы cloze — одно слово`);
      } else if (s.goal === 'wordform') {
        if ((s.text.match(/___/g) ?? []).length !== 1) oops(`${w}: ровно один пропуск ___`);
        if (!/^[A-Z]+$/.test(s.base ?? '')) return oops(`${w}: base заглавными`);
        for (const a of s.answers) {
          if (a.toLowerCase() === s.base.toLowerCase()) oops(`${w}: ответ «${a}» равен base`);
          if (a.toLowerCase().slice(0, 3) !== s.base.toLowerCase().slice(0, 3) && !ROOT_EXCEPTIONS.has(`${s.base}:${a}`)) oops(`${w}: «${a}» не однокоренное с ${s.base}`);
          if (!/^[a-z]+$/.test(a)) oops(`${w}: ответ wordform — одно слово`);
        }
      } else {
        if (!ru(s.ru) || ru(s.answers.join(' '))) oops(`${w}: ru по-русски, ответы по-английски`);
        if (s.answers.length < 2 || s.answers.length > 4) oops(`${w}: допустимых ответов ${s.answers.length}, нужно 2–4`);
        for (const a of s.answers) if (words(a) < 2) oops(`${w}: слишком короткий ответ «${a}»`);
      }
    });
  }
  check(bad === 0, `шаги с вводом: ${n} заданий, форма и ответы`);

  checkExtra({ check, oops });
  checkClear({ check, oops });

  // accept фраз и идиом доходит до карточки с набором
  for (const id of ['i:btw', 'p:day-off']) {
    let step;
    const r = Q.rngFrom(3);
    for (let k = 0; k < 200 && !step; k++) step = S.sourceOf(id).exercise(id, { box: 5, rng: r }).step;
    if (step?.goal === 'cloze') { // в пропуске принимаемый перевод — не ошибка, а вторая попытка
      check(step.near?.length > 0, `${id}: в пропуске есть вторая попытка`);
      continue;
    }
    check(step?.goal === 'translate' && step.accept?.length > 0, `${id}: в шаге набора есть accept`);
    for (const x of step?.accept?.flatMap((p) => expandPattern(p)) ?? []) if (!A.checkAnswer(step, x).ok) oops(`${id}: «${x}» из accept не засчитан`);
  }
  const eid = vid(SCENARIOS[0].id, SCENARIOS[0].vocab[0].id);
  const item = getItem(eid);
  item.accept = ['zzz probe'];
  check(A.checkAnswer(typedExercise(eid).step, 'zzz probe').ok, '«Повседневный»: accept слова доходит до карточки с набором');
  delete item.accept;

  // ---------- «Быстрое занятие» ----------
  console.log('быстрое занятие и карточки');
  const t = 20000;
  const done = new Set(LESSONS.map((l) => l.id));
  const typedIds = LESSONS.flatMap((l) => l.steps.map((s, k) => (TYPED.includes(s.goal) ? xid(l.id, k) : null)).filter(Boolean));
  check(typedIds.every((id) => getStep(id)) && typedIds.every((id) => Q.describe(id).type === getStep(id).step.goal), 'каждое новое задание — карточка x: с типом шага');
  const state = S.fresh();
  state.cards[xid('gr-perfect', 3)] = { box: 1, due: t, seen: 1, lapses: 1, last: t - 1 };
  const kinds = new Set();
  let adj = 0, total = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const ses = Q.buildSession({ state, today: t, done, count: 20, seed });
    ses.forEach((it, i) => {
      if (TYPED.includes(it.type)) kinds.add(it.type);
      if (i && ses[i - 1].type === it.type && !Q.confusable(ses[i - 1], it)) adj++;
      total++;
    });
  }
  check(TYPED.every((k) => kinds.has(k)), `в подборе встречаются все новые типы: ${[...kinds].join(', ')}`);
  check(adj === 0, `подряд не идут два задания одного типа (нарушений ${adj} из ${total})`);
  const sample = [{ id: 'a', type: 'cloze', module: 'grammar' }, { id: 'b', type: 'cloze', module: 'order' }, { id: 'c', type: 'transform', module: 'grammar' }, { id: 'd', type: 'translate', module: 'letters' }];
  const arr = Q.arrange(sample, () => 0.3);
  check(arr.every((x, i) => !i || arr[i - 1].type !== x.type), 'arrange: два cloze подряд не стоят');
  // ошибка в уроке с новым типом возвращается тем же заданием
  const id = typedIds[0];
  const ex = S.sourceOf(id).exercise(id, { box: 1 });
  check(ex.type === 'step' && ex.step === getStep(id).step, 'повторение возвращает то же задание');

  // ---------- фразы и идиомы ----------
  let phBad = 0;
  for (const [prefix, list, id] of [['p', PHRASES, (x) => G.phid(x.id)], ['i', IDIOMS, (x) => I.iid(x.id)]]) {
    for (const it of list) {
      const answers = A.expandPhrase(it.en);
      const st = { goal: 'translate', ru: it.ru, answers };
      if (!answers.length || !A.checkAnswer(st, it.en).ok || !answers.every((a) => A.checkAnswer(st, a).ok)) { phBad++; oops(`${prefix}:${it.id}: «${it.en}» не принимается как ответ`); }
      if (/[()/]/.test(answers.join(''))) { phBad++; oops(`${prefix}:${it.id}: в ответах остались скобки или /`); }
    }
  }
  check(phBad === 0, `все ${PHRASES.length} фраз и ${IDIOMS.length} идиом принимаются как ответ (скобки, /, sb/sth раскрыты)`);
  const ids = [...PHRASES.map((x) => G.phid(x.id)), ...IDIOMS.map((x) => I.iid(x.id))];
  const rng = Q.rngFrom(7);
  const typed = ids.filter((id) => S.sourceOf(id).exercise(id, { box: 5, rng }).step);
  const loose = ids.filter((id) => { const e = S.sourceOf(id).exercise(id, { box: 5, rng }); return e.type !== 'step' && e.type !== 'type' && e.kind !== 'style'; });
  check(!loose.length, `с коробки 3 всё набирают, кроме стиля: ${loose.slice(0, 3)}`);
  check(typed.length > 0 && typed.some((x) => x.startsWith('p:')) && typed.some((x) => x.startsWith('i:')), `с коробки 3 есть набор и для фраз, и для идиом (${typed.length})`);
  const low = [...PHRASES.map((x) => G.phid(x.id))].filter((id) => S.sourceOf(id).exercise(id, { box: 2, rng }).step);
  check(low.length === 0, 'в коробках 1–2 перевода набором нет');
  const mixed = S.sourceOf('i:touch-base').exercise('i:touch-base', { box: 5, rng: () => 0.9 });
  check(mixed.type !== 'step' || mixed.step.goal !== 'translate', 'чередование: при другом rng остаётся прежнее упражнение');
}

// ---------- accept, near, traps ----------
function checkExtra({ check, oops }) {
  const all = [];
  for (const l of LESSONS) l.steps.forEach((s, k) => all.push([`${l.id}:${k}`, s]));
  for (const sc of SCENARIOS) sc.steps.forEach((s, k) => all.push([`e:${sc.id}:s${k}`, s]));
  for (const [id, v] of Object.entries(CHECKPOINT)) for (const goal of ['transform', 'cloze', 'wordform']) v[goal].forEach((s, k) => all.push([`контрольная ${id}:${goal}:${k}`, s]));
  for (const [prefix, list] of [['p', PHRASES], ['i', IDIOMS]]) {
    for (const it of list) if (it.accept) all.push([`${prefix}:${it.id}`, { goal: 'translate', ru: it.ru, answers: A.expandPhrase(it.en), accept: it.accept }]);
  }

  let bad = 0, n = 0;
  const fail = (m) => { oops(m); bad++; };
  const keys = (s) => A.variants(s).map((w) => w.join(' '));
  for (const [w, s] of all) {
    if (!s.accept && !s.also && !s.near && !s.traps) continue;
    n++;
    const open = (p) => {
      try {
        const out = expandPattern(p);
        for (const x of out) {
          if (!x || /[а-яё\[\]|]/i.test(x)) fail(`${w}: шаблон «${p}» даёт «${x}»`);
        }
        return out;
      } catch (e) { fail(`${w}: шаблон «${p}»: ${e.message}`); return []; }
    };
    const good = new Set(s.answers.flatMap(keys));
    for (const p of s.accept ?? []) {
      for (const x of open(p)) {
        if ((s.goal === 'cloze' || s.goal === 'wordform') && x.includes(' ')) fail(`${w}: accept «${x}» — не одно слово`);
        if (s.goal === 'transform' && !A.words(x).includes(s.key)) fail(`${w}: в accept «${x}» нет ключевого слова ${s.key}`);
        keys(x).forEach((k) => good.add(k));
      }
    }
    const taken = new Map();
    // also засчитывается с заметкой «Верно. …»; не пересекается с ошибками и «ещё раз»
    for (const g of s.also ?? []) {
      if (!g.say?.startsWith('Верно.')) fail(`${w}: заметка also начинается не с «Верно.»: ${g.say}`);
      for (const p of g.answers) for (const x of open(p)) if (!A.checkAnswer(s, x).also) fail(`${w}: also «${x}» не засчитывается с заметкой`);
    }
    // в transform «ещё раз» — это ответ без данного слова; с ним — только когда смысл другой или часть потеряна
    const lost = /обойдитесь без|без who|Не называйте|потерял|потеряно|пропало|изменил|почти нет|что отменить|куда обращаться|не видно|«можем»|Нужно|нужно/;
    if (s.goal === 'transform') {
      for (const g of s.near ?? []) {
        for (const p of g.answers) for (const x of open(p)) if (A.words(x).includes(s.key.toLowerCase()) && !lost.test(g.say) && !w.startsWith('контрольная')) fail(`${w}: near «${x}» со словом ${s.key} без объяснения, что не так`);
      }
    }
    for (const kind of ['also', 'near', 'traps']) {
      for (const g of s[kind] ?? []) {
        if (!ru(g.say)) fail(`${w}: ${kind} без пояснения по-русски`);
        if (!g.answers?.length) fail(`${w}: ${kind} без answers`);
        for (const p of g.answers ?? []) {
          for (const x of open(p)) {
            for (const k of keys(x)) {
              if (good.has(k)) fail(`${w}: ${kind} «${x}» уже есть среди верных`);
              if (taken.has(k) && taken.get(k) !== g) fail(`${w}: «${x}» сразу в двух группах also/near/traps`);
              taken.set(k, g);
            }
          }
        }
      }
    }
  }
  check(bad === 0, `accept, also, near и traps: ${n} заданий, шаблоны разбираются и не пересекаются`);
}

// ---------- понятно ли, что вписать (уроки, практика, контрольная) ----------
// Несколько разных слов в пропуске без перевода — только там, где любое из них значит здесь одно и то же.
const SAME = [
  ['Neither the manager nor the engineers', 'were / are — одна форма в двух временах, обе приняты по решению пользователя'],
  ['There ___ several attachments', 'are / were: обе формы верны, тренируется согласование'],
  ['He asked me ___ I could join', 'if / whether — синонимы'],
  ['It was the manager ___ approved', 'who / that — синонимы'],
  ['___ you finished the report yet', 'Have / Haven’t — тот же глагол'],
  ['If I ___ you, I would ask', 'were / was — одна форма в двух регистрах'],
  ['the backup ___ have finished', 'can’t / couldn’t / cannot — один вывод'],
  ['It would ___ that the delay', 'appear / seem — синонимы'],
  ['but to some ___ it still depends', 'extent / degree — синонимы'],
  ['Our sales are strong in Europe', 'whereas / while — синонимы'],
  ['It was a useful, ___ expensive', 'albeit / though / although — синонимы'],
  ['It was not ___ the client called', 'until / till — синонимы'],
  ['For ___, the Berlin team', 'example / instance — синонимы'],
  ['To ___ up, the project', 'sum / wrap — синонимы'],
  ['“I’m exhausted after that flight.”', 'too / as well — синонимы'],
  ['Who ___ been using my mug', 'has / ’s — одно слово'],
  ['We are not in a position to comment', 'on / about — синонимы'],
  ['We apologize for any inconvenience', 'caused / created — синонимы'],
  ['The negotiations broke ___', 'down / off — одно значение'],
  ['I would appreciate it if you ___', 'could / would — одна просьба'],
  ['This is the client ___', 'whom / that / who — то же местоимение'],
];
const PRONOUN = /(^|[^\p{L}’])(a|an|the|i|to|of)(?=$|[^\p{L}’])/giu;

function checkClear({ check, oops }) {
  const all = [];
  for (const l of LESSONS) l.steps.forEach((s, k) => all.push([`${l.id}:${k}`, s]));
  for (const t of BANK) for (const [k, s] of Object.entries(t.items)) all.push([`практика ${t.kind}:${k}`, s]);
  for (const [id, v] of Object.entries(CHECKPOINT)) for (const goal of ['transform', 'cloze', 'wordform']) v[goal].forEach((s, k) => all.push([`контрольная ${id}:${goal}:${k}`, s]));
  let bad = 0, n = 0;
  const fail = (m) => { oops(m); bad++; };
  const latin = (t) => (String(t).replace(PRONOUN, ' ').match(/[A-Za-z’']+/g) ?? []).map((w) => w.toLowerCase());
  const used = new Set();
  for (const [w, s] of all) {
    if (s.goal !== 'transform' && s.goal !== 'cloze') continue;
    n++;
    const key = s.key?.toLowerCase();
    if (key && new RegExp(`(^|[^\\p{L}’'])${key}($|[^\\p{L}’'])`, 'iu').test(s.text) && !s.ask) fail(`${w}: слово ${s.key} уже есть в предложении — нужен ask`);
    // служебные if, who, with, as… в подсказке — это то, чего просят не делать, или уже напечатанное
    const answers = new Set(s.answers.flatMap(latin));
    const printed = new Set(latin(`${s.text} ${s.before ?? ''} ${s.after ?? ''}`));
    for (const field of ['ask', 'sentenceRu']) {
      for (const x of latin(s[field] ?? '')) if (x !== key && answers.has(x) && !printed.has(x)) fail(`${w}: ${field} называет слово ответа «${x}»`);
    }
    if (s.goal === 'cloze' && !s.sentenceRu && !s.hint) {
      const words = new Set([...s.answers, ...(s.accept ?? [])].map((a) => a.toLowerCase()));
      if (words.size < 2) continue;
      const same = SAME.find(([part]) => s.text.includes(part));
      if (same) used.add(same);
      else fail(`${w}: в пропуск подходят разные слова (${[...words].join(', ')}) — нужен sentenceRu, hint или строка в SAME`);
    }
  }
  for (const x of SAME) if (!used.has(x)) fail(`SAME: лишняя строка «${x[0]}»`);
  check(bad === 0, `понятно, что вписать: ${n} заданий transform и cloze`);
}
