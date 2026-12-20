// Главный экран: подписи и адреса действий из plan.js, место в начатом уроке, что показывать из привычки.
import { buildPlan, actionText, homePlan } from '../js/plan.js';
import { restore, snapshot } from '../js/lesson-resume.js';
import { newSession, advance } from '../js/check.js';
import { LESSONS } from '../js/lessons.js';
import * as A from '../js/activity.js';
import * as P from '../js/progress.js';

export default function run({ check }) {
  console.log('\nГлавный экран (test/home.js)');
  const lesson = (started) => ({ href: '#/l/objects', module: 'order', name: 'Дополнения', n: 2, total: 8, started });
  const deck = { href: '#/w/verbs-1', module: 'words', kind: 'words', list: 'verbs', n: 1, size: 20, first: true };
  const ids = (p) => [p.main?.id, ...p.items.map((i) => i.id)].join();

  const fresh = buildPlan({ lesson: lesson(false), deck, newLeft: 40 });
  check(fresh.main.button === 'Изучить первые 20 слов' && fresh.main.href === '#/w/verbs-1', 'новый ученик: первые 20 слов ведут в колоду 1 глаголов');
  check(ids(fresh) === 'deck,lesson' && fresh.items[0].title === 'Начать урок', 'неначатый урок — «Начать урок», без «Продолжить»');
  const mid = buildPlan({ due: 12, lesson: lesson(true), deck: { ...deck, n: 2, href: '#/w/verbs-2', first: false }, newLeft: 40, quick: 20 });
  check(mid.main.button === 'Повторить 12 карточек' && mid.main.href === '#/review' && ids(mid) === 'review,quick,lesson,deck', 'есть повторения: они главные, ниже три быстрых действия');
  check(mid.items[2].title === 'Новые слова: глаголы, колода 2 (20 слов)', 'колода названа явно');
  check(mid.items[1].sub === 'Урок 2 из 8: Дополнения', 'урок: номер и название без обрезки');
  check(buildPlan({ due: 90, quick: 20 }).main.button === 'Повторить 30 карточек', 'на кнопке — сколько будет в сессии, а не вся очередь');
  check(buildPlan({ lesson: lesson(true), deck, newLeft: 40 }).main.button === 'Продолжить урок «Дополнения»', 'начатый урок важнее новой колоды');
  check(buildPlan({ lesson: lesson(false), deck, newLeft: 0 }).main.button === 'Начать урок «Дополнения»', 'лимит новых исчерпан — следующий урок');
  check(buildPlan({ quick: 10 }).main.id === 'quick' && buildPlan({ quick: 10 }).items.length === 0, 'когда остальное пройдено — быстрое занятие');
  check([fresh, mid].every((p) => [p.main, ...p.items].every((a) => actionText(a).button === a.button)), 'подписи берутся из actionText');

  const home = homePlan(P.fresh());
  check(home.main.href === '#/w/verbs-1' && home.next === 'words' && !home.items.some((i) => i.id === 'quick'), 'homePlan нового ученика: колода, «Дальше» у слов, без быстрого занятия');
  check(home.sections.words.status === 'Не начато' && home.sections.idioms.status === 'Не начато', 'слова и идиомы: не начато');

  const l = LESSONS[0], s = newSession(l);
  check(restore(l, snapshot(s)) === null, 'открытый, но не пройденный ни на шаг урок не считается начатым');
  advance(s); advance(s);
  const r = restore(l, JSON.parse(JSON.stringify(snapshot(s))));
  check(r?.i === 2 && r.lesson === l, 'урок продолжается с того же шага');
  check(restore(LESSONS[1], snapshot(s)) === null && restore(l, { ...snapshot(s), steps: 1 }) === null && restore(l, { ...snapshot(s), queue: [999] }) === null && restore(l, null) === null, 'чужие, устаревшие и испорченные данные отброшены');

  const act = A.fresh();
  check(!A.homeHabit(act, 100).history && A.homeHabit(act, 100).streak === 0, 'без истории — только цель');
  A.record(act, 100, { cards: 3 });
  check(A.homeHabit(act, 100).history && A.homeHabit(act, 100).streak === 0, 'один день — без серии');
  A.record(act, 101, { cards: 3 });
  check(A.homeHabit(act, 101).streak === 2, 'серия с двух дней подряд');
}
