// Что случилось за одно занятие: ошибки и то, что после ошибки стало верным. Только в памяти, для экрана итога
// (js/summary-ui.js). Берётся из info.given / info.expected (js/answer-info.js).
import * as S from './srs.js';
import { isWeak, isUnsure, phrases } from './answer-log.js';
import { isExerciseId } from './card-id.js';

const RU = /[а-яё]/i;
// задания, где ученик сам собирает или пишет предложение
const OWN = new Set(['order', 'translate', 'transform', 'cloze', 'wordform']);
const OWN_MAX = 3;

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
  const doubt = new Map(); // проверка не уверена: не ошибка и не «верно», но карточка вернётся
  const sentences = new Map(), words = new Map(); // то, что ученик сам написал верно с первого раза
  return {
    /** Каждый ответ, включая повторы. ex — упражнение карточки, step — шаг урока. */
    note(id, ok, info = {}, { ex = null, step = null } = {}) {
      const first = !seen.has(id), s = step ?? ex?.step;
      seen.add(id);
      if (ok && !isWeak(info) && info.given) {
        if (s && OWN.has(s.goal)) {
          // у order given — уже всё предложение; у пропуска и перефразирования к вписанному добавляется остальное
          const text = phrases(id, ex, s, info).wrong;
          if (first && text && !RU.test(text)) sentences.set(id, { text: text[0].toUpperCase() + text.slice(1), ru: s.ru ?? s.hint ?? '' });
        } else if (ex?.type === 'type' || ex?.type === 'forms') {
          const label = S.sourceOf(id)?.label(id);
          if (label) words.set(id, { id, text: label.text, ru: label.sub });
        }
      }
      const right = ok || isWeak(info);
      if (!right) {
        fixed.delete(id); // снова ошибка: уже не «исправлено»
        const map = isUnsure(ok, info) ? doubt : missed;
        if (!map.has(id)) map.set(id, entryOf(id, ex, step ?? ex?.step, info));
      } else if (missed.has(id) && missed.get(id).right) fixed.set(id, missed.get(id));
    },
    fixed: () => [...fixed].map(([id, e]) => ({ id, ...e })),
    fixedIds: () => new Set(fixed.keys()),
    /** «Ваши предложения»: до трёх, самые длинные; если предложений не было — слова, набранные верно. { sentences, list } */
    own() {
      const pick = (map) => [...map].filter(([id]) => !missed.has(id) && !doubt.has(id)).map(([, e]) => e);
      const s = pick(sentences).sort((a, b) => b.text.length - a.text.length);
      return s.length ? { sentences: true, list: s.slice(0, OWN_MAX) } : { sentences: false, list: pick(words).slice(0, OWN_MAX) };
    },
    startedAt: Date.now(),
    seen: () => seen,
    /** Ошибки занятия, карточки которых действительно вернутся завтра: [{ en, ru }]. */
    back(state, today, extra = []) {
      const ids = new Set([...missed.keys(), ...doubt.keys(), ...extra]);
      return [...ids].filter((id) => state.cards[id]?.due === today + 1).map((id) => {
        const label = S.sourceOf(id)?.label(id), m = missed.get(id) ?? doubt.get(id);
        // у упражнений на предложения важнее само предложение, у слов и фраз — слово с переводом
        // у сочетания слов — тоже: спросить могли не то слово, что стоит в подписи карточки
        if ((isExerciseId(id) || id.startsWith('d:c:')) && m?.right) return { id, en: m.right, ru: m.ru };
        return label ? { id, en: label.text, ru: label.sub } : null;
      }).filter(Boolean);
    },
  };
}
