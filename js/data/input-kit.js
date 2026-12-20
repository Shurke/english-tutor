// Конструкторы шагов с вводом ответа (формат — в начале js/lessons.js; проверка — js/answer-check.js, UI — js/typed-ui.js).
// Новые шаги добавляются В КОНЕЦ урока (js/lessons.js подклеивает их к steps): номер шага — часть id карточки ошибки «x:<урок>:<номер>».

/** Перефразирование с ключевым словом: ученик вводит 2–6 слов между before и after, key входит в каждый ответ без изменений. */
export const transform = (text, key, before, after, answers, note) => ({ goal: 'transform', text, key, before, after, answers, note });
/** Пропуск без вариантов, ровно одно слово (в text одно «___»). */
export const cloze = (text, answers, note) => ({ goal: 'cloze', text, answers, note });
/** Словообразование: из base (заглавными) получить слово для «___». */
export const wordform = (text, base, answers, note) => ({ goal: 'wordform', text, base, answers, note });
/** Перевод фразы с русского набором: 2–4 допустимых ответа. */
export const translate = (ru, answers, note) => ({ goal: 'translate', ru, answers, note });
