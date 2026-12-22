// Экран «Прогресс»: логика сводок (js/progress-stats.js) и правила интерфейса. Отдельно: `node test/progress.js`.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../js/srs.js';
import { listStats, sumStats, lessonStats, load7, weakCards, wallCards, wallCount, shade, strengthText, isTested, density } from '../js/progress-stats.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function run() {
  let failures = 0;
  const check = (cond, msg) => { if (cond) console.log(`  ✓ ${msg}`); else { failures++; console.log(`  ✗ ${msg}`); } };
  const T = 20000;
  S.registerSource('p', { getItem: (id) => (id === 'p:gone' ? undefined : { id }) });
  const card = (box, due, lapses = 0) => ({ box, due, seen: 1, lapses, last: T - 1 });
  const state = { ...S.fresh(), cards: { 'p:a': card(5, T + 40, 1), 'p:b': card(1, T - 3, 4), 'p:c': card(2, T + 1, 4), 'p:d': card(7, T + 6), 'p:gone': card(1, T, 9) } };

  const s = listStats(state, ['p:a', 'p:b', 'p:d', 'p:new']);
  check(s.learned === 2 && s.learning === 1 && s.fresh === 1 && s.total === 4, 'список: выучено (коробка ≥5), в изучении, не начато');
  const all = sumStats([s, listStats(state, ['p:c'])]);
  check(all.total === 5 && all.learning === 2, 'сумма по спискам');

  const modules = [{ id: 'm', title: 'М', lessons: [{ id: 'x' }, { id: 'y' }] }, { id: 'n', soon: true }];
  const ls = lessonStats({ lessons: { x: { stars: 2 } } }, modules);
  check(ls.length === 1 && ls[0].done === 1 && ls[0].total === 2 && ls[0].stars === 2 && ls[0].maxStars === 6, 'уроки и звёзды по модулям');

  const load = load7(state, T);
  check(load.length === 7 && load[0].day === T && load[0].count === 1 && load[1].count === 1 && load[6].count === 1, 'нагрузка на 7 дней: просроченные — в «сегодня»');
  check(load.reduce((n, d) => n + d.count, 0) === 3, 'карточки за пределами недели и неизвестные не считаются');

  check(weakCards(state).map((w) => w.id).join() === 'p:b,p:c,p:a', 'слабые места: по числу ошибок, затем из меньшей коробки; без карточек без ошибок');
  check(weakCards(state, 2).length === 2 && weakCards(S.fresh()).length === 0, 'не больше лимита; пустое состояние');

  const at = (box, last, seen = 1, lapses = 0) => ({ box, due: T + 1, seen, lapses, last });
  const wall = wallCards({ ...S.fresh(), cards: {
    'w:old': at(6, T - 9), 'w:new': at(1, T), 'u:own': at(2, T - 1, 0), 'e:cafe:latte': at(3, T - 2), 'e:cafe:s1': at(5, T),
    'x:order-1:0': at(5, T), 'w:tested': at(5, T, 0), 'w:checked': at(5, T - 20, 1),
  } }, () => true);
  check(wall.map((c) => c.id).join() === 'w:new,u:own,e:cafe:latte,w:old,w:checked', 'стена: слова и выражения, свежие первыми; без упражнений и слов, отмеченных тестом');
  check(isTested({ seen: 0, box: 5 }) && !isTested({ seen: 1, box: 5 }) && !isTested({ seen: 0, box: 1 }), 'отмеченное тестом: ни разу не спрошено и сразу выучено');
  check(wallCount(wall).solid === 2 && wallCount(wall).total === 5 && S.INTERVALS[S.LEARNED_BOX] > 31, '«надолго» — только коробки, где срок больше месяца');
  check([1, 2, 3, 4, 5, 7].map(shade).join() === '1,1,2,3,4,4', 'насыщенность по коробкам');
  check(strengthText({ box: 6, lapses: 2 }) === 'помните крепко' && strengthText({ box: 1, lapses: 0 }) === 'только начали' && strengthText({ box: 1, lapses: 1 }) === 'учите', 'подписи крепости: забытое не «только начали»');
  check([undefined, { c: 1, l: 0 }, { c: 8, l: 0 }, { c: 15, l: 0 }, { c: 20, l: 0 }, { c: 0, l: 2 }].map((e) => density(e, 20)).join() === '0,1,1,2,3,3', 'плотность клетки календаря; цель — зелёная');

  console.log('Правила интерфейса');
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{2604}\u{2699}\u{270E}\u{2709}\u{2B50}]/u;
  const ui = [['index.html'], ...readdirSync(join(ROOT, 'js')).filter((f) => f.endsWith('.js') && f !== 'lessons.js').map((f) => ['js', f])];
  const dirty = ui.map((p) => join(...p)).filter((f) => emoji.test(readFileSync(join(ROOT, f), 'utf8')));
  check(dirty.length === 0, `нет эмодзи и разнородных значков в разметке и интерфейсе${dirty.length ? ': ' + dirty.join(', ') : ''}`);
  const css = readdirSync(join(ROOT, 'css')).map((f) => readFileSync(join(ROOT, 'css', f), 'utf8')).join('\n');
  check(!/text-transform:\s*uppercase/.test(css), 'нет капслок-меток');
  // Единственное исключение — верхний свет главной кнопки в тёмной теме: объявление --primary.
  const flat = css.replace(/--primary:\s*linear-gradient\([^;]*\);/g, '');
  check(!/linear-gradient\((?!45deg|135deg)/.test(flat), 'нет декоративных градиентов');
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  for (const f of ['js/icons.js', 'js/progress-stats.js', 'js/progress-ui.js', 'js/word-wall.js', 'css/progress.css']) check(sw.includes(`'${f}'`), `${f} есть в ASSETS`);
  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = run();
  console.log(f ? `\n${f} ошибок` : '\nВсё в порядке');
  process.exit(f ? 1 : 0);
}
