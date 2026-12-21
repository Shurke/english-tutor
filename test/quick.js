// Быстрое занятие: подбор заданий, доли, чередование, путаемые пары, запись ответов. Без зависимостей.
import * as Q from '../js/quick.js';
import * as S from '../js/srs.js';
import * as W from '../js/words.js';
import * as I from '../js/idioms.js';
import { LESSONS } from '../js/lessons.js';
import { xid, getStep } from '../js/lesson-cards.js';
import { topicLapses } from '../js/progress-stats.js';

export default function run({ check }) {
  console.log('\nБыстрое занятие (test/quick.js)');
  const t = 20000;
  const done = new Set(['basics', 'objects', 'adverbs', 'gr-perfect', LESSONS.find((l) => l.module === 'letters').id]);
  const state = S.fresh();
  const card = (box, due, lapses = 0) => ({ box, due, seen: 1, lapses, last: t - 5 });
  for (const id of W.decks('verbs')[0].ids) state.cards[id] = card(2, t + 3);
  for (const id of I.decks()[0].ids.slice(0, 8)) state.cards[id] = card(2, t + 3);
  const dueWords = W.decks('verbs')[0].ids.slice(0, 5);
  for (const id of dueWords) state.cards[id] = card(2, t - 1);
  state.cards['g:send'] = card(1, t);
  state.cards[xid('basics', 1 + LESSONS[0].steps.slice(1).findIndex((s) => s.goal !== 'read'))] = card(1, t, 1);
  const errId = Object.keys(state.cards).find((id) => id.startsWith('x:'));

  const build = (seed, count = 20, st = state, d = done) => Q.buildSession({ state: st, today: t, done: d, count, seed });
  const s1 = build(1);
  check(s1.length === 20 && new Set(s1.map((x) => x.id)).size === 20, '20 разных заданий');
  check(build(10, 10).length === 10 && build(30, 30).length === 30, 'длина 10 и 30');
  check(JSON.stringify(s1) === JSON.stringify(build(1)) && JSON.stringify(s1) !== JSON.stringify(build(2)), 'один seed — одно занятие, другой — другое');

  let clash = 0, apart = 0, share = 0, noDue = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = build(seed);
    const pairs = Q.findPairs(s, 2);
    const paired = new Set(pairs.map(([a, b]) => `${a.id}|${b.id}`));
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i];
      if ((a.type === b.type || a.module === b.module) && !paired.has(`${a.id}|${b.id}`) && !paired.has(`${b.id}|${a.id}`) && !Q.confusable(a, b)) clash++;
    }
    if (!s.some((x, i) => i && Q.confusable(s[i - 1], x))) apart++;
    if (s.filter((x) => x.fresh).length > s.length * Q.NEW_SHARE) share++;
    if (![...dueWords, 'g:send', errId].every((id) => s.some((x) => x.id === id))) noDue++;
  }
  check(clash === 0, `подряд не идут задания одного типа или модуля (нарушений: ${clash})`);
  check(apart === 0, `путаемая пара стоит рядом (без неё занятий: ${apart})`);
  check(share === 0, 'нового не больше 20%');
  check(noDue === 0, `карточки по сроку и ошибки уроков входят всегда (пропущено в ${noDue})`);
  check(s1.some((x) => x.fresh && !state.cards[x.id]), 'немного нового из следующей колоды');
  check(s1.filter((x) => x.lessonId).every((x) => done.has(x.lessonId) && getStep(x.id)), 'упражнения — только из пройденных уроков');

  const pair = ['gr-perfect'].flatMap((l) => LESSONS.find((x) => x.id === l).steps.map((s, k) => (s.goal === 'read' || s.review ? null : Q.describe(xid(l, k)))).filter(Boolean));
  check(pair.some((a) => pair.some((b) => Q.confusable(a, b))), 'Present Perfect и Past Simple — путаемая пара');
  check(Q.confusable(Q.describe('w:lend'), Q.describe('w:borrow')), 'слово из «Подвоха» — путаемая пара (lend / borrow)');
  check(!Q.confusable(Q.describe('w:allocate'), Q.describe('w:borrow')), 'посторонние слова — не пара');

  check(build(1, 20, S.fresh(), new Set()).length === 0, 'ничего не пройдено — занятия нет');
  const onlyLesson = build(1, 20, S.fresh(), new Set(['basics']));
  check(onlyLesson.length > 5 && onlyLesson.some((x) => x.lessonId), 'после одного урока занятие уже собирается');
  const full = S.fresh();
  for (const id of W.decks('verbs')[0].ids) full.cards[id] = card(2, t);
  full.newDay = t; full.newCount = S.NEW_PER_DAY;
  check(!build(1, 10, full, new Set()).some((x) => x.fresh), 'дневной лимит новых соблюдается');

  // запись ответов
  const st = S.fresh();
  const ex = Q.describe(xid('gr-perfect', 1));
  Q.applyAnswer(st, ex, true, t);
  check(!st.cards[ex.id], 'верный ответ на упражнение карточку не заводит');
  Q.applyAnswer(st, ex, false, t);
  check(st.cards[ex.id]?.box === 1 && st.cards[ex.id].due === t + 1 && st.cards[ex.id].lapses === 1, 'ошибка в упражнении — карточка на завтра');
  Q.applyAnswer(st, ex, true, t);
  check(st.cards[ex.id].box === 1, 'раньше срока коробка не растёт');
  Q.applyAnswer(st, ex, true, t + 1);
  check(st.cards[ex.id].s > 0.3 && st.cards[ex.id].due > t + 1 && st.cards[ex.id].seen === 3, `по сроку — растёт: s ${st.cards[ex.id].s}, через ${st.cards[ex.id].due - t - 1} дн.`);
  Q.applyAnswer(st, { id: 'w:allocate', fresh: true }, false, t);
  check(st.cards['w:allocate'].box === 1 && st.newCount === 1, 'новое слово вводится и считается в лимите');

  // Testing: с 3-й коробки выбор из вариантов сменяется припоминанием
  const src = S.sourceOf('w:allocate');
  check([1, 2].every((box) => src.exercise('w:allocate', { box }).type === 'choice'), 'коробки 1–2: выбор');
  check(src.exercise('w:allocate', { box: 3, rng: () => 0.1 }).type === 'recall' && src.exercise('w:allocate', { box: 3, rng: () => 0.9 }).type === 'type', 'коробка 3: вспомнить перевод или ввести');
  check(src.exercise('w:allocate', { box: 4 }).type === 'type', 'коробка 4+: ввод');
  check(S.sourceOf('i:x').exercise(I.decks()[0].ids[0], { box: 3, rng: () => 0.6 }).type === 'recall', 'идиомы с 3-й коробки — тоже припоминание');
  check(topicLapses({ cards: { a: { lapses: 2 }, b: { lapses: 0 } } }, [{ title: 'x', ids: ['a'] }, { title: 'y', ids: ['b'] }]).map((r) => r.title).join() === 'x', 'ошибки по темам: только темы с ошибками');
}
