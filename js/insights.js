// Что стало лучше, над чем работать и что помнится: только то, что подтверждается записанными ответами.
// Чистые расчёты без DOM (проверяет test/insights.js).
import * as S from './srs.js';
import './lesson-cards.js';
import './words.js'; // источники карточек: без них нечего считать «живыми»
import './idioms.js';
import './phrases.js';
import './irregular.js';
import './depth.js';
import './everyday.js';
import './myphrases.js';
import * as M from './memory.js';
import { weekOf, weakest } from './learner.js';
import { readLog } from './learner-store.js';
import { kindById, teachingLessons } from './mistakes.js';
import { lessonById } from './lessons.js';
import * as P from './progress.js';
import { plural } from './dom.js';
import { isExerciseId } from './card-id.js';

export const RECENT_WEEKS = 3;
const MIN_ANSWERS = 8, SURE = 0.9, MEMORY_DAYS = 30, MEMORY_MIN = 30, ENOUGH = 20;

/**
 * Ответы вида до последних трёх недель и за них: [[всего, ошибок], [всего, ошибок]].
 * Заполненное из накопленного (seed) не считается: там записаны почти одни ошибки.
 */
export function periods(learner, k, today) {
  const out = [[0, 0], [0, 0]];
  const from = weekOf(today) - RECENT_WEEKS + 1;
  for (const [week, [n, e]] of Object.entries(k.w)) {
    const w = Number(week);
    // у заполненных до появления пометок всё до недели заполнения включительно — из накопленного
    if (!learner.marked && learner.seeded && w <= weekOf(learner.seeded)) continue;
    const [sn, se] = k.seed?.[week] ?? [0, 0];
    const cell = out[w >= from ? 1 : 0];
    cell[0] += Math.max(0, n - sn);
    cell[1] += Math.max(0, e - se);
  }
  return out;
}

const erf = (x) => { // приближение Абрамовица — Стиган, точности хватает
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return Math.sign(x) * y;
};
/** Вероятность, что доля ошибок правда упала: апостериорные Beta(1,1), нормальное приближение. */
export function fellProbability([n1, e1], [n2, e2]) {
  const beta = (n, e) => { const a = e + 1, b = n - e + 1; return { mean: a / (a + b), v: (a * b) / ((a + b) ** 2 * (a + b + 1)) }; };
  const x = beta(n1, e1), y = beta(n2, e2);
  return 0.5 * (1 + erf((x.mean - y.mean) / Math.sqrt(2 * (x.v + y.v))));
}

/** «в 4 ответах из 10»; редкое — «меньше чем в 1 из 10». */
function share([n, e]) {
  const k = Math.round((e / n) * 10);
  return k ? `в ${k} ${plural(k, 'ответе', 'ответах', 'ответах')} из 10` : 'меньше чем в 1 ответе из 10';
}

function improvedList(learner, today) {
  return Object.entries(learner.kinds)
    .map(([id, k]) => {
      const [before, recent] = periods(learner, k, today);
      if (before[0] < MIN_ANSWERS || recent[0] < MIN_ANSWERS) return null;
      const p = fellProbability(before, recent);
      if (p < SURE || recent[1] / recent[0] >= before[1] / before[0]) return null;
      const now = recent[1] ? `за три недели — ${share(recent)}` : 'за три недели ошибок не было';
      return { id, p, title: kindById(id).title, text: `${kindById(id).title}: раньше ошибка ${share(before)}, ${now}.` };
    })
    .filter(Boolean)
    .sort((a, b) => b.p - a.p)
    .map(({ p, ...x }) => x);
}

function workList(learner, progress, today) {
  return weakest(learner, today)
    .map(({ id }) => {
      const [, [n, e]] = periods(learner, learner.kinds[id], today);
      if (e < 2) return null;
      const lesson = teachingLessons(id).map(lessonById).find((l) => l && !P.isDone(progress, l.id));
      return {
        id, title: kindById(id).title, href: lesson ? `#/l/${lesson.id}` : '#/today',
        text: `${kindById(id).title}: за три недели ${e} ${plural(e, 'ошибка', 'ошибки', 'ошибок')} в ${n} ${plural(n, 'ответе', 'ответах', 'ответах')}.`,
      };
    })
    .filter(Boolean)
    .slice(0, 3);
}

/** Доля верных среди повторений карточек за 30 дней и какую ждала модель памяти. */
function memoryLine(log, today) {
  const rows = log.filter((r) => Array.isArray(r) && today - r[0] < MEMORY_DAYS && r[3] >= 1 && r[4] > 0 && !isExerciseId(r[1]));
  if (rows.length < MEMORY_MIN) return null;
  const mean = (f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
  return { recalled: mean((r) => (r[2] ? 1 : 0)), expected: mean((r) => M.retrievabilityOf(r[3], r[4])), reviews: rows.length };
}

/** Слова и выражения по уровням: узнаёт, пишет, употребляет в предложении; solid — держится от месяца. */
export function wordLevels(srs) {
  const out = { recognise: 0, produce: 0, use: 0, solid: 0 };
  for (const [id, c] of Object.entries(srs.cards)) {
    if (isExerciseId(id) || !S.isLive(id)) continue;
    out[['recognise', 'produce', 'use'][S.levelOf(c) - 1]]++;
    if ((c.s ?? S.INTERVALS[c.box]) >= S.INTERVALS[S.LEARNED_BOX]) out.solid++;
  }
  return out;
}

const readProgress = () => {
  try { return P.load(localStorage.getItem(P.KEY)); } catch { return P.fresh(); }
};

/** { enough, improved: [{ id, title, text }], work: [{ id, title, text, href }], words, memory | null } */
export function insights({ srs, learner, today, log = readLog(), progress = readProgress() }) {
  const answers = Object.values(learner.kinds).reduce((a, k) => a + periods(learner, k, today).reduce((b, [n]) => b + n, 0), 0);
  return {
    enough: answers >= ENOUGH,
    improved: improvedList(learner, today),
    work: workList(learner, progress, today),
    words: wordLevels(srs),
    memory: memoryLine(log, today),
  };
}
