// Главный экран: подписи и адреса действий из plan.js, место в начатом уроке, что показывать из привычки.
import { buildPlan, actionText, homePlan } from '../js/plan.js';
import { restore, snapshot } from '../js/lesson-resume.js';
import { newSession, advance } from '../js/check.js';
import { LESSONS, MODULES } from '../js/lessons.js';
import { cardSection, lessonSection } from '../js/section-status.js';
import * as A from '../js/activity.js';
import * as P from '../js/progress.js';

export default function run({ check }) {
  console.log('\nГлавный экран (test/home.js)');
  const lesson = (started) => ({ href: '#/l/objects', module: 'order', section: 'Порядок слов', name: 'Дополнения', n: 2, total: 8, started });
  const deck = { href: '#/w/verbs-1', module: 'words', kind: 'words', list: 'verbs', n: 1, size: 20, first: true };
  const ids = (p) => [p.main?.id, ...p.items.map((i) => i.id)].join();

  const fresh = buildPlan({ lesson: lesson(false), deck, newLeft: 40 });
  check(fresh.main.button === 'Изучить первые 20 слов' && fresh.main.href === '#/w/verbs-1', 'новый ученик: первые 20 слов ведут в колоду 1 глаголов');
  check(ids(fresh) === 'deck,lesson' && fresh.items[0].title === 'Начать: Порядок слов', 'неначатый урок — «Начать: раздел», без «Продолжить»');
  const reading = { href: '#/r/x', module: 'reading', name: 'Memo', n: 1, total: 24, level: 'B2+', started: false };
  const next = { ...deck, n: 2, href: '#/w/verbs-2', first: false };
  const mid = buildPlan({ due: 12, lesson: lesson(true), deck: next, newLeft: 40, quick: 20 });
  check(mid.main.button === 'Повторить 12 карточек' && mid.main.href === '#/review' && ids(mid) === 'review,lesson,quick', 'есть повторения: они главные, ниже продолжение урока и быстрое занятие');
  check(mid.items[0].title === 'Продолжить: Порядок слов' && mid.items[0].sub === 'Урок 2 из 8 · Дополнения', 'урок: раздел в названии, номер и тема в подписи');
  check(buildPlan({ due: 5, lesson: lesson(false), deck: next, newLeft: 40 }).items[0].title === 'Новые слова: глаголы, колода 2 (20 слов)', 'колода названа явно');
  check(buildPlan({ due: 90, quick: 20 }).main.button === 'Повторить 30 карточек', 'на кнопке — сколько будет в сессии, а не вся очередь');
  check(buildPlan({ lesson: lesson(true), deck, newLeft: 40 }).main.button === 'Продолжить: Порядок слов', 'начатый урок важнее новой колоды');
  check(buildPlan({ lesson: lesson(false), deck, newLeft: 0 }).main.button === 'Начать: Порядок слов', 'лимит новых исчерпан — следующий урок');
  check(buildPlan({ quick: 10 }).main.id === 'quick' && buildPlan({ quick: 10 }).items.length === 0, 'когда остальное пройдено — быстрое занятие');

  // все сочетания: главный шаг один и по правилу, второстепенных не больше двух и они его не повторяют
  const rank = ['review', 'lesson+', 'deck', 'lesson', 'quick'];
  const key = (a) => (a.id === 'lesson' && a.started ? 'lesson+' : a.id);
  let bad = 0;
  for (const due of [0, 7]) for (const les of [null, lesson(false), lesson(true)]) for (const d of [null, deck]) for (const newLeft of [0, 40]) for (const quick of [0, 20]) {
    const p = buildPlan({ due, lesson: les, deck: d, newLeft, quick });
    const all = [p.main, ...p.items].filter(Boolean);
    const can = [due && 'review', les?.started && 'lesson+', d && newLeft && 'deck', les && !les.started && 'lesson', quick && 'quick'].filter(Boolean);
    if ((p.main && key(p.main)) !== (can.length ? rank.find((r) => can.includes(r)) : null) || p.items.length > 2
      || new Set(all.map((a) => a.href)).size !== all.length || !all.every((a) => actionText(a).button === a.button)) bad++;
  }
  check(bad === 0, `главный шаг по порядку приоритета, второстепенные ему не противоречат (нарушений: ${bad})`);

  // занятие дня
  const coach = { done: false, started: false, count: 20, minutes: 7, parts: [], why: [], preview: null };
  const story = { href: '#/s/1', title: 'История', sub: 'Серия 1: …' };
  const day = buildPlan({ due: 12, lesson: lesson(true), deck: next, newLeft: 40, quick: 20, coach, story });
  check(day.main.id === 'coach' && day.main.href === '#/today' && day.main.button === 'Начать занятие' && ids(day) === 'coach,lesson,story', 'занятие дня — главный шаг, под ним начатый урок и история');
  check(buildPlan({ coach: { ...coach, started: true } }).main.button === 'Продолжить занятие', 'прерванное занятие — «Продолжить»');
  check(ids(buildPlan({ coach, checkpoint: 'continue', lesson: lesson(true), story })) === 'coach,checkpoint,story' && ids(buildPlan({ coach, lesson: lesson(false), deck, newLeft: 40, reading })) === 'coach', 'вторым — только начатое: контрольная или урок');
  const after = buildPlan({ due: 12, lesson: lesson(false), deck: next, newLeft: 40, quick: 20, coach: { done: true, count: 10 }, story });
  check(ids(after) === 'lesson,coach-more,story' && after.items[0].button === 'Ещё 10 заданий' && after.items[0].href === '#/today/more', 'после занятия: урок главный, «Ещё 10 заданий» второстепенным; повторения и колоды не предлагаются');
  check(ids(buildPlan({ coach: { done: true, count: 4 } })) === 'coach-more' && buildPlan({ coach: { done: true, count: 4 } }).main.button === 'Ещё 4 задания' && buildPlan({ coach: { done: true, started: true } }).main.button === 'Продолжить занятие', 'больше нечего — ещё занятие, на кнопке настоящее число');
  check(!buildPlan({ coach: { done: true, count: 0 } }).main && ids(buildPlan({ lesson: lesson(true), coach: { done: true, count: 0 } })) === 'lesson', 'собрать нечего — кнопки «Ещё» нет');

  const home = homePlan(P.fresh());
  check(home.main.id === 'coach' && home.main.button === 'Начать занятие' && home.main.count > 0 && home.main.why.length && home.main.parts.every((x) => x.kind && x.count && x.title) && home.back === null, 'новый ученик: первое занятие с объяснением');
  const pv = home.main.preview;
  check(pv && (pv.en ? /[a-z]/i.test(pv.en) : pv.ru) && (!pv.gap || pv.en.slice(...pv.gap) === '___'), `предложение первого задания: ${JSON.stringify(pv)}`);
  check(home.sections.words.text === '1500 слов' && home.sections.idioms.text === '190 выражений' && home.sections.general.text === '12 уроков · 120 фраз'
    && Object.values(home.sections).every((s) => !s.bar), 'неначатые разделы: объём без полоски');
  const inOrder = homePlan({ lessons: { [LESSONS[0].id]: { stars: 3, runs: 1, at: 1 } } });
  check(inOrder.items[0].title === 'Продолжить: Порядок слов' && inOrder.items[0].sub.startsWith('Урок 2 из 8 · '), 'раздел в процессе — его продолжение сразу под занятием');

  const order = MODULES.find((m) => m.id === 'order');
  const one = lessonSection({ lessons: { [order.lessons[0].id]: { stars: 3 } } }, order, null);
  check(one.text === '1 из 8 уроков' && one.bar.learned === 1 / 8, 'начатый раздел: статус и полоска');
  check(lessonSection({ lessons: Object.fromEntries(order.lessons.map((x) => [x.id, { stars: 1 }])) }, order, null).text === 'Завершено', 'пройденный раздел — «Завершено»');
  check(cardSection({ total: 3, learned: 1 }, 1500, ['слово', 'слова', 'слов']).text === 'Выучено 1 из 1500', 'начатые слова: «Выучено N из …»');

  const l = LESSONS[0], s = newSession(l);
  check(restore(l, snapshot(s)) === null, 'открытый, но не пройденный ни на шаг урок не считается начатым');
  advance(s); advance(s);
  const r = restore(l, JSON.parse(JSON.stringify(snapshot(s))));
  check(r?.i === 2 && r.lesson === l, 'урок продолжается с того же шага');
  check(restore(LESSONS[1], snapshot(s)) === null && restore(l, { ...snapshot(s), steps: 1 }) === null && restore(l, { ...snapshot(s), queue: [999] }) === null && restore(l, null) === null, 'чужие, устаревшие и испорченные данные отброшены');

  const act = A.fresh();
  check(A.homeHabit(act, 100).goal.done === 0 && A.homeHabit(act, 100).streak === 0, 'без истории — ноль из цели');
  A.record(act, 100, { cards: 3 });
  check(A.homeHabit(act, 100).goal.done === 3 && A.homeHabit(act, 100).streak === 0, 'один день — без серии');
  A.record(act, 101, { cards: 3 });
  check(A.homeHabit(act, 101).streak === 2, 'серия с двух дней подряд');

  // путь B2 → C1: основная программа, затем чтение, затем общий английский; контрольная — когда подошёл срок
  const gen = { ...lesson(false), module: 'general', section: 'Общий английский' };
  const rp = buildPlan({ lesson: lesson(false), reading, quick: 10 });
  check(ids(rp) === 'lesson,reading,quick' && rp.items[0].title === 'Читать: Memo' && rp.items[0].sub === 'Текст 1 из 24 · B2+', 'после уроков основной программы — следующий текст «Чтения»');
  check(ids(buildPlan({ lesson: gen, reading })) === 'reading,lesson', 'чтение раньше уроков «Общего английского»');
  check(buildPlan({ reading, checkpoint: 'due' }).items[0].id === 'checkpoint', 'срок контрольной подошёл — она в списке шагов после чтения');
  const cp = buildPlan({ due: 5, checkpoint: 'continue', lesson: lesson(true) });
  check(ids(cp) === 'review,checkpoint,lesson' && cp.items[0].title === 'Продолжить контрольную', 'начатая контрольная — сразу после повторения');
  check(buildPlan({ checkpoint: 'due', quick: 10 }).main.id === 'checkpoint', 'когда больше нечего: контрольная, а не быстрое занятие');
  check(homePlan(P.fresh()).offer?.id === 'placement', 'новому ученику — одно предложение: тест слов');
}
