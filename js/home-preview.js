// Повторение главным шагом: первая карточка сегодняшней очереди — { task, en, gap, ru } или null.
// Занятие дня отдаёт своё предложение само (plan.main.preview).
import { getState, today } from './srs-store.js';
import { previewOf, reviewQueue, reviewExercise } from './next-task.js';

export function previewFor(main) {
  if (main?.id !== 'review') return null;
  try {
    const state = getState(), t = today(), [first] = reviewQueue(state, t);
    return first ? previewOf(reviewExercise(first.id, state.cards[first.id], t)) : null;
  } catch { return null; } // без предложения: блок «Сегодня» обходится без него
}
