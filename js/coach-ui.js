// «Занятие» (#/today): задания, собранные тренером (js/coach.js), и итог. Ход и счёт — js/coach-session.js.
import { h } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as P from './progress.js';
import { lessonById } from './lessons.js';
import * as CS from './coach-session.js';
import { renderExercise } from './exercise-ui.js';
import { bar } from './deck-ui.js';
import { sessionBar } from './session-bar.js';
import { recordAnswer, isWeak, isUnsure } from './answer-log.js';
import { getLearner } from './learner-store.js';
import { weakest } from './learner.js';
import { teachingLessons } from './mistakes.js';
import { summary, nextStep, turnedToday } from './summary-ui.js';
import { sessionMemory } from './session-memory.js';
import { logActivity } from './activity-store.js';

const NEW_LABEL = { word: 'Новое слово', idiom: 'Новое выражение', phrase: 'Новая фраза', depth: 'Новое сочетание', everyday: 'Новое слово' };
// ошибки и исправления занятия для экрана итога — только в памяти; после перезагрузки остаётся то, что записано в ходе занятия
let memory = null, memoryOf = '';
function memoryFor(s) {
  const key = `${s.day}:${s.n}`;
  if (memoryOf !== key) { memory = sessionMemory(); memoryOf = key; }
  return memory;
}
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
  const mem = memoryFor(s);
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
        mem.note(it.id, ok || isWeak(info), info, { ex });
        if (!it.retry) {
          recordAnswer({ id: it.id, ex, lessonId: it.id.startsWith('x:') ? it.id.split(':')[1] : null, ok, info, source: 'coach', apply: schedule(it, t) });
          logActivity({ cards: 1 });
        }
        CS.answer(s, { ok, weak: isWeak(info), unsure: isUnsure(ok, info) });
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
  const go = h('a', { class: 'btn primary', href: '#/' }, 'На главный экран');
  host.replaceChildren(bar('#/'), h('div', { class: 'coach-empty', id: 'coach-empty' }, h('h2', {}, 'Сейчас тренировать нечего'), go));
  // главный шаг «Сегодня»; если он снова занятие, остаётся ссылка на главный экран
  nextStep().then((a) => { if (a && !a.href.startsWith('#/today')) { go.setAttribute('href', a.href); go.textContent = a.label; } });
}

function result(host, s) {
  const t = today(), state = getState(), learner = getLearner();
  const { n, ok, wrong } = CS.score(s);
  const mem = memoryFor(s);
  const done = progressNow();
  const weak = weakest(learner, t)[0];
  const lesson = weak && teachingLessons(weak.id).map(lessonById).find((l) => l && !P.isDone(done, l.id));
  const more = CS.nextCount(done);
  // идентификаторы заданий берём из хода занятия: он переживает перезагрузку
  const seen = new Set(s.results.map((r) => r.id));
  summary({
    host, total: n, right: ok, ids: { title: 'coach-done' }, since: mem.startedAt,
    own: mem.own(), fixed: mem.fixed(), turned: turnedToday(seen, mem.fixedIds()), back: mem.back(state, t, wrong),
    extra: [lesson ? h('p', { class: 'sum-note sum-lesson' }, h('a', { id: 'coach-lesson', href: `#/l/${lesson.id}` }, `Урок: ${lesson.title}`)) : null],
    next: more ? { label: CS.moreLabel(more), id: 'coach-more', onclick: () => renderCoach(host, 'more') } : nextStep(),
    close: '#/', links: [{ label: 'На главный экран', href: '#/' }],
  });
}
