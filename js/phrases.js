// Разговорные фразы модуля «Общий английский»: колоды по ситуациям, упражнения, источник повторений «p:<id>».
// Чистая логика без DOM (проверяет test/general.js). Данные — js/data/phrases.js.
import PHRASES, { SITUATIONS } from './data/phrases.js';
import { registerSource, LEARNED_BOX } from './srs.js';
import { shuffle, overlaps, sameRu, toRecall, toTyped } from './words.js';

export { SITUATIONS };
export const phid = (id) => 'p:' + id;
const BY_ID = new Map(PHRASES.map((x) => [phid(x.id), { ...x, key: phid(x.id) }]));
export const getPhrase = (id) => BY_ID.get(id);
export const totalPhrases = () => BY_ID.size;

/** Одна ситуация — одна колода (id колоды = id ситуации). */
export const decks = () => SITUATIONS.map((s) => ({ ...s, ids: PHRASES.filter((x) => x.situation === s.id).map((x) => phid(x.id)) }));
export const deckById = (id) => decks().find((d) => d.id === id);
export function deckProgress(state, deck) {
  let introduced = 0, learned = 0;
  for (const id of deck.ids) { const c = state.cards[id]; if (c) { introduced++; if (c.box >= LEARNED_BOX) learned++; } }
  return { introduced, learned, total: deck.ids.length };
}

/** Где в примере сама фраза: { before, hit, after }. */
export function findPhrase(ex, en) {
  const at = ex.toLowerCase().indexOf(en.toLowerCase());
  return at < 0 ? null : { before: ex.slice(0, at), hit: ex.slice(at, at + en.length), after: ex.slice(at + en.length) };
}

const revealOf = (it) => ({ title: it.en, ru: it.ru, ex: it.ex, parts: findPhrase(it.ex, it.en), exRu: it.exRu, speak: it.en, note: it.note });

/** Три отвлекающих из той же ситуации (не хватает — из остальных), без пересечения по смыслу. */
function distractors(it, rng) {
  const all = [...BY_ID.values()].filter((x) => x.id !== it.id);
  const pool = [...shuffle(all.filter((x) => x.situation === it.situation), rng), ...shuffle(all.filter((x) => x.situation !== it.situation), rng)];
  const out = [];
  for (const x of pool) {
    if (overlaps(it.ru, x.ru) || sameRu(it.ru, x.ru) || out.some((o) => overlaps(o.ru, x.ru) || sameRu(o.ru, x.ru))) continue;
    out.push(x);
    if (out.length === 3) break;
  }
  return out;
}

export function makeExercise(id, kind, rng = Math.random) {
  const it = getPhrase(id);
  if (!it) return null;
  const options = shuffle([it, ...distractors(it, rng)], rng);
  const base = { id, kind, item: it, reveal: revealOf(it), type: 'choice', answer: options.indexOf(it) };
  if (kind === 'en-ru') {
    return { ...base, prompt: 'Выберите значение', stem: it.en, stemLang: 'en', speak: it.en, options: options.map((x) => x.ru), optLang: 'ru', correct: it.ru };
  }
  const en = { options: options.map((x) => x.en), optLang: 'en', correct: it.en };
  if (kind === 'cloze') {
    const f = findPhrase(it.ex, it.en);
    // смысл по-русски над предложением: без него в пропуск часто подходят две фразы
    return { ...base, ...en, prompt: 'Вставьте фразу с этим значением', stem: null, stemSub: it.ru, sentence: { before: f.before, hit: f.hit, after: f.after }, sentenceRu: it.exRu };
  }
  return { ...base, ...en, kind: 'ru-en', prompt: 'Выберите фразу', stem: it.ru, stemLang: 'ru' };
}

/** Коробка 1 — значение, 2 — значение или вставка, с 3-й — вставка или «вспомните перевод». */
export function kindForBox(box, rng = Math.random) {
  if (box <= 1) return rng() < 0.5 ? 'en-ru' : 'ru-en';
  if (box === 2) return rng() < 0.5 ? 'ru-en' : 'cloze';
  return rng() < 0.5 ? 'cloze' : 'en-ru';
}

registerSource('p', {
  getItem: getPhrase,
  exercise: (id, { box = 1, rng = Math.random } = {}) => {
    const kind = kindForBox(box, rng);
    const ex = makeExercise(id, kind, rng);
    return kind === 'cloze' ? ex : toTyped(toRecall(ex, box, getPhrase(id)?.en), box, getPhrase(id), rng);
  },
  label: (id) => { const it = getPhrase(id); return it ? { text: it.en, sub: it.ru } : null; },
});
