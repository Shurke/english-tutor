// Сводки для экрана «Прогресс». Чистая логика без DOM и localStorage (проверяет test/progress.js).
import * as S from './srs.js';
import { moduleStats } from './progress.js';

/** Разложить карточки списка: выучено (коробка ≥ LEARNED_BOX), в изучении, не начато. */
export function listStats(state, ids) {
  const r = { learned: 0, learning: 0, fresh: 0, total: ids.length };
  for (const id of ids) {
    const c = state.cards[id];
    if (!c) r.fresh++;
    else if (c.box >= S.LEARNED_BOX) r.learned++;
    else r.learning++;
  }
  return r;
}

export const sumStats = (list) => list.reduce((a, b) => ({
  learned: a.learned + b.learned, learning: a.learning + b.learning, fresh: a.fresh + b.fresh, total: a.total + b.total,
}), { learned: 0, learning: 0, fresh: 0, total: 0 });

/** Уроки и звёзды по модулям (только модули с уроками). */
export const lessonStats = (progress, modules) => modules
  .filter((m) => !m.soon && m.lessons?.length)
  .map((m) => ({ id: m.id, title: m.title, ...moduleStats(progress, m.lessons.map((l) => l.id)) }));

/** Нагрузка повторений по дням: [{ day, count }], первый день — сегодня вместе с просроченными. */
export const load7 = (state, today, days = 7) => S.forecast(state, today, days).map((count, i) => ({ day: today + i, count }));

/** Слабые места: живые карточки с ошибками; больше ошибок — выше, при равенстве — из меньшей коробки. */
export function weakCards(state, limit = 10) {
  return Object.entries(state.cards)
    .filter(([id, c]) => c.lapses > 0 && S.isLive(id))
    .sort((a, b) => b[1].lapses - a[1].lapses || a[1].box - b[1].box || (a[0] < b[0] ? -1 : 1))
    .slice(0, limit)
    .map(([id, c]) => ({ id, lapses: c.lapses, box: c.box }));
}

/** Ошибки по темам: groups — [{ title, ids }]; только темы с ошибками, больше ошибок — выше. */
export const topicLapses = (state, groups) => groups
  .map((g) => ({ title: g.title, lapses: g.ids.reduce((n, id) => n + (state.cards[id]?.lapses ?? 0), 0) }))
  .filter((g) => g.lapses > 0)
  .sort((a, b) => b.lapses - a.lapses);

// ---------- стена слов ----------
/** Слова и выражения: слова, идиомы, фразы, свои фразы и повседневные (без упражнений «e:сценарий:sN»). */
const WORDY = /^(w|i|p|u):|^e:(?![^:]+:s\d)/;

/** Отмечено входным тестом и с тех пор не спрашивалось: ученик этого слова здесь не учил. */
export const isTested = (c) => c.seen === 0 && c.box >= S.LEARNED_BOX;

/** Начатые учеником слова и выражения, по дате последнего ответа: свежие первыми. */
export const wallCards = (state, live = S.isLive) => Object.entries(state.cards)
  .filter(([id, c]) => WORDY.test(id) && !isTested(c) && live(id))
  .sort((a, b) => b[1].last - a[1].last)
  .map(([id, c]) => ({ id, box: c.box, lapses: c.lapses }));

/** Насыщенность на стене: 1 — коробки 1–2, 2 — третья, 3 — четвёртая, 4 — от LEARNED_BOX. */
export const shade = (box) => (box >= S.LEARNED_BOX ? 4 : box >= 4 ? 3 : box >= 3 ? 2 : 1);

/** Подпись для озвучки. Забытое после ошибки слово не «только начали». */
export const strengthText = ({ box, lapses }) => (box >= S.LEARNED_BOX ? 'помните крепко' : box >= 3 || lapses > 0 ? 'учите' : 'только начали');

/** { solid, total }: solid — коробка ≥ LEARNED_BOX, то есть расчётная память не короче INTERVALS[LEARNED_BOX] (35 дней). */
export const wallCount = (cards) => ({ solid: cards.filter((c) => c.box >= S.LEARNED_BOX).length, total: cards.length });

/** Клетка календаря: 1 и 2 — занимался, но меньше половины и не меньше половины цели; 3 — цель выполнена. Урок считается как 10 заданий. */
export function density(entry, goal) {
  if (!entry) return 0;
  const k = (entry.c + entry.l * 10) / goal;
  return k >= 1 ? 3 : k >= 1 / 2 ? 2 : 1;
}
