// Конструкторы шагов с вводом ответа (формат — в начале js/lessons.js; проверка — js/answer-check.js, UI — js/typed-ui.js).
// Новые шаги добавляются В КОНЕЦ урока (js/lessons.js подклеивает их к steps): номер шага — часть id карточки ошибки «x:<урок>:<номер>».

/** Перефразирование с ключевым словом: ученик вводит 2–6 слов между before и after, key входит в каждый ответ без изменений. */
// extra — { ask, accept, near, traps }: ask — что изменить, одной строкой по-русски под исходным предложением;
// ещё допустимые ответы и объяснения; accept и answers в near/traps — шаблоны «[a|b c|]».
export const transform = (text, key, before, after, answers, note, extra) => ({ goal: 'transform', text, key, before, after, answers, note, ...extra });
/** Пропуск без вариантов, ровно одно слово (в text одно «___»). */
export const cloze = (text, answers, note, extra) => ({ goal: 'cloze', text, answers, note, ...extra });
/** Словообразование: из base (заглавными) получить слово для «___». */
export const wordform = (text, base, answers, note, extra) => ({ goal: 'wordform', text, base, answers, note, ...extra });
/** Перевод фразы с русского набором: 2–4 допустимых ответа. */
export const translate = (ru, answers, note, extra) => ({ goal: 'translate', ru, answers, note, ...extra });
