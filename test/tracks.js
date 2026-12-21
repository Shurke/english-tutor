// Три направления: состав, порядок, отсутствие дублей, подпись «Моя сфера», первый запуск. Подключается из test/run.js.
import { MODULES } from '../js/lessons.js';
import * as K from '../js/tracks.js';

export default function ({ check }) {
  console.log('Направления (test/tracks.js)');
  check(K.TRACKS.map((t) => t.title).join() === 'База,Профессия,Продвинутый уровень', 'три направления: База, Профессия, Продвинутый уровень');
  const ids = K.TRACKS.flatMap((t) => t.rows.filter((r) => r.type === 'module').map((r) => r.id));
  check(new Set(ids).size === ids.length && ids.slice().sort().join() === MODULES.map((m) => m.id).sort().join(), 'каждый модуль в одном направлении, без дублей и пропусков');
  const rows = K.TRACKS.flatMap((t) => t.rows.map((r) => r.id));
  check(new Set(rows).size === rows.length, 'строки не повторяются');
  check(K.modulesOf('base').map((m) => m.id).join() === 'order,grammar,general,words', 'База: порядок слов, грамматика, повседневный английский, слова');
  check(K.modulesOf('work').map((m) => m.id).join() === 'letters,idioms', 'Профессия: письма, идиомы');
  check(K.modulesOf('adv').map((m) => m.id).join() === 'advanced,reading', 'Продвинутый уровень: продвинутая грамматика, чтение');
  check(K.trackOfModule('letters') === 'work' && K.trackOfModule('nope') === null, 'направление модуля');
  check(K.everydayHref() === '#/m/general', 'ссылка «Повседневного английского» в одном месте: everydayHref()');
  check(!K.TRACKS.some((t) => t.rows.some((r) => r.type === 'sphere')), '«Примеры к словам» — настройка, а не раздел курса');
  check(K.isFirstRun({}) && !K.isFirstRun({ lessons: 1 }) && !K.isFirstRun({ cards: 3 }) && !K.isFirstRun({ activeDays: 1 }) && !K.isFirstRun({ shown: true }), 'первый запуск: только без прогресса и один раз');
}
