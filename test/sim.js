// Симуляция занятий: тренер (js/coach.js) против прежнего порядка (Лейтнер + повторение + новая колода + быстрое занятие)
// при одинаковом числе заданий. `node test/sim.js` — все ученики параллельно и подробная таблица.
// Истинная память ученика здесь НЕ FSRS: забывание exp(−(t/S)^0.7), рост S зависит от паузы и личного множителя,
// трудность слова логнормальная, написать труднее, чем узнать; у видов ошибок своя скрытая вероятность ошибки.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import * as S from '../js/srs.js';
import * as Old from './srs-old.js';
import * as L from '../js/learner.js';
import { calibrate } from '../js/memory.js';
import { compose, requeue } from '../js/coach.js';
import { buildSession, rngFrom } from '../js/quick.js';
import { kindsOf, cardKind, KINDS } from '../js/mistakes.js';
import { getStep } from '../js/lesson-cards.js';
import { getPractice } from '../js/practice.js';
import { isStepId } from '../js/card-id.js';
import * as E from '../js/everyday.js';
import * as W from '../js/words.js';
import * as I from '../js/idioms.js';
import * as DP from '../js/depth.js';

const BUDGET = 25, DAY0 = 20000;
const DONE = ['basics', 'adverbs', 'questions', 'request', 'gr-perfect', 'gr-present'];
const PREFIXES = ['w', 'i', 'p', 'd', 'g', 'e', 'x'];
for (const p of PREFIXES) Old.registerSource(p, S.sourceOf(`${p}:x`));

export const STUDENTS = {
  steady: { title: 'ровный' },
  articles: { title: 'слабые артикли', weak: ['articles'] },
  order: { title: 'слабый порядок слов', weak: ['statement', 'adverbs', 'questions'] },
  rare: { title: '3 раза в неделю', weak: ['prepositions'], plays: (d) => [0, 2, 4].includes(d % 7) },
  pause: { title: 'перерыв 3 недели', weak: ['articles'], plays: (d) => d < 35 || d >= 56 },
  fast: { title: 'быстро запоминает', weak: ['perfect-past'], m: 1.6 },
  slow: { title: 'запоминает медленно', weak: ['gerund'], m: 0.6 },
  veteran: { title: '400 карточек', weak: ['prepositions', 'quantity'], preload: true },
  novice: { title: 'новичок', weak: ['statement', 'articles'], blank: true },
};

// ---------- ученик ----------
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const gauss = (rng) => Math.sqrt(-2 * Math.log(rng() || 1e-9)) * Math.cos(2 * Math.PI * rng());
const forget = (t, s) => (t <= 0 ? 0.98 : Math.exp(-((t / s) ** 0.7)));
const stepOf = (id) => {
  if (id.startsWith('x:')) { const x = getStep(id); return { step: x.step, lessonId: x.lesson.id }; }
  if (id.startsWith('b:')) return { step: getPractice(id).step, lessonId: null };
  return { step: E.getItem(id).step, lessonId: id.split(':')[1] };
};
const isChoice = (step) => ['choose', 'fix', 'reply'].includes(step.goal);

/** s0 — стабильность после знакомства (дней до R = 1/e), gain — рост при успешном вспоминании. */
export const MEMORY = {
  usual: { s0: 25, gain: 3.5, title: 'обычная память' }, // узнаёт написанное через неделю с вероятностью около 0,7
  harsh: { s0: 6, gain: 1.3, title: 'суровая память' }, // через неделю — около 0,3: намного хуже, чем в данных, по которым подобран FSRS
};

function student(spec, seed, memory = MEMORY.usual) {
  const rng = rngFrom(seed * 7919 + 13), m = spec.m ?? 1, weak = new Set(spec.weak ?? []);
  const base = Object.fromEntries(KINDS.map((k) => [k.id, weak.has(k.id) ? 0.55 : 0.1]));
  const kinds = {}, cards = new Map(), sentences = new Map();
  const diff = (id) => Math.exp(0.35 * gauss(rngFrom(hash(id) + seed)));
  const s0 = (id) => (memory.s0 * m) / diff(id);
  const errRate = (k, day) => {
    const x = kinds[k] ?? (kinds[k] = { e: base[k], last: day });
    x.e += (base[k] - x.e) * (1 - Math.exp(-Math.max(0, day - x.last) / 90)); // медленно возвращается
    x.last = day;
    return x.e;
  };
  return {
    rng, weak, cards, sentences, errRate, m,
    meet(id, day) { if (!cards.has(id)) cards.set(id, { S: s0(id), rho: 0.35, last: day }); return cards.get(id); },
    put(id, card) { cards.set(id, card); },
    /** Ответ по карточке памяти. */
    recall(id, day, typed) {
      const c = this.meet(id, day), t = day - c.last;
      const p = forget(t, typed ? c.S * c.rho : c.S);
      const ok = rng() < (typed ? p : p + (1 - p) * 0.25) && rng() > 0.03;
      if (t <= 0) c.S *= 1.05;
      else c.S = ok ? c.S * (1 + ((memory.gain * m) / diff(id)) * (0.25 + 2 * (1 - p))) : Math.max(0.7 * s0(id), 0.45 * c.S);
      c.rho += (0.95 - c.rho) * (typed ? 0.25 : 0.05);
      c.last = day;
      return ok;
    },
    /** Ответ на предложение: скрытая вероятность ошибки по виду; новое предложение учит больше заученного. */
    solve(id, day, kindList, choice) {
      const seen = sentences.get(id);
      let p = 1 - kindList.reduce((n, k) => n + errRate(k, day), 0) / kindList.length;
      if (choice) p += (1 - p) * 0.33;
      const memorised = seen && day - seen.last < 14;
      if (memorised) p += (1 - p) * 0.6;
      const ok = rng() < p && rng() > 0.03;
      for (const k of kindList) kinds[k].e = Math.max(0.03, kinds[k].e * (1 - (seen ? 0.015 : 0.07) * Math.min(1.3, m)));
      sentences.set(id, { n: (seen?.n ?? 0) + 1, last: day });
      return ok;
    },
  };
}

/** Накопленный прогресс (в старом формате) и согласованная с ним настоящая память. */
function preload(st, seed, memory) {
  const rng = rngFrom(seed + 99), cards = {};
  const ids = [
    ...W.allDecks().flatMap((d) => d.ids).slice(0, 250), ...I.decks().flatMap((d) => d.ids).slice(0, 80),
    ...DP.idsOf(DP.KINDS[0]).slice(0, 40), ...DONE.flatMap((l) => [0, 1, 2, 3, 4, 5].map((k) => `x:${l}:${k}`)).filter((id) => getStep(id)).slice(0, 30),
  ];
  for (const id of ids) {
    const box = 1 + Math.floor(rng() * 6), iv = Old.INTERVALS[box], last = DAY0 - Math.floor(rng() * iv);
    cards[id] = { box, due: last + iv, seen: box + 1, lapses: rng() < 0.25 ? 1 : 0, last };
    if (!isStepId(id)) st.put(id, { S: (2.5 + rng()) * iv * st.m * (memory.s0 / 6), rho: 0.55, last });
  }
  return { cards, newDay: 0, newCount: 0 };
}

// ---------- метрики ----------
const writable = (st, day) => [...st.cards.values()].reduce((n, c) => n + forget(day - c.last, c.S * c.rho), 0);
const weakError = (st, day) => (st.weak.size ? [...st.weak].reduce((n, k) => n + st.errRate(k, day), 0) / st.weak.size : null);

// ---------- прежний порядок ----------
function oldDay(st, state, day, budget, log, isBlankStudent) {
  let used = 0;
  const answer = (ok) => { used++; log.total++; if (ok) log.ok++; };
  const exercise = (id, typed) => {
    if (!isStepId(id)) return st.recall(id, day, typed);
    const x = stepOf(id);
    return st.solve(id, day, kindsOf(x.step, x.lessonId), isChoice(x.step));
  };
  // повторение на сегодня
  const retry = [];
  for (const id of Old.dueIds(state, day, Math.min(Old.SESSION_MAX, budget))) {
    const box = state.cards[id].box;
    const ok = exercise(id, box >= 4 || (box === 3 && st.rng() < 0.5));
    Old.grade(state, id, ok, day);
    answer(ok);
    if (!ok) retry.push(id);
  }
  for (const id of retry) if (used < budget) answer(exercise(id, false));
  // через раз: новая колода или быстрое занятие на оставшиеся задания
  if ((day - DAY0) % 2 === 0) {
    const n = Math.min(20, Math.floor((budget - used) / 3), Old.newLeft(state, day));
    const ids = W.allDecks().flatMap((d) => d.ids).filter((id) => !state.cards[id]).slice(0, Math.max(0, n));
    for (const id of ids) st.meet(id, day);
    for (const typed of [false, false, true]) for (const id of ids) if (used < budget) answer(st.recall(id, day, typed));
    for (const id of ids) Old.introduce(state, id, day);
  }
  const done = isBlankStudent ? new Set() : new Set(DONE);
  if (budget - used >= 4) {
    for (const it of buildSession({ state, today: day, done, count: budget - used, seed: day })) {
      if (used >= budget) break;
      const c = state.cards[it.id];
      if (it.fresh) { st.meet(it.id, day); Old.introduce(state, it.id, day); answer(st.recall(it.id, day, false)); continue; }
      const ok = exercise(it.id, (c?.box ?? 1) >= 4);
      if (!ok || (c && c.due <= day)) Old.grade(state, it.id, ok, day);
      answer(ok);
    }
  }
  return used;
}

// ---------- тренер ----------
function coachDay(st, ctx, day, budget) {
  const { state, learner, log } = ctx;
  let used = 0;
  for (let round = 0; round < 3 && budget - used >= (round ? 5 : 1); round++) {
    const plan = compose({ state, learner, progress: ctx.progress, today: day, size: budget - used, seed: day + round, spheres: [] });
    if (!plan.items.length) break;
    const items = plan.items.slice();
    for (let i = 0; i < items.length && used < budget; i++) {
      const it = items[i];
      used++;
      log.total++;
      let ok, level, kinds, t = 0, s = 0;
      const card = state.cards[it.id];
      if (isStepId(it.id)) {
        const x = stepOf(it.id);
        level = isChoice(x.step) ? 1 : 2;
        kinds = kindsOf(x.step, x.lessonId);
        ok = st.solve(it.id, day, kinds, level === 1);
        if (!it.retry) {
          if (card) { t = day - card.last; s = card.s; }
          if (card || !ok) S.grade(state, it.id, ok, day, { lvAsked: level });
        }
      } else {
        if (it.role === 'new') { st.meet(it.id, day); S.introduce(state, it.id, day); }
        const c = state.cards[it.id];
        level = it.role === 'new' ? 1 : it.lv ?? (c ? S.levelOf(c) : 1);
        kinds = [cardKind(it.id, level)];
        ok = st.recall(it.id, day, level >= 2);
        if (!it.retry && it.role !== 'new') {
          if (card) { t = day - card.last; s = card.s; }
          S.grade(state, it.id, ok, day, { typed: level >= 2, lvAsked: level });
        }
      }
      if (ok) log.ok++;
      if (it.retry) continue;
      if (it.role === 'weak') { log.weak = (log.weak ?? 0) + 1; if (st.weak.has(it.kind)) log.aimed = (log.aimed ?? 0) + 1; }
      L.record(learner, { kinds, ok, day });
      L.serve(learner, it.id, day);
      if (it.role !== 'new') ctx.rows.push([day, it.id, ok ? 1 : 0, t, s, level]);
      if (!ok) requeue(items, i);
    }
  }
  return used;
}

// ---------- прогон ----------
export function simulate(name, policy, { days = 84, seed = 1, memory = 'usual' } = {}) {
  const spec = STUDENTS[name], st = student(spec, seed, MEMORY[memory]);
  const log = { total: 0, ok: 0 };
  const saved = spec.preload ? JSON.stringify(preload(st, seed, MEMORY[memory])) : null;
  S.setCalibration(null);
  const coach = policy === 'coach';
  const state = coach ? S.load(saved) : Old.load(saved);
  const ctx = { state, learner: L.fresh(), log, rows: [], progress: { lessons: Object.fromEntries((spec.blank ? [] : DONE).map((l) => [l, {}])) } };
  if (coach && saved) L.seed(ctx.learner, { state, today: DAY0, stepOf: (id) => ((id.startsWith('x:') && getStep(id)) || getPractice(id) ? stepOf(id) : null), dayOf: S.dayOf });
  const found = new Map();
  let backlog = 0, piled = 0, played = 0, fit = null;
  for (let i = 0; i < days; i++) {
    if (spec.plays && !spec.plays(i)) continue;
    const day = DAY0 + i;
    if (coach && i % 7 === 6) S.setCalibration(fit = calibrate(ctx.rows.slice(-3000)));
    const dueNow = Object.values(state.cards).filter((c) => c.due <= day).length;
    backlog = Math.max(backlog, dueNow);
    if (i >= 28) { piled += dueNow; played++; }
    if (coach) coachDay(st, ctx, day, BUDGET);
    else oldDay(st, state, day, BUDGET, log, spec.blank);
    if (coach) for (const [id, k] of Object.entries(ctx.learner.kinds)) if (k.open && !found.has(id)) found.set(id, i + 1);
  }
  const end = DAY0 + days;
  const hit = [...st.weak].filter((k) => found.has(k));
  return {
    words: writable(st, end), later: writable(st, end + 30), weakError: weakError(st, end),
    success: log.ok / log.total, tasks: log.total, backlog, pile: piled / played, k: fit?.all ?? null, k2: fit?.[2] ?? null,
    repeats: Math.max(0, ...[...st.sentences.values()].map((x) => x.n)),
    recall: coach && st.weak.size ? hit.length / st.weak.size : null,
    precision: coach && st.weak.size && log.weak ? (log.aimed ?? 0) / log.weak : null, // доля заданий «на слабое место», попавших в настоящее
    foundDay: coach && hit.length ? hit.reduce((n, k) => n + found.get(k), 0) / hit.length : null,
  };
}

const mean = (list) => {
  const out = {};
  for (const k of Object.keys(list[0])) {
    const v = list.map((x) => x[k]).filter((x) => x !== null);
    out[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }
  return out;
};
export const pair = (name, opts, seeds) => ({
  name,
  old: mean(seeds.map((seed) => simulate(name, 'old', { ...opts, seed }))),
  coach: mean(seeds.map((seed) => simulate(name, 'coach', { ...opts, seed }))),
});

// ---------- короткая версия для test/run.js ----------
export default function run({ check }) {
  console.log('\nСимуляция занятий (test/sim.js, коротко)');
  const t = Date.now();
  const rows = ['articles', 'order', 'veteran'].map((n) => pair(n, { days: 42 }, [1, 2]));
  const avg = (who, key) => rows.reduce((n, r) => n + r[who][key], 0) / rows.length;
  const f = (x) => x.toFixed(2);
  // пороги с запасом: полные числа — `node test/sim.js`
  check(avg('coach', 'words') >= 0.95 * avg('old', 'words'), `слов, которые ученик может написать: тренер ${Math.round(avg('coach', 'words'))}, прежний порядок ${Math.round(avg('old', 'words'))}`);
  check(avg('coach', 'weakError') < avg('old', 'weakError') - 0.1, `ошибки в слабых видах на 42-й день: ${f(avg('coach', 'weakError'))} против ${f(avg('old', 'weakError'))}`);
  check(avg('coach', 'recall') >= 0.6, `тренер находит настоящие слабые места: ${f(avg('coach', 'recall'))}`);
  check(rows.every((r) => r.coach.tasks <= r.old.tasks * 1.1 && r.coach.tasks >= r.old.tasks * 0.9), 'число заданий сравнимо');
  console.log(`    ${((Date.now() - t) / 1000).toFixed(1)} с`);
}

// ---------- полный прогон ----------
const COLUMNS = [
  ['words', 'пишет слов, день 84', 0], ['later', '…ещё через 30 дней', 0], ['weakError', 'ошибки в слабых видах', 2], ['success', 'удачные ответы', 2],
  ['backlog', 'наибольший завал', 0], ['repeats', 'повторы предложения', 0], ['tasks', 'заданий', 0],
];
function report(rows) {
  const n = (v, d) => (v === null ? '—' : v.toFixed(d));
  console.log(`\n| ученик | ${COLUMNS.map((c) => c[1]).join(' | ')} | слабые: нашёл / доля прицельных заданий / на какой день |`);
  console.log(`|---|${COLUMNS.map(() => '---').join('|')}|---|`);
  for (const r of rows) {
    console.log(`| ${STUDENTS[r.name].title} | ${COLUMNS.map(([k, , d]) => `${n(r.coach[k], d)} / ${n(r.old[k], d)}`).join(' | ')} | ${n(r.coach.recall, 2)} / ${n(r.coach.precision, 2)} / ${n(r.coach.foundDay, 0)} |`);
  }
  console.log('\nВ каждой ячейке: тренер / прежний порядок.');
}

async function main() {
  const names = Object.keys(STUDENTS), rows = [];
  const queue = Object.keys(MEMORY).flatMap((memory) => names.map((name) => ({ name, memory })));
  const jobs = queue.length;
  const one = () => new Promise((resolve, reject) => {
    const name = queue.shift();
    if (!name) return resolve();
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: name });
    w.on('message', (row) => rows.push(row));
    w.on('error', reject);
    w.on('exit', () => one().then(resolve, reject));
  });
  const t = Date.now();
  await Promise.all(Array.from({ length: Math.min(jobs, 4) }, one));
  for (const [memory, { title }] of Object.entries(MEMORY)) {
    console.log(`\n${title}:`);
    report(names.map((n) => rows.find((r) => r.name === n && r.memory === memory)));
  }
  console.log(`84 дня, ${BUDGET} заданий в день занятия, 5 запусков на ученика, ${((Date.now() - t) / 1000).toFixed(0)} с`);
}

if (!isMainThread && workerData?.name) parentPort.postMessage({ ...pair(workerData.name, { days: 84, memory: workerData.memory }, [1, 2, 3, 4, 5]), memory: workerData.memory });
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) await main();
