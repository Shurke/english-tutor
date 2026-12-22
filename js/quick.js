// «Быстрое занятие»: подбор заданий, чередование и запись ответов. Чистая логика без DOM (проверяет test/quick.js).
// Задание: { id, type, module, text, note?, key?, lessonId?, fresh? }
//   type   — order | choose | fix (упражнение урока) или word | idiom | verb | phrase (карточка);
//   module — order | letters | grammar | general | words | idioms | verbs | phrases.
import { LESSONS } from './lessons.js';
import { isExercise, correctText } from './check.js';
import * as S from './srs.js';
import * as W from './words.js';
import * as I from './idioms.js';
import * as V from './irregular.js';
import * as G from './phrases.js';
import * as E from './everyday.js'; // источник «e:» — «Повседневный английский»
import * as U from './myphrases.js'; // источник «u:» — «Мои фразы»
import * as DP from './depth.js'; // источник «d:» — глубина слов
import * as RD from './reading.js'; // источник «r:» — вопросы по текстам
import { xid, getStep } from './lesson-cards.js';
import { getPractice } from './practice.js';
import { kindById } from './mistakes.js';

export const NEW_SHARE = 0.2;

export function rngFrom(seed) { // mulberry32: один seed — одна и та же последовательность
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- задания ----------
// задания уроков и банка: в подборе занятия идут в долю упражнений, а не карточек
const isStepLike = (id) => id.startsWith('x:') || id.startsWith('b:');

/** Описание задания по id карточки (или null, если таких данных больше нет). */
export function describe(id) {
  if (id.startsWith('x:')) {
    const s = getStep(id);
    return s ? { id, type: s.step.goal, module: s.lesson.module, lessonId: s.lesson.id, about: s.step.review ?? s.lesson.id, text: correctText(s.step) } : null;
  }
  if (id.startsWith('b:')) {
    const b = getPractice(id);
    const lessonId = b ? kindById(b.kind).lessons[0] : null;
    return b ? { id, type: b.step.goal, module: lessonId ? 'order' : 'vocab', lessonId, about: lessonId, text: correctText(b.step) } : null;
  }
  if (id.startsWith('w:')) { const it = W.getWord(id); return it ? { id, type: 'word', module: 'words', text: it.w, key: it.w, note: it.note } : null; }
  if (id.startsWith('i:')) { const it = I.getIdiom(id); return it ? { id, type: 'idiom', module: 'idioms', text: it.en } : null; }
  if (id.startsWith('p:')) { const it = G.getPhrase(id); return it ? { id, type: 'phrase', module: 'phrases', text: it.en } : null; }
  if (id.startsWith('e:')) { const it = E.getItem(id); return it ? { id, type: 'everyday', module: 'everyday', text: it.step ? correctText(it.step) : it.en } : null; }
  if (id.startsWith('u:')) { const it = U.getCard(id); return it ? { id, type: 'myphrase', module: 'my', text: it.en } : null; }
  if (id.startsWith('r:')) { const it = RD.getItem(id); return it ? { id, type: 'reading', module: 'reading', text: it.question.q } : null; }
  if (id.startsWith('d:')) { const it = DP.getItem(id); return it ? { id, type: 'depth', module: 'depth', text: DP.describeText(it) } : null; }
  if (id.startsWith('g:')) { const v = V.getVerb(id); return v ? { id, type: 'verb', module: 'verbs', text: v.base } : null; }
  return null;
}

// ---------- путаемые пары ----------
const MAKE = /\b(make|makes|made|making) (a |an |the |any |some )?(decision|mistake|progress|effort|call|offer|suggestion|changes?|payment|appointment)/i;
const DO = /\b(do|does|did|done|doing) (a |an |the |your |our |me a |us a )?(research|business|job|favou?r|work|best|analysis|needful)/i;
const PERFECT = /\b(have|has|haven't|hasn't)\b/i;

/** Метки задания: в какой путаемой паре и на какой стороне. */
function sides(it) {
  const out = [];
  if (it.about === 'gr-perfect') out.push(['perfect-past', PERFECT.test(it.text) ? 'perfect' : 'past']);
  if (MAKE.test(it.text)) out.push(['make-do', 'make']);
  if (DO.test(it.text)) out.push(['make-do', 'do']);
  if (it.lessonId) {
    if (/\b(say|says|said)\b/i.test(it.text)) out.push(['say-tell', 'say']);
    if (/\b(tell|tells|told)\b/i.test(it.text)) out.push(['say-tell', 'tell']);
  }
  return out;
}
const mentions = (a, b) => !!a.note && !!b.key && b.key.length > 3 && a.key !== b.key && new RegExp(`(^|[^A-Za-z])${b.key}(?![A-Za-z])`, 'i').test(a.note);

/** Путаются ли два задания: разные стороны одной пары или слово, названное в «Подвохе» другого. */
export function confusable(a, b) {
  if (mentions(a, b) || mentions(b, a)) return true;
  const sb = sides(b);
  return sides(a).some(([g, s]) => sb.some(([g2, s2]) => g === g2 && s !== s2));
}

/** До max непересекающихся путаемых пар из списка (порядок списка задаёт приоритет). */
export function findPairs(items, max) {
  const used = new Set(), out = [];
  for (let i = 0; i < items.length && out.length < max; i++) {
    const a = items[i];
    if (used.has(a.id)) continue;
    const b = items.find((x) => x !== a && !used.has(x.id) && confusable(a, x));
    if (b) { out.push([a, b]); used.add(a.id); used.add(b.id); }
  }
  return out;
}

// ---------- подбор ----------
const doneSteps = (done) => LESSONS.filter((l) => done.has(l.id))
  .flatMap((l) => l.steps.map((s, k) => (isExercise(s) ? xid(l.id, k) : null)).filter(Boolean));

/** Следующая колода с незнакомыми карточками: сначала слова, потом идиомы. */
const nextFresh = (state) => (W.allDecks().find((d) => d.ids.some((id) => !state.cards[id]))
  ?? I.decks().find((d) => d.ids.some((id) => !state.cards[id])))?.ids.filter((id) => !state.cards[id]) ?? [];

/** Ученик ещё ничего не проходил: ни уроков, ни карточек. */
export const isBlank = (state, done) => !done.size && !Object.keys(state.cards).some(S.isLive);

/**
 * Подобрать занятие из count заданий. done — Set id пройденных уроков.
 * Основа — пройденное: половина упражнения (сначала ошибки по сроку), половина карточки (по сроку, потом слабые);
 * нового не больше NEW_SHARE. Затем путаемые пары и чередование.
 */
export function buildSession({ state, today, done, count = 20, seed = 1 }) {
  if (isBlank(state, done)) return [];
  const rng = rngFrom(seed);
  const rand = () => rng();
  const known = (ids) => ids.map(describe).filter(Boolean).map((it) => ({ ...it, card: state.cards[it.id] ?? null, r: rand() }));
  const isDue = (it) => it.card && it.card.due <= today;
  const weakness = (it) => (it.card ? it.card.box - it.card.lapses / 100 : 99);
  const rank = (it) => (isDue(it) ? 0 : it.card ? 1 : 2);
  const order = (a, b) => rank(a) - rank(b)
    || (isDue(a) ? a.card.due - b.card.due : 0) || weakness(a) - weakness(b) || a.r - b.r;

  const liveIds = Object.keys(state.cards).filter(S.isLive);
  const exercises = known([...new Set([...doneSteps(done), ...liveIds.filter(isStepLike)])]).sort(order);
  const cards = known(liveIds.filter((id) => !isStepLike(id))).sort(order);

  const freshWant = Math.min(Math.floor(count * NEW_SHARE), S.newLeft(state, today));
  // из одного модуля — не больше 40 %, иначе чередовать нечем (пока есть чем заменить); новое не вытесняет то, что пора повторить
  const cap = Math.ceil(count * 0.4);
  let fresh = nextFresh(state).slice(0, freshWant).map(describe).filter(Boolean).map((it) => ({ ...it, fresh: true }));
  fresh = fresh.slice(0, Math.max(0, cap - cards.filter((it) => isDue(it) && it.module === fresh[0]?.module).length));

  const rest = count - fresh.length;
  const dueCards = cards.filter(isDue).length;
  const exMin = Math.min(exercises.length, Math.round(rest * 0.3));
  const cardQuota = Math.min(cards.length, Math.max(Math.ceil(rest / 2), Math.min(dueCards, rest - exMin)));
  const exQuota = Math.min(exercises.length, rest - cardQuota);

  const chosen = new Map();
  const perModule = {};
  for (const it of fresh) perModule[it.module] = (perModule[it.module] ?? 0) + 1;
  const add = (it) => { if (!chosen.has(it.id)) { chosen.set(it.id, it); perModule[it.module] = (perModule[it.module] ?? 0) + 1; } };
  // путаемые пары, обе стороны которых ученик видел, берём целиком
  const pairs = findPairs([...exercises, ...cards].sort((a, b) => a.r - b.r), Math.max(1, Math.floor(count / 10)));
  for (const p of pairs) p.forEach(add);
  const fill = (pool, target, has) => {
    for (const it of pool) {
      if (has() >= target) return;
      if ((perModule[it.module] ?? 0) < cap) add(it);
    }
  };
  const nCards = () => [...chosen.values()].filter((x) => !isStepLike(x.id)).length;
  const nEx = () => chosen.size - nCards();
  fill(diverse(exercises), exQuota, nEx);
  fill(cards, cardQuota, nCards);
  fill(diverse(exercises), rest, () => chosen.size);
  fill(cards, rest, () => chosen.size);
  for (const it of [...cards, ...exercises]) { if (chosen.size >= rest) break; add(it); }

  // новое — не больше пятой части того, что получилось
  const news = fresh.slice(0, Math.floor(chosen.size / 4));
  return arrange([...chosen.values(), ...news].slice(0, count), rand).map(({ card, r, ...it }) => it);
}

/** Упражнения по очереди из разных модулей и типов; ошибки по сроку остаются впереди. */
function diverse(list) {
  const groups = new Map();
  for (const it of list) {
    const k = `${it.card ? 'err' : 'new'} ${it.module} ${it.type}`;
    (groups.get(k) ?? groups.set(k, []).get(k)).push(it);
  }
  const out = [];
  for (const prefix of ['err', 'new']) {
    const qs = [...groups].filter(([k]) => k.startsWith(prefix)).map(([, q]) => q.slice()).sort((a, b) => a[0].r - b[0].r);
    while (qs.some((q) => q.length)) for (const q of qs) if (q.length) out.push(q.shift());
  }
  return out;
}

// ---------- чередование ----------
const clashes = (a, b) => (a && b ? (a.type === b.type) + (a.module === b.module) : 0);

/**
 * Interleaving: подряд не идут два задания одного типа или модуля; путаемые пары, наоборот, стоят рядом.
 * Жадно берём из самого многочисленного модуля, несколько попыток; оставляем порядок с наименьшим числом нарушений.
 */
export function arrange(items, rng = Math.random) {
  const pairs = findPairs(items, Math.max(1, Math.floor(items.length / 10)));
  const paired = new Set(pairs.flat().map((x) => x.id));
  const units = [...pairs, ...items.filter((x) => !paired.has(x.id)).map((x) => [x])];
  let best = null, bestCost = Infinity;
  for (let attempt = 0; attempt < 40 && bestCost > 0; attempt++) {
    const left = units.map((u) => ({ u: u.length > 1 && rng() < 0.5 ? [u[1], u[0]] : u, r: rng() }));
    const out = [];
    let cost = 0;
    while (left.length) {
      const prev = out[out.length - 1];
      const size = {};
      for (const { u } of left) for (const x of u) { size[x.module] = (size[x.module] ?? 0) + 1; size[x.type] = (size[x.type] ?? 0) + 1; }
      let pick = 0, score = -Infinity;
      left.forEach((c, i) => {
        const first = c.u[0];
        const s = -1000 * clashes(prev, first) + size[first.module] + size[first.type] + c.r * (attempt ? 3 : 1);
        if (s > score) { score = s; pick = i; }
      });
      const [{ u }] = left.splice(pick, 1);
      cost += clashes(prev, u[0]);
      out.push(...u);
    }
    if (cost < bestCost) { best = out; bestCost = cost; }
  }
  return best ?? [];
}

// ---------- ответы ----------
/**
 * Записать ответ в повторения. Новая карточка просто вводится (первое повторение — завтра); ошибка возвращает
 * в коробку 1 (упражнение урока при этом становится карточкой); верный ответ двигает коробку, только если срок подошёл.
 * promote = false (режим «на время», медленный верный ответ): ответ засчитан, но коробку не повышает.
 */
export function applyAnswer(state, item, ok, today, promote = true, opts = {}) {
  if (item.fresh) { S.introduce(state, item.id, today); return; }
  const c = state.cards[item.id];
  if (!ok || (promote && c && c.due <= today)) S.grade(state, item.id, ok, today, opts);
  else if (c) { c.seen++; c.last = today; }
}
