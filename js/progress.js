// Прогресс ученика: пройденные уроки и звёзды. Только данные и чистые функции (без DOM) — их проверяет test/run.js.
// Хранится в localStorage под ключом KEY (префикс english-tutor-).
import { starsFor, KNOWN_STARS } from './check.js';

export const KEY = 'english-tutor-progress';

export const fresh = () => ({ lessons: {} });

/** Разобрать сохранённую строку; мусор и неверные поля отбрасываются. */
export function load(raw) {
  const p = fresh();
  let d = null;
  try { d = JSON.parse(raw || 'null'); } catch { d = null; }
  const src = d && typeof d === 'object' && d.lessons && typeof d.lessons === 'object' ? d.lessons : {};
  for (const [id, v] of Object.entries(src)) {
    if (!v || typeof v !== 'object') continue;
    const stars = Math.round(Number(v.stars));
    if (stars >= 1 && stars <= 3) p.lessons[id] = { stars, runs: Math.max(1, Math.round(Number(v.runs)) || 1), at: Number(v.at) || 0 };
  }
  return p;
}

/** Записать прохождение урока: звёзды — лучший результат за все попытки. Возвращает звёзды этой попытки. */
export function finishLesson(p, id, mistakes, now = Date.now()) {
  const stars = starsFor(mistakes);
  const old = p.lessons[id];
  p.lessons[id] = { stars: Math.max(stars, old?.stars ?? 0), runs: (old?.runs ?? 0) + 1, at: now };
  return stars;
}

/** Урок отмечен пройденным по входной проверке: KNOWN_STARS звезды, но не меньше уже набранных. */
export function markKnown(p, id, now = Date.now()) {
  const old = p.lessons[id];
  p.lessons[id] = { stars: Math.max(KNOWN_STARS, old?.stars ?? 0), runs: Math.max(1, old?.runs ?? 0), at: now };
  return p.lessons[id].stars;
}

export const isDone = (p, id) => !!p.lessons[id];
export const starsOf = (p, id) => p.lessons[id]?.stars ?? 0;

/** Сводка по модулю: пройдено уроков, всего, набрано звёзд, максимум звёзд. */
export function moduleStats(p, lessonIds) {
  let done = 0, stars = 0;
  for (const id of lessonIds) { if (isDone(p, id)) done++; stars += starsOf(p, id); }
  return { done, total: lessonIds.length, stars, maxStars: lessonIds.length * 3 };
}

/** Первый непройденный урок (или null, если пройдены все). */
export const nextLessonId = (p, lessonIds) => lessonIds.find((id) => !isDone(p, id)) ?? null;
