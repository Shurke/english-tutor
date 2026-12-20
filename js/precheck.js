// Входная проверка урока: 4–5 упражнений урока, помеченных pre: true, перед теорией. Чистая логика без DOM (проверяет test/advanced.js).
// Всё верно — урок можно отметить пройденным без теории (KNOWN_STARS звезды) или пройти всё равно; есть ошибки — урок идёт как обычно.
/** Номера шагов входной проверки по порядку. */
export const preIndexes = (lesson) => lesson.steps.flatMap((s, k) => (s.pre && s.goal !== 'read' && s.goal !== 'write' ? [k] : []));
export const hasPre = (lesson) => preIndexes(lesson).length > 0;

export const newPre = (lesson) => ({ lesson, queue: preIndexes(lesson), i: 0, wrong: [], finished: false });
export const preIndex = (s) => s.queue[s.i];
export const preStep = (s) => s.lesson.steps[s.queue[s.i]];

/** Записать результат текущего упражнения. */
export function answerPre(s, ok) { if (!ok) s.wrong.push(s.queue[s.i]); }

/** Следующее упражнение или конец проверки. */
export function advancePre(s) {
  s.i++;
  if (s.i >= s.queue.length) s.finished = true;
  return s;
}

/** Проверка закончена без единой ошибки: тему можно считать знакомой. */
export const isKnown = (s) => s.finished && s.wrong.length === 0;
