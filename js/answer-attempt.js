// «Проверка не уверена, что это ошибка» — одно правило и для экрана (js/typed-ui.js: нейтральный вид), и для записи
// (info.unsure: у карточки ничего не отнимается). Только перевод и переделка: в пропуске верные слова перечислены.
// Без DOM (проверяет test/learner.js).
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

/** Сколько слов образца есть в ответе по порядку (общая подпоследовательность): переставленные слова не считаются. */
function shared(mine, sample) {
  let row = new Array(sample.length + 1).fill(0);
  for (const w of mine) {
    const next = [0];
    for (let j = 1; j <= sample.length; j++) next[j] = sample[j - 1] === w ? row[j - 1] + 1 : Math.max(row[j], next[j - 1]);
    row = next;
  }
  return row[sample.length];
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

const asserts = (d) => !!d && d.sure !== false;

/** Ни ловушки, ни доказанной причины, ключевое слово на месте и не меньше половины слов ученика стоят в образце по порядку. */
function unproven(res) {
  if (res.ok || res.near || res.trap || res.keyMissing || asserts(res.diag) || asserts(res.diag?.also)) return false;
  const words = res.diff?.user ?? [];
  return words.length > 0 && words.filter((w) => w.ok).length * 2 >= words.length;
}

/**
 * res — итог checkAnswer(step, input) → что записать о причине. { unsure: true } — проверка не уверена и это настоящая
 * попытка (тогда же экран нейтральный). { noKind: true } — причина не доказана, но и на попытку не похоже: ошибка карточки
 * и счёта, а вид ошибки и «перелом» не пишутся. Иначе как coachInfo; в пропуске неуверенность ничего не значит.
 */
export function reasonInfo(step, input, res) {
  const open = OPEN.has(step.goal);
  if (open && unproven(res)) {
    const samples = [...answersOf(step), ...(res.best && !/[[\]|]/.test(res.best) ? [res.best] : [])];
    if (isAttempt(res.core || input, samples)) return { unsure: true };
  }
  const info = coachInfo(res);
  if (!info.unsure) return info;
  return open ? { noKind: true } : {};
}

/** Короткий отпечаток ответа (не сам текст): регистр, знаки, сокращения и артикли не отличают один ответ от другого. */
export function answerMark(text) {
  const words = variants(text)[0].filter((w) => !['a', 'an', 'the'].includes(w)).join(' ');
  let h = 2166136261;
  for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}
