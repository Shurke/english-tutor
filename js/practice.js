// Банк предложений для слабых мест: тренер берёт отсюда новое предложение на то же правило (js/coach.js).
// id карточки «b:<вид>:<ключ>»; ключ — слово-метка, а не номер: предложения можно убирать и добавлять,
// не сдвигая прогресс по остальным. Карточка заводится только после ошибки, как у «x:». Без DOM.
import { correctText, capFirst } from './check.js';
import { registerSource } from './srs.js';
import statement from './data/practice/statement.js';
import objects from './data/practice/objects.js';
import adverbs from './data/practice/adverbs.js';
import questions from './data/practice/questions.js';
import inversion from './data/practice/inversion.js';
import adjOrder from './data/practice/adj-order.js';
import clauses from './data/practice/clauses.js';
import emphasis from './data/practice/emphasis.js';
import wordForm from './data/practice/word-form.js';
import collocation from './data/practice/collocation.js';
import idioms from './data/practice/idioms.js';

export const BANK = [statement, objects, adverbs, questions, inversion, adjOrder, clauses, emphasis, wordForm, collocation, idioms];

const ITEMS = new Map(), BY_KIND = new Map();
for (const { kind, title, items } of BANK) {
  BY_KIND.set(kind, Object.entries(items).map(([key, step]) => {
    const id = `b:${kind}:${key}`;
    ITEMS.set(id, { id, kind, key, title, step: { ...step, kinds: [kind] } });
    return id;
  }));
}

/** { id, kind, key, title, step } или undefined, если такого предложения в банке больше нет. */
export const getPractice = (id) => ITEMS.get(id);
/** id всех заданий банка по виду ошибки (js/mistakes.js, KINDS). */
export const practiceIds = (kind) => BY_KIND.get(kind) ?? [];

registerSource('b', {
  getItem: getPractice,
  exercise: (id) => { const it = getPractice(id); return it ? { id, type: 'step', step: it.step } : null; },
  label: (id) => { const it = getPractice(id); return it ? { text: capFirst(correctText(it.step)), sub: it.title } : null; },
});
