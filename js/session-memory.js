// Что случилось за одно занятие: ошибки и то, что после ошибки стало верным. Только в памяти, для экрана итога
// (js/summary-ui.js). Берётся из info.given / info.expected (js/answer-info.js).
import * as S from './srs.js';
import { isWeak, phrases } from './answer-log.js';

const RU = /[а-яё]/i;

/** Чем ответ был и чем должен был быть, целыми предложениями: { wrong, right, ru }; right только по-английски. */
function entryOf(id, ex, step, info) {
  const label = S.sourceOf(id)?.label(id);
  const p = phrases(id, ex, step, info);
  // выбор русского перевода и «Помню / Не помню»: своего ответа по-английски нет, показываем само слово
  if (!p.right || RU.test(p.right)) return { wrong: null, right: label?.text ?? null, ru: label?.sub ?? '' };
  const wrong = p.wrong && !RU.test(p.wrong) && p.wrong.trim().toLowerCase() !== p.right.trim().toLowerCase() ? p.wrong : null;
  return { wrong, right: p.right, ru: p.ru };
}

export function sessionMemory() {
  const missed = new Map(); // id → первая ошибка этого занятия
  const fixed = new Map();
  const seen = new Set();
  return {
    /** Каждый ответ, включая повторы. ex — упражнение карточки, step — шаг урока. */
    note(id, ok, info = {}, { ex = null, step = null } = {}) {
      seen.add(id);
      const right = ok || isWeak(info);
      if (!right) {
        fixed.delete(id); // снова ошибка: уже не «исправлено»
        if (!missed.has(id)) missed.set(id, entryOf(id, ex, step ?? ex?.step, info));
      } else if (missed.has(id) && missed.get(id).right) fixed.set(id, missed.get(id));
    },
    fixed: () => [...fixed].map(([id, e]) => ({ id, ...e })),
    fixedIds: () => new Set(fixed.keys()),
    seen: () => seen,
    /** Ошибки занятия, карточки которых действительно вернутся завтра: [{ en, ru }]. */
    back(state, today, extra = []) {
      const ids = new Set([...missed.keys(), ...extra]);
      return [...ids].filter((id) => state.cards[id]?.due === today + 1).map((id) => {
        const label = S.sourceOf(id)?.label(id), m = missed.get(id);
        // у упражнений на предложения важнее само предложение, у слов и фраз — слово с переводом
        if (/^(x:|r:|e:[^:]+:s\d)/.test(id) && m?.right) return { id, en: m.right, ru: m.ru };
        return label ? { id, en: label.text, ru: label.sub } : null;
      }).filter(Boolean);
    },
  };
}
