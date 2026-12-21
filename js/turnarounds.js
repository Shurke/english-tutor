// «Однажды сказал неверно, а позже, в другой день, верно»: только записанные ответы (js/answer-log.js). Без DOM.
import { getLearner } from './learner-store.js';

/** [{ id, wrong, right, ru, wrongDay, rightDay }], новые первыми. */
export function list(limit = 20, learner = getLearner()) {
  return learner.misses
    .filter((m) => m.rightDay !== null && m.rightDay > m.wrongDay)
    .reverse()
    .sort((a, b) => b.rightDay - a.rightDay)
    .slice(0, limit)
    .map(({ id, wrong, right, ru, wrongDay, rightDay }) => ({ id, wrong, right, ru, wrongDay, rightDay }));
}
