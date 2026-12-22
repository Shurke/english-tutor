// Ежемесячная контрольная: чистая логика без DOM (проверяет test/checkpoint.js). Интерфейс — js/checkpoint-ui.js, банк — js/data/checkpoint.js.
//
// Контрольная — 30 заданий с вводом (по 10 transform, cloze, wordform) и текст с 5 вопросами. Верные ответы показываются только
// в конце. Ошибки контрольной не попадают в повторение: банк не должен запоминаться.
// Ход хранится в english-tutor-checkpoint-run (ответы по порядку, null — ещё не отвечено), итоги — в english-tutor-checkpoint.
import { checkAnswer } from './answer-check.js';

export const KEY = 'english-tutor-checkpoint';
export const RUN_KEY = 'english-tutor-checkpoint-run';
// ответы законченных контрольных (или повторного прохода, если ответы стёрла прежняя версия): для разбора и проработки
export const ANSWERS_KEY = 'english-tutor-checkpoint-answers';
const KEPT_MAX = 6;
export const VARIANTS = ['A', 'B', 'C'];
export const REPEAT_DAYS = 28;
export const GOAL = 80; // % по каждому навыку
export const GOAL_STREAK = 2; // контрольных подряд
export const FIRST_AFTER_LESSONS = 10; // новичку «Пора контрольную» показываем после стольких пройденных уроков
const HISTORY_MAX = 24;

export const SKILLS = [
  { id: 'transform', title: 'Грамматическая гибкость' },
  { id: 'cloze', title: 'Точность' },
  { id: 'wordform', title: 'Словообразование' },
  { id: 'reading', title: 'Понимание текста' },
];
export const SKILL_IDS = SKILLS.map((s) => s.id);
export const TYPED_SKILLS = ['transform', 'cloze', 'wordform'];

/** Все задания варианта по порядку: [{ skill, step } для ввода, { skill: 'reading', q } для вопросов к тексту]. */
export function itemsOf(variant) {
  return variant.transform.map((step) => ({ skill: 'transform', step }))
    .concat(variant.cloze.map((step) => ({ skill: 'cloze', step })), variant.wordform.map((step) => ({ skill: 'wordform', step })),
      variant.reading.questions.map((q) => ({ skill: 'reading', q })));
}
export const typedCount = (items) => items.filter((x) => x.step).length;

// ---------- ход ----------
export const newRun = (variant, day, size) => ({ variant, day, a: Array(size).fill(null), done: false });
export const answeredCount = (run) => run.a.filter((x) => x !== null).length;
/** Номер первого задания с вводом без ответа; -1, если все 30 отвечены. */
export const nextTyped = (run, items) => items.findIndex((x, i) => x.step && run.a[i] === null);
export const readingLeft = (run, items) => items.filter((x, i) => x.q && run.a[i] === null).length;
export const setAnswer = (run, i, value) => ({ ...run, a: run.a.map((v, k) => (k === i ? value : v)) });

export function loadRun(raw, size) {
  let o = null;
  try { o = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { o = null; }
  if (!o || typeof o !== 'object' || !VARIANTS.includes(o.variant) || !Array.isArray(o.a) || o.a.length !== size) return null;
  const day = Math.round(Number(o.day));
  if (!Number.isFinite(day)) return null;
  return { variant: o.variant, day, a: o.a.map((v) => (typeof v === 'string' || Number.isInteger(v) ? v : null)), done: o.done === true };
}

// ---------- сохранённые ответы ----------
/**
 * Запись: { day, variant, a (ответы по порядку), done (проход закончен), replay (ответы даны заново при разборе),
 * mine (номера, где ученик настоял на своём), fixed (проработанные), tries { номер: сколько раз был в проработке }, used { вид: [id] }, work (начатое занятие), marked (в модели) }.
 */
export function loadKept(raw, size) {
  let list = null;
  try { list = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { list = null; }
  if (!Array.isArray(list)) return [];
  const nums = (v) => (Array.isArray(v) ? v.filter(Number.isInteger) : []);
  return list.map((e) => {
    const base = loadRun(e, size);
    if (!base) return null;
    const work = e.work && Array.isArray(e.work.q) && Number.isInteger(e.work.pos) ? e.work : null;
    const used = e.used && typeof e.used === 'object' && !Array.isArray(e.used) ? e.used : {};
    const tries = e.tries && typeof e.tries === 'object' && !Array.isArray(e.tries) ? e.tries : {};
    return { ...base, tries, replay: e.replay === true, mine: nums(e.mine), fixed: nums(e.fixed), used, work, marked: !!e.marked };
  }).filter(Boolean).sort((x, y) => x.day - y.day).slice(-KEPT_MAX);
}
export const sameCheckpoint = (a, b) => a.day === b.day && a.variant === b.variant;
/** Добавить или заменить запись той же контрольной. */
export const putEntry = (list, entry) => [...list.filter((e) => !sameCheckpoint(e, entry)), entry].sort((x, y) => x.day - y.day).slice(-KEPT_MAX);
export const newEntry = (day, variant, a, extra = {}) => ({ day, variant, a, done: true, replay: false, mine: [], fixed: [], tries: {}, used: {}, work: null, marked: false, ...extra });
/** Законченный ход переносится к сохранённым ответам; неоконченный и пустой не трогаются. */
export function keepRun(list, run) {
  if (!run?.done) return list;
  const old = list.find((e) => sameCheckpoint(e, run));
  return old && !old.replay ? list : putEntry(list, newEntry(run.day, run.variant, run.a));
}

// ---------- оценка ----------
/** Верен ли ответ на задание: ввод — по answer-check (опечатки не прощаются), вопрос — по номеру варианта. */
export function isRight(item, value) {
  if (value === null || value === undefined) return false;
  if (item.step) {
    if (typeof value !== 'string' || !value.trim()) return false;
    const r = checkAnswer(item.step, value);
    return r.ok || !!r.near; // ok включает also; near засчитан тоже: повторить ввод в контрольной нельзя
  }
  return value === item.q.answer;
}

/** Итог: проценты по четырём навыкам и по каждому заданию { ok }. */
export function score(items, answers) {
  const per = items.map((it, i) => ({ skill: it.skill, ok: isRight(it, answers[i]) }));
  const out = { items: per, counts: {} };
  for (const id of SKILL_IDS) {
    const of = per.filter((x) => x.skill === id);
    const right = of.filter((x) => x.ok).length;
    out.counts[id] = { right, total: of.length };
    out[id] = of.length ? Math.round((right / of.length) * 100) : 0;
  }
  return out;
}

// ---------- история ----------
const pct = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : null; };

/** Запись: { day, variant, transform, cloze, wordform, reading } — день и проценты. */
export function loadHistory(raw) {
  let a = null;
  try { a = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { a = null; }
  if (!Array.isArray(a)) return [];
  return a.map((e) => {
    if (!e || typeof e !== 'object' || !VARIANTS.includes(e.variant)) return null;
    const r = { day: Math.round(Number(e.day)), variant: e.variant };
    for (const id of SKILL_IDS) r[id] = pct(e[id]);
    return Number.isFinite(r.day) && SKILL_IDS.every((id) => r[id] !== null) ? r : null;
  }).filter(Boolean).sort((x, y) => x.day - y.day).slice(-HISTORY_MAX);
}
export const recordOf = (day, variant, sc) => ({ day, variant, ...Object.fromEntries(SKILL_IDS.map((id) => [id, sc[id]])) });
export const addRecord = (hist, rec) => [...hist, rec].slice(-HISTORY_MAX);

/** Варианты идут по кругу A → B → C → A: следующий после последнего пройденного. */
export const nextVariant = (hist) => (hist.length ? VARIANTS[(VARIANTS.indexOf(hist.at(-1).variant) + 1) % VARIANTS.length] : VARIANTS[0]);

/** Дней до следующей контрольной (0 — можно сейчас). */
export const daysUntil = (hist, today) => (hist.length ? Math.max(0, hist.at(-1).day + REPEAT_DAYS - today) : 0);
export const nextDay = (hist) => (hist.length ? hist.at(-1).day + REPEAT_DAYS : null);

/** Изменение каждого навыка относительно прошлой контрольной (null, если её не было). */
export function deltas(hist) {
  const [prev, last] = [hist.at(-2), hist.at(-1)];
  return prev && last ? Object.fromEntries(SKILL_IDS.map((id) => [id, last[id] - prev[id]])) : null;
}

// ---------- цель ----------
export const meetsGoal = (rec) => SKILL_IDS.every((id) => rec[id] >= GOAL);

/**
 * Цель «GOAL % и выше по всем навыкам в двух контрольных подряд».
 * → { reached, streak (сколько последних контрольных подряд выполняют условие, не больше GOAL_STREAK), left, weak }.
 * weak — навыки последней контрольной ниже цели. Достигнутая цель остаётся достигнутой.
 */
export function goalState(hist) {
  let streak = 0;
  for (let i = hist.length - 1; i >= 0 && meetsGoal(hist[i]); i--) streak++;
  const reached = hist.some((r, i) => i > 0 && meetsGoal(r) && meetsGoal(hist[i - 1]));
  const last = hist.at(-1);
  return {
    reached,
    streak: Math.min(streak, GOAL_STREAK),
    left: reached ? 0 : GOAL_STREAK - Math.min(streak, GOAL_STREAK),
    weak: last ? SKILLS.filter((s) => last[s.id] < GOAL).map((s) => s.id) : [],
  };
}

// ---------- «Сегодня» на главном ----------
/**
 * Что показать строкой в «Сегодня»: 'continue' (есть неоконченная контрольная), 'due' (подошёл срок) или null.
 * Новичку без контрольных срок наступает после FIRST_AFTER_LESSONS пройденных уроков.
 */
export function homeLine({ hist, run, today, lessonsDone }) {
  if (run && !run.done) return 'continue';
  if (hist.length) return daysUntil(hist, today) === 0 ? 'due' : null;
  return lessonsDone >= FIRST_AFTER_LESSONS ? 'due' : null;
}

// ---------- хранилище ----------
const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const put = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
export const readHistory = () => loadHistory(get(KEY));
export const writeHistory = (hist) => put(KEY, hist);
export const readRun = (size) => loadRun(get(RUN_KEY), size);
export const writeRun = (run) => put(RUN_KEY, run);
export const clearRun = () => put(RUN_KEY, null);
export const SIZE = 35; // 30 заданий с вводом и 5 вопросов к тексту

/** Сохранённые ответы. Законченный ход (в том числе от прежней версии) переносится сюда и удаляется только после удачной записи. */
export function readKept() {
  let list = loadKept(get(ANSWERS_KEY), SIZE);
  const run = readRun(SIZE);
  if (run?.done) {
    list = keepRun(list, run);
    if (put(ANSWERS_KEY, list)) clearRun();
  }
  return list;
}
export const saveEntry = (entry) => put(ANSWERS_KEY, putEntry(readKept(), entry));
