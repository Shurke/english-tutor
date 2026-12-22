// Инструкции шагов урока: их показывают экран задания и «Сегодня». Без импортов — грузится с первым экраном.
// {w} в TYPED_TASK — место данного слова: на экране задания оно выделено (js/typed-ui.js, js/checkpoint-ui.js).
export const TYPED_TASK = {
  transform: 'Скажите то же самое со словом {w}, не меняя его форму',
  cloze: 'Вставьте в предложение одно слово',
  wordform: 'Вставьте нужную форму слова {w} в предложение',
  translate: 'Переведите на английский',
};
/** Слово, которое входит в инструкцию: ключевое у transform, исходное у wordform. */
export const givenWord = (step) => (step.goal === 'transform' ? step.key.toUpperCase() : step.goal === 'wordform' ? step.base : '');
export const ORDER_TASK = 'Составьте предложение';
export const REPLY_TASK = 'Что ответить?';
export const FIX_TASK = 'Найдите ошибку и выберите исправленное предложение';
