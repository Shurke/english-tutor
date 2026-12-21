// Интерфейс «Глубины слов»: блок на экране «Слова», страница вида (колоды с прогрессом), знакомство и упражнения колоды.
// Колоды и упражнения идут через js/deck-ui.js и js/exercise-ui.js. Маршруты в app.js: #/depth/<вид> и #/depth/<вид>/<номер колоды>.
import { h, plural, mixed } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import { KINDS, kindById, decks, deckById, progressOf, idsOf, getItem, makeExercise, filled, fill, formEntries, typedOk, TYPED_READY } from './depth.js';
import { speakButton } from './exercise-ui.js';
import { runDeck, bar } from './deck-ui.js';
import { shuffle } from './words.js';
import { icon } from './icons.js';

export const BLOCK_TITLE = 'Глубина: коллокации, формы слова, похожие слова, официальный стиль';
const unit = (k, n) => `${n} ${plural(n, ...k.unit)}`;

/** Блок для экрана «Слова»: четыре вида с прогрессом. */
export function depthBlock() {
  const state = getState();
  const box = h('div', { class: 'list', id: 'depth-block', 'data-list': 'depth' });
  for (const k of KINDS) {
    const p = progressOf(state, idsOf(k));
    box.append(h('a', { class: `row${p.introduced === p.total ? ' done' : ''}`, href: `#/depth/${k.id}`, 'data-depth': k.id },
      p.introduced === p.total ? h('span', { class: 'ico' }, icon('check')) : null,
      h('span', { class: 'txt' }, h('b', {}, k.title), h('small', {}, ...mixed(k.sub))),
      h('span', { class: 'end' }, p.introduced === 0 ? unit(k, p.total) : `выучено ${p.learned} / ${p.total}`)));
  }
  return h('section', { class: 'depth-section' }, h('h3', { class: 'depth-title' }, BLOCK_TITLE), box);
}

/** Страница вида: колоды по 15 единиц. */
export function renderDepthKind(host, kindId) {
  const k = kindById(kindId);
  if (!k) return;
  const state = getState(), t = today();
  const due = S.stats(state, t, `d:${k.code}:`).dueToday;
  host.replaceChildren(bar('#/m/words', false, 'Слова'), h('h2', {}, k.title), h('p', { class: 'sub' }, INTRO[k.id]));
  if (due > 0) host.append(h('a', { class: 'btn primary wreview', href: '#/review', id: 'depth-review' }, `Повторить сегодня (${S.dueCount(state, t)})`));
  const left = S.newLeft(state, t);
  if (left < S.NEW_PER_DAY) host.append(h('p', { class: 'stats', id: 'new-left' }, left > 0 ? `Новых карточек на сегодня можно ещё ${left}.` : 'Лимит новых карточек на сегодня исчерпан — повторение важнее. Продолжайте завтра.'));
  const list = h('div', { class: 'list', 'data-list': k.id });
  for (const d of decks(k.id)) {
    const p = progressOf(state, d.ids), done = p.introduced === p.total;
    list.append(h('a', { class: `row${done ? ' done' : ''}`, href: `#/depth/${k.id}/${d.n}`, 'data-deck': d.id },
      done ? h('span', { class: 'ico' }, icon('check')) : null,
      h('span', { class: 'txt' }, h('b', {}, `Колода ${d.n}`), h('small', { lang: 'en' }, preview(d))),
      h('span', { class: 'end' }, p.introduced === 0 ? unit(k, d.ids.length) : `выучено ${p.learned} / ${p.total}`)));
  }
  host.append(list);
}

const INTRO = {
  colloc: 'С каким словом сочетается нужное слово. Русскоязычные часто ошибаются именно в партнёре: do a decision вместо make a decision.',
  family: 'Однокоренные слова: существительное, прилагательное, наречие, противоположное. Нужную форму подсказывает место в предложении.',
  pair: 'Слова, которые легко перепутать: affect и effect, imply и infer, fewer и less.',
  register: 'Нейтральное слово и его официальный вариант: get и obtain, ask for и request. И где официальное звучит натужно.',
};
function preview(d) {
  const items = d.ids.map(getItem);
  const name = (it) => it.kind === 'colloc' ? filled(it) : it.kind === 'family' ? it.base : it.kind === 'pair' ? it.words.join('/') : it.plain;
  return `${name(items[0])} … ${name(items[items.length - 1])}`;
}

// ---------- карточки знакомства ----------
const head = (text) => h('div', { class: 'stem' }, h('span', { class: 'stem-text idiom-text', lang: 'en' }, text), speakButton(text, 'Произнести'));

export function depthCard(it) {
  const card = h('div', { class: 'xcard wcard enter' });
  if (it.kind === 'colloc') {
    const whole = filled(it);
    card.append(head(whole), h('p', { class: 'wc-ru' }, it.ru));
    if (it.answers.length > 1) card.append(h('p', { class: 'wc-colhead' }, 'Тоже верно'), h('ul', { class: 'chips', lang: 'en' }, ...it.answers.slice(1).map((a) => h('li', {}, fill(it.text, a).text))));
    card.append(h('p', { class: 'wc-colhead' }, 'Так обычно ошибаются'), h('ul', { class: 'chips wrong-chips', lang: 'en' }, ...it.wrong.map((w) => h('li', {}, fill(it.text, w).text))));
  } else if (it.kind === 'family') {
    card.append(head(it.base), h('dl', { class: 'forms', lang: 'en' }, ...formEntries(it).flatMap((f) => [h('dt', { lang: 'ru' }, f.label), h('dd', {}, f.word)])));
    card.append(h('div', { class: 'wc-exbox' }, h('p', { class: 'wc-ex', lang: 'en' }, fill(it.sentences[0].text, it.sentences[0].answers[0]).before, h('mark', {}, it.sentences[0].answers[0]), fill(it.sentences[0].text, it.sentences[0].answers[0]).after)));
  } else if (it.kind === 'pair') {
    card.append(head(it.words.join(' / ')), h('p', { class: 'wc-why' }, it.diff), h('p', { class: 'wc-colhead' }, 'Примеры'));
    card.append(h('ul', { class: 'pair-ex', lang: 'en' }, ...it.items.slice(0, 3).map((s) => { const f = fill(s.text, s.answer); return h('li', {}, f.before, h('mark', {}, f.hit), f.after); })));
  } else {
    card.append(head(`${it.plain} → ${it.formal.join(' / ')}`), h('p', { class: 'wc-colhead' }, 'Нейтрально'), h('p', { class: 'wc-ex', lang: 'en' }, it.ex),
      h('p', { class: 'wc-colhead' }, 'Официально'), h('p', { class: 'wc-ex', lang: 'en' }, it.exFormal), h('p', { class: 'note' }, it.note));
    return card;
  }
  if (it.note) card.append(h('p', { class: 'note' }, h('b', {}, 'Подвох: '), it.note));
  return card;
}

// ---------- колода ----------
export function startDepthDeck(host, kindId, n) {
  const k = kindById(kindId), deck = k && deckById(`${kindId}-${n}`);
  if (!deck) return k ? renderDepthKind(host, kindId) : host.replaceChildren(bar('#/m/words', false, 'Слова'), h('p', {}, 'Такого раздела нет.'));
  const nxt = decks(k.id).find((d) => d.n === deck.n + 1);
  const typed = TYPED_READY ? deck.ids.filter((id) => typedOk(getItem(id))) : [];
  runDeck(host, {
    title: `${k.title}, колода ${deck.n}`, backHref: `#/depth/${k.id}`, ids: deck.ids, intro: (id) => depthCard(getItem(id)),
    rounds: [
      shuffle(deck.ids).map((id) => ({ id, kind: 'choice' })),
      shuffle(TYPED_READY ? typed : deck.ids).map((id) => ({ id, kind: TYPED_READY ? 'type' : 'choice' })),
    ],
    make: (id, kind) => makeExercise(id, kind),
    next: nxt ? { href: `#/depth/${k.id}/${nxt.n}`, label: `Дальше: колода ${nxt.n}` } : null,
    unit: (c) => unit(k, c),
  });
}

/** Маршрут: hash вида #/depth/<вид>[/<колода>]. */
export function renderDepth(host, hash = location.hash) {
  const [, , kindId, n] = hash.split('/');
  if (n) return startDepthDeck(host, kindId, Number(n));
  if (kindById(kindId)) return renderDepthKind(host, kindId);
  host.replaceChildren(bar('#/m/words', false, 'Слова'), h('h2', {}, 'Глубина слов'), depthBlock());
}
