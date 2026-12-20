// Экран «Быстрое занятие» (#/quick): задания вперемешку и итог по блокам.
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import * as S from './srs.js';
import { getState, saveState, today } from './srs-store.js';
import * as P from './progress.js';
import { MODULES, LESSONS, lessonById } from './lessons.js';
import { buildSession, applyAnswer, isBlank } from './quick.js';
import { renderExercise } from './exercise-ui.js';
import { logActivity } from './activity-store.js';
import { quickSize } from './quick-settings.js';

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const NEW_LABEL = { word: 'Новое слово', idiom: 'Новая идиома' };
const BLOCKS = [...MODULES.map((m) => ({ id: m.id, title: m.title, href: `#/m/${m.id}` })), { id: 'verbs', title: 'Неправильные глаголы', href: '#/irregular' },
  { id: 'phrases', title: 'Разговорные фразы', href: '#/phrases' }, { id: 'my', title: 'Мои фразы', href: '#/my' },
  { id: 'depth', title: 'Глубина слов', href: '#/m/words' }];

const bar = (withMeter) => h('header', { class: 'bar' },
  h('a', { class: 'back', href: '#/', 'aria-label': withMeter ? 'Закрыть' : 'Назад' }, ...(withMeter ? [icon('close')] : [icon('back'), 'Главная'])),
  withMeter ? h('div', { class: 'meter grow', 'aria-hidden': 'true' }, h('i', { id: 'q-meter' })) : null,
  withMeter ? h('span', { id: 'q-count', class: 'count' }) : null);

export function startQuick(host, seed = Date.now()) {
  const state = getState(), t = today();
  const done = new Set(Object.keys(P.load(read(P.KEY)).lessons).filter(lessonById));
  if (isBlank(state, done)) {
    const first = LESSONS[0];
    host.replaceChildren(bar(false), h('div', { class: 'card result', id: 'quick-empty' },
      h('h2', {}, 'Пока нечего тренировать'),
      h('p', {}, `Быстрое занятие собирается из того, что вы уже проходили. Начните с урока «${first.title}».`),
      h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: `#/l/${first.id}` }, 'Пройти первый урок'),
        h('a', { class: 'btn', href: '#/m/words' }, 'Выучить первые слова'))));
    return;
  }
  const items = buildSession({ state, today: t, done, count: quickSize(), seed });
  const wrong = [];
  let i = 0;
  const body = h('div', { id: 'q-step' });
  host.replaceChildren(bar(true), h('h2', { class: 'lesson-title' }, 'Быстрое занятие'), body);

  function render() {
    if (i >= items.length) return finish();
    document.getElementById('q-meter').style.width = `${(i / items.length) * 100}%`;
    document.getElementById('q-count').textContent = `${i + 1} / ${items.length}`;
    window.scrollTo(0, 0);
    const it = items[i];
    body.dataset.id = it.id;
    const ex = S.sourceOf(it.id).exercise(it.id, { box: state.cards[it.id]?.box ?? 1, rng: Math.random });
    const inner = h('div');
    body.replaceChildren(inner);
    if (it.fresh) body.prepend(h('p', { class: 'phase' }, NEW_LABEL[it.type]));
    renderExercise(inner, ex, {
      last: i === items.length - 1,
      onAnswer: (ok) => {
        applyAnswer(state, it, ok, t);
        saveState();
        logActivity({ cards: 1 });
        if (!ok) wrong.push(it);
      },
      onNext: () => { i++; render(); },
    });
  }

  function blockEl(b) {
    const mine = wrong.filter((it) => it.module === b.id);
    if (!mine.length) return null;
    const lessons = [...new Set(mine.map((it) => it.lessonId).filter(Boolean))].map(lessonById);
    const cards = mine.filter((it) => !it.lessonId);
    return h('li', { 'data-block': b.id },
      h('a', { class: 'row', href: b.href }, h('span', { class: 'txt' }, h('b', {}, b.title)),
        h('span', { class: 'end' }, `${mine.length} ${plural(mine.length, 'ошибка', 'ошибки', 'ошибок')}`), icon('chevron')),
      ...lessons.map((l) => h('a', { class: 'q-lesson', href: `#/l/${l.id}` }, l.title)),
      cards.length ? h('p', { class: 'sub', lang: 'en' }, cards.map((it) => it.text).join(', ')) : null);
  }

  function finish() {
    const right = items.length - wrong.length;
    host.replaceChildren(bar(false), h('div', { class: 'card result' },
      h('h2', { id: 'quick-done' }, wrong.length ? 'Занятие завершено' : 'Без ошибок!'),
      h('p', { id: 'quick-score' }, `Верно ${right} из ${items.length}`),
      wrong.length ? h('p', { class: 'sub' }, 'Где были ошибки. Эти задания вернутся в повторении завтра.') : null,
      wrong.length ? h('ul', { class: 'q-blocks' }, ...BLOCKS.map(blockEl)) : null,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'quick-again', onclick: () => startQuick(host) }, 'Ещё занятие'),
        h('a', { class: 'btn', href: '#/' }, 'На главный экран'))));
    window.scrollTo(0, 0);
  }
  render();
}
