// Занятие дня (js/coach-session.js) и сведения для «Прогресса» (js/insights.js).
import * as CS from '../js/coach-session.js';
import * as S from '../js/srs.js';
import * as L from '../js/learner.js';
import { insights, fellProbability, periods } from '../js/insights.js';

export default function run({ check }) {
  console.log('\nЗанятие дня (test/coach-session.js)');
  const T = 20000;
  check(CS.sizeFor({ goal: 20, done: 0, n: 1 }) === 20 && CS.sizeFor({ goal: 20, done: 15, n: 1 }) === 10
    && CS.sizeFor({ goal: 30, done: -10, n: 1 }) === 30 && CS.sizeFor({ goal: 30, done: 0, n: 2 }) === 10, 'размер: цель минус сделанное, 10..30; второе занятие — 10');

  const s = CS.create({ day: T, n: 1, size: 20, key: 'k', state: S.fresh(), learner: L.fresh(), progress: { lessons: {} }, spheres: [] });
  check(s.items.length > 10 && s.i === 0 && s.why.length && s.parts.every((p) => p.count && p.title), `собрано ${s.items.length} заданий с объяснением и частями`);
  const raw = JSON.stringify(s);
  check(CS.load(raw, T)?.items.length === s.items.length, 'сегодняшнее занятие читается');
  check(CS.load(raw, T + 1) === null && ['', 'x', '{}', 'null', JSON.stringify({ ...s, items: [null] }), JSON.stringify({ ...s, i: 999 }), JSON.stringify({ ...s, results: 5 })]
    .every((x) => CS.load(x, T) === null), 'вчерашнее и испорченное отброшены');

  const it = (id, role) => ({ id, role });
  const q = { day: T, n: 1, i: 0, done: false, parts: [], results: [], items: ['a:1', 'a:2', 'a:3', 'a:4', 'a:5', 'a:6', 'a:7'].map((id) => it(id, 'review')) };
  check(CS.current(q, (id) => id !== 'a:1').id === 'a:2' && q.i === 1, 'пропавшая карточка пропускается');
  CS.answer(q, { ok: false });
  check(q.items.length === 8 && q.items[6].id === 'a:2' && q.items[6].retry, 'ошибка возвращается через 4 задания');
  CS.answer(q, { ok: false, weak: true });
  check(q.items.length === 8, 'подсказка, опечатка и синоним не возвращаются');
  const fresh = { day: T, n: 1, i: 0, results: [], items: [it('w:a', 'new'), it('w:b', 'review'), it('w:a', 'again')] };
  CS.answer(fresh, { ok: false });
  check(fresh.items.length === 3, 'новую карточку с ошибкой второй раз не добавляем: её и так спросят');
  while (CS.current(q, () => true)) CS.answer(q, { ok: true });
  const sc = CS.score(q);
  check(sc.n === 6 && sc.ok === 4 && sc.wrong.join() === 'a:2,a:3', `счёт по первому разу: ${sc.ok} из ${sc.n}`);

  console.log('\nСведения для «Прогресса» (js/insights.js)');
  const day = T, learner = L.fresh();
  for (let i = 0; i < 20; i++) L.record(learner, { kinds: ['articles'], ok: i % 5 > 1, day: day - 40 });
  for (let i = 0; i < 20; i++) L.record(learner, { kinds: ['articles'], ok: i > 0, day: day - 3 });
  for (let i = 0; i < 5; i++) L.record(learner, { kinds: ['questions'], ok: i > 2, day: day - 2 });
  const state = { cards: { 'w:allocate': { box: 6, due: day + 9, seen: 5, lapses: 0, last: day, s: 90, d: 5, lv: 3 }, 'w:clarify': { box: 1, due: day, seen: 1, lapses: 0, last: day - 1, s: 1, d: 5, lv: 1 }, 'w:нет-такого': { box: 1, due: day, seen: 0, lapses: 0, last: 0 } } };
  const log = Array.from({ length: 30 }, (_, i) => [day - (i % 20), 'w:allocate', i < 27 ? 1 : 0, 3, 3, 1, 5, 'coach']);
  const r = insights({ srs: state, learner, today: day, log, progress: { lessons: {} } });
  check(r.enough && r.improved.length === 1 && r.improved[0].text === 'Артикли: раньше ошибка в 4 ответах из 10, за три недели — в 1 ответе из 10.', `улучшение с числами: ${r.improved[0]?.text}`);
  check(r.work.length && r.work.every((w) => w.href.startsWith('#/l/') || w.href === '#/today') && r.work.find((w) => w.id === 'questions')?.text === 'Вопросы: за три недели 3 ошибки в 5 ответах.', `над чем работать: ${r.work.map((w) => w.text).join(' ')}`);
  check(JSON.stringify(r.words) === '{"recognise":1,"produce":0,"use":1,"solid":1}', 'слова по уровням, только живые');
  check(r.memory.reviews === 30 && r.memory.recalled === 0.9 && Math.abs(r.memory.expected - 0.9) < 0.01, 'память: доля верных против ожидаемой');
  check(insights({ srs: state, learner: L.fresh(), today: day, log: log.slice(0, 29) }).memory === null, 'меньше 30 повторений — память не называем');
  check(fellProbability([20, 8], [20, 1]) > 0.99 && fellProbability([8, 3], [8, 2]) < 0.9, 'по паре ответов улучшение не объявляется');

  // накопленное «раньше» — одни ошибки: доказательством улучшения не служит
  const seeded = L.fresh();
  L.seed(seeded, { state: { cards: {} }, history: [{ at: 1, counts: { 'question-order': 12 } }], today: day - 40, dayOf: () => day - 40 });
  for (let i = 0; i < 10; i++) L.record(seeded, { kinds: ['questions'], ok: true, day: day - 1 });
  const loaded = L.load(JSON.stringify(seeded));
  check(periods(loaded, loaded.kinds.questions, day)[0][0] === 0 && insights({ srs: state, learner: loaded, today: day, log: [] }).improved.length === 0, 'заполненное из накопленного не считается');
  delete loaded.marked; delete loaded.kinds.questions.seed;
  check(periods(loaded, loaded.kinds.questions, day)[0][0] === 0, 'и у заполненного прежней версией тоже');
}
