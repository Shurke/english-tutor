// Нижнее меню: корневые экраны. Подключается из test/run.js.
import * as T from '../js/tabs.js';

export default function ({ check }) {
  console.log('Нижнее меню (test/tabs.js)');
  check(T.TABS.join() === 'home,course,practice,progress', 'четыре вкладки: Сегодня, Курс, Практика, Прогресс');
  check(T.tabOf('') === 'home' && T.tabOf('#') === 'home' && T.tabOf('#/') === 'home', 'пустой адрес — «Сегодня»');
  check(T.tabOf('#/course') === 'course' && T.tabOf('#/practice') === 'practice' && T.tabOf('#/progress') === 'progress', 'адреса вкладок');
  const inner = ['#/m/order', '#/l/order-1', '#/quick', '#/review', '#/my', '#/dictation', '#/check', '#/settings', '#/everyday', '#/everyday/home', '#/spheres/first', '#/checkpoint', '#/placement', '#/progress/w:allocate', '#/course/x', '#/w/verbs-1'];
  check(inner.every((h) => T.tabOf(h) === null), 'внутренние экраны (урок, сценарий, карточки, тест, настройки): меню скрыто');
}
