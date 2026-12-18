// Логика проверки ответов и прохождения урока. Только данные и чистые функции (без DOM) — их проверяет test/run.js.

export const EXERCISES = ['order', 'choose', 'fix'];
export const isExercise = (step) => EXERCISES.includes(step.goal);

/** order: собранное предложение (массив слов в порядке ученика) совпадает с одним из допустимых ответов. */
export const checkOrder = (step, picked) => step.answers.includes(picked.join(' '));
/** choose / fix: выбран индекс правильного варианта. */
export const checkChoice = (step, index) => index === step.answer;

/** Правильный ответ текстом — его показываем при ошибке. */
export function correctText(step) {
  if (step.goal === 'order') return step.answers[0];
  if (step.goal === 'choose' || step.goal === 'fix') return step.options[step.answer];
  return '';
}

/** Звёзды за урок по числу ошибок с первого раза: 0 — три, 1–2 — две, больше — одна. */
export const starsFor = (mistakes) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

/**
 * Прохождение урока: сначала все шаги по порядку (main), потом — только те упражнения,
 * в которых ученик ошибся (retry). Ошибки в повторе не считаются и звёзды не меняют.
 */
export function newSession(lesson) {
  return { lesson, phase: 'main', queue: lesson.steps.map((_, k) => k), i: 0, failed: [], mistakes: 0, finished: false };
}
export const currentIndex = (s) => s.queue[s.i];
export const currentStep = (s) => s.lesson.steps[s.queue[s.i]];

/** Записать результат упражнения (ok — ответ верный). */
export function submit(s, ok) {
  if (ok || s.phase !== 'main') return;
  s.mistakes++;
  s.failed.push(s.queue[s.i]);
}

/** Перейти к следующему шагу; в конце основного круга — к повтору ошибок, в конце повтора — финиш. */
export function advance(s) {
  s.i++;
  if (s.i < s.queue.length) return s;
  if (s.phase === 'main' && s.failed.length) {
    s.phase = 'retry';
    s.queue = s.failed.slice();
    s.i = 0;
  } else {
    s.finished = true;
  }
  return s;
}
