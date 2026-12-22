// Разбор контрольной (#/checkpoint/review[/день]) и проработка ошибок (#/checkpoint/work/день).
// Если ответы не сохранились, задания проходятся ещё раз; проценты и срок контрольной это не меняет.
import { h, plural } from './dom.js';
import { today } from './srs-store.js';
import * as S from './srs.js';
import { bar } from './deck-ui.js';
import { sessionBar } from './session-bar.js';
import { summary } from './summary-ui.js';
import { mark } from './pen.js';
import { renderTyped } from './typed-ui.js';
import { renderExercise } from './exercise-ui.js';
import { renderStepExercise } from './step-ui.js';
import './lesson-cards.js'; // источники карточек «x:», «b:», «e:»
import './practice.js';
import * as E from './everyday.js';
import { poolOf, kindById } from './mistakes.js';
import { recordAnswer, ensureSeeded, isWeak } from './answer-log.js';
import { saveLearner } from './learner-store.js';
import * as L from './learner.js';
import { logActivity } from './activity-store.js';
import * as CS from './coach-session.js';
import { reviewItem, markModel } from './checkpoint-ui.js';
import BANK from './data/checkpoint.js';
import * as C from './checkpoint.js';
import * as W from './checkpoint-work.js';
import { formatDay } from './placement.js';

const BACK = '#/progress';
const tasks = (n) => `${n} ${plural(n, 'задание', 'задания', 'заданий')}`;
const skillTitle = (id) => C.SKILLS.find((s) => s.id === id).title;
const itemsOf = (variant) => C.itemsOf(BANK[variant]);
const pool = (kind) => poolOf(kind, E.SCENARIOS).filter((id) => S.isLive(id));
const todayIds = () => new Set(CS.read(today())?.items.map((x) => x.id) ?? []);
const queueOf = (entry) => W.buildQueue(entry, itemsOf(entry.variant), { pool, avoid: todayIds() });

export function renderCheckpointReview(host) {
  const [, , mode, dayRaw] = location.hash.split('/');
  const hist = C.readHistory();
  const rec = dayRaw ? hist.findLast((r) => r.day === Number(dayRaw)) : hist.at(-1);
  if (!rec) { location.replace('#/checkpoint'); return; }
  const entry = C.readKept().find((e) => C.sameCheckpoint(e, rec));
  if (!entry || !entry.done) return replayIntro(host, rec, entry);
  markModel(entry);
  if (mode === 'work') return work(host, entry);
  list(host, rec, entry);
}

// ---------- ответы есть: список ошибок ----------
function list(host, rec, entry) {
  const items = itemsOf(entry.variant);
  const rows = items.map((it, i) => ({ it, i })).filter(({ i }) => entry.a[i] !== null)
    .map((x) => ({ ...x, status: W.statusOf(x.it, entry.a[x.i], entry.mine.includes(x.i)) })).filter((x) => x.status !== 'ok');
  const left = queueOf(entry).length;
  host.replaceChildren(bar(BACK, 'Прогресс'), h('h2', {}, 'Разбор контрольной'),
    h('p', { class: 'sub' }, `${formatDay(rec.day)}, вариант ${entry.variant}.`),
    left ? h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: `#/checkpoint/work/${rec.day}`, id: 'cp-work' }, entry.work ? 'Продолжить проработку' : 'Проработать ошибки'))
      : h('p', { class: 'pl-text', id: 'cp-clean' }, rows.length ? 'Всё, что можно проработать, проработано.' : 'Ошибок нет.'),
    ...C.SKILLS.map((s) => {
      const of = rows.filter((x) => x.it.skill === s.id);
      if (!of.length) return null;
      const first = items.findIndex((x) => x.skill === s.id);
      return h('section', { class: 'cp-review' }, h('h4', {}, entry.replay ? s.title : `${s.title}: ${rec[s.id]}%`), // процент контрольной не про ответы повторного прохода
        h('ol', { class: 'cp-list' }, ...of.map((x) => reviewItem(x.it, entry.a[x.i], x.status, x.i - first + 1))));
    }).filter(Boolean));
  requestAnimationFrame(() => { for (const el of host.querySelectorAll('[data-pen]')) mark(el, el.dataset.pen, { animate: false }); });
}

// ---------- ответов нет: проходим задания ещё раз ----------
function replayIntro(host, rec, entry) {
  const items = itemsOf(rec.variant), order = W.replayOrder(rec, items);
  const answered = entry ? order.filter((i) => entry.a[i] !== null).length : 0;
  const head = [bar(BACK, 'Прогресс'), h('h2', {}, 'Разбор контрольной')];
  if (!order.length) return host.replaceChildren(...head, h('p', { class: 'pl-text', id: 'cp-none' }, 'Все задания с вводом в этой контрольной выполнены на цель или выше: разбирать нечего.'));
  host.replaceChildren(...head,
    h('p', { class: 'pl-text', id: 'cp-lost' }, `Ваши ответы за ${formatDay(rec.day)} не сохранились, поэтому пройдём задания ещё раз.`),
    h('p', { class: 'sub', id: 'cp-left' }, answered ? `Осталось ${order.length - answered} из ${order.length}.` : `${tasks(order.length)}. Начнём с самого слабого навыка.`),
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn primary', id: 'cp-replay', onclick: () => {
      replay(host, rec, entry ?? C.newEntry(rec.day, rec.variant, Array(items.length).fill(null), { done: false, replay: true, marked: true }), order);
    } }, answered ? 'Продолжить' : 'Начать')));
}

/** Один экран задания за другим: полоса, подпись и само задание. */
function steps(host, close, total, at) {
  const track = sessionBar(close, 'cp-step-count');
  const label = h('p', { class: 'phase', id: 'cp-phase' }), body = h('div', { id: 'cp-body' });
  host.replaceChildren(track.header, h('h2', { class: 'sr-only' }, 'Разбор контрольной'), label, body);
  return (title) => {
    track.set(at(), total);
    label.textContent = `${title} · ${at() + 1} из ${total}`;
    const inner = h('div');
    body.replaceChildren(inner);
    window.scrollTo(0, 0);
    return inner;
  };
}

function replay(host, rec, entry, order) {
  const items = itemsOf(rec.variant);
  const at = () => order.filter((i) => entry.a[i] !== null).length;
  const screen = steps(host, BACK, order.length, at);
  function render() {
    const i = order.find((k) => entry.a[k] === null);
    if (i === undefined) return replayDone(host, rec, entry, order);
    const it = items[i];
    renderTyped(screen(skillTitle(it.skill)), { ...it.step, cardId: `cp:${rec.variant}:${i}` }, {
      last: at() === order.length - 1, giveUp: true,
      onAnswer: (ok, info = {}) => {
        entry.a[i] = info.given ?? '';
        if ((ok || isWeak(info)) && W.statusOf(it, entry.a[i]) !== 'ok') entry.mine.push(i); // засчитано учеником
        entry.done = order.every((k) => entry.a[k] !== null);
        const saved = C.saveEntry(entry);
        // настоящая ошибка — сразу в модель ученика, по виду задания
        if (saved && !ok && !isWeak(info) && !info.unsure && !info.noKind && entry.a[i]) {
          const learner = ensureSeeded();
          L.record(learner, { kinds: [W.kindOf(rec.variant, i)], ok: false, day: today() });
          saveLearner(learner);
        }
        logActivity({ cards: 1 });
      },
      onNext: render,
    });
  }
  render();
}

function replayDone(host, rec, entry, order) {
  const items = itemsOf(rec.variant);
  const right = order.filter((i) => W.statusOf(items[i], entry.a[i], entry.mine.includes(i)) === 'ok').length;
  const left = queueOf(entry).length;
  summary({
    host, total: order.length, right, ids: { title: 'cp-replayed' }, sub: `Разбор контрольной за ${formatDay(rec.day)}`,
    notes: [h('p', { class: 'sum-note', id: 'cp-same' }, 'Это не новая контрольная: проценты и срок следующей не меняются.')],
    next: left ? { label: 'Проработать ошибки', href: `#/checkpoint/work/${rec.day}`, id: 'cp-work' } : { label: 'К прогрессу', href: BACK },
    links: left ? [{ label: 'Посмотреть ошибки', href: `#/checkpoint/review/${rec.day}`, id: 'cp-list' }] : [], close: BACK,
  });
}

// ---------- проработка ошибок ----------
function work(host, entry) {
  const review = `#/checkpoint/review/${entry.day}`;
  if (!entry.work) entry.work = { q: queueOf(entry), pos: 0, right: 0, total: 0 };
  const w = entry.work;
  if (!w.q.length) { location.replace(review); return; }
  C.saveEntry(entry);
  const items = itemsOf(entry.variant);
  const screen = steps(host, review, w.q.length, () => w.pos);

  const done = (ok, info) => {
    if (!info.unsure || isWeak(info)) { w.total++; if (ok || isWeak(info)) w.right++; }
    w.pos++;
    C.saveEntry(entry);
    logActivity({ cards: 1 });
  };
  function render() {
    const x = w.q[w.pos];
    if (!x) return finish();
    const last = w.pos === w.q.length - 1;
    if (x.i !== undefined) {
      const it = items[x.i];
      return renderTyped(screen('Задание из контрольной'), { ...it.step, cardId: `cp:${entry.variant}:${x.i}` }, {
        last, onNext: render, giveUp: true,
        onAnswer: (ok, info = {}) => {
          entry.tries[x.i] = (entry.tries[x.i] ?? 0) + 1;
          if ((ok || isWeak(info)) && !entry.fixed.includes(x.i)) entry.fixed.push(x.i);
          done(ok, info); // задание контрольной карточку не заводит
        },
      });
    }
    const ex = S.isLive(x.id) ? S.sourceOf(x.id).exercise(x.id, {}) : null;
    if (!ex) { w.pos++; return render(); }
    // упражнение урока рисуем сразу шагом: так есть «Не знаю» у заданий с вводом
    const [draw, what] = ex.type === 'step' ? [renderStepExercise, { ...ex.step, cardId: ex.id }] : [renderExercise, ex];
    draw(screen(`То же правило: ${kindById(x.kind).title.toLowerCase()}`), what, {
      last, onNext: render, giveUp: true,
      onAnswer: (ok, info = {}) => {
        const t = today();
        recordAnswer({
          id: x.id, ex, lessonId: x.id.startsWith('x:') ? x.id.split(':')[1] : null, ok, info, source: 'checkpoint',
          apply: (state, o) => {
            if (o.weak) { if (state.cards[x.id]) S.hold(state, x.id, t); }
            else if (state.cards[x.id] || !o.ok) S.grade(state, x.id, o.ok, t, o);
          },
        });
        entry.used[x.kind] = [...(entry.used[x.kind] ?? []), x.id];
        done(ok, info);
      },
    });
  }
  function finish() {
    const { right, total } = w;
    entry.work = null;
    C.saveEntry(entry);
    const more = queueOf(entry).length;
    summary({
      host, total, right, ids: { title: 'cp-worked' }, sub: 'Проработка ошибок контрольной',
      next: more ? { label: `Ещё ${tasks(more)}`, id: 'cp-more', onclick: () => work(host, entry) } : { label: 'К разбору', href: review, id: 'cp-back' },
      links: more ? [{ label: 'К разбору', href: review, id: 'cp-back' }] : [], close: review,
    });
  }
  render();
}
