// «Повторение на сегодня»: ежедневная сессия по карточкам из всех источников (слова, потом идиомы).
import { h, plural } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import './words.js'; // регистрирует источник карточек «w:»
import './idioms.js'; // и «i:»
import './depth.js'; // и «d:» (глубина слов)
import { homePlan, nextRepeat } from './plan.js';
import * as P from './progress.js';
import './irregular.js'; // и «g:» (неправильные глаголы)
import './phrases.js'; // и «p:» (разговорные фразы)
import './everyday.js'; // и «e:» (повседневный английский)
import { syncNow } from './myphrases.js'; // и «u:» (мои фразы)
import { renderExercise } from './exercise-ui.js';
import { recordAnswer, isUnsure } from './answer-log.js';
import { summary, nextStep, turnedToday } from './summary-ui.js';
import { sessionMemory } from './session-memory.js';
import { logActivity } from './activity-store.js';
import { icon } from './icons.js';
import { sessionBar } from './session-bar.js';
import { arrange, describe } from './quick.js'; // здесь же подключается источник «x:» (ошибки уроков)

const cards = (n) => `${n} ${plural(n, 'карточка', 'карточки', 'карточек')}`;

/** Когда следующие повторения: «завтра: N» или «через k дн.: N». */
function nextText(state, t) {
  const day = S.nextDueDay(state, t);
  if (day === null) return null;
  const n = S.forecast(state, t, day - t + 1)[day - t];
  const k = day - t;
  return k === 1 ? `завтра: ${n}` : `через ${k} ${plural(k, 'день', 'дня', 'дней')}: ${n}`;
}

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

/** Сессия повторения. Неверные карточки возвращаются в конец сессии один раз (в расписание это не влияет). */
export function startReview(host) {
  syncNow();
  const state = getState(), t = today();
  const ids = S.dueIds(state, t);
  const bar = () => h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/practice', 'aria-label': 'Назад' }, icon('back'), 'Практика'));
  if (!ids.length) {
    const started = Object.keys(state.cards).length > 0;
    const step = started ? null : homePlan(P.load(read(P.KEY))).main; // новичку — главный шаг с «Сегодня»
    host.replaceChildren(bar(), h('div', { class: 'card result empty', id: 'review-empty' },
      h('h2', {}, started ? 'Всё повторено' : 'Повторение'),
      h('p', {}, started ? nextRepeat(state, t) || 'Сейчас карточек к повторению нет.' : 'Появится, когда вы выучите первые слова.'),
      h('div', { class: 'actions' }, step
        ? h('a', { class: 'btn primary', id: 'review-start', href: step.href }, step.button)
        : h('a', { class: 'btn primary', href: '#/practice' }, 'К практике'))));
    return;
  }
  // чередование: блоки и типы вперемешку, путаемые пары рядом
  const steps = arrange(ids.map(describe).filter(Boolean)).map(({ id }) => ({ id }));
  const firstTry = new Map(); // id → верно с первого раза
  const doubt = new Set(); // проверка не уверена: в счёт не идёт
  let i = 0;
  const memory = sessionMemory();
  const body = h('div', { id: 'r-step' });
  const track = sessionBar('#/practice', 'r-count');
  host.replaceChildren(track.header, h('h2', { class: 'sr-only' }, 'Повторение'), body);

  function render() {
    if (i >= steps.length) return finish();
    track.set(i, steps.length);
    window.scrollTo(0, 0);
    const s = steps[i];
    const src = S.sourceOf(s.id);
    const card = state.cards[s.id];
    const ex = src.exercise(s.id, { box: card.box, lv: card.lv, avoid: card.ex, rng: Math.random });
    const inner = h('div');
    body.replaceChildren(inner);
    if (s.retry) body.prepend(h('p', { class: 'phase' }, 'Ещё раз то, что не получилось'));
    renderExercise(inner, ex, {
      last: i === steps.length - 1,
      onAnswer: (ok, info = {}) => {
        track.mark(ok || !!info.synonym);
        memory.note(s.id, ok || !!info.synonym, info, { ex });
        if (s.retry) return;
        firstTry.set(s.id, ok);
        if (isUnsure(ok, info)) doubt.add(s.id);
        recordAnswer({ id: s.id, ex, ok, info, source: 'review',
          apply: (st, o) => (o.weak ? S.hold(st, s.id, t) : S.grade(st, s.id, ok, t, o)) });
        logActivity({ cards: 1 });
        if (!ok) steps.push({ id: s.id, retry: true });
      },
      onNext: () => { i++; render(); },
    });
  }

  function finish() {
    const total = ids.length - doubt.size, right = ids.filter((id) => firstTry.get(id)).length;
    const left = S.dueCount(state, t);
    const nt = nextText(state, t);
    const note = left > 0 ? `Ещё к повторению: ${cards(left)}.` : nt ? `Следующие повторения — ${nt}.` : 'Следующие повторения пока не запланированы.';
    const back = memory.back(state, t, ids.filter((id) => !firstTry.get(id)));
    summary({
      host, since: memory.startedAt, own: memory.own(), sub: 'Повторение', total, right, ids: { title: 'review-done' },
      // «Следующие повторения — завтра» повторяло бы раздел «Вернутся завтра»
      notes: [left > 0 || !back.length ? h('p', { class: 'sum-note', id: 'review-next' }, note) : null],
      fixed: memory.fixed(), back, turned: turnedToday(memory.seen(), memory.fixedIds()),
      next: left > 0 ? { label: 'Повторить ещё', onclick: () => startReview(host) } : nextStep(),
      close: '#/practice', links: [{ label: 'К практике', href: '#/practice' }],
    });
  }
  render();
}
