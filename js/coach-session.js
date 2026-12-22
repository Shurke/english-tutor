// Занятие дня: что собрано, где ученик остановился, чем кончилось. Без DOM (проверяет test/coach-session.js).
// Ход хранится в english-tutor-session: телефон выгружает приложение, и в тот же день занятие продолжается с того же задания.
//   { day, n (номер занятия за день), key (из чего собрано), items, i (следующее задание), results, why, parts, minutes, done }
import * as S from './srs.js';
import { compose, requeue } from './coach.js'; // здесь же подключаются все источники карточек
import { previewOf, seededRng } from './next-task.js';
import { getState, today } from './srs-store.js';
import { getLearner, saveLearner } from './learner-store.js';
import { ensureSeeded } from './answer-log.js';
import { getActivity } from './activity-store.js';
import { cardsOn } from './activity.js';
import { addSession } from './learner.js';
import { kindById } from './mistakes.js';
import { selectedSpheres } from './topics.js';
import { plural } from './dom.js';

export const KEY = 'english-tutor-session';
export const MIN_SIZE = 10, MAX_SIZE = 30, DEFAULT_SEC = 20;

/** Цель дня минус сделанное сегодня, в пределах 10..30; повторное занятие в тот же день — 10. */
export const sizeFor = ({ goal, done, n }) => (n > 1 ? MIN_SIZE : Math.min(MAX_SIZE, Math.max(MIN_SIZE, goal - done)));

const count = (v) => Number.isInteger(v) && v >= 0;
/** Сохранённое занятие сегодняшнего дня или null: вчерашнее и испорченное отбрасываются. */
export function load(raw, day) {
  let d = null;
  try { d = JSON.parse(raw); } catch { return null; }
  if (!d || d.day !== day || !count(d.n) || !count(d.i) || !Array.isArray(d.items) || !Array.isArray(d.results) || d.i > d.items.length) return null;
  if (!d.items.every((x) => x && typeof x.id === 'string' && x.id.includes(':') && typeof x.role === 'string')) return null;
  if (!d.results.every((x) => x && typeof x.id === 'string')) return null;
  return { ...d, why: Array.isArray(d.why) ? d.why : [], parts: Array.isArray(d.parts) ? d.parts : [], done: !!d.done };
}

export function read(day = today()) {
  try { return load(localStorage.getItem(KEY), day); } catch { return null; }
}
export function write(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* без сохранения */ }
}

/** Части занятия по порядку важности: что и сколько. */
export function partsOf(parts) {
  return [
    { kind: 'review', count: parts.review, title: 'Повторение' },
    ...parts.kinds.map((k) => ({ kind: k.kind, count: k.n, title: kindById(k.kind).title })),
    { kind: 'new', count: parts.new, title: 'Новое' },
    { kind: 'probe', count: parts.probe, title: 'Проверка' },
  ].filter((p) => p.count);
}

export function create({ day, n, size, key, state, learner, progress, spheres }) {
  const c = compose({ state, learner, progress, today: day, size, seed: day + n, ...(spheres ? { spheres } : {}) });
  return { day, n, key, items: c.items, i: 0, results: [], why: c.why, parts: partsOf(c.parts), minutes: c.minutes, done: false };
}

/** Из чего собрано: пока занятие не начато, после других дел оно собирается заново. */
const stateKey = (state, progress, size) => [
  Object.keys(state.cards).length, Object.values(state.cards).reduce((a, c) => a + c.seen, 0),
  Object.values(state.cards).reduce((a, c) => a + c.due, 0),
  Object.keys(progress.lessons).length, size, selectedSpheres().join('+'),
].join(':');

/**
 * Занятие на сегодня: начатое продолжается, неначатое собрано из того, что есть сейчас. Законченное возвращается как есть,
 * more — собрать следующее.
 */
export function ensure(progress, { more = false } = {}) {
  const day = today(), state = getState(), saved = read(day);
  if (saved && !saved.done && saved.i > 0) return saved;
  if (saved?.done && !more) return saved;
  const learner = ensureSeeded();
  const n = saved ? saved.n + (saved.done ? 1 : 0) : learner.sess.filter((x) => x.day === day).length + 1;
  const activity = getActivity();
  const size = sizeFor({ goal: activity.goal, done: cardsOn(activity, day), n });
  const key = stateKey(state, progress, size);
  if (saved && !saved.done && saved.key === key) return saved;
  const s = create({ day, n, size, key, state, learner, progress });
  if (s.items.length) write(s);
  return s;
}

/** Сколько заданий соберётся в следующее занятие сегодня; 0 — собрать нечего. */
export function nextCount(progress) {
  const day = today(), saved = read(day), learner = ensureSeeded();
  const n = saved?.done ? saved.n + 1 : learner.sess.filter((x) => x.day === day).length + 1;
  return create({ day, n, size: MIN_SIZE, key: '', state: getState(), learner, progress }).items.length;
}
export const moreLabel = (count) => `Ещё ${count} ${plural(count, 'задание', 'задания', 'заданий')}`;

/** Закончено ли сегодня хотя бы одно занятие. */
export const doneToday = (day = today()) => getLearner().sess.some((x) => x.day === day);

/** Следующее задание; карточки, которых больше нет в данных, пропускаются. null — заданий не осталось. */
export function current(s, exists = (id) => S.isLive(id)) {
  while (s.i < s.items.length && !exists(s.items[s.i].id)) s.i++;
  return s.items[s.i] ?? null;
}

/**
 * Ответ на текущее задание. Ошибка возвращается один раз позже в этом же занятии;
 * новую карточку, которую всё равно спросят ещё раз, второй раз не добавляем. unsure — проверка не уверена: тоже
 * возвращается, но в счёт не идёт.
 */
export function answer(s, { ok, weak = false, unsure = false }) {
  const it = s.items[s.i];
  if (!it) return;
  s.results.push({ id: it.id, ok: ok ? 1 : 0, ...(it.retry ? { retry: 1 } : {}), ...(unsure ? { unsure: 1 } : {}) });
  const repeats = it.role === 'new' && s.items.slice(s.i + 1).some((x) => x.id === it.id);
  if (!ok && !weak && !repeats) requeue(s.items, s.i);
  s.i++;
}

/** Ответы с первого раза: сколько заданий, сколько верно и что не получилось. */
export function score(s) {
  const first = s.results.filter((r) => !r.retry && !r.unsure);
  return { n: first.length, ok: first.filter((r) => r.ok).length, wrong: [...new Set(first.filter((r) => !r.ok).map((r) => r.id))] };
}

/** Последнее задание отвечено — записать занятие в модель ученика. Один раз. */
export function finalize(s) {
  if (s.done || s.i < s.items.length) return false;
  s.done = true;
  const { n, ok } = score(s);
  if (s.results.length) {
    const learner = getLearner();
    addSession(learner, { day: s.day, n, ok, kinds: s.parts.map((p) => p.kind).filter((k) => kindById(k)) });
    saveLearner(learner);
  }
  write(s);
  return true;
}

// ---------- задание и его предложение для главного экрана ----------
/** Упражнение задания i. Одно и то же, откуда ни смотри: «Сегодня» показывает то, что откроется. */
export function exerciseFor(s, i, card) {
  const it = s.items[i];
  const lv = it.role === 'new' ? 1 : it.role === 'again' ? 2 : card?.lv;
  return S.sourceOf(it.id).exercise(it.id, { box: card?.box ?? 1, lv, avoid: card?.ex, rng: seededRng(`${s.day}:${s.n}:${i}:${it.id}`) });
}

/** Инструкция и предложение ближайшего задания; null — предложения в нём нет (следующие не подставляем). */
export function previewFor(s, cards) {
  const i = s.items.findIndex((it, k) => k >= s.i && S.isLive(it.id));
  if (i < 0) return null;
  try { return previewOf(exerciseFor(s, i, cards[s.items[i].id])); } catch { return null; }
}
