// Сборка занятия (js/coach.js): доли, правила для нового и повторов, объяснение.
import { compose, requeue } from '../js/coach.js';
import * as S from '../js/srs.js';
import * as L from '../js/learner.js';
import * as W from '../js/words.js';
import * as I from '../js/idioms.js';
import * as DP from '../js/depth.js';

const poolIds = (prefix) => (prefix === 'i:' ? I.decks().flatMap((d) => d.ids) : DP.idsOf(DP.KINDS.find((k) => k.code === 'c')));

export default function run({ check }) {
  console.log('\nСборка занятия (test/coach.js)');
  const T = 20000, progress = { lessons: { basics: {} } };
  const words = W.allDecks().flatMap((d) => d.ids);
  const stateWith = (n, due, ago = 5) => ({ cards: Object.fromEntries(words.slice(0, n).map((id) => [id, { box: 2, due, seen: 2, lapses: 0, last: T - ago, s: 3, d: 5, lv: 1 }])), newDay: 0, newCount: 0 });
  const build = (state, learner, extra = {}) => compose({ state, learner, progress, today: T, size: 20, spheres: [], ...extra });
  const weakArticles = () => { const l = L.fresh(); for (let i = 0; i < 4; i++) L.record(l, { kinds: ['articles'], ok: false, day: T - 2 }); return l; };

  const first = compose({ state: S.fresh(), learner: L.fresh(), progress: { lessons: {} }, today: T, spheres: [] });
  check(first.parts.probe === 10 && first.parts.new === 6 && first.parts.again === 6 && new Set(first.items.filter((x) => x.role === 'probe').map((x) => x.kind)).size === 10, 'первое занятие: 10 проб разных видов и 6 новых слов');
  check(/первое занятие/.test(first.why[0]), 'первое занятие так и объяснено');

  const p = build(stateWith(12, T), weakArticles());
  const role = (r) => p.items.filter((x) => x.role === r);
  check(p.items.length === 20 && p.parts.review >= 9 && p.parts.weak >= 2 && p.parts.weak <= 6 && p.parts.probe >= 1 && p.parts.new === 3, `доли: ${JSON.stringify({ ...p.parts, kinds: undefined })}`);
  check(new Set(role('weak').map((x) => x.text)).size === role('weak').length && role('weak').every((x) => x.kind === 'articles'), 'слабое место: разные предложения одного вида');
  check(new Set(p.items.filter((x) => x.role !== 'again').map((x) => x.id)).size === p.items.length - p.parts.again, 'одно задание не попадает в занятие дважды');
  const gaps = p.items.map((x, i) => (x.role === 'new' ? p.items.findIndex((y) => y.role === 'again' && y.id === x.id) - i : null)).filter((x) => x !== null);
  check(gaps.length === 3 && gaps.every((g) => g >= 4 && g <= 8) && p.items.filter((x) => x.role === 'again').every((x) => x.lv === 2), `новое возвращается через 5–8 заданий на уровне 2: ${gaps.join(', ')}`);
  check(/^Сегодня \d+ (слов|слова)\S* и выражени\S+ на повторение\.?/.test(p.why[0]) && /^Артикли: 4 ошибки за две недели, сегодня \d новых? предложени/.test(p.why[1]) && p.why.length <= 3, `объяснение: ${p.why.join(' ')}`);
  check(p.minutes === 7 && p.items.every((x) => x.id && x.role && x.module && x.type), 'минуты и поля заданий');
  check(JSON.stringify(build(stateWith(12, T), weakArticles())) === JSON.stringify(p), 'один seed — одно занятие');

  const served = weakArticles(), ids = role('weak').map((x) => x.id);
  for (const id of ids) L.serve(served, id, T - 3);
  check(build(stateWith(12, T), served).items.every((x) => x.role !== 'weak' || !ids.includes(x.id)), 'предложение, показанное меньше 14 дней назад, не берётся');

  const pile = build(stateWith(60, T - 10, 30), weakArticles());
  check(pile.parts.new === 0 && pile.why.includes('Новых слов сегодня нет: сначала нужно разобрать накопившиеся повторения.'), 'просрочено три занятия: нового нет, и это сказано');
  check(/^Сегодня \d+ (слово и выражение|слова и выражения|слов и выражений) на повторение: выбран\S+ те?.*пора освежить\.$/.test(pile.why[0]) && !/60|забыли/.test(pile.why.join(' ')), `названо только сегодняшнее, без общего числа: ${pile.why[0]}`);
  const news = [20, 40, 60].map((n) => build(stateWith(n, T), weakArticles()).parts.new);
  check(news.join() === '3,2,0', `нового плавно меньше: при 20, 40 и 60 просроченных — ${news.join(', ')}`);
  const cardWeak = L.fresh();
  for (let i = 0; i < 4; i++) L.record(cardWeak, { kinds: ['meaning'], ok: false, day: T - 2 });
  check(build(stateWith(12, T), cardWeak).parts.weak === 0, 'вид, который тренируют карточки, отдельных слотов не занимает');
  // сочетания и идиомы: в занятии и карточки к повторению, и новые предложения банка
  for (const [kind, prefix] of [['collocation', 'd:c:'], ['idioms', 'i:']]) {
    const l = L.fresh();
    for (let i = 0; i < 4; i++) L.record(l, { kinds: [kind], ok: false, day: T - 2 });
    const cards = poolIds(prefix).slice(0, 6), state = stateWith(12, T);
    for (const id of cards) state.cards[id] = { box: 2, due: T, seen: 2, lapses: 1, last: T - 5, s: 3, d: 5, lv: 1 };
    const day = build(state, l), weak = day.items.filter((x) => x.role === 'weak');
    const review = day.items.filter((x) => x.role === 'review' && x.id.startsWith(prefix));
    check(weak.length >= 2 && weak.every((x) => x.id.startsWith(`b:${kind}:`)) && review.length === cards.length, `${kind}: карточек к повторению ${review.length}, новых предложений ${weak.length}`);
  }
  const sloppy = weakArticles();
  for (let i = 0; i < 12; i++) L.record(sloppy, { kinds: ['present'], ok: i % 2 === 0, day: T - 1 });
  check(build(stateWith(12, T), sloppy).parts.new === 2, 'точность ниже 75 %: нового вдвое меньше');
  const idle = build(stateWith(30, T + 20), L.fresh());
  check(idle.parts.new >= 4 && idle.items.length >= 16, `повторять нечего — больше нового и проб: ${JSON.stringify({ ...idle.parts, kinds: undefined })}`);

  const items = p.items.slice();
  check(requeue(items, 2) && items[7].id === p.items[2].id && items[7].retry && !requeue(items, 7), 'ошибка возвращается один раз через 4 задания');
}
