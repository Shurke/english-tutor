// Шаг «Перепиши точнее» (goal: 'upgrade'): проверка по наличию нужной конструкции. Чистые функции без DOM.
// Смысл ответа машина не проверяет: после must ученик сам сверяет ответ с образцами и чек-листом (js/upgrade-ui.js).

/** Ответ без лишних пробелов; апостроф и кавычки приведены к виду, который ждут регулярные выражения. */
export const cleanInput = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** { ok, missing } — missing: сколько регулярных выражений must не нашли свою конструкцию. */
export function checkMust(step, input) {
  const text = cleanInput(input);
  const missing = (step.must ?? []).filter((re) => !re.test(text)).length;
  return { ok: text.length > 0 && missing === 0, missing };
}

/** Замечания writecheck, которые стоит показать: ошибки и стиль (советы для одного предложения — шум). */
export const shownIssues = (issues) => issues.filter((i) => i.level === 'error' || i.level === 'style');
