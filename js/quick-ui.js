// Экран «Быстрое занятие» (#/quick): задания вперемешку и итог по блокам.
import { h, plural, mixed } from './dom.js';
import { icon } from './icons.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as P from './progress.js';
import { MODULES, LESSONS, lessonById } from './lessons.js';
import { buildSession, applyAnswer, isBlank } from './quick.js';
import { renderExercise } from './exercise-ui.js';
import { recordAnswer, isWeak } from './answer-log.js';
import { logActivity } from './activity-store.js';
import { quickSize } from './quick-settings.js';
import { timedOn, limitFor, makeTimer, judge } from './timed.js';

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const NEW_LABEL = { word: 'Новое слово', idiom: 'Новая идиома' };
const BLOCKS = [...MODULES.map((m) => ({ id: m.id, title: m.title, href: `#/m/${m.id}` })), { id: 'verbs', title: 'Неправильные глаголы', href: '#/irregular' },
  { id: 'phrases', title: 'Разговорные фразы', href: '#/phrases' }, { id: 'my', title: 'Мои фразы', href: '#/my' },
  { id: 'depth', title: 'Глубина слов', href: '#/m/words' }];

const bar = (withMeter) => h('header', { class: 'bar' },
  h('a', { class: 'back', href: '#/practice', 'aria-label': withMeter ? 'Закрыть' : 'Назад' }, ...(withMeter ? [icon('close')] : [icon('back'), 'Практика'])),
  withMeter ? h('div', { class: 'meter grow', 'aria-hidden': 'true' }, h('i', { id: 'q-meter' })) : null,
  withMeter ? h('span', { id: 'q-count', class: 'count' }) : null);

export function startQuick(host, seed = Date.now(), now = () => Date.now()) {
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
  const timed = timedOn();
  let late = 0, tick = null;
  let i = 0;
  const body = h('div', { id: 'q-step' });
  host.replaceChildren(bar(true), h('h2', { class: 'lesson-title' }, 'Быстрое занятие'), body);

  function render() {
    clearInterval(tick);
    if (i >= items.length) return finish();
    document.getElementById('q-meter').style.width = `${(i / items.length) * 100}%`;
    document.getElementById('q-count').textContent = `${i + 1} / ${items.length}`;
    window.scrollTo(0, 0);
    const it = items[i];
    body.dataset.id = it.id;
    const card = state.cards[it.id];
    const ex = S.sourceOf(it.id).exercise(it.id, { box: card?.box ?? 1, lv: card?.lv, avoid: card?.ex, rng: Math.random });
    const inner = h('div');
    const limit = timed ? limitFor(ex) : null;
    const timer = limit ? makeTimer(limit, now) : null;
    const strip = timer ? timerStrip(timer) : null;
    body.replaceChildren(...(strip ? [strip.el] : []), inner);
    if (it.fresh) body.prepend(h('p', { class: 'phase' }, NEW_LABEL[it.type]));
    if (timer) { // время кончается на «Проверить» и на выборе варианта, а не на «Дальше»
      inner.addEventListener('submit', (e) => {
        const fields = [...e.target.querySelectorAll('input[type=text], textarea')];
        if (!fields.length || fields.some((f) => f.value.trim())) timer.stop();
      }, true);
      inner.addEventListener('click', (e) => { if (e.target.closest('.opt, #btn-show')) timer.stop(); }, true);
      tick = setInterval(() => (strip.el.isConnected ? strip.update() : clearInterval(tick)), 100);
    }
    renderExercise(inner, ex, {
      last: i === items.length - 1,
      onAnswer: (ok, info = {}) => {
        const weak = isWeak(info); // синоним, подсказка, «не та конструкция», опечатка, спорный ответ: не ошибка даже «на время», коробка не меняется
        const ms = timer?.stop();
        const j = weak ? { ok: true, promote: false, pace: null } : timer ? judge(ok, ms, limit) : { ok, promote: ok, pace: null };
        recordAnswer({ id: it.id, ex, lessonId: it.lessonId, ok: j.ok, late: ok && !j.ok, info, source: 'quick', apply: (st, o) => {
          if (!it.fresh && st.cards[it.id] && j.ok && !j.promote) S.hold(st, it.id, t); // и медленный верный ответ
          else applyAnswer(st, it, j.ok, t, j.promote, o);
        } });
        logActivity({ cards: 1 });
        if (weak) return;
        if (!j.ok) wrong.push(it);
        if (j.pace === 'late') late++;
        strip?.verdict(j);
      },
      onNext: () => { i++; render(); },
    });
  }

  /** Полоска времени: оставшаяся доля лимита; цвет меняется, когда остаётся меньше трети. */
  function timerStrip(timer) {
    const bar = h('i', { id: 'q-timer-bar' });
    const note = h('p', { class: 'sub timer-note', id: 'q-timer-note', role: 'status' });
    const el = h('div', { class: 'timer', id: 'q-timer' }, h('div', { class: 'timer-track', 'aria-hidden': 'true' }, bar), note);
    const update = () => {
      const share = timer.left() / timer.limit;
      bar.style.width = `${share * 100}%`;
      el.classList.toggle('low', share < 1 / 3);
      el.classList.toggle('over', share === 0);
      if (!timer.stopped()) note.textContent = share === 0 ? 'Время вышло. Ответ можно дописать, но он будет засчитан как ошибка.' : `Осталось ${Math.ceil(timer.left() / 1000)} с`;
    };
    update();
    return { el, update, verdict: (j) => {
      update();
      note.textContent = j.pace === 'late' ? 'Время вышло: засчитано как ошибка.' : j.pace === 'slow' ? 'Медленно: ответ засчитан, карточка вернётся раньше.' : '';
    } };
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
      cards.length ? h('p', { class: 'sub' }, ...mixed(cards.map((it) => it.text).join(', '))) : null);
  }

  function finish() {
    const right = items.length - wrong.length;
    host.replaceChildren(bar(false), h('div', { class: 'card result' },
      h('h2', { id: 'quick-done' }, wrong.length ? 'Занятие завершено' : 'Без ошибок'),
      h('p', { id: 'quick-score' }, `Верно ${right} из ${items.length}`),
      late ? h('p', { class: 'sub', id: 'quick-late' }, `Не уложились во время: ${late}`) : null,
      wrong.length ? h('p', { class: 'sub' }, 'Где были ошибки. Эти задания вернутся в повторении завтра.') : null,
      wrong.length ? h('ul', { class: 'q-blocks' }, ...BLOCKS.map(blockEl)) : null,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'quick-again', onclick: () => startQuick(host, Date.now(), now) }, 'Ещё занятие'),
        h('a', { class: 'btn', href: '#/practice' }, 'К практике'))));
    window.scrollTo(0, 0);
  }
  render();
}
