// Что сообщить тренеру о неверном вводе (js/typed-ui.js). Проверка бывает не уверена, что это ошибка (info.unsure);
// ничего не отнимать за это можно только у настоящей попытки перевода или переделки. Без DOM (проверяет test/learner.js).
import { answersOf, variants } from './answer-check.js';
import { coachInfo } from './answer-diag.js';

/** Слов не меньше этой доли от образца… */
export const MIN_LENGTH = 0.7;
/** …и не меньше этой доли слов образца среди них, но хотя бы два слова. */
export const MIN_SHARED = 0.4;
// «не знаю» целиком — не попытка, даже если совпало с коротким образцом («Don’t worry»)
const GIVE_UP = new Set(['i do not know', 'no idea', 'i have no idea']);
// в пропуске верных слов мало, и все они перечислены: неуверенность там ничего не значит
const OPEN = new Set(['translate', 'transform']);

/** Сколько слов образца есть в ответе; каждое слово ответа считается один раз. */
function shared(mine, sample) {
  const left = [...mine];
  return sample.filter((w) => { const i = left.indexOf(w); if (i >= 0) left.splice(i, 1); return i >= 0; }).length;
}

/** Похоже ли на полноценную попытку: сверяем с ближайшим образцом, сокращения раскрыты, как в проверке. */
export function isAttempt(input, samples) {
  const mine = variants(input);
  if (mine.some((m) => GIVE_UP.has(m.join(' ')))) return false;
  let best = null;
  for (const s of samples) for (const v of variants(s)) for (const m of mine) {
    const common = shared(m, v), share = common / v.length;
    if (!best || share > best.share) best = { share, common, length: m.length / v.length };
  }
  return !!best && best.length >= MIN_LENGTH && best.share >= MIN_SHARED && best.common >= 2;
}

/**
 * res — итог checkAnswer(step, input). Как coachInfo, но unsure остаётся только у настоящей попытки перевода или
 * переделки; обрывок, «не знаю» и мусор — noKind: ошибка карточки и счёта, а вид ошибки и «перелом» не пишутся.
 */
export function reasonInfo(step, input, res) {
  const info = coachInfo(res);
  if (!info.unsure) return info;
  if (!OPEN.has(step.goal)) return {};
  const samples = [...answersOf(step), ...(res.best && !/[[\]|]/.test(res.best) ? [res.best] : [])];
  return isAttempt(res.core || input, samples) ? info : { noKind: true };
}
