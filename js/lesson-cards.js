// Упражнения уроков как карточки повторения (Spacing для ошибок): id «x:<урок>:<номер шага>».
// Упражнение, в котором ученик ошибся, попадает в коробку 1 и возвращается через интервалы. Без DOM.
import { lessonById } from './lessons.js';
import { isExercise, correctText } from './check.js';
import { registerSource } from './srs.js';

export const xid = (lessonId, index) => `x:${lessonId}:${index}`;

/** { lesson, step, index } или undefined, если урока или упражнения с таким номером больше нет. */
export function getStep(id) {
  const [, lessonId, n] = id.split(':');
  const lesson = lessonById(lessonId), step = lesson?.steps[Number(n)];
  return step && isExercise(step) ? { lesson, step, index: Number(n) } : undefined;
}

registerSource('x', {
  getItem: getStep,
  exercise: (id) => { const s = getStep(id); return s ? { id, type: 'step', step: s.step } : null; },
  label: (id) => { const s = getStep(id); return s ? { text: correctText(s.step), sub: s.lesson.title } : null; },
});
