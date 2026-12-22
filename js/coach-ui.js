// «Занятие» (#/today): задания, собранные тренером (js/coach.js), и итог. Ход и счёт — js/coach-session.js.
import { h, mixed } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as P from './progress.js';
import { lessonById } from './lessons.js';
import * as CS from './coach-session.js';
import { renderExercise } from './exercise-ui.js';
import { bar } from './deck-ui.js';
import { sessionBar } from './session-bar.js';
import { recordAnswer, isWeak } from './answer-log.js';
import { getLearner } from './learner-store.js';
import { weakest } from './learner.js';
import { teachingLessons } from './mistakes.js';
import { list as turnarounds } from './turnarounds.js';
import { logActivity } from './activity-store.js';

const NEW_LABEL = { word: 'Новое слово', idiom: 'Новое выражение', phrase: 'Новая фраза', depth: 'Новое сочетание', everyday: 'Новое слово' };
const progressNow = () => {
  try { return P.load(localStorage.getItem(P.KEY)); } catch { return P.fresh(); }
};

/** Что делать со сроком карточки после ответа (ошибки уроков становятся карточками, как в самом уроке). */
function schedule(it, t) {
  return (state, o) => {
    if (it.role === 'new' && !state.cards[it.id]) S.introduce(state, it.id, t);
    else if (o.weak) { if (state.cards[it.id]) S.hold(state, it.id, t); }
    else if (state.cards[it.id] || !o.ok) S.grade(state, it.id, o.ok, t, o);
  };
}

/** mode 'more' — после законченного занятия собрать следующее. */
export function renderCoach(host, mode) {
  let s = CS.ensure(progressNow(), { more: mode === 'more' });
  if (mode === 'more') history.replaceState(null, '', '#/today'); // перезагрузка продолжит это занятие, а не соберёт ещё одно
  const state = getState();
  const body = h('div', { id: 'c-step' });
  if (!s.items.length) return empty(host);
  if (s.done) return result(host, s);
  const track = sessionBar('#/', 'c-count');
  host.replaceChildren(track.header, h('h2', { class: 'sr-only' }, 'Занятие'), body);
  // продолжаем прерванное: чёрточки уже отвеченных заданий
  s.results.slice(0, s.i).forEach((r, k) => { track.set(k, s.items.length); track.mark(!!r.ok); });

  function render() {
    const it = CS.current(s);
    if (!it) { CS.finalize(s); return result(host, s); }
    const t = today(), card = state.cards[it.id];
    track.set(s.i, s.items.length);
    window.scrollTo(0, 0);
    const lv = it.role === 'new' ? 1 : it.role === 'again' ? 2 : card?.lv;
    const ex = S.sourceOf(it.id).exercise(it.id, { box: card?.box ?? 1, lv, avoid: card?.ex, rng: Math.random });
    const inner = h('div');
    body.dataset.id = it.id;
    body.dataset.role = it.retry ? 'retry' : it.role;
    body.replaceChildren(inner);
    const label = it.retry || it.role === 'again' ? 'Ещё раз' : it.role === 'new' ? NEW_LABEL[it.type] : null;
    if (label) body.prepend(h('p', { class: 'phase' }, label));
    renderExercise(inner, ex, {
      onAnswer: (ok, info = {}) => {
        track.mark(ok || isWeak(info));
        if (!it.retry) {
          recordAnswer({ id: it.id, ex, lessonId: it.id.startsWith('x:') ? it.id.split(':')[1] : null, ok, info, source: 'coach', apply: schedule(it, t) });
          logActivity({ cards: 1 });
        }
        CS.answer(s, { ok, weak: isWeak(info) });
        CS.write(s);
        CS.finalize(s);
        // кнопка под разбором появится следом: подписать последнюю
        queueMicrotask(() => { const b = inner.parentElement?.querySelector('#btn-next'); if (b && s.i >= s.items.length) b.textContent = 'Готово'; });
      },
      onNext: render,
    });
  }
  render();
}

function empty(host) {
  host.replaceChildren(bar('#/'), h('div', { class: 'card result empty', id: 'coach-empty' },
    h('h2', {}, 'Сейчас тренировать нечего'),
    h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/' }, 'На главный экран'))));
}

function result(host, s) {
  const t = today(), state = getState(), learner = getLearner();
  const { n, ok, wrong } = CS.score(s);
  const res = h('div', { class: 'card result' },
    h('h2', { id: 'coach-done' }, 'Занятие завершено'),
    h('p', { id: 'coach-score' }, `Верно с первого раза: ${ok} из ${n}`));

  const seen = new Set(s.results.map((r) => r.id));
  const fixed = turnarounds(Infinity, learner).filter((m) => m.rightDay === t && seen.has(m.id)).slice(0, 3);
  if (fixed.length) {
    res.append(h('h3', {}, 'Теперь верно'), h('ul', { class: 'pg-list', id: 'coach-fixed' }, ...fixed.map((m) => h('li', {},
      h('p', { lang: 'en' }, h('s', {}, m.wrong)), h('p', { lang: 'en' }, m.right)))));
  }
  const back = wrong.filter((id) => state.cards[id]?.due === t + 1 && S.isLive(id)).slice(0, 5);
  if (back.length) {
    res.append(h('h3', {}, 'Вернётся завтра'), h('ul', { class: 'chips', id: 'coach-back' }, ...back.map((id) => {
      const l = S.sourceOf(id).label(id);
      return h('li', {}, ...mixed(id.startsWith('x:') ? l.text : `${l.text} — ${l.sub}`));
    })));
  }
  const weak = weakest(learner, t)[0];
  const done = progressNow();
  const lesson = weak && teachingLessons(weak.id).map(lessonById).find((l) => l && !P.isDone(done, l.id));
  if (lesson) res.append(h('p', {}, h('a', { id: 'coach-lesson', href: `#/l/${lesson.id}` }, `Урок: ${lesson.title}`)));

  const more = CS.nextCount(progressNow());
  res.append(h('div', { class: 'actions' },
    more ? h('button', { type: 'button', class: 'btn primary', id: 'coach-more', onclick: () => renderCoach(host, 'more') }, CS.moreLabel(more)) : null,
    h('a', { class: more ? 'btn' : 'btn primary', href: '#/' }, 'На главный экран')));
  host.replaceChildren(bar('#/'), res);
  window.scrollTo(0, 0);
}
