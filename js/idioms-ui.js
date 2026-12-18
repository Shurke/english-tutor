// Интерфейс модуля «Идиомы»: темы-колоды с прогрессом, знакомство (стиль — крупно), упражнения.
// Общий ход колоды — js/deck-ui.js, упражнения — js/exercise-ui.js. Маршруты в app.js: #/m/idioms и #/i/<тема>.
import { h, plural } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import { decks, deckById, deckProgress, totalIdioms, getIdiom, makeExercise, findSpan, particleOf, KIND_LABEL, STYLE, styleText } from './idioms.js';
import { speakButton, exampleEl, badgeEl } from './exercise-ui.js';
import { runDeck, bar } from './deck-ui.js';
import { shuffle } from './words.js';

const nUnits = (n) => `${n} ${plural(n, 'единица', 'единицы', 'единиц')}`;

/** Подпись модуля на главном экране: сколько идиом уже введено в повторения. */
export function idiomsBadge() {
  const n = Object.keys(getState().cards).filter((id) => id.startsWith('i:')).length;
  return `${n} / ${totalIdioms()}`;
}

export function renderIdiomsModule(host) {
  const state = getState(), t = today();
  const st = S.stats(state, t, 'i:');
  host.replaceChildren(bar('#/'), h('h2', {}, 'Идиомы'),
    h('p', { class: 'sub' }, 'Идиомы, фразовые глаголы и устойчивые фразы деловой переписки. У каждой — пометка, уместна ли она в письме.'));
  host.append(h('div', { class: 'wstats card' },
    h('div', {}, h('b', {}, st.learned), h('small', {}, 'выучено')),
    h('div', {}, h('b', {}, st.learning), h('small', {}, 'в процессе')),
    h('div', {}, h('b', {}, st.dueToday), h('small', {}, 'на сегодня'))));
  const due = S.dueCount(state, t);
  if (due > 0) host.append(h('a', { class: 'btn primary wreview', href: '#/review', id: 'idioms-review' }, `Повторить сегодня (${due})`));
  const left = S.newLeft(state, t);
  if (left < S.NEW_PER_DAY) host.append(h('p', { class: 'stats', id: 'new-left' }, left > 0 ? `Новых карточек на сегодня можно ещё ${left}.` : 'Лимит новых карточек на сегодня исчерпан — повторение важнее. Продолжайте завтра.'));
  host.append(h('h3', { class: 'wlist-title' }, 'Темы', h('small', {}, ` · ${nUnits(totalIdioms())}`)));
  const box = h('div', { class: 'list', 'data-list': 'themes' });
  for (const d of decks()) {
    const p = deckProgress(state, d);
    const done = p.introduced === p.total;
    box.append(h('a', { class: `row${done ? ' done' : ''}`, href: `#/i/${d.id}`, 'data-deck': d.id },
      h('span', { class: 'ico', 'aria-hidden': 'true' }, done ? '✓' : d.icon),
      h('span', { class: 'txt' }, h('b', {}, d.title), h('small', {}, nUnits(d.ids.length))),
      h('span', { class: 'end' }, p.introduced === 0 ? 'новая' : `выучено ${p.learned} / ${p.total}`)));
  }
  host.append(box);
}

function introCard(it) {
  const card = h('div', { class: 'xcard wcard enter' },
    h('p', { class: 'wc-meta' }, h('span', {}, KIND_LABEL[it.kind]), h('span', { class: 'lvl' }, decks().find((d) => d.id === it.theme).title)),
    badgeEl({ style: it.style, text: styleText(it.style) }),
    h('div', { class: 'stem' }, h('span', { class: 'stem-text idiom-text', lang: 'en' }, it.en), speakButton(it.en, 'Произнести')),
    h('p', { class: 'wc-ru' }, it.ru));
  if (it.style === 'spoken') {
    card.append(h('div', { class: 'alt-box' }, h('p', { class: 'wc-colhead' }, 'В письме лучше'), h('p', { class: 'alt-text', lang: 'en' }, it.alt, speakButton(it.alt, 'Прослушать замену'))));
  } else if (it.style === 'formal') {
    card.append(h('p', { class: 'wc-why' }, STYLE.formal.why));
  }
  card.append(h('div', { class: 'wc-exbox' }, exampleEl(it, 'wc-ex', findSpan(it.ex, it.en)), speakButton(it.ex, 'Прослушать пример'), h('p', { class: 'wc-exru' }, it.exRu)));
  if (it.note) card.append(h('p', { class: 'note' }, h('b', {}, 'Подвох: '), it.note));
  return card;
}

export function startIdiomDeck(host, deckId) {
  const deck = deckById(deckId);
  if (!deck) return renderIdiomsModule(host);
  const all = decks(), nxt = all[all.findIndex((d) => d.id === deck.id) + 1];
  const items = deck.ids.map(getIdiom);
  const styleIds = items.filter((it, i) => it.style !== 'email' || i % 3 === 0).map((it) => it.key);
  const phrasal = items.filter((it) => it.kind === 'phrasal' && particleOf(it.en)).map((it) => it.key);
  runDeck(host, {
    title: deck.title, backHref: '#/m/idioms', ids: deck.ids, intro: (id) => introCard(getIdiom(id)),
    rounds: [
      shuffle(deck.ids).map((id) => ({ id, kind: 'ru-en' })),
      shuffle(deck.ids).map((id) => ({ id, kind: 'cloze' })),
      shuffle(styleIds).map((id) => ({ id, kind: 'style' })),
      shuffle(phrasal).map((id) => ({ id, kind: 'particle' })),
    ],
    make: (id, kind) => makeExercise(id, kind),
    next: nxt ? { href: `#/i/${nxt.id}`, label: `Дальше: ${nxt.title}` } : null,
    unit: nUnits,
  });
}
