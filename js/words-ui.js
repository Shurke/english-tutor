// Интерфейс модуля «Слова»: экран со списками и колодами, знакомство со словами, упражнения по колоде.
// Рисует в переданный контейнер (host); маршруты подключены в app.js: #/m/words и #/w/<колода>.
import { h, plural } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import { LISTS, decks, deckById, deckProgress, newIds, totalWords, getWord, makeExercise, TOPICS, byTopic } from './words.js';
import { readHistory, summary } from './placement.js';
import { speakButton, exampleEl } from './exercise-ui.js';
import { runDeck, bar } from './deck-ui.js';
import { icon } from './icons.js';
import { deckRow } from './deck-row.js';
import { depthBlock } from './depth-ui.js';
import { orderForSpheres } from './topics.js';

const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const nWords = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;

// ---------- экран модуля ----------
export function renderWordsModule(host) {
  const state = getState(), t = today();
  const st = S.stats(state, t, 'w:');
  host.replaceChildren(bar('#/course'), h('h2', {}, 'Слова'),
    h('p', { class: 'sub' }, 'Глаголы, существительные и прилагательные B2–C1 для рабочей переписки'));
  if (st.total) host.append(h('div', { class: 'wstats card' },
    h('div', {}, h('b', {}, st.learned), h('small', {}, 'выучено')),
    h('div', {}, h('b', {}, st.learning), h('small', {}, 'в процессе')),
    h('div', {}, h('b', {}, st.dueToday), h('small', {}, 'на сегодня'))));
  const due = S.dueCount(state, t);
  if (st.dueToday > 0) host.append(h('a', { class: 'btn primary wreview', href: '#/review', id: 'words-review' }, `Повторить сегодня (${due})`));
  const left = S.newLeft(state, t);
  if (left < S.NEW_PER_DAY) host.append(h('p', { class: 'stats', id: 'new-left' }, left > 0 ? `Новых слов на сегодня можно ещё ${left}.` : 'Лимит новых слов на сегодня исчерпан — повторение важнее. Продолжайте завтра.'));

  const last = summary(readHistory()).last;
  host.append(h('a', { class: 'row', href: '#/placement', id: 'placement-link' },
    h('span', { class: 'txt' }, h('b', {}, 'Тест на знание слов'),
      h('small', {}, last ? (last.v === 2 ? `Знакомо: B2 ${last.b2}%, C1 ${last.c1}%` : 'Прошлый замер по старым правилам: пройдите заново') : 'Слова, которые вы переведёте верно, уйдут из новых колод: 5–10 минут')),
    h('span', { class: 'go' }, icon('chevron'))));

  host.append(depthBlock());
  const lists = h('div', { id: 'w-lists' });
  const words = h('div', { id: 'w-topic' });
  const select = h('select', { id: 'topic', onchange: () => showTopic(select.value) },
    h('option', { value: '' }, 'Все колоды'),
    ...Object.entries(TOPICS).map(([id, title]) => h('option', { value: id }, `${title} (${byTopic(id).length})`)));
  function showTopic(topic) {
    lists.hidden = !!topic;
    words.replaceChildren(...(topic ? [h('ul', { class: 'topic-words' }, ...byTopic(topic).map((x) => {
      const c = state.cards[x.id];
      return h('li', {},
        h('span', {}, h('b', { lang: 'en' }, x.w), h('small', {}, x.ru)),
        h('span', { class: 'end' }, !c ? '' : c.box >= S.LEARNED_BOX ? 'выучено' : 'в изучении'));
    }))] : []));
  }
  host.append(h('label', { class: 'wtopic' }, 'Тема', select), words, lists);

  for (const l of LISTS) {
    const ds = decks(l.id);
    lists.append(h('h3', { class: 'wlist-title' }, l.title, h('small', {}, ` · ${nWords(l.items.length)}`)));
    const box = h('div', { class: 'list', 'data-list': l.id });
    for (const d of ds) {
      const p = deckProgress(state, d);
      const first = getWord(d.ids[0]).w, lastW = getWord(d.ids[d.ids.length - 1]).w;
      const done = p.introduced === p.total;
      box.append(deckRow({ attrs: { href: `#/w/${d.id}`, 'data-deck': d.id }, done, title: `Колода ${d.n}`,
        sub: `${first} … ${lastW}`, subProps: { lang: 'en' }, end: p.introduced === 0 ? nWords(d.ids.length) : `выучено ${p.learned} / ${p.total}` }));
    }
    lists.append(box);
  }
}

// ---------- новая колода ----------
export function wordCard(item, listPos) {
  const card = h('div', { class: 'xcard wcard enter' },
    h('p', { class: 'wc-meta' }, h('span', {}, listPos), h('span', { class: 'lvl' }, item.lvl)),
    h('div', { class: 'stem' }, h('span', { class: 'stem-text', lang: 'en' }, item.w), speakButton(item.w, 'Произнести слово')),
    h('p', { class: 'wc-ru' }, item.ru));
  if (item.unc) card.append(h('p', { class: 'unc' }, 'Неисчисляемое: без a/an и без -s. Говорят так: a piece of ', item.w, '.'));
  card.append(
    h('div', { class: 'wc-exbox' }, exampleEl(item), speakButton(item.ex, 'Прослушать пример'), h('p', { class: 'wc-exru' }, item.exRu)),
    h('p', { class: 'wc-colhead' }, 'Словосочетания'),
    h('ul', { class: 'chips', lang: 'en' }, ...item.col.map((c) => h('li', {}, c))));
  if (item.note) card.append(h('p', { class: 'note' }, h('b', {}, 'Подвох: '), item.note));
  return card;
}

export function startDeck(host, deckId) {
  const deck = deckById(deckId);
  if (!deck) return renderWordsModule(host);
  const list = LISTS.find((l) => l.id === deck.listId);
  const nxt = decks(deck.listId).find((d) => d.n === deck.n + 1);
  // порядок колод и их id не меняем (прогресс привязан к словам); внутри новой колоды слова выбранных сфер идут первыми
  const ids = orderForSpheres(newIds(getState(), deck).map(getWord)).map((x) => x.id);
  if (!ids.length) return renderWordsModule(host);
  runDeck(host, {
    title: `${list.title}, колода ${deck.n}`, backHref: '#/m/words', ids,
    intro: (id) => wordCard(getWord(id), list.pos),
    rounds: [
      shuffle(ids).map((id) => ({ id, kind: 'en-ru' })),
      shuffle(ids).map((id, i) => ({ id, kind: i % 2 ? 'ru-en' : 'cloze' })),
      shuffle(ids).map((id) => ({ id, kind: 'type' })),
    ],
    make: (id, kind) => makeExercise(id, kind),
    next: nxt ? { href: `#/w/${nxt.id}`, label: `Дальше: колода ${nxt.n}` } : null,
    unit: nWords,
  });
}
