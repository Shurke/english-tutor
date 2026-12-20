// Входной тест словаря: выборка, формула, ненадёжный результат, пометка карточек, повтор (js/placement.js, js/data/pseudowords.js).
import * as PL from '../js/placement.js';
import * as S from '../js/srs.js';
import * as W from '../js/words.js';
import * as I from '../js/idioms.js';
import * as G from '../js/phrases.js';
import PSEUDO from '../js/data/pseudowords.js';
import IDIOMS from '../js/data/idioms.js';
import PHRASES from '../js/data/phrases.js';

const lev = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
  return d[a.length][b.length];
};
const tokens = (s) => (String(s).toLowerCase().match(/[a-z]+/g) ?? []);

export default function run({ check }) {
  console.log('\nВходной тест словаря (test/placement.js)');
  const T = 20000;

  // ---- данные ----
  check(PSEUDO.length >= 60 && PSEUDO.length <= 80 && new Set(PSEUDO).size === PSEUDO.length, `ненастоящих слов: ${PSEUDO.length}, без повторов`);
  check(PSEUDO.every((w) => /^[a-z]{6,12}$/.test(w)), 'ненастоящие слова: латиница, 6–12 букв');
  const real = new Set(W.LISTS.flatMap((l) => l.items.map((x) => x.w)));
  const text = [...IDIOMS.flatMap((x) => [x.en, x.ex]), ...PHRASES.flatMap((x) => [x.en, x.ex]), ...[...real].flatMap((w) => [w])].flatMap(tokens);
  const inText = new Set(text);
  check(PSEUDO.every((w) => !inText.has(w)), 'ни одно ненастоящее слово не входит в наши списки слов, идиом и фраз');
  const near = PSEUDO.filter((w) => [...inText].some((x) => Math.abs(x.length - w.length) <= 1 && lev(x, w) <= 1));
  check(!near.length, `ни одно не отличается от слова из наших текстов одной буквой${near.length ? ': ' + near : ''}`);

  // ---- выборка ----
  const items = PL.buildTest({ seed: T });
  const reals = items.filter((x) => x.kind === 'real');
  check(items.length === 80 && reals.length === 60 && items.length - reals.length === 20, 'тест: 60 настоящих и 20 ненастоящих слов');
  let even = true;
  for (const l of W.LISTS) for (const lvl of PL.LEVELS) if (reals.filter((x) => x.pos === l.id && x.lvl === lvl).length !== 10) even = false;
  check(even, 'настоящие слова: поровну по уровням B2/C1 и по частям речи');
  check(reals.every((x) => W.getWord(x.id)?.lvl === x.lvl && W.getWord(x.id).list === x.pos) && new Set(reals.map((x) => x.id)).size === 60, 'уровень и часть речи в выборке совпадают с данными, без повторов');
  check(JSON.stringify(PL.buildTest({ seed: T })) === JSON.stringify(items), 'один seed — один и тот же тест');
  const again = PL.buildTest({ seed: T + 30, exclude: reals.map((x) => x.id) });
  check(again.filter((x) => x.kind === 'real').every((x) => !reals.some((r) => r.id === x.id)), 'повторный замер берёт другие слова');
  check(JSON.stringify(PL.buildTest({ seed: T + 30 })) !== JSON.stringify(items), 'другой день — другая выборка');

  // ---- проверка переводом ----
  const rng = PL.rngOf(1);
  let choiceOk = true;
  for (const it of reals.slice(0, 40)) {
    const c = PL.makeChoice(it, rng);
    const w = W.getWord(it.id), samePos = new Set(W.listById(it.pos).items.map((x) => x.ru));
    if (c.options.length !== 4 || new Set(c.options).size !== 4 || c.options[c.answer] !== w.ru || !c.options.every((o) => samePos.has(o))) choiceOk = false;
    if (c.options.some((o, i) => i !== c.answer && W.overlaps(o, w.ru))) choiceOk = false;
  }
  check(choiceOk, 'проверка: 4 разных перевода слов той же части речи, верный один');

  // ---- ход теста: проверка на каждое третье «знаю» по настоящему слову ----
  const run1 = PL.newRun(items);
  const checks = [];
  while (!PL.isDone(run1)) {
    const it = PL.current(run1);
    PL.answerKnow(run1, true);
    if (run1.check) { checks.push(it); PL.answerCheck(run1, true); }
  }
  const realYes = reals.length;
  check(checks.length === Math.floor(realYes / 3) && checks.every((x) => x.kind === 'real'), `проверка переводом на каждое третье «знаю» по настоящему слову: ${checks.length} из ${realYes}`);
  let fakeNoCheck = true;
  const run2 = PL.newRun(items);
  while (!PL.isDone(run2)) { const it = PL.current(run2); PL.answerKnow(run2, it.kind === 'fake'); if (run2.check) fakeNoCheck = false; }
  check(fakeNoCheck, 'по ненастоящим словам и по «не знаю» проверки нет');

  // ---- формула ----
  const answersFor = (fn) => items.map((it, i) => fn(it, i));
  const A = (know, verified = null) => ({ know, verified });
  const lvlOf = (it) => it.lvl;
  // знает все B2, ни одного C1, ничего не знает про выдуманные
  let r = PL.score(items, answersFor((it) => A(it.kind === 'real' && lvlOf(it) === 'B2')));
  check(r.reliable && r.f === 0 && r.levels.B2.pct === 100 && r.levels.C1.pct === 0, 'формула: h = 1 для B2, 0 для C1, f = 0 → 100 % и 0 %');
  check(r.known.length === 30 && r.tested.length === 60, 'подтверждено 30 слов из 60 показанных');
  // f = 0.2 (4 из 20): оценка уменьшается на 0.2
  let k = 0;
  r = PL.score(items, answersFor((it) => A(it.kind === 'real' ? lvlOf(it) === 'B2' : k++ < 4)));
  check(r.reliable && Math.abs(r.f - 0.2) < 1e-9 && r.levels.B2.pct === 80 && r.levels.C1.pct === 0, 'формула: h − f, при f = 0,2 для B2 получается 80 %, для C1 не ниже 0');
  // половина B2 знает, с поправкой
  let b = 0;
  r = PL.score(items, answersFor((it) => A(it.kind === 'real' && lvlOf(it) === 'B2' && b++ % 2 === 0)));
  check(r.levels.B2.known === 15 && r.levels.B2.pct === 50, 'формула: знает 15 из 30 слов B2 → 50 %');
  // неверный перевод = не знает
  let v = 0;
  r = PL.score(items, answersFor((it) => A(it.kind === 'real', it.kind === 'real' ? v++ % 5 !== 0 : null)));
  check(r.levels.B2.known + r.levels.C1.known === 48 && r.known.length === 48, 'неверный выбор перевода = слово не знает (12 из 60 отброшены)');

  // ---- ненадёжный результат ----
  k = 0;
  r = PL.score(items, answersFor((it) => A(true)));
  check(!r.reliable && r.f === 1 && r.known.length === 0, 'f = 1: результат ненадёжный, знакомыми ничего не отмечаем');
  k = 0;
  r = PL.score(items, answersFor((it) => A(it.kind === 'real' || k++ < 5)));
  check(r.reliable && r.f === 0.25, 'f = 0,25 ещё надёжно');
  k = 0;
  r = PL.score(items, answersFor((it) => A(it.kind === 'real' || k++ < 6)));
  check(!r.reliable && r.known.length === 0, 'f > 0,25 (6 из 20): ненадёжно, список знакомых пуст');
  check(PL.transferPlan(S.fresh(), r, items).length === 0, 'при ненадёжном результате перенос не предлагается');

  // ---- пометка карточек ----
  const st = S.fresh();
  const ids = reals.slice(0, 12).map((x) => x.id);
  st.cards[ids[0]] = { box: 2, due: T + 3, seen: 4, lapses: 1, last: T - 1 };
  st.newDay = T; st.newCount = 7;
  const n = PL.markKnown(st, ids, T);
  check(n === 11, 'отмечено 11 слов: 12 минус уже существующая карточка');
  check(JSON.stringify(st.cards[ids[0]]) === JSON.stringify({ box: 2, due: T + 3, seen: 4, lapses: 1, last: T - 1 }), 'существующая карточка не тронута');
  const added = ids.slice(1).map((id) => st.cards[id]);
  check(added.every((c) => c.box === S.LEARNED_BOX && c.seen === 0 && c.lapses === 0 && c.due >= T + S.INTERVALS[S.LEARNED_BOX] && c.due < T + S.INTERVALS[S.LEARNED_BOX] + 15), 'новые карточки: коробка LEARNED_BOX, срок через интервал коробки (с разбросом до 14 дней)');
  check(new Set(added.map((c) => c.due)).size > 1, 'сроки не совпадают у всех слов: нет скачка нагрузки в один день');
  check(st.newDay === T && st.newCount === 7 && S.newLeft(st, T) === S.NEW_PER_DAY - 7, 'дневной лимит новых карточек не тронут');
  check(PL.markKnown(st, ids, T + 1) === 0, 'повторная пометка ничего не меняет');
  check(PL.markKnown(st, ['w:no-such-word'], T) === 0 && !st.cards['w:no-such-word'], 'слова, которых нет в данных, не отмечаются');
  const stats = S.stats(st, T, 'w:');
  check(stats.learned === 11 && stats.dueToday === 0, 'прогресс «Слова»: выучено 11, на сегодня ничего не просрочено');

  // колоды: выученные слова не попадают в новую колоду
  const deck = W.deckById('verbs-1');
  const st2 = S.fresh();
  PL.markKnown(st2, deck.ids.slice(0, 8), T);
  check(W.newIds(st2, deck).length === 12 && W.deckProgress(st2, deck).introduced === 8, 'в колоде 20 слов, 8 знакомых → в новую колоду идут 12');
  st2.cards[deck.ids[10]] = { box: 1, due: T + 1, seen: 0, lapses: 0, last: T };
  check(W.newIds(st2, deck).length === 12, 'слово из коробки 1 остаётся в колоде, как раньше');

  // ---- перенос по оценке ----
  const allB2 = answersFor((it) => A(it.kind === 'real' && lvlOf(it) === 'B2'));
  const res = PL.score(items, allB2);
  const stateT = S.fresh();
  PL.markKnown(stateT, res.known, T);
  const offers = PL.transferPlan(stateT, res, items);
  const total = (lvl) => W.LISTS.reduce((s, l) => s + l.items.filter((x) => x.lvl === lvl).length, 0);
  check(offers.length === 1 && offers[0].lvl === 'B2', 'перенос предлагается только по уровню с оценкой от 80 % (B2, а не C1)');
  check(offers[0].ids.length === total('B2') - 30, `перенос: остальные слова B2 (${offers[0].ids.length} из ${total('B2')}) без показанных в тесте`);
  check(offers[0].ids.every((id) => !stateT.cards[id] && !items.some((x) => x.id === id) && W.getWord(id).lvl === 'B2'), 'перенос не включает слова с карточками, показанные в тесте и другого уровня');
  // не показанные в тесте части речи не переносятся
  const onlyVerbs = items.filter((x) => x.kind === 'fake' || x.pos === 'verbs');
  const resV = PL.score(onlyVerbs, onlyVerbs.map((it) => A(it.kind === 'real' && it.lvl === 'B2')));
  const ov = PL.transferPlan(S.fresh(), resV, onlyVerbs);
  check(ov.length === 1 && ov[0].ids.every((id) => W.getWord(id).list === 'verbs'), 'перенос только по тем частям речи, где пройден тест');
  const mid = PL.score(items, answersFor((it, i) => A(it.kind === 'real' && lvlOf(it) === 'B2' && i % 4 !== 0)));
  check(mid.levels.B2.est < 0.8 && PL.transferPlan(S.fresh(), mid, items).length === 0, 'ниже 80 % перенос не предлагается');
  PL.markKnown(stateT, offers[0].ids, T);
  check(Object.keys(stateT.cards).filter((id) => stateT.cards[id].box === S.LEARNED_BOX).length === total('B2'), 'после переноса все слова B2 отмечены, коробки прежних карточек те же');

  // ---- история и повтор ----
  const rec1 = PL.recordOf(T, res, items);
  check(rec1.day === T && rec1.b2 === 100 && rec1.c1 === 0 && rec1.reliable && rec1.ids.length === 60, 'запись замера: день, B2, C1, f, показанные слова');
  let hist = PL.addRecord([], rec1);
  check(PL.daysUntilRepeat(hist, T) === 30 && PL.daysUntilRepeat(hist, T + 29) === 1 && PL.daysUntilRepeat(hist, T + 30) === 0, 'повторить можно через 30 дней, кнопка знает, сколько осталось');
  check(JSON.stringify(PL.loadHistory(JSON.stringify(hist))) === JSON.stringify(hist), 'история переживает сохранение и загрузку');
  check(PL.loadHistory('мусор').length === 0 && PL.loadHistory('[{"day":"x"},null,{"day":5,"b2":300,"c1":-4}]')[0].b2 === 100, 'мусор в истории отбрасывается, проценты в пределах 0–100');
  const next = PL.buildTest({ seed: T + 30, exclude: PL.usedIds(hist) });
  const bad = PL.score(next, next.map(() => A(true)));
  hist = PL.addRecord(hist, PL.recordOf(T + 31, bad, next));
  check(PL.daysUntilRepeat(hist, T + 31) === 0 && !PL.summary(hist).d, 'ненадёжный замер можно повторить сразу и изменения с ним не считаются');
  const good = PL.score(next, next.map((it) => A(it.kind === 'real' && it.lvl === 'B2' && true)));
  hist = PL.addRecord(hist, PL.recordOf(T + 62, { ...good, levels: { B2: { ...good.levels.B2, pct: 90 }, C1: { ...good.levels.C1, pct: 10 } } }, next));
  const sm = PL.summary(hist);
  check(sm.last.day === T + 62 && sm.d.b2 === -10 && sm.d.c1 === 10, 'изменение считается с прошлого надёжного замера, а не с ненадёжного');
  check(PL.signed(5) === '+5' && PL.signed(-3) === '−3' && PL.signed(0) === '0', 'знак изменения');
  check(/^\d+ [а-я]+$/.test(PL.formatDay(T)), `дата по-русски: ${PL.formatDay(T)}`);

  // ---- повторный замер не меняет коробки ----
  const stR = S.fresh();
  stR.cards[reals[0].id] = { box: 3, due: T + 9, seen: 5, lapses: 2, last: T };
  PL.markKnown(stR, [reals[0].id, reals[1].id], T + 30);
  check(stR.cards[reals[0].id].box === 3 && stR.cards[reals[1].id].box === S.LEARNED_BOX, 'повторный замер не меняет коробки существующих карточек');
}
