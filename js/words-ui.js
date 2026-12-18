// Интерфейс модуля «Слова»: экран со списками и колодами, знакомство со словами, упражнения по колоде.
// Рисует в переданный контейнер (host); маршруты подключены в app.js: #/m/words и #/w/<колода>.
import { h, plural } from './dom.js';
import * as S from './srs.js';
import { getState, saveState, today } from './srs-store.js';
import { LISTS, decks, deckById, deckProgress, totalWords, getWord, makeExercise } from './words.js';
import { renderExercise, speakButton, exampleEl } from './exercise-ui.js';

const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const nWords = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;

/** Подпись модуля на главном экране: сколько слов уже введено в повторения. */
export function wordsBadge() {
  const st = getState();
  const n = Object.keys(st.cards).filter((id) => id.startsWith('w:')).length;
  return `${n} / ${totalWords()}`;
}

function bar(exitHref, withMeter = false) {
  return h('header', { class: 'bar' },
    h('a', { class: 'back', href: exitHref, 'aria-label': withMeter ? 'Закрыть' : 'Назад' }, withMeter ? '✕' : '‹ Модули'),
    withMeter ? h('div', { class: 'meter grow', 'aria-hidden': 'true' }, h('i', { id: 'w-meter' })) : null,
    withMeter ? h('span', { id: 'w-count', class: 'count' }) : null);
}

// ---------- экран модуля ----------
export function renderWordsModule(host) {
  const state = getState(), t = today();
  const st = S.stats(state, t);
  host.replaceChildren(bar('#/'), h('h2', {}, 'Слова'),
    h('p', { class: 'sub' }, 'Глаголы, существительные и прилагательные B2–C1 для рабочей переписки'));
  host.append(h('div', { class: 'wstats card' },
    h('div', {}, h('b', {}, st.learned), h('small', {}, 'выучено')),
    h('div', {}, h('b', {}, st.learning), h('small', {}, 'в процессе')),
    h('div', {}, h('b', {}, st.dueToday), h('small', {}, 'на сегодня'))));
  if (st.dueToday > 0) host.append(h('a', { class: 'btn primary wreview', href: '#/review', id: 'words-review' }, `Повторить сегодня (${st.dueToday})`));
  const left = S.newLeft(state, t);
  if (left < S.NEW_PER_DAY) host.append(h('p', { class: 'stats', id: 'new-left' }, left > 0 ? `Новых слов на сегодня можно ещё ${left}.` : 'Лимит новых слов на сегодня исчерпан — повторение важнее. Продолжайте завтра.'));

  for (const l of LISTS) {
    const ds = decks(l.id);
    host.append(h('h3', { class: 'wlist-title' }, l.title, h('small', {}, ` · ${nWords(l.items.length)}`)));
    const box = h('div', { class: 'list', 'data-list': l.id });
    for (const d of ds) {
      const p = deckProgress(state, d);
      const first = getWord(d.ids[0]).w, lastW = getWord(d.ids[d.ids.length - 1]).w;
      const done = p.introduced === p.total;
      box.append(h('a', { class: `row${done ? ' done' : ''}`, href: `#/w/${d.id}`, 'data-deck': d.id },
        h('span', { class: 'ico', 'aria-hidden': 'true' }, done ? '✓' : String(d.n)),
        h('span', { class: 'txt' }, h('b', {}, `Колода ${d.n}`), h('small', { lang: 'en' }, `${first} … ${lastW}`)),
        h('span', { class: 'end' }, p.introduced === 0 ? `${d.ids.length} слов` : `выучено ${p.learned} / ${p.total}`)));
    }
    host.append(box);
  }
}

// ---------- новая колода ----------
function introCard(item, listPos) {
  const card = h('div', { class: 'xcard wcard enter' },
    h('p', { class: 'wc-meta' }, h('span', {}, listPos), h('span', { class: 'lvl' }, item.lvl)),
    h('div', { class: 'stem' }, h('span', { class: 'stem-text', lang: 'en' }, item.w), speakButton(item.w, 'Произнести слово')),
    h('p', { class: 'wc-ru' }, item.ru));
  if (item.unc) card.append(h('p', { class: 'unc' }, 'Неисчисляемое: без a/an и без -s. Считаем так: a piece of ', item.w, '.'));
  card.append(
    h('div', { class: 'wc-exbox' }, exampleEl(item), speakButton(item.ex, 'Прослушать пример'), h('p', { class: 'wc-exru' }, item.exRu)),
    h('p', { class: 'wc-colhead' }, 'Словосочетания'),
    h('ul', { class: 'chips', lang: 'en' }, ...item.col.map((c) => h('li', {}, c))));
  return card;
}

export function startDeck(host, deckId) {
  const deck = deckById(deckId);
  if (!deck) return renderWordsModule(host);
  const state = getState(), t = today();
  const fresh = deck.ids.filter((id) => !state.cards[id]);
  if (fresh.length && S.newLeft(state, t) <= 0) {
    host.replaceChildren(bar('#/m/words'), h('div', { class: 'card result' },
      h('h2', {}, 'Лимит на сегодня'),
      h('p', {}, `За день можно начать не больше ${S.NEW_PER_DAY} новых слов: так они лучше запоминаются. Повторите то, что подошло по сроку, а новую колоду откройте завтра.`),
      h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/m/words' }, 'К спискам'))));
    return;
  }
  const listTitle = LISTS.find((l) => l.id === deck.listId);
  const steps = deck.ids.map((id) => ({ t: 'intro', id }));
  steps.push(...shuffle(deck.ids).map((id) => ({ t: 'ex', id, kind: 'en-ru' })));
  steps.push(...shuffle(deck.ids).map((id, i) => ({ t: 'ex', id, kind: i % 2 ? 'ru-en' : 'cloze' })));
  steps.push(...shuffle(deck.ids).map((id) => ({ t: 'ex', id, kind: 'type' })));
  const missed = new Set();
  let i = 0, mistakes = 0;
  const body = h('div', { id: 'w-step' });

  function frame() {
    host.replaceChildren(bar('#/m/words', true), h('h2', { class: 'lesson-title' }, `${listTitle.title}, колода ${deck.n}`), body);
  }
  function progress() {
    document.getElementById('w-meter').style.width = `${(i / steps.length) * 100}%`;
    document.getElementById('w-count').textContent = `${Math.min(i + 1, steps.length)} / ${steps.length}`;
  }
  const next = () => { i++; render(); };

  function render() {
    if (i >= steps.length) return finish();
    progress();
    window.scrollTo(0, 0);
    const s = steps[i];
    if (s.t === 'intro') {
      const last = steps[i + 1]?.t !== 'intro';
      body.replaceChildren(introCard(getWord(s.id), listTitle.pos),
        h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: next }, last ? 'К упражнениям' : 'Дальше')));
      if (i === 0) body.prepend(h('p', { class: 'phase' }, `Знакомство: ${nWords(deck.ids.length)}. Потом — упражнения.`));
      return;
    }
    const ex = makeExercise(s.id, s.kind);
    const inner = h('div');
    body.replaceChildren(inner);
    if (s.retry) body.prepend(h('p', { class: 'phase' }, 'Повторяем то, где были ошибки'));
    renderExercise(inner, ex, {
      onAnswer: (ok) => {
        if (!ok && !s.retry) {
          if (!missed.has(s.id)) mistakes++;
          missed.add(s.id);
          steps.push({ t: 'ex', id: s.id, kind: s.kind, retry: true });
        }
      },
      onNext: next,
    });
  }

  function finish() {
    let added = 0;
    for (const id of deck.ids) if (S.introduce(state, id, t)) added++;
    saveState();
    const nxt = decks(deck.listId).find((d) => d.n === deck.n + 1);
    document.getElementById('w-meter').style.width = '100%';
    host.replaceChildren(bar('#/m/words'), h('div', { class: 'card result' },
      h('div', { class: 'big-ico', 'aria-hidden': 'true' }, mistakes === 0 ? '🎉' : '✓'),
      h('h2', { id: 'deck-done' }, mistakes === 0 ? 'Без ошибок!' : 'Колода пройдена'),
      h('p', {}, mistakes === 0 ? `Все ${deck.ids.length} слов с первого раза.` : `${mistakes} ${plural(mistakes, 'слово', 'слова', 'слов')} с ошибкой с первого раза. Они вернутся в повторении.`),
      h('p', {}, added ? `${nWords(added)} добавлено в повторения. Первое повторение — завтра.` : 'Эти слова уже были в повторениях.'),
      h('div', { class: 'actions' },
        nxt ? h('a', { class: 'btn primary', href: `#/w/${nxt.id}` }, `Дальше: колода ${nxt.n}`) : null,
        h('a', { class: nxt ? 'btn' : 'btn primary', href: '#/m/words' }, 'К спискам'),
        h('a', { class: 'btn ghost', href: '#/' }, 'На главный экран'))));
    window.scrollTo(0, 0);
  }

  frame();
  render();
}
