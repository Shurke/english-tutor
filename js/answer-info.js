// Что записать об ответе: info.given — что ученик выбрал, собрал или набрал, info.expected — что было верно. Обе строки
// по-английски: русский вариант ответа (перевод слова, «в письме уместно») не записываем, поля тогда нет.
const en = (s) => (typeof s === 'string' && s.trim() && !/[а-яё]/i.test(s) ? s.trim() : null);

export function answerInfo(given, expected) {
  const g = en(given), e = en(expected);
  return { ...(g ? { given: g } : {}), ...(e ? { expected: e } : {}) };
}
