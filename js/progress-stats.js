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
