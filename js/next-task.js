// Задание, которое откроется первым: его инструкция и предложение для «Сегодня» — те же, что на экране задания. Без DOM.
import * as S from './srs.js';
import { rngFrom, arrange, describe } from './quick.js';
import { TYPED_TASK, givenWord, ORDER_TASK, REPLY_TASK, FIX_TASK } from './task-text.js';

/** Один ключ — одно и то же упражнение: на «Сегодня» и на открывшемся экране. */
export function seededRng(key) {
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return rngFrom(n >>> 0);
}

/** Очередь повторения на день и упражнение по карточке из неё. */
export function reviewQueue(state, t, ids = S.dueIds(state, t)) {
  return arrange(ids.map(describe).filter(Boolean), seededRng(`${t}:${ids.join()}`));
}
export const reviewExercise = (id, card, t) => S.sourceOf(id).exercise(id, { box: card.box, lv: card.lv, avoid: card.ex, rng: seededRng(`${t}:${id}:${card.seen}`) });

const CYRILLIC = /[а-яё]/i;
const gapped = (task, before, after, ru = '') => ({ task, en: `${before}___${after}`, gap: [before.length, before.length + 3], ru });
const plain = (task, text, ru = '') => (CYRILLIC.test(text) ? { task, en: null, gap: null, ru: text } : { task, en: text, gap: null, ru });
// «Дополните: «…»», «Как сказать: «…»?» — инструкция и предложение стоят в тексте задания вместе
const QUOTED = /^([^:«]+):\s*«([^«»]+)»[.?!]?$/;

function fromStep(st) {
  const { goal } = st;
  if (goal === 'order') return plain(ORDER_TASK, st.ru);
  if (goal === 'translate') return plain(st.task ?? TYPED_TASK.translate, st.ru);
  if (goal === 'cloze' || goal === 'wordform') {
    const [before, after] = st.text.split('___');
    return gapped(st.task ?? TYPED_TASK[goal].replace('{w}', givenWord(st)), before, after, st.sentenceRu);
  }
  if (goal === 'transform') return plain(st.task ?? TYPED_TASK.transform.replace('{w}', givenWord(st)), st.text);
  if (goal === 'reply') return plain(REPLY_TASK, st.line);
  if (goal === 'fix') return plain(FIX_TASK, st.bad);
  if (goal === 'upgrade') return plain(st.task, st.text);
  const m = goal === 'choose' && QUOTED.exec(st.text);
  if (!m) return null;
  const [before, after, more] = m[2].split('___');
  if (after === undefined) return plain(m[1], m[2]);
  return more === undefined ? gapped(m[1], before, after) : null;
}

/** { task, en, gap: [начало, конец] | null, ru } без ответа; null — предложения на экране задания нет. */
export function previewOf(ex) {
  if (ex.step) return fromStep(ex.step);
  if (ex.sentence) return gapped(ex.prompt, ex.sentence.before, ex.sentence.after, ex.sentenceRu ?? '');
  // одно слово без предложения не показываем
  if (!/[.?!…]$/.test(ex.stem ?? '')) return null;
  return plain(ex.prompt, ex.stem, ex.stemSub);
}
