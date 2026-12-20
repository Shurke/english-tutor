// Интерфейс неправильных глаголов: колоды по группам форм (#/irregular) и новая колода (#/g/<колода>).
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import { GROUPS, decks, deckById, deckProgress, totalVerbs, getVerb, makeExercise, example, formsLine, groupOf } from './irregular.js';
import { speakButton } from './exercise-ui.js';
import { runDeck, bar } from './deck-ui.js';
import { shuffle } from './words.js';

const nVerbs = (n) => `${n} ${plural(n, 'глагол', 'глагола', 'глаголов')}`;

export function renderIrregular(host) {
  const state = getState(), t = today();
  const st = S.stats(state, t, 'g:');
  host.replaceChildren(bar('#/m/grammar', false, 'Грамматика'), h('h2', {}, 'Неправильные глаголы'),
    h('p', { class: 'sub' }, `${nVerbs(totalVerbs())} из рабочей переписки. Колоды собраны по тому, какие формы совпадают.`),
    h('p', { class: 'stats', id: 'verbs-stats' }, `Выучено: ${st.learned} · в процессе: ${st.learning} · на сегодня: ${st.dueToday}`));
  const due = S.dueCount(state, t);
  if (due > 0) host.append(h('a', { class: 'btn primary wreview', href: '#/review' }, `Повторить сегодня (${due})`));
  const all = decks();
  for (const g of GROUPS) {
    const box = h('div', { class: 'list', 'data-group': g.id });
    for (const d of all.filter((x) => x.group === g)) {
      const p = deckProgress(state, d);
      box.append(h('a', { class: `row${p.introduced === p.total ? ' done' : ''}`, href: `#/g/${d.id}`, 'data-deck': d.id },
        p.introduced === p.total ? h('span', { class: 'ico' }, icon('check')) : null,
        h('span', { class: 'txt' }, h('b', {}, `Колода ${d.n}`), h('small', { lang: 'en' }, d.ids.map((id) => getVerb(id).base).join(', '))),
        h('span', { class: 'end' }, p.introduced === 0 ? null : `выучено ${p.learned} / ${p.total}`)));
    }
    host.append(h('h3', { class: 'group-title' }, g.title), h('p', { class: 'sub group-sample', lang: 'en' }, g.sample), box);
  }
}

export function verbCard(v) {
  const e = example(v);
  return h('div', { class: 'xcard wcard enter' },
    h('p', { class: 'wc-meta' }, h('span', {}, groupOf(v).title)),
    h('div', { class: 'stem' }, h('span', { class: 'stem-text verb-forms', lang: 'en' }, formsLine(v)),
      speakButton(makeExercise(v.id, 'forms').reveal.speak, 'Произнести три формы')),
    h('p', { class: 'wc-ru' }, v.ru),
    h('div', { class: 'wc-exbox' }, h('p', { class: 'wc-ex', lang: 'en' }, e.before, h('mark', {}, e.hit), e.after), speakButton(e.text, 'Прослушать пример')));
}

export function startVerbDeck(host, deckId) {
  const deck = deckById(deckId);
  if (!deck) return renderIrregular(host);
  const all = decks(), nxt = all[all.findIndex((d) => d.id === deck.id) + 1];
  runDeck(host, {
    title: `Глаголы ${deck.group.codes.join(' и ')}, колода ${deck.n}`, backHref: '#/irregular', ids: deck.ids,
    intro: (id) => verbCard(getVerb(id)),
    rounds: ['choose', 'forms'].map((kind) => shuffle(deck.ids).map((id) => ({ id, kind }))),
    make: (id, kind) => makeExercise(id, kind),
    next: nxt ? { href: `#/g/${nxt.id}`, label: 'Следующая колода' } : null,
    unit: nVerbs,
  });
}
