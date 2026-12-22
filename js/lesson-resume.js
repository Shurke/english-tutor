// Место в начатом уроке: чтобы «Продолжить урок» действительно продолжал, а не начинал сначала.
// Хранится только один урок — последний, в котором ученик прошёл хотя бы один шаг.
export const KEY = 'english-tutor-lesson';

/** Что сохранить о ходе урока (session — из check.newSession). */
export const snapshot = (s) => ({ id: s.lesson.id, steps: s.lesson.steps.length, phase: s.phase, queue: s.queue, i: s.i, failed: s.failed, mistakes: s.mistakes, unsure: s.unsure });

/** Сессия урока из сохранённого; null, если это другой урок, урок изменился или данные испорчены. */
export function restore(lesson, d) {
  const n = lesson.steps.length;
  const steps = (a) => Array.isArray(a) && a.every((k) => Number.isInteger(k) && k >= 0 && k < n);
  if (!d || d.id !== lesson.id || d.steps !== n || !['main', 'retry'].includes(d.phase)) return null;
  if (!steps(d.queue) || !steps(d.failed) || !Number.isInteger(d.i) || d.i < 0 || d.i >= d.queue.length) return null;
  if (!Number.isInteger(d.mistakes) || d.mistakes < 0 || (d.phase === 'main' && d.i === 0)) return null;
  return { lesson, phase: d.phase, queue: d.queue.slice(), i: d.i, failed: d.failed.slice(), mistakes: d.mistakes, unsure: d.unsure > 0 ? d.unsure : 0, finished: false };
}

export function read() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
export function write(session) {
  try { localStorage.setItem(KEY, JSON.stringify(snapshot(session))); } catch { /* без сохранения */ }
}
export function clear(lessonId) {
  try { if (read()?.id === lessonId) localStorage.removeItem(KEY); } catch { /* ignore */ }
}
