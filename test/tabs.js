// Нижнее меню: корневые экраны и сводка «Сегодня». Подключается из test/run.js.
import * as T from '../js/tabs.js';

export default function ({ check }) {
  console.log('Нижнее меню (test/tabs.js)');
  check(T.TABS.join() === 'home,course,practice,progress', 'четыре вкладки: Сегодня, Курс, Практика, Прогресс');
  check(T.tabOf('') === 'home' && T.tabOf('#') === 'home' && T.tabOf('#/') === 'home', 'пустой адрес — «Сегодня»');
  check(T.tabOf('#/course') === 'course' && T.tabOf('#/practice') === 'practice' && T.tabOf('#/progress') === 'progress', 'адреса вкладок');
  const inner = ['#/m/order', '#/l/order-1', '#/quick', '#/review', '#/my', '#/dictation', '#/check', '#/settings', '#/everyday', '#/everyday/home', '#/spheres/first', '#/checkpoint', '#/placement', '#/progress/w:allocate', '#/course/x', '#/w/verbs-1'];
  check(inner.every((h) => T.tabOf(h) === null), 'внутренние экраны (урок, сценарий, карточки, тест, настройки): меню скрыто');
  check(T.summaryItems({}).length === 0, 'у нового ученика сводки нет');
  check(T.summaryItems({ cards: 12, lessons: 1, streak: 3 }).map((x) => `${x.n} ${x.label}`).join('|') === '12 карточек сегодня|1 урок пройден|3 дня подряд', 'сводка: склонение подписей');
  check(T.summaryItems({ cards: 21, lessons: 5, streak: 2 }).map((x) => x.label).join('|') === 'карточка сегодня|уроков пройдено|дня подряд', 'сводка: 21 карточка, 5 уроков, 2 дня');
  check(T.summaryItems({ cards: 0, lessons: 4, streak: 0 }).map((x) => x.id).join() === 'lessons', 'нулевые числа не показываются');
}
