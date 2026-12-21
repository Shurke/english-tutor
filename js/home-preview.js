// Живое предложение из первого задания главного шага: { en, gap: [начало, конец] | null, ru } или null.
// Ответ не раскрывается: пропуск вместо изучаемого слова, у урока — только русское предложение.
// Используется, пока plan.main.preview не приходит из js/plan.js (плану всё уже загружено: источники карточек подключены).
import { lessonById } from './lessons.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as W from './words.js';
import * as I from './idioms.js';
import * as R from './lesson-resume.js';
import { orderForSpheres } from './topics.js';

/** Карточка повторения: пример с закрытым словом (из разбора упражнения — там отмечено, где оно стоит). */
function fromCard(state, id) {
  const src = S.sourceOf(id);
  const { reveal } = src.exercise(id, { box: state.cards[id].box, rng: () => 0 });
  const p = reveal?.parts;
  if (!p?.hit) return null;
  return { en: p.before + p.hit + p.after, gap: [p.before.length, p.before.length + p.hit.length], ru: reveal.exRu || '' };
}

function fromDeck(href) {
  const [, kind, id] = href.split('/'); // '#/w/verbs-1'
  let item = null;
  if (kind === 'w') {
    const deck = W.deckById(id);
    item = deck && orderForSpheres(W.newIds(getState(), deck).map(W.getWord))[0];
  } else if (kind === 'i') {
    const deck = I.deckById(id);
    item = deck && I.getIdiom(deck.ids[0]);
  }
  return item?.ex ? { en: item.ex, gap: null, ru: item.exRu || '' } : null;
}

function fromLesson(href) {
  const lesson = lessonById(href.split('/')[2]);
  if (!lesson) return null;
  const saved = R.read();
  const at = saved?.id === lesson.id ? R.restore(lesson, saved)?.i ?? 0 : 0;
  const step = [...lesson.steps.slice(at), ...lesson.steps].find((s) => s.goal !== 'read' && s.goal !== 'write' && s.ru);
  return step ? { en: null, gap: null, ru: step.ru } : null;
}

export function previewFor(main) {
  try {
    if (main?.id === 'review') {
      const state = getState();
      for (const id of S.dueIds(state, today()).slice(0, 10)) {
        const p = fromCard(state, id);
        if (p) return p;
      }
    }
    if (main?.id === 'deck') return fromDeck(main.href);
    if (main?.id === 'lesson') return fromLesson(main.href);
  } catch { /* без предложения: блок «Сегодня» обходится без него */ }
  return null;
}
