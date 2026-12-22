// Логика проверки ответов и прохождения урока. Только данные и чистые функции (без DOM) — их проверяет test/run.js.

export const TYPED = ['transform', 'cloze', 'wordform', 'translate']; // ответ набирается с клавиатуры (js/answer-check.js)
export const EXERCISES = ['order', 'choose', 'fix', 'reply', 'arrange', 'upgrade', ...TYPED]; // reply — «Повседневный английский»: реплика собеседника и выбор ответа (js/everyday.js) // upgrade — ввод предложения и самопроверка (js/upgrade-ui.js)
// Шаг write (написать письмо самому) — не упражнение: ответа «верно/неверно» у него нет, на звёзды и повтор ошибок он не влияет.
export const isExercise = (step) => EXERCISES.includes(step.goal);

// Имена собственные в упражнениях order: в банке слов они остаются с заглавной, остальные слова — со строчной,
// чтобы заглавная первая буква не подсказывала начало предложения. Новое имя собственное сначала добавьте сюда.
export const PROPER = new Set(['I', 'Berlin', 'Monday', 'Friday', 'March', 'Munich', 'Prague', 'German', 'Italian']);
const baseOf = (w) => w.replace(/[^A-Za-z].*$/, '');
export const lowerWord = (w) => (PROPER.has(baseOf(w)) ? w : w.charAt(0).toLowerCase() + w.slice(1));
export const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Слова ответа так, как они лежат в банке: без конечного знака, со строчной (кроме I и имён собственных). */
export const tokensOf = (answer) => answer.replace(/[.?!]$/, '').split(' ').map(lowerWord);
/** Собранное предложение: первая буква заглавная, в конце знак end. */
export const assemble = (words, end = '') => capFirst(words.join(' ')) + end;

/** order: собранное предложение (массив слов в порядке ученика) совпадает с одним из допустимых ответов. */
export const checkOrder = (step, picked) => step.answers.includes(assemble(picked, step.end ?? step.answers[0].match(/[.?!]$/)?.[0] ?? ''));
/** arrange: предложения (тексты в порядке ученика) стоят так же, как в step.sentences — верный порядок один. */
export const checkArrange = (step, picked) => picked.length === step.sentences.length && picked.every((t, i) => t === step.sentences[i]);
/** choose / fix: выбран индекс правильного варианта. */
export const checkChoice = (step, index) => index === step.answer;

/** Склеить части фразы через пробел: без пробела перед . , ? ! : ; и после открывающей скобки или кавычки. */
export function joinParts(parts) {
  return parts.filter(Boolean).join(' ').replace(/\s+([.,?!:;…)\]”’»])/g, '$1').replace(/([(\[“‘«])\s+/g, '$1').replace(/(^|\s)(["'])\s+(?=\S)/g, '$1$2');
}

/** transform с пустым началом: ответ открывает предложение и показывается с заглавной (в данных он со строчной). */
export const opening = (step, answer) => (step.goal === 'transform' && !step.before ? capFirst(answer) : answer);

/** Правильный ответ текстом — его показываем при ошибке. */
export function correctText(step) {
  if (step.goal === 'order') return step.answers[0];
  if (step.goal === 'choose' || step.goal === 'fix' || step.goal === 'reply') return step.options[step.answer];
  if (step.goal === 'transform') return joinParts([step.before, opening(step, step.answers[0]), step.after]);
  if (step.goal === 'cloze' || step.goal === 'wordform') return step.text.replace('___', step.answers[0]).replace(/\s+([.,?!:;])/g, '$1');
  if (step.goal === 'translate') return step.shown ?? step.answers[0];
  if (step.goal === 'upgrade') return step.models[0];
  if (step.goal === 'arrange') return step.sentences.join(' ');
  return '';
}

/** Звёзды за урок, отмеченный пройденным по входной проверке (без теории). */
export const KNOWN_STARS = 2;
/** Звёзды за урок по числу ошибок с первого раза: 0 — три, 1–2 — две, больше — одна. */
export const starsFor = (mistakes) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

/**
 * Прохождение урока: сначала все шаги по порядку (main), потом — только те упражнения,
 * в которых ученик ошибся (retry). Ошибки в повторе не считаются и звёзды не меняют.
 */
export function newSession(lesson) {
  // write всегда последний: шаги в данных могут добавляться в конец урока после него, а номера шагов менять нельзя
  const all = lesson.steps.map((_, k) => k), isWrite = (k) => lesson.steps[k].goal === 'write';
  const queue = [...all.filter((k) => !isWrite(k)), ...all.filter(isWrite)];
  return { lesson, phase: 'main', queue, i: 0, failed: [], mistakes: 0, unsure: 0, finished: false };
}
export const currentIndex = (s) => s.queue[s.i];
export const currentStep = (s) => s.lesson.steps[s.queue[s.i]];

/** Записать результат упражнения (ok — ответ верный; unsure — проверка не уверена: повторить, но ошибкой не считать). */
export function submit(s, ok, unsure = false) {
  if (ok || s.phase !== 'main') return;
  if (unsure) s.unsure++; else s.mistakes++;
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
