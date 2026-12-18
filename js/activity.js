// Ежедневная привычка: серия дней, дневная цель, календарь активности, план на сегодня.
// Чистая логика без DOM и localStorage: день — номер локального дня, как в srs.js (dayOf).
export const KEY = 'english-tutor-activity';
export const GOALS = [10, 20, 30];
export const DEFAULT_GOAL = 20;
const KEEP_DAYS = 400;

export const fresh = () => ({ goal: DEFAULT_GOAL, days: {}, celebrated: 0 });

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/** Разобрать сохранённое состояние; всё неверное отбрасывается, а не ломает приложение. */
export function load(raw) {
  const s = fresh();
  let d = null;
  try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { d = null; }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return s;
  if (GOALS.includes(d.goal)) s.goal = d.goal;
  const cel = int(d.celebrated, 0, 1e6);
  if (cel !== null) s.celebrated = cel;
  if (d.days && typeof d.days === 'object' && !Array.isArray(d.days)) {
    for (const [k, v] of Object.entries(d.days)) {
      const day = int(Number(k), 1, 1e6);
      if (day === null || !v || typeof v !== 'object') continue;
      const c = int(v.c ?? 0, 0, 1e6), l = int(v.l ?? 0, 0, 1e6);
      if (c === null || l === null || c + l === 0) continue;
      s.days[day] = { c, l };
    }
  }
  return s;
}

export const setGoal = (s, n) => { if (GOALS.includes(n)) s.goal = n; return s.goal; };

/**
 * Записать занятие: cards — карточек повторено или введено, lessons — уроков пройдено.
 * Возвращает { reachedGoal }: true, если этим занятием дневная цель выполнена впервые за день.
 */
export function record(s, day, { cards = 0, lessons = 0 } = {}) {
  const before = cardsOn(s, day);
  const e = s.days[day] || (s.days[day] = { c: 0, l: 0 });
  e.c += Math.max(0, cards | 0);
  e.l += Math.max(0, lessons | 0);
  if (e.c + e.l === 0) delete s.days[day];
  const keys = Object.keys(s.days);
  if (keys.length > KEEP_DAYS) for (const k of keys.map(Number).sort((a, b) => a - b).slice(0, keys.length - KEEP_DAYS)) delete s.days[k];
  const reachedGoal = before < s.goal && e.c >= s.goal && s.celebrated !== day;
  if (reachedGoal) s.celebrated = day;
  return { reachedGoal };
}

export const cardsOn = (s, day) => s.days[day]?.c ?? 0;
export const isActive = (s, day) => !!s.days[day];

/** Серия: сколько дней подряд были занятия. Если сегодня ещё не занимались, серия жива до конца дня (считаем со вчера). */
export function streak(s, today) {
  const todayDone = isActive(s, today);
  let d = todayDone ? today : today - 1, n = 0;
  while (isActive(s, d)) { n++; d--; }
  // лучшая серия за всё время
  const days = Object.keys(s.days).map(Number).sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const x of days) { run = prev !== null && x === prev + 1 ? run + 1 : 1; if (run > best) best = run; prev = x; }
  return { current: n, best: Math.max(best, n), todayDone };
}

/** Прогресс дневной цели. */
export function goalProgress(s, today) {
  const done = cardsOn(s, today);
  return { done, goal: s.goal, left: Math.max(0, s.goal - done), reached: done >= s.goal, ratio: Math.min(1, done / s.goal) };
}

/** Индекс дня недели, понедельник = 0 (1 января 1970 — четверг). */
export const weekdayOf = (day) => (((day + 3) % 7) + 7) % 7;

/**
 * Календарь последних недель: массив недель, в каждой 7 ячеек (пн–вс).
 * Ячейка: { day, level 0..3, today, future }; level — по числу карточек (уроки считаются как 10 карточек).
 */
export function calendar(s, today, weeks = 8) {
  const monday = today - weekdayOf(today);
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      const day = monday - w * 7 + i, e = s.days[day];
      const amount = e ? e.c + e.l * 10 : 0;
      week.push({ day, level: !e ? 0 : amount >= s.goal ? 3 : amount >= s.goal / 2 ? 2 : 1, today: day === today, future: day > today });
    }
    out.push(week);
  }
  return out;
}

/** Сколько дней за последние n было занятий. */
export function activeDaysIn(s, today, n) {
  let c = 0;
  for (let d = today - n + 1; d <= today; d++) if (isActive(s, d)) c++;
  return c;
}

/**
 * План на сегодня: до 3 пунктов по порядку «повторить → продолжить урок → новая колода».
 * ctx: { due, lesson: { title, href } | null, deck: { label, href } | null, newLeft }
 */
export function planToday({ due = 0, lesson = null, deck = null, newLeft = 0 } = {}) {
  const items = [];
  if (due > 0) items.push({ id: 'review', href: '#/review', count: due });
  if (lesson) items.push({ id: 'lesson', href: lesson.href, title: lesson.title });
  if (deck && newLeft > 0) items.push({ id: 'deck', href: deck.href, title: deck.label });
  return items.slice(0, 3);
}
