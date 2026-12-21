// Слова и выражения ученика для «Истории»: что пора вспомнить, что даётся трудно и что скоро подойдёт.
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import './words.js'; // источники карточек «w:», «i:», «p:», «e:»
import './idioms.js';
import './phrases.js';
import './everyday.js';
import { recordAnswer } from './answer-log.js';
import { appendLog } from './learner-store.js';

const RANK = { due: 0, weak: 1, soon: 2 };

/** До limit карточек: [{ id, text, ru, why: 'due'|'weak'|'soon', level }]. */
export function wordsFor({ limit = 12, prefixes = ['w', 'i', 'p', 'e'] } = {}) {
  const state = getState(), t = today();
  return Object.entries(state.cards)
    .filter(([id]) => prefixes.includes(id.slice(0, id.indexOf(':'))) && !/^e:[^:]+:s\d/.test(id) && S.isLive(id))
    .map(([id, c]) => ({ id, c, r: S.retrievability(c, t), why: c.due <= t ? 'due' : c.lapses ? 'weak' : 'soon' }))
    .sort((a, b) => RANK[a.why] - RANK[b.why] || (a.why === 'soon' ? a.c.due - b.c.due : a.r - b.r) || (a.id < b.id ? -1 : 1))
    .slice(0, limit)
    .map(({ id, c, why }) => {
      const label = S.sourceOf(id).label(id);
      return { id, text: label.text, ru: label.sub, why, level: S.levelOf(c) };
    });
}

/** Слова показаны в тексте: только запись в журнал, срок не меняется. */
export function noteSeen(ids) {
  const state = getState(), t = today();
  appendLog(ids.map((id) => {
    const c = state.cards[id];
    return [t, id, 1, c ? t - c.last : 0, 0, c ? S.levelOf(c) : 1, 0, 'seen'];
  }));
}

/** Ученик вспомнил (или нет) слово: обычное повторение. produced — сам написал, а не узнал. */
export function noteRecall(id, ok, { produced = false } = {}) {
  const t = today();
  recordAnswer({ id, ex: { id, type: produced ? 'type' : 'choice', options: [], answer: null }, ok, source: 'story',
    apply: (state, o) => S.grade(state, id, ok, t, o) });
}
