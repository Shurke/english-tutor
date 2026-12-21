// Нижнее меню: какие экраны корневые и что показывает сводка на «Сегодня». Чистые функции без DOM.
export const TABS = ['home', 'course', 'practice', 'progress'];

/** Вкладка корневого экрана по адресу или null (урок, сценарий, карточки, тест и прочие внутренние экраны: меню скрыто). */
export function tabOf(hash) {
  const [, kind = '', id] = String(hash || '').split('/');
  if (kind === '' && !id) return 'home';
  if (kind === 'course' || kind === 'practice') return id ? null : kind;
  if (kind === 'progress') return id ? null : 'progress';
  return null;
}

const word = (n, [one, few, many]) => { const m = n % 100, d = n % 10; return m > 10 && m < 15 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many; };

/** Три числа сводки «Сегодня»; нулевые не показываем, у нового ученика сводки нет. */
export function summaryItems({ cards = 0, lessons = 0, streak = 0 }) {
  return [
    { id: 'cards', n: cards, label: `${word(cards, ['карточка', 'карточки', 'карточек'])} сегодня` },
    { id: 'lessons', n: lessons, label: `${word(lessons, ['урок пройден', 'урока пройдено', 'уроков пройдено'])}` },
    { id: 'streak', n: streak, label: `${word(streak, ['день', 'дня', 'дней'])} подряд` },
  ].filter((x) => x.n > 0);
}
