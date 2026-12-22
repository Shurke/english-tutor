// Разбор и проработка контрольной: что считать ошибкой, в каком порядке проходить заново, из чего собрать занятие.
// Без DOM и хранилища (проверяет test/checkpoint.js). Интерфейс — js/checkpoint-review-ui.js.
import KIND_MAP from './data/checkpoint-kinds.js';
import * as C from './checkpoint.js';
import * as L from './learner.js';
import { checkAnswer } from './answer-check.js';
import { reasonInfo } from './answer-attempt.js';

export const BATCH = 20, EXTRA_MAX = 3, POOL_MIN = 3;

/** Вид ошибки задания с вводом номер i (0–29). */
export const kindOf = (variant, i) => KIND_MAP[variant][C.TYPED_SKILLS[Math.floor(i / 10)]][i % 10];

/** 'ok', 'bad' или 'unsure' по нынешней проверке. mine — ученик настоял, что его ответ верный. */
export function statusOf(item, value, mine = false) {
  if (mine || C.isRight(item, value)) return 'ok';
  if (item.step && value && reasonInfo(item.step, value, checkAnswer(item.step, value)).unsure) return 'unsure';
  return 'bad';
}

/** Задания повторного прохода: навыки ниже цели, самые слабые первыми. Вопросы к тексту не повторяются. */
export function replayOrder(rec, items) {
  const weak = C.TYPED_SKILLS.filter((id) => rec[id] < C.GOAL).sort((a, b) => rec[a] - rec[b]);
  return weak.flatMap((id) => items.map((it, i) => (it.skill === id ? i : -1)).filter((i) => i >= 0));
}

/** Номера заданий с вводом, отвеченных неверно («не доказано» — не ошибка). */
export const errorsOf = (entry, items) => items.map((it, i) => i)
  .filter((i) => items[i].step && entry.a[i] !== null && statusOf(items[i], entry.a[i], entry.mine.includes(i)) === 'bad');

/** Настоящая ли это ошибка для модели ученика: ответ дан, причина не «не доказано» и не обрывок. */
export function counts(item, value) {
  if (!value || statusOf(item, value) !== 'bad') return false;
  return !reasonInfo(item.step, value, checkAnswer(item.step, value)).noKind;
}

/** Записать ошибки контрольной в модель learner и пометить entry. false — уже записано. */
export function markModel(entry, learner, items) {
  if (entry.marked) return false;
  for (const i of errorsOf(entry, items)) {
    if (!counts(items[i], entry.a[i])) continue;
    const id = kindOf(entry.variant, i);
    L.record(learner, { kinds: [id], ok: false, day: Math.max(entry.day, learner.kinds[id]?.last ?? 0) });
  }
  entry.marked = true;
  return true;
}

/**
 * Занятие по ошибкам: неисправленное задание ещё раз ({ i }) и сразу после него другое предложение на то же правило
 * ({ id, kind }); за всё время не больше EXTRA_MAX предложений на вид. Порядок: сначала задания, которых в проработке ещё
 * не было, среди них — виды, где есть другие предложения, потом виды с большим числом ошибок. Предложения не вытесняют
 * задания: каждое успевает показаться за столько занятий, сколько нужно самим заданиям (30 — за два).
 * pool(kind) → id предложений, avoid — id из сегодняшнего занятия.
 */
export function buildQueue(entry, items, { pool, avoid = new Set(), rng = Math.random }) {
  const kinds = new Map();
  for (const i of errorsOf(entry, items)) {
    const k = kindOf(entry.variant, i);
    if (!kinds.has(k)) {
      const ids = pool(k), used = entry.used[k] ?? [], rich = ids.length >= POOL_MIN;
      const ranked = !rich ? [] : ids.filter((id) => !used.includes(id))
        // форма слова: сначала новые предложения банка, потом два старых шага уроков
        .map((id) => ({ id, r: (avoid.has(id) ? 2 : 0) + (k === 'word-form' && !id.startsWith('b:') ? 1 : 0) + rng() })).sort((a, b) => a.r - b.r).map((x) => x.id);
      kinds.set(k, { kind: k, rich, ranked, used: used.length, all: [] });
    }
    kinds.get(k).all.push(i);
  }
  const tries = (i) => entry.tries?.[i] ?? 0;
  const order = [...kinds.values()].sort((a, b) => b.rich - a.rich || b.all.length - a.all.length)
    .flatMap((k) => k.all.filter((i) => !entry.fixed.includes(i)).map((i) => ({ i, k })))
    .sort((a, b) => tries(a.i) - tries(b.i)); // сортировка устойчивая: внутри одного числа попыток порядок видов сохраняется
  const fresh = order.filter((x) => !tries(x.i)).length;
  let room = fresh ? Math.ceil(fresh / BATCH) * BATCH - fresh : BATCH; // сколько предложений помещается, не отодвигая новые задания
  const out = [];
  for (const { i, k } of order) {
    if (out.length === BATCH) break;
    out.push({ i });
    if (room > 0 && out.length < BATCH && k.ranked.length && k.used < Math.min(EXTRA_MAX, k.all.length)) {
      out.push({ id: k.ranked.shift(), kind: k.kind });
      k.used++;
      room--;
    }
  }
  return out;
}
