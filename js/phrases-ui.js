// Разговорные фразы: колоды по ситуациям (#/phrases), знакомство и упражнения (#/p/<ситуация>).
// Ход колоды — js/deck-ui.js, упражнения — js/exercise-ui.js.
import { h, plural } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import { decks, deckById, deckProgress, totalPhrases, getPhrase, makeExercise, findPhrase } from './phrases.js';
import { speakButton, exampleEl } from './exercise-ui.js';
import { runDeck, bar } from './deck-ui.js';
import { icon } from './icons.js';
import { shuffle } from './words.js';

const nPhrases = (n) => `${n} ${plural(n, 'фраза', 'фразы', 'фраз')}`;

export function renderPhrases(host) {
  const state = getState();
  const due = S.dueCount(state, today());
  host.replaceChildren(bar('#/m/general', false, 'Общий английский'), h('h2', {}, 'Разговорные фразы'),
    h('p', { class: 'sub' }, `${nPhrases(totalPhrases())} по ситуациям. Изученные возвращаются в повторении на сегодня.`));
  if (due > 0) host.append(h('a', { class: 'btn primary wreview', href: '#/review' }, `Повторить сегодня (${due})`));
  const box = h('div', { class: 'list', 'data-list': 'situations' });
  for (const d of decks()) {
    const p = deckProgress(state, d);
    const done = p.introduced === p.total;
    box.append(h('a', { class: `row${done ? ' done' : ''}`, href: `#/p/${d.id}`, 'data-deck': d.id },
      done ? h('span', { class: 'ico' }, icon('check')) : null,
      h('span', { class: 'txt' }, h('b', {}, d.title), h('small', {}, nPhrases(d.ids.length))),
      h('span', { class: 'end' }, p.introduced === 0 ? null : `выучено ${p.learned} / ${p.total}`)));
  }
  host.append(box);
}

export function phraseCard(it) {
  const card = h('div', { class: 'xcard wcard enter' },
    h('div', { class: 'stem' }, h('span', { class: 'stem-text phrase-text', lang: 'en' }, it.en), speakButton(it.en, 'Произнести')),
    h('p', { class: 'wc-ru' }, it.ru),
    h('div', { class: 'wc-exbox' }, exampleEl(it, 'wc-ex', findPhrase(it.ex, it.en)), speakButton(it.ex, 'Прослушать пример'), h('p', { class: 'wc-exru' }, it.exRu)));
  if (it.note) card.append(h('p', { class: 'note' }, it.note));
  return card;
}

export function startPhraseDeck(host, deckId) {
  const deck = deckById(deckId);
  if (!deck) return renderPhrases(host);
  const all = decks(), nxt = all[all.findIndex((d) => d.id === deck.id) + 1];
  runDeck(host, {
    title: deck.title, backHref: '#/phrases', ids: deck.ids, intro: (id) => phraseCard(getPhrase(id)),
    rounds: [
      shuffle(deck.ids).map((id) => ({ id, kind: 'ru-en' })),
      shuffle(deck.ids).map((id) => ({ id, kind: 'cloze' })),
    ],
    make: (id, kind) => makeExercise(id, kind),
    next: nxt ? { href: `#/p/${nxt.id}`, label: `Дальше: ${nxt.title}` } : null,
    unit: nPhrases,
  });
}
