// Входной тест словаря: выборка, формула, ненадёжный результат, пометка карточек, повтор (js/placement.js, js/data/pseudowords.js).
import * as PL from '../js/placement.js';
import { migratePlacement, OLD_KEY } from '../js/placement-migrate.js';
import * as S from '../js/srs.js';
import * as W from '../js/words.js';

export default function run({ check }) {
  console.log('\nВходной тест словаря (test/placement.js)');
  const T = 20000;

  // ---- выборка ----
  const items = PL.buildTest({ seed: T });
  const reals = items;
  check(items.length === 60 && new Set(items.map((x) => x.id)).size === 60, 'тест: 60 настоящих слов без повторов');
  let even = true;
  for (const l of W.LISTS) for (const lvl of PL.LEVELS) if (items.filter((x) => x.pos === l.id && x.lvl === lvl).length !== 10) even = false;
  check(even, 'поровну по уровням B2/C1 и по частям речи');
  check(items.every((x) => W.getWord(x.id)?.lvl === x.lvl && W.getWord(x.id).list === x.pos), 'уровень и часть речи в выборке совпадают с данными');
  check(JSON.stringify(PL.buildTest({ seed: T })) === JSON.stringify(items), 'один seed — один и тот же тест');
  const again = PL.buildTest({ seed: T + 30, exclude: items.map((x) => x.id) });
  check(again.every((x) => !items.some((r) => r.id === x.id)), 'повторный замер берёт другие слова');

  // ---- варианты: по всем словам списков ----
  const rng = PL.rngOf(1), bad = [];
  let same = 0, repeated = 0, total = 0;
  for (const l of W.LISTS) for (const w of l.items) {
    const item = { id: 'w:' + w.w, pos: l.id };
    const a = PL.makeChoice(item, rng), b = PL.makeChoice(item, rng, { back: true, avoid: a.words });
    for (const [c, back] of [[a, false], [b, true]]) {
      const xs = c.words.map((x) => W.getWord('w:' + x));
      if (c.options.length !== 5 || new Set(c.options).size !== 5 || c.options[c.answer] !== (back ? w.w : w.ru)) bad.push(w.w);
      if (!xs.every((x) => x.list === l.id)) bad.push(w.w);
      if (xs.some((x) => x.w !== w.w && (W.overlaps(x.ru, w.ru) || W.interchangeable(x, w)))) bad.push(w.w);
      total += 4; same += xs.filter((x) => x.w !== w.w && x.lvl === w.lvl).length;
    }
    repeated += b.words.filter((x) => x !== w.w && a.words.includes(x)).length;
  }
  check(!bad.length, `5 разных вариантов той же части речи, по смыслу подходит только верный${bad.length ? ': ' + [...new Set(bad)].slice(0, 8) : ''}`);
  check(same / total > 0.95 && repeated === 0, `отвлекающие того же уровня (${Math.round((same / total) * 100)}%), во втором круге другие`);

  // ---- ход теста ----
  const play = (first, second) => {
    const r = PL.newRun(items), order = [[], []];
    while (!PL.isDone(r)) {
      const k = r.queue[r.i];
      order[r.round - 1].push(k);
      PL.answer(r, (r.round === 1 ? first : second)(items[k], k), PL.choiceOf(r, rng).words, rng);
    }
    return { r, order, res: PL.score(items, r.answers) };
  };
  let g = play(() => true, () => true);
  check(g.order[0].length === 60 && g.order[1].length === 60 && g.order[0].join() !== g.order[1].join(), 'два круга по 60, порядок во втором другой');
  check(g.res.known.length === 60 && g.res.levels.B2.pct === 100 && g.res.levels.C1.pct === 100, 'всё верно дважды: 100 %');
  g = play((it) => it.lvl === 'B2', (it, k) => k % 2 === 0);
  check(g.order[1].length === 30 && g.order[1].every((k) => items[k].lvl === 'B2'), 'во второй круг идут только верные из первого');
  check(g.res.levels.C1.pct === 0 && g.res.known.length === g.order[1].filter((k) => k % 2 === 0).length, 'известно только верное в обоих кругах');
  g = play(() => false, () => true);
  check(g.order[1].length === 0 && g.res.known.length === 0 && g.res.tested.length === 60, '«Не знаю» на всё: второго круга нет, ничего не отмечено');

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

  // ---- история и повтор ----
  const res = play((it) => it.lvl === 'B2', () => true).res;
  const rec1 = PL.recordOf(T, res, items);
  check(rec1.day === T && rec1.b2 === 100 && rec1.c1 === 0 && rec1.v === 2 && rec1.ids.length === 60, 'запись замера: день, B2, C1, v = 2, показанные слова');
  let hist = PL.addRecord([], rec1);
  check(PL.daysUntilRepeat(hist, T) === 30 && PL.daysUntilRepeat(hist, T + 29) === 1 && PL.daysUntilRepeat(hist, T + 30) === 0, 'повторить можно через 30 дней');
  check(JSON.stringify(PL.loadHistory(JSON.stringify(hist))) === JSON.stringify(hist), 'история переживает сохранение и загрузку');
  check(PL.loadHistory('мусор').length === 0 && PL.loadHistory('[{"day":"x"},null,{"day":5,"b2":300,"c1":-4}]')[0].b2 === 100, 'мусор в истории отбрасывается, проценты в пределах 0–100');
  const old = PL.loadHistory(JSON.stringify([{ day: T - 1, b2: 90, c1: 80, f: 0.1, reliable: true, ids: [] }]));
  check(old[0].v === 1 && PL.daysUntilRepeat(old, T) === 0 && !PL.summary(old).d, 'замер по старым правилам не мешает пройти тест и ни с чем не сравнивается');
  hist = [...old, rec1, { ...rec1, day: T + 40, b2: 90, c1: 10 }];
  check(PL.summary(hist).d.b2 === -10 && PL.summary(hist).d.c1 === 10 && !PL.summary(hist.slice(0, 2)).d, 'изменение считается только между замерами по новым правилам');
  check(PL.signed(5) === '+5' && PL.signed(-3) === '−3' && PL.signed(0) === '0', 'знак изменения');
  check(/^\d+ [а-я]+$/.test(PL.formatDay(T)), `дата по-русски: ${PL.formatDay(T)}`);

  // ---- прежние отметки: миграция ----
  const mem = (o) => ({ getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = String(v); }, o });
  const wordIds = W.LISTS.flatMap((l) => l.items.map((x) => 'w:' + x.w));
  const marks = Object.fromEntries(wordIds.slice(0, 300).map((id) => [id, { box: S.LEARNED_BOX, due: T + 40, seen: 0, lapses: 0, last: T }]));
  const checked = Object.fromEntries(wordIds.slice(300, 305).map((id) => [id, { box: S.LEARNED_BOX, due: T + 40, seen: 2, lapses: 0, last: T }]));
  const usual = Object.fromEntries([...wordIds.slice(305, 325).map((id, k) => [id, { box: 1 + (k % 4), due: T + 1, seen: k % 3, lapses: 0, last: T }]),
    ...Array.from({ length: 20 }, (_, k) => [`u:${k}`, { box: S.LEARNED_BOX, due: T + 9, seen: 0, lapses: 0, last: T }])]);
  const rest = { ...checked, ...usual };
  const oldHist = JSON.stringify([{ day: T - 3, b2: 90, c1: 70, f: 0.1, reliable: true, ids: [] }]);
  const store = mem({ 'english-tutor-srs': JSON.stringify({ cards: { ...marks, ...rest }, newDay: T, newCount: 3 }), 'english-tutor-placement': oldHist, 'english-tutor-learner': '{ "x": 1 }' });
  check(migratePlacement(store) === 300, 'миграция: убраны 300 непроверенных отметок');
  check(store.o['english-tutor-srs'] === JSON.stringify({ cards: rest, newDay: T, newCount: 3 }) && store.o['english-tutor-learner'] === '{ "x": 1 }', '5 проверенных, 40 обычных карточек и остальное не изменились');
  check(JSON.stringify(JSON.parse(store.o[OLD_KEY])) === JSON.stringify(marks), 'убранное сохранено и его можно вернуть');
  const after = JSON.stringify(store.o);
  check(migratePlacement(store) === 0 && JSON.stringify(store.o) === after, 'повторный запуск ничего не делает');
  check(PL.loadHistory(store.o['english-tutor-placement'])[0].v === 1, 'старый замер остаётся в истории как прежний');
  const fresh2 = mem({ 'english-tutor-srs': JSON.stringify({ cards: marks }), 'english-tutor-placement': JSON.stringify([{ day: T, b2: 1, c1: 1, v: 2, ids: [] }]) });
  check(migratePlacement(fresh2) === 0 && migratePlacement(mem({})) === 0 && migratePlacement(mem({ 'english-tutor-placement': 'мусор' })) === 0, 'отметки нового теста и пустое или испорченное хранилище не трогаются');

  // ---- повторный замер не меняет коробки ----
  const stR = S.fresh();
  stR.cards[reals[0].id] = { box: 3, due: T + 9, seen: 5, lapses: 2, last: T };
  PL.markKnown(stR, [reals[0].id, reals[1].id], T + 30);
  check(stR.cards[reals[0].id].box === 3 && stR.cards[reals[1].id].box === S.LEARNED_BOX, 'повторный замер не меняет коробки существующих карточек');
}
