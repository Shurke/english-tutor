// Помощник данных модуля «Чтение»: вопрос с одним верным вариантом. Верный вариант ставится на место,
// которое зависит от его текста (не всегда первый и не всегда последний), порядок стабилен между запусками.
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * kind: 'detail' — факт из текста, 'infer' — скрытый смысл, тон, намерение автора.
 * right — верный вариант, wrong — три неверных, explain — пояснение по-русски.
 */
export function q(kind, text, right, wrong, explain) {
  const at = hash(right) % (wrong.length + 1);
  const options = [...wrong];
  options.splice(at, 0, right);
  return { kind, q: text, options, answer: at, explain };
}
