// Модель ученика (js/learner.js), запись ответов (js/answer-log.js) и «было неверно — стало верно».
import * as L from '../js/learner.js';

export default async function run({ check }) {
  console.log('\nМодель ученика (test/learner.js)');
  const T = 20000;
  const ans = (m, ok, day, extra = {}) => L.record(m, { kinds: ['articles'], ok, day, ...extra });
  let m = L.fresh();
  ans(m, false, T);
  const k = m.kinds.articles;
  check(k.open && k.due === T + 1, 'ошибка открывает вид, проверка завтра');
  ans(m, true, T + 1); ans(m, true, T + 1); ans(m, true, T + 1);
  check(k.open && k.ok === 1, 'три верных в один день — это один день');
  ans(m, true, T + 3);
  ans(m, true, k.due);
  check(!k.open && k.s >= 14 && k.due - T >= 35, `три верных в разные дни и s ≥ 14 закрывают вид (s = ${k.s.toFixed(1)}), контроль через 35 дней`);
  ans(m, false, k.due);
  check(k.open, 'ошибка на контрольной проверке открывает снова');

  m = L.fresh();
  for (let i = 0; i < 12; i++) ans(m, true, T + i);
  ans(m, false, T + 20);
  check(!m.kinds.articles.open, 'одна случайная ошибка при точности ≥ 90 % вид не открывает');
  ans(m, false, T + 22);
  check(m.kinds.articles.open, 'вторая подряд — открывает');
  m = L.fresh();
  ans(m, false, T);
  const s0 = m.kinds.articles.s;
  ans(m, true, T + 1, { weak: true });
  check(m.kinds.articles.s === s0 && m.kinds.articles.ok === 0 && m.kinds.articles.w[L.weekOf(T + 1)][0] >= 1, 'слабый верный ответ идёт в точность, но не в серию');

  m = L.fresh();
  ans(m, false, T); ans(m, false, T);
  check(L.errorRate(m.kinds.articles, T).rate > L.errorRate(m.kinds.articles, T + 60).rate && Math.abs(L.errorRate(undefined, T).rate - 0.2) < 1e-9, 'старые ошибки забываются, без данных доля 0,2');
  for (const [id, n] of [['statement', 2], ['register', 2]]) for (let i = 0; i < n; i++) L.record(m, { kinds: [id], ok: false, day: T });
  check(L.weakest(m, T).map((x) => x.id).join() === 'statement,articles,register', 'слабые места: порядок слов выше при равных ошибках');

  console.log('\nОшибка → верно в другой день');
  m = L.fresh();
  L.addMiss(m, { id: 'w:a', wrong: 'bad', right: 'good', day: T });
  L.closeMiss(m, 'w:a', T);
  check(m.misses[0].rightDay === null, 'в тот же день перелом не засчитывается');
  L.closeMiss(m, 'w:a', T + 2);
  check(m.misses[0].rightDay === T + 2, 'в другой день засчитан');
  for (let i = 0; i < L.MISS_MAX + 5; i++) L.addMiss(m, { id: 'w:' + i, wrong: 'x', right: 'y', day: T });
  check(m.misses.length === L.MISS_MAX && m.misses.some((x) => x.id === 'w:a'), 'не больше 300, вытесняются старые незакрытые');
  check(JSON.stringify(L.load(JSON.stringify(m))) === JSON.stringify(m) && JSON.stringify(L.load('мусор')) === JSON.stringify(L.fresh()), 'сохранение переживает загрузку, мусор → пустая модель');

  console.log('\nНачальные данные из накопленного');
  m = L.fresh();
  const state = { cards: { 'w:allocate': { box: 1, lapses: 3, seen: 5, last: T - 3, lv: 1 }, 'x:gr-articles:2': { box: 1, lapses: 2, seen: 2, last: T - 1 }, 'w:clarify': { box: 3, lapses: 0, seen: 2, last: T } } };
  const history = [{ at: 1, counts: { 'time-prep': 2, 'no-greeting': 1 } }];
  L.seed(m, { state, history, today: T, stepOf: (id) => (id.startsWith('x:') ? { step: { goal: 'choose', text: '', options: ['a'], answer: 0 }, lessonId: 'gr-articles' } : null), dayOf: () => T - 2 });
  check(m.kinds.meaning?.open && m.kinds.articles?.open && m.kinds.prepositions?.open && !m.kinds.register, 'открыты виды из карточек с ошибками и из проверок текста');
  check(L.seed(m, { state, today: T + 1, dayOf: () => 0 }) === false, 'второй раз не заполняется');

  // запись ответа целиком, с настоящими модулями и хранилищем в памяти
  console.log('\nЗапись ответа (js/answer-log.js)');
  const mem = new Map();
  const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)), removeItem: (x) => mem.delete(x) } });
  try {
    mem.set('english-tutor-srs', JSON.stringify({ cards: { 'w:allocate': { box: 3, due: 0, seen: 3, lapses: 0, last: 1 } }, newDay: 0, newCount: 0 }));
    const store = await import('../js/srs-store.js?coach'), A = await import('../js/answer-log.js'), S = await import('../js/srs.js');
    const TA = await import('../js/turnarounds.js');
    const { getState, today } = await import('../js/srs-store.js');
    check(!!store, 'хранилище повторений читается');
    getState().cards['w:allocate'] = S.load(mem.get('english-tutor-srs')).cards['w:allocate'];
    const step = { goal: 'cloze', text: 'We met ___ Monday.', answers: ['on'], hint: 'в понедельник' };
    const id = 'x:gr-prepositions:1';
    const grade = (ok) => (st, o) => (o.weak ? S.hold(st, id, today()) : S.grade(st, id, ok, today(), o));
    A.recordAnswer({ id, step, lessonId: 'gr-prepositions', ok: false, info: { given: 'in' }, source: 'lesson', apply: grade(false) });
    let learner = L.load(mem.get(L.KEY));
    check(learner.misses[0]?.wrong === 'We met in Monday.' && learner.misses[0].right === 'We met on Monday.', 'в ошибках — целые предложения');
    check(learner.kinds.prepositions?.open && JSON.parse(mem.get(L.LOG_KEY)).length === 1 && getState().cards[id].box === 1, 'вид открыт, журнал записан, карточка заведена');
    learner.misses[0].wrongDay -= 2;
    mem.set(L.KEY, JSON.stringify(learner));
    for (const info of [{ hinted: true }, { disputed: true }, { near: true }, { typo: true }, { synonym: true }]) A.recordAnswer({ id, step, lessonId: 'gr-prepositions', ok: false, info, source: 'review', apply: grade(false) });
    learner = L.load(mem.get(L.KEY));
    check(getState().cards[id].lapses === 1 && learner.misses[0].rightDay === null && learner.kinds.prepositions.w[L.weekOf(today())][1] === 1, 'подсказка, спор, «не та конструкция», опечатка, синоним: не ошибка и не перелом');
    A.recordAnswer({ id, step, lessonId: 'gr-prepositions', ok: true, source: 'review', apply: grade(true) });
    check(TA.list().length === 1 && TA.list()[0].ru === 'в понедельник', 'верный ответ в другой день — перелом');
    const errs = () => L.load(mem.get(L.KEY)).kinds.prepositions.w[L.weekOf(today())].join();
    const beforeLate = errs();
    A.recordAnswer({ id, step, lessonId: 'gr-prepositions', ok: false, late: true, info: { given: 'on' }, source: 'quick', apply: grade(false) });
    check(errs() === beforeLate && getState().cards[id].lapses === 2 && L.load(mem.get(L.KEY)).misses.length === 1, 'опоздал: ошибка карточки, но не вида и не в перелом');
    A.recordAnswer({ id: 'w:allocate', ex: { type: 'recall' }, ok: false, info: { given: 'x' }, source: 'review' });
    check(L.load(mem.get(L.KEY)).misses.length === 1, 'ввод без смысла в перелом не пишется');
    store.saveState();
    check(mem.get('english-tutor-srs-before-coach')?.includes('"box":3') && !mem.get('english-tutor-srs-before-coach').includes('"s":'), 'прежняя строка сохранена один раз перед новым форматом');
  } finally {
    if (real) Object.defineProperty(globalThis, 'localStorage', real); else delete globalThis.localStorage;
  }
}
