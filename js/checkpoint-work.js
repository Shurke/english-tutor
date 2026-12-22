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
 * Занятие по ошибкам: каждое неисправленное задание ещё раз ({ i }) и сразу после него другое предложение на то же
 * правило ({ id, kind }). Видов с большим числом ошибок — первыми; не больше EXTRA_MAX предложений на вид за всё время.
 * pool(kind) → id предложений, avoid — id из сегодняшнего занятия.
 */
export function buildQueue(entry, items, { pool, avoid = new Set(), rng = Math.random }) {
  const byKind = new Map();
  for (const i of errorsOf(entry, items)) {
    const k = kindOf(entry.variant, i);
    (byKind.get(k) ?? byKind.set(k, []).get(k)).push(i);
  }
  const out = [];
  for (const [kind, all] of [...byKind].sort((a, b) => b[1].length - a[1].length)) {
    const used = entry.used[kind] ?? [];
    const ids = pool(kind);
    const ranked = ids.length < POOL_MIN ? [] : ids.filter((id) => !used.includes(id))
      .map((id) => ({ id, r: (avoid.has(id) ? 2 : 0) + rng() })).sort((a, b) => a.r - b.r);
    let quota = Math.min(EXTRA_MAX, all.length) - used.length;
    for (const i of all) {
      if (entry.fixed.includes(i)) continue;
      const chunk = [{ i }];
      if (quota > 0 && ranked.length) { chunk.push({ id: ranked.shift().id, kind }); quota--; }
      if (out.length + chunk.length > BATCH) return out;
      out.push(...chunk);
    }
  }
  return out;
}
