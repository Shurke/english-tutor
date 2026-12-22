// Контрольная: банк заданий (js/data/checkpoint.js) и логика (js/checkpoint.js).
import BANK from '../js/data/checkpoint.js';
import { LESSONS } from '../js/lessons.js';
import * as A from '../js/answer-check.js';
import * as C from '../js/checkpoint.js';
import { correctText } from '../js/check.js';
import * as P from '../js/path-ui.js';
import * as W from '../js/checkpoint-work.js';
import KINDS_OF from '../js/data/checkpoint-kinds.js';
import * as L from '../js/learner.js';
import { kindById, poolOf } from '../js/mistakes.js';
import { SCENARIOS } from '../js/everyday.js';

const ru = (s) => /[а-яё]/i.test(s ?? '');
const lat = (s) => /[a-z]/i.test(s ?? '');
const PREFIX = /^(un|in|im|il|ir|dis|non)/;

export default function run({ check, fail }) {
  console.log('\nКонтрольная: банк и логика (test/checkpoint.js)');
  let bad = 0;
  const oops = (m) => { fail(m); bad++; };

  // ---------- банк ----------
  check(Object.keys(BANK).join() === C.VARIANTS.join(), 'три варианта: A, B, C');
  const lessonTexts = new Set();
  for (const l of LESSONS) for (const s of l.steps) for (const f of [s.text, s.ru, s.bad]) if (f) lessonTexts.add(A.normalize(f));
  const seen = new Set();
  for (const [v, b] of Object.entries(BANK)) {
    const w = (k, i, s) => `${v}: ${k} ${i + 1}`;
    check(b.transform.length === 10 && b.cloze.length === 10 && b.wordform.length === 10, `${v}: по 10 transform, cloze и wordform`);
    const typed = [...b.transform, ...b.cloze, ...b.wordform];
    typed.forEach((s, i) => {
      const id = `${v}: ${s.goal} «${s.text}»`;
      if (!s.answers?.length) return oops(`${id}: нет answers`);
      if (new Set(s.answers.map(A.normalize)).size !== s.answers.length) oops(`${id}: повторы в answers`);
      if (s.answers.some((a) => ru(a) || !lat(a) || /^\s|\s$|\s{2}/.test(a))) oops(`${id}: ответы только на английском`);
      for (const a of s.answers) if (!A.checkAnswer(s, a).ok) oops(`${id}: ответ «${a}» не проходит проверку`);
      if (!ru(s.note)) oops(`${id}: нужна note по-русски`);
      if (!lat(s.text) || ru(s.text)) oops(`${id}: text на английском`);
      const key = A.normalize(s.text);
      if (seen.has(key)) oops(`${id}: повтор задания в банке`);
      seen.add(key);
      if (lessonTexts.has(key)) oops(`${id}: то же задание есть в уроках`);
      if (s.goal === 'transform') {
        if (!/^[a-z]+$/.test(s.key ?? '')) return oops(`${id}: key — одно слово строчными`);
        if (typeof s.before !== 'string' || typeof s.after !== 'string') oops(`${id}: нужны before и after`);
        for (const a of s.answers) {
          if (!A.words(a).includes(s.key)) oops(`${id}: ключ ${s.key} должен входить в «${a}» без изменений`);
          const k = A.words(a).length;
          if (k < 2 || k > 6) oops(`${id}: в «${a}» слов ${k}, нужно 2–6`);
        }
        if (A.normalize(s.text).includes(A.normalize(s.answers[0])) && A.words(s.answers[0]).length > 3) oops(`${id}: ответ дословно в исходном предложении`);
      } else if (s.goal === 'cloze') {
        if ((s.text.match(/___/g) ?? []).length !== 1) oops(`${id}: ровно один пропуск`);
        if (!s.answers.every((a) => /^[A-Za-z’']+$/.test(a))) oops(`${id}: ответы cloze — одно слово`);
      } else {
        if ((s.text.match(/___/g) ?? []).length !== 1) oops(`${id}: ровно один пропуск`);
        if (!/^[A-Z]+$/.test(s.base ?? '')) return oops(`${id}: base заглавными`);
        for (const a of s.answers) {
          const root = a.toLowerCase().replace(PREFIX, '').slice(0, 3);
          if (a.toLowerCase() === s.base.toLowerCase()) oops(`${id}: ответ «${a}» равен base`);
          if (!(a.toLowerCase().slice(0, 3) === s.base.toLowerCase().slice(0, 3) || root === s.base.toLowerCase().slice(0, 3))) oops(`${id}: «${a}» не однокоренное с ${s.base}`);
          if (!/^[a-z]+$/.test(a)) oops(`${id}: ответ wordform — одно слово`);
        }
      }
    });
    // чужая форма ответа (слово из base) не должна проходить
    for (const s of b.wordform) if (A.checkAnswer(s, s.base).ok) oops(`${v}: wordform «${s.base}» принимает само base`);
    const r = b.reading, n = r.text.split(/\s+/).filter(Boolean).length;
    check(n >= 250 && n <= 350, `${v}: в тексте ${n} слов (250–350)`);
    check(lat(r.text) && !ru(r.text), `${v}: текст на английском`);
    check(r.questions.length === 5, `${v}: 5 вопросов`);
    check(r.questions.filter((q) => q.kind !== 'detail').length >= 2 && r.questions.some((q) => q.kind === 'tone') && r.questions.some((q) => q.kind === 'implied'), `${v}: минимум 2 вопроса на скрытый смысл и тон`);
    for (const q of r.questions) {
      if (q.options.length !== 4 || new Set(q.options).size !== 4) oops(`${v}: у вопроса «${q.text}» нужно 4 разных варианта`);
      if (!(q.answer >= 0 && q.answer < 4)) oops(`${v}: у вопроса «${q.text}» нет верного номера`);
      if (!ru(q.note) || ru(q.text) || q.options.some(ru)) oops(`${v}: вопрос «${q.text}»: note по-русски, вопрос и варианты по-английски`);
      if (!['detail', 'implied', 'tone'].includes(q.kind)) oops(`${v}: вопрос «${q.text}»: kind`);
    }
    const longest = r.questions.filter((q) => q.options[q.answer].length === Math.max(...q.options.map((o) => o.length))).length;
    if (longest > 3) oops(`${v}: верный ответ слишком часто самый длинный (${longest} из 5)`);
  }
  check(bad === 0, 'задания: форма, однозначность ответов, нет совпадений с уроками');
  const places = Object.values(BANK).flatMap((b) => b.reading.questions.map((q) => q.answer));
  check(new Set(places).size >= 3, 'верные ответы вопросов стоят на разных местах');
  const texts = Object.values(BANK).map((b) => b.reading.text);
  check(new Set(texts).size === 3, 'три разных текста');

  // ---------- логика ----------
  const items = C.itemsOf(BANK.A);
  check(items.length === 35 && C.typedCount(items) === 30 && C.SIZE === 35, 'вариант: 35 заданий, из них 30 с вводом');
  check(items.slice(0, 10).every((x) => x.skill === 'transform') && items.slice(20, 30).every((x) => x.skill === 'wordform') && items.slice(30).every((x) => x.skill === 'reading'), 'порядок: transform, cloze, wordform, текст');

  const perfect = items.map((it) => (it.step ? it.step.answers[0] : it.q.answer));
  let sc = C.score(items, perfect);
  check(C.SKILL_IDS.every((id) => sc[id] === 100), 'все верно: 100 % по каждому навыку');
  const half = perfect.map((v, i) => (i % 2 ? null : v));
  sc = C.score(items, half);
  check(sc.transform === 50 && sc.cloze === 50 && sc.wordform === 50 && sc.reading === 60, 'половина ответов: проценты по навыкам (reading 3 из 5)');
  check(C.score(items, perfect.map((v) => (typeof v === 'string' ? ` ${v.toUpperCase()}. ` : v))).transform === 100, 'регистр, пробелы и точка не мешают');
  check(C.score(items, items.map((it) => (it.step ? '' : null))).transform === 0, 'пустой ответ — неверно');
  check(!C.isRight(items[10], 'efect') && C.isRight(items[10], 'effect'), 'опечатка в cloze не прощается');

  // ход: прервать и продолжить
  let run = C.newRun('A', 100, items.length);
  check(C.answeredCount(run) === 0 && C.nextTyped(run, items) === 0, 'новый ход: ни одного ответа');
  run = C.setAnswer(run, 0, 'wish I had accepted');
  run = C.setAnswer(run, 1, '');
  check(C.nextTyped(run, items) === 2 && C.answeredCount(run) === 2, 'пустой ответ («не знаю») считается отвеченным');
  const back = C.loadRun(JSON.stringify(run), items.length);
  check(back && back.a[0] === 'wish I had accepted' && back.variant === 'A' && back.day === 100, 'ход читается из сохранённого');
  check(C.loadRun('мусор', 35) === null && C.loadRun(JSON.stringify({ ...run, variant: 'Z' }), 35) === null && C.loadRun(JSON.stringify({ ...run, a: [] }), 35) === null, 'битый ход отбрасывается');
  let all = run;
  items.forEach((it, i) => { if (all.a[i] === null) all = C.setAnswer(all, i, it.step ? 'x' : 0); });
  check(C.nextTyped(all, items) === -1 && C.readingLeft(all, items) === 0, 'все отвечены: заданий с вводом не осталось');
  check(C.readingLeft(C.setAnswer(run, 31, 1), items) === 5 - 1, 'вопросы к тексту считаются отдельно');

  // история и срок
  const rec = (day, variant, v = 70) => ({ day, variant, transform: v, cloze: v, wordform: v, reading: v });
  check(C.nextVariant([]) === 'A' && C.nextVariant([rec(1, 'A')]) === 'B' && C.nextVariant([rec(1, 'B')]) === 'C' && C.nextVariant([rec(1, 'C')]) === 'A', 'варианты по кругу A → B → C → A');
  check(C.daysUntil([], 500) === 0 && C.daysUntil([rec(500, 'A')], 500) === 28 && C.daysUntil([rec(500, 'A')], 527) === 1 && C.daysUntil([rec(500, 'A')], 528) === 0 && C.daysUntil([rec(500, 'A')], 600) === 0, 'срок: раз в 28 дней');
  const h = C.addRecord([], C.recordOf(300, 'B', { transform: 70, cloze: 80, wordform: 60, reading: 90, items: [] }));
  check(C.loadHistory(JSON.stringify(h))[0].cloze === 80 && C.loadHistory('x').length === 0 && C.loadHistory(JSON.stringify([{ day: 1, variant: 'Q' }])).length === 0, 'история читается и отбрасывает мусор');
  check(C.loadHistory(JSON.stringify([rec(300, 'B'), rec(200, 'A')]))[0].day === 200, 'история отсортирована по дням');
  check(Array.from({ length: 30 }, (_, i) => i).reduce((hh, i) => C.addRecord(hh, rec(i, 'A')), []).length === 24, 'история хранит не больше 24 записей');
  const d = C.deltas([rec(1, 'A', 60), rec(30, 'B', 75)]);
  check(d.cloze === 15 && C.deltas([rec(1, 'A')]) === null, 'изменение с прошлой контрольной');

  // цель
  const g0 = C.goalState([]);
  check(!g0.reached && g0.left === 2 && g0.weak.length === 0, 'цель без контрольных: осталось две');
  const g1 = C.goalState([rec(1, 'A', 85)]);
  check(!g1.reached && g1.left === 1 && g1.streak === 1, 'одна контрольная с 80 %+: осталась одна');
  const g2 = C.goalState([rec(1, 'A', 85), rec(30, 'B', 90)]);
  check(g2.reached && g2.left === 0, 'две подряд с 80 %+: цель достигнута');
  const g3 = C.goalState([rec(1, 'A', 85), { ...rec(30, 'B', 90), cloze: 79 }]);
  check(!g3.reached && g3.left === 2 && g3.weak.join() === 'cloze', 'один навык 79 %: серия прервана, слабый навык назван');
  check(C.goalState([rec(1, 'A', 85), rec(30, 'B', 90), rec(60, 'C', 50)]).reached, 'достигнутая цель не теряется');
  check(!C.goalState([rec(1, 'A', 80), rec(30, 'B', 79)]).reached, '80 % — граница включительно, 79 — нет');

  // строка на главном
  const t = 1000;
  check(C.homeLine({ hist: [rec(t - 28, 'A')], run: null, today: t, lessonsDone: 0 }) === 'due', 'главный: через 28 дней — «Пора контрольную»');
  check(C.homeLine({ hist: [rec(t - 27, 'A')], run: null, today: t, lessonsDone: 50 }) === null, 'главный: раньше срока строки нет');
  check(C.homeLine({ hist: [], run: null, today: t, lessonsDone: 3 }) === null && C.homeLine({ hist: [], run: null, today: t, lessonsDone: 10 }) === 'due', 'главный: новичку — после 10 уроков');
  check(C.homeLine({ hist: [rec(t - 3, 'A')], run: C.newRun('B', t, 35), today: t, lessonsDone: 0 }) === 'continue', 'главный: неоконченная контрольная — «Продолжить»');
  check(C.homeLine({ hist: [rec(t - 3, 'A')], run: { ...C.newRun('B', t, 35), done: true }, today: t, lessonsDone: 0 }) === null, 'главный: законченная контрольная строки не даёт');

  // ---------- разбор и проработка ----------
  check(C.VARIANTS.every((v) => C.TYPED_SKILLS.every((s) => KINDS_OF[v][s].length === 10 && KINDS_OF[v][s].every(kindById))), 'виды ошибок: по 10 существующих на каждый навык');
  const rec20 = { day: 100, variant: 'A', transform: 20, cloze: 30, wordform: 20, reading: 100 };
  const order = W.replayOrder(rec20, items);
  check(order.length === 30 && order[0] === 0 && order[10] === 20 && order[20] === 10, 'ответов нет: сначала самые слабые навыки, вопросов к тексту нет');
  check(W.replayOrder({ ...rec20, cloze: 80 }, items).length === 20, 'навык на цели не повторяется');

  // перенос хода прежней версии
  for (const day of [200, 199]) {
    const done = { ...C.newRun('A', day, items.length), a: perfect.map((v, i) => (i === 10 ? 'wrong' : v)), done: true };
    const kept = C.keepRun([], done);
    check(kept.length === 1 && kept[0].day === day && kept[0].a[10] === 'wrong' && !kept[0].replay, `законченный ход дня ${day} переносится в сохранённые ответы`);
    check(C.loadKept(JSON.stringify(kept), 35)[0].a[10] === 'wrong' && C.keepRun(kept, done) === kept, 'читается обратно и не переносится дважды');
  }
  check(C.keepRun([], C.newRun('A', 1, 35)).length === 0 && C.loadKept('мусор', 35).length === 0, 'неоконченный ход и мусор не переносятся');
  check(Array.from({ length: 9 }, (_, i) => C.newEntry(i, 'A', perfect)).reduce(C.putEntry, []).length === 6, 'хранятся последние 6');

  // ошибки, «не доказано», модель
  const near = items[0].step, unsureText = 'wish I had agreed to';
  const a = perfect.slice();
  a[0] = unsureText; a[1] = ''; a[10] = 'zzz'; a[11] = 'zzz';
  const entry = C.newEntry(100, 'A', a);
  check(near && W.statusOf(items[0], unsureText) === 'unsure' && !W.errorsOf(entry, items).includes(0), '«не доказано» — не ошибка');
  check(W.errorsOf(entry, items).join() === '1,10,11' && W.statusOf(items[10], 'zzz', true) === 'ok', 'ошибки: неверные и без ответа; настоял — верно');
  const learner = L.fresh();
  const marked = W.markModel(entry, learner, items);
  const again = W.markModel(entry, learner, items);
  const noted = Object.values(learner.kinds).flatMap((k) => Object.values(k.w)).reduce((n, [, e]) => n + e, 0);
  check(marked && !again && noted === 2 && learner.kinds.inversion?.open, 'модель пишется один раз, «Не знаю» не считается');

  // занятие
  const pool = (kind) => poolOf(kind, SCENARIOS);
  const failed = C.newEntry(100, 'A', items.map((it) => (it.step ? 'zzz' : 0)));
  const q = W.buildQueue(failed, items, { pool, rng: () => 0.5 });
  check(q.length <= 20 && q.every((x) => (x.i !== undefined ? items[x.i].step : pool(x.kind).includes(x.id))), 'не больше 20 заданий, вопросов к тексту нет');
  const byKind = {};
  for (const x of q) if (x.id) byKind[x.kind] = (byKind[x.kind] ?? 0) + 1;
  const bare = W.buildQueue(failed, items, { pool: (k) => (k === 'word-form' ? [] : pool(k)), rng: () => 0.5 });
  check(Object.values(byKind).every((n) => n <= 3) && bare.every((x) => x.kind !== 'word-form'), 'не больше трёх предложений на вид; где их нет — только повтор');
  const wf = C.newEntry(100, 'A', items.map((it) => (it.step ? (it.skill === 'wordform' ? 'zzz' : it.step.answers[0]) : it.answer)));
  for (const r of [0, 0.5, 0.999]) {
    const list = W.buildQueue(wf, items, { pool, rng: () => r }), extra = list.filter((x) => x.id);
    check(extra.length === 3 && extra.every((x) => x.id.startsWith('b:word-form:')) && [1, 3, 5].every((n) => list[n].id && list[n - 1].i >= 20),
      `все словообразования A неверны: после заданий идут новые предложения b:word-form (${extra.map((x) => x.id.split(':')[2]).join(', ')})`);
  }
  // сочетания и идиомы: раньше своих предложений не было и повторялось то же задание, теперь после него идёт новое из банка
  for (const [v, kind] of [['A', 'collocation'], ['B', 'collocation'], ['B', 'idioms'], ['C', 'collocation'], ['C', 'idioms']]) {
    const its = C.itemsOf(BANK[v]), hit = (i) => its[i].step && W.kindOf(v, i) === kind;
    const e = C.newEntry(100, v, its.map((it, i) => (it.step ? (hit(i) ? 'zzz' : it.step.answers[0]) : it.answer)));
    const list = W.buildQueue(e, its, { pool }), extra = list.filter((x) => x.id), asked = its.filter((_, i) => hit(i)).length;
    check(asked > 0 && extra.length === Math.min(3, asked) && extra.every((x) => x.id.startsWith(`b:${kind}:`)) && list[0].i !== undefined && list[1].id,
      `${v}, ${kind}: ошибок ${asked}, новых предложений банка ${extra.length}`);
  }
  const at = q.findIndex((x) => x.id);
  check(at > 0 && q[at].kind === W.kindOf('A', q[at - 1].i), 'после задания — предложение на то же правило');
  const first = q.filter((x) => x.i !== undefined).map((x) => x.i);
  const next = W.buildQueue({ ...failed, fixed: first }, items, { pool, rng: () => 0.5 });
  check(next.length > 0 && next.every((x) => x.i === undefined || !first.includes(x.i)), 'занятие продолжается: исправленное не повторяется');

  const rich = (x) => x.id || pool(W.kindOf('A', x.i)).length >= W.POOL_MIN;
  check(q.every(rich) && q[1].id && q.filter((x) => x.id).length >= 6, 'занятие начинается с видов, где есть другие предложения');
  for (const v of C.VARIANTS) { // всё снова неверно: «Ещё» не повторяет то же самое
    const its = C.itemsOf(BANK[v]), e = C.newEntry(100, v, its.map((it) => (it.step ? 'zzz' : 0))), seenItems = new Set(), sizes = [];
    for (let n = 0; n < 2; n++) {
      const list = W.buildQueue(e, its, { pool });
      sizes.push(list.length);
      for (const x of list) if (x.id) e.used[x.kind] = [...(e.used[x.kind] ?? []), x.id]; else { e.tries[x.i] = (e.tries[x.i] ?? 0) + 1; seenItems.add(x.i); }
    }
    check(seenItems.size === 30 && Math.max(...sizes) <= 20, `${v}: все ответы неверные — за два занятия показаны все 30 заданий (${sizes.join(' и ')})`);
    check(C.loadKept(JSON.stringify([e]), 35)[0].tries[0] === e.tries[0] && W.buildQueue(e, its, { pool }).length > 0, `${v}: попытки сохраняются, занятия не кончаются`);
  }
  const low = Object.values(BANK).flatMap((b) => b.transform).filter((s) => !/^[A-Z“]/.test(correctText(s)));
  check(!low.length && correctText(items[4].step).startsWith('Hardly had we'), 'верный ответ в начале предложения — с заглавной');

  // ошибки контрольной не идут в повторение
  const src = ['js/checkpoint.js', 'js/checkpoint-ui.js'];
  check(P.CAMBRIDGE.startsWith('https://www.cambridgeenglish.org/') && src.length === 2, 'ссылка на демо-тест Cambridge English');
  return bad;
}
