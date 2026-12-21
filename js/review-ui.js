// «Повторение на сегодня»: ежедневная сессия по карточкам из всех источников (слова, потом идиомы).
import { h, plural, mixed } from './dom.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import './words.js'; // регистрирует источник карточек «w:»
import './idioms.js'; // и «i:»
import './depth.js'; // и «d:» (глубина слов)
import './irregular.js'; // и «g:» (неправильные глаголы)
import './phrases.js'; // и «p:» (разговорные фразы)
import './everyday.js'; // и «e:» (повседневный английский)
import { syncNow } from './myphrases.js'; // и «u:» (мои фразы)
import { renderExercise } from './exercise-ui.js';
import { recordAnswer } from './answer-log.js';
import { logActivity } from './activity-store.js';
import { icon } from './icons.js';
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

/** Сессия повторения. Неверные карточки возвращаются в конец сессии один раз (в расписание это не влияет). */
export function startReview(host) {
  syncNow();
  const state = getState(), t = today();
  const ids = S.dueIds(state, t);
  const bar = (withMeter) => h('header', { class: 'bar' },
    h('a', { class: 'back', href: '#/practice', 'aria-label': withMeter ? 'Закрыть' : 'Назад' }, ...(withMeter ? [icon('close')] : [icon('back'), 'Практика'])),
    withMeter ? h('div', { class: 'meter grow', 'aria-hidden': 'true' }, h('i', { id: 'r-meter' })) : null,
    withMeter ? h('span', { id: 'r-count', class: 'count' }) : null);
  if (!ids.length) {
    host.replaceChildren(bar(false), h('div', { class: 'card result' },
      h('h2', {}, 'Всё повторено'),
      h('p', {}, 'Сейчас карточек к повторению нет.'),
      h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/practice' }, 'К практике'))));
    return;
  }
  // чередование: блоки и типы вперемешку, путаемые пары рядом
  const steps = arrange(ids.map(describe).filter(Boolean)).map(({ id }) => ({ id }));
  const firstTry = new Map(); // id → верно с первого раза
  let i = 0;
  const body = h('div', { id: 'r-step' });
  host.replaceChildren(bar(true), h('h2', { class: 'lesson-title' }, 'Повторение'), body);

  function render() {
    if (i >= steps.length) return finish();
    document.getElementById('r-meter').style.width = `${(i / steps.length) * 100}%`;
    document.getElementById('r-count').textContent = `${i + 1} / ${steps.length}`;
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
        if (s.retry) return;
        firstTry.set(s.id, ok);
        recordAnswer({ id: s.id, ex, ok, info, source: 'review',
          apply: (st, o) => (o.weak ? S.hold(st, s.id, t) : S.grade(st, s.id, ok, t, o)) });
        logActivity({ cards: 1 });
        if (!ok) steps.push({ id: s.id, retry: true });
      },
      onNext: () => { i++; render(); },
    });
  }

  function finish() {
    const total = ids.length, right = ids.filter((id) => firstTry.get(id)).length;
    const wrong = ids.filter((id) => !firstTry.get(id));
    const left = S.dueCount(state, t);
    const nt = nextText(state, t);
    const res = h('div', { class: 'card result' },
      h('h2', { id: 'review-done' }, right === total ? 'Без ошибок' : 'Повторение завершено'),
      h('p', { id: 'review-score' }, `Верно с первого раза: ${right} из ${total}`));
    if (wrong.length) {
      res.append(h('p', { class: 'sub' }, 'Вернутся завтра:'),
        h('ul', { class: 'chips' }, ...wrong.map((id) => { const l = S.sourceOf(id).label(id); return h('li', {}, ...mixed(`${l.text} — ${l.sub}`)); })));
    }
    res.append(h('p', { id: 'review-next' }, left > 0 ? `Ещё к повторению: ${cards(left)}.` : nt ? `Следующие повторения — ${nt}.` : 'Следующие повторения пока не запланированы.'));
    res.append(h('div', { class: 'actions' },
      left > 0 ? h('button', { type: 'button', class: 'btn primary', onclick: () => startReview(host) }, 'Повторить ещё') : null,
      h('a', { class: left > 0 ? 'btn' : 'btn primary', href: '#/practice' }, 'К практике')));
    host.replaceChildren(bar(false), res);
    window.scrollTo(0, 0);
  }
  render();
}
