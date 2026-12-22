// Личный тренер: из повторений по сроку, слабых мест ученика и немного нового собирает занятие на сегодня
// и честно объясняет, почему именно это. Без DOM и без сети (проверяют test/coach.js и test/sim.js).
import * as S from './srs.js';
import { arrange, describe, rngFrom } from './quick.js'; // здесь же подключаются все источники карточек
import * as W from './words.js';
import * as I from './idioms.js';
import * as G from './phrases.js';
import * as DP from './depth.js';
import * as E from './everyday.js';
import { LESSONS } from './lessons.js';
import { KINDS, CARD_KINDS, kindById, poolOf } from './mistakes.js';
import { getStep } from './lesson-cards.js';
import { getPractice, practiceIds } from './practice.js';
import { isStepId } from './card-id.js';
import { weakest, weekOf } from './learner.js';
import { orderForSpheres, selectedSpheres } from './topics.js';
import { TYPED } from './check.js';
import { plural } from './dom.js';

export const SHARE = { review: 0.55, weak: 0.3, fresh: 0.17 };
// Числа подобраны симуляцией (test/sim.js). Нового меньше постепенно: полная доля, пока просрочено не больше
// RAMP[0] занятия, и ноль с RAMP[1].
const RAMP = [1, 3];
// с PILE занятий просроченного — завал: почти всё занятие уходит на повторения
const PILE = 1.5;
const PILE_SHARE = { review: 0.85, weak: 0.1 };
const PER_KIND = [2, 3], MAX_KINDS = 3, AGAIN_AFTER = [5, 8], RETRY_AFTER = 4, REUSE_DAYS = 14;
const EASY = 0.85, DEFAULT_SEC = 20;
// слабое место — когда ошибок и правда много: реже 15 % — это обычная забывчивость, ею занимаются повторения
export const WEAK_RATE = 0.15;
const FIRST = { probes: 10, words: 6 };

// ---------- задания ----------
const pools = new Map();
const pool = (kind) => pools.get(kind) ?? pools.set(kind, poolOf(kind, E.SCENARIOS)).get(kind);
const stepAt = (id) => {
  if (id.startsWith('x:')) { const x = getStep(id); return x ? x.step : null; }
  if (id.startsWith('b:')) return getPractice(id)?.step ?? null;
  return E.getItem(id)?.step ?? null;
};
const produces = (step) => TYPED.includes(step.goal) || ['order', 'arrange', 'upgrade'].includes(step.goal);

function make(id, role, extra = {}) {
  const d = describe(id);
  return d ? { id, role, module: d.module, type: d.type, text: d.text, ...extra } : null;
}

// ---------- новое ----------
/** Слова, которые ученик уже пишет сам: к ним подбираются коллокации. */
const written = (state) => Object.entries(state.cards).filter(([id, c]) => id.startsWith('w:') && S.levelOf(c) >= 2).map(([id]) => id.slice(2));
const mentions = (text, w) => !!W.findInExample(text, w);

/** Незнакомые id по каждому роду нового, в порядке ввода. */
function freshSources(state, spheres, weakCards) {
  const unseen = (ids) => ids.filter((id) => !state.cards[id]);
  const words = () => {
    const all = W.LISTS.map((l) => l.items.filter((x) => !state.cards[W.wid(x.w)]));
    const mixed = [];
    for (let i = 0; mixed.length < 40 && i < 500; i++) for (const l of all) if (l[i]) mixed.push(l[i]); // по очереди из трёх списков
    const near = spheres.length ? orderForSpheres(all.flat(), spheres, true).slice(0, 20) : [];
    return [...new Set([...near, ...mixed].map((x) => W.wid(x.w)))];
  };
  const out = { words, extra: [() => unseen(I.decks().flatMap((d) => d.ids))] };
  const own = written(state);
  let colloc = null;
  if (own.length) {
    const kind = DP.KINDS.find((k) => k.code === 'c');
    colloc = () => unseen(DP.idsOf(kind)).filter((id) => { const t = DP.filled(DP.getItem(id)); return own.some((w) => mentions(t, w)); });
    out.extra.push(colloc);
  }
  if (spheres.includes('life')) {
    out.extra.push(() => unseen(G.decks().flatMap((d) => d.ids)));
    out.extra.push(() => unseen(E.SCENARIOS.flatMap((s) => s.vocab.map((v) => v.key))));
  }
  // слабое место, которое тренируют карточки, получает новое своего рода первым
  const first = [weakCards.includes('idioms') && out.extra[0], weakCards.includes('collocation') && colloc].filter(Boolean);
  return { words, extra: first.length ? first : out.extra, favoured: first.length > 0 };
}

function pickFresh(state, spheres, n, today, weakCards) {
  if (n <= 0) return [];
  const src = freshSources(state, spheres, weakCards);
  const extraN = n >= 2 ? Math.max(1, Math.round(n / 3)) : today % 2;
  let extra = [];
  const start = src.favoured ? 0 : today;
  for (let k = 0; k < src.extra.length && !extra.length && extraN; k++) extra = src.extra[(start + k) % src.extra.length]().slice(0, extraN);
  return [...src.words().slice(0, n - extra.length), ...extra];
}

// ---------- слабые места ----------
/** До n заданий вида: предложения, не виденные 14+ дней и не те, где была ошибка; сначала набрать и составить. */
function weakItems(kind, n, { state, learner, today, done, used, rng }) {
  const fits = (id) => !used.has(id) && !state.cards[id] && !(today - (learner.served[id] ?? -1e9) < REUSE_DAYS);
  const ranked = pool(kind).filter(fits)
    .map((id) => ({ id, rank: (produces(stepAt(id)) ? 0 : 2) + (id.startsWith('b:') || done.has(id.split(':')[1]) ? 0 : 1) + rng() }))
    .sort((a, b) => a.rank - b.rank);
  const out = [], texts = new Set();
  for (const { id } of ranked) {
    const it = out.length < n ? make(id, 'weak', { kind }) : null;
    if (it && !texts.has(it.text)) { texts.add(it.text); out.push(it); }
  }
  // у лексических видов предложений в уроках нет: берём самые шаткие карточки нужного рода
  const prefix = CARD_KINDS[kind];
  if (prefix && out.length < n) {
    Object.entries(state.cards)
      .filter(([id, c]) => id.startsWith(prefix) && !used.has(id) && c.due > today && c.last < today && S.isLive(id))
      .map(([id, c]) => ({ id, r: S.retrievability(c, today) - c.lapses / 100 }))
      .sort((a, b) => a.r - b.r).slice(0, n - out.length)
      .forEach(({ id }) => out.push(make(id, 'weak', { kind })));
  }
  return out;
}

// ---------- пробы ----------
const answered = (k) => Object.values(k?.w ?? {}).reduce((n, [t]) => n + t, 0);
/** Виды, о которых почти нет данных (меньше трёх ответов), в порядке важности. */
const unknownKinds = (learner) => KINDS.filter((k) => answered(learner.kinds[k.id]) < 3 && !learner.kinds[k.id]?.open && pool(k.id).length).map((k) => k.id);

function probeItems(kinds, n, { state, learner, today, used, rng }) {
  const out = [];
  for (const kind of kinds) {
    if (out.length >= n) break;
    const list = pool(kind).filter((id) => !id.startsWith('e:') && !used.has(id) && !state.cards[id] && learner.served[id] === undefined);
    // проба — без теории и по возможности с набором ответа; из начала урока, где проще
    const good = list.filter((id) => produces(stepAt(id)) && stepAt(id).goal !== 'upgrade');
    const from = good.length ? good : list;
    if (!from.length) continue;
    const it = make(from[Math.floor(rng() * Math.min(from.length, 6))], 'probe', { kind });
    if (it && !used.has(it.id)) { used.add(it.id); out.push(it); }
  }
  return out;
}

// ---------- сведения для объяснения ----------
/** { total, errors } за эту и прошлую неделю. */
function recent(kindState, today) {
  let total = 0, errors = 0;
  for (const week of [weekOf(today), weekOf(today) - 1]) { const [n, e] = kindState?.w[week] ?? [0, 0]; total += n; errors += e; }
  return { total, errors };
}
export function recentAccuracy(learner, today) {
  let total = 0, errors = 0;
  for (const k of Object.values(learner.kinds)) { const r = recent(k, today); total += r.total; errors += r.errors; }
  return total >= 10 ? 1 - errors / total : null;
}

const nWords = (n) => `${n} ${plural(n, 'слово и выражение', 'слова и выражения', 'слов и выражений')}`;
function explain({ first, due, words, exDue, exercises, weakParts, learner, today, noFresh, lowAccuracy, newN }) {
  if (first) return ['Это первое занятие: по нему станет видно, что вам даётся труднее.', `${newN} новых слов — с них начнутся повторения.`];
  const out = [];
  // только то, что будет сегодня: общий объём просроченного пугает и ничего не говорит о занятии
  const one = words % 10 === 1 && words % 100 !== 11;
  if (due && words) out.push(`Сегодня ${nWords(words)} на повторение${due > words ? `: ${one ? 'выбрано то, что' : 'выбраны те, что'} пора освежить` : ''}.`);
  else if (exDue && exercises) out.push(`Сегодня ${exercises} ${plural(exercises, 'упражнение', 'упражнения', 'упражнений')} с прошлыми ошибками.`);
  if (noFresh) out.push('Новых слов сегодня нет: сначала нужно разобрать накопившиеся повторения.');
  for (const { kind, n, fresh } of weakParts.slice(0, 2)) {
    const { errors } = recent(learner.kinds[kind], today);
    const what = `${fresh ? `${n} ${plural(n, 'новое предложение', 'новых предложения', 'новых предложений')}` : `${n} ${plural(n, 'задание', 'задания', 'заданий')}`}`;
    out.push(errors
      ? `${kindById(kind).title}: ${errors} ${plural(errors, 'ошибка', 'ошибки', 'ошибок')} за две недели, сегодня ${what}.`
      : `${kindById(kind).title}: здесь были ошибки, сегодня ${what}.`);
  }
  if (lowAccuracy) out.push('В последние две недели верных ответов меньше трёх из четырёх, поэтому нового меньше.');
  if (!due && !exDue && !noFresh) out.push('Повторять сегодня нечего: больше времени на слабые места и новое.');
  return out.slice(0, 3);
}

/**
 * Новое возвращается в этом же занятии через 5–8 заданий, на уровне 2. Карточки из конца списка для этого
 * переносятся раньше, чтобы после них осталось чем заняться.
 */
function withRepeats(list, rng) {
  const items = list.slice(), gap = AGAIN_AFTER[0];
  const latest = Math.max(1, items.length - gap);
  for (let i = latest + 1; i < items.length; i++) {
    if (items[i].role !== 'new') continue;
    const free = items.findIndex((x, j) => j >= 1 && j <= latest && x.role !== 'new');
    if (free >= 0) [items[free], items[i]] = [items[i], items[free]];
  }
  const out = [], waiting = [];
  const repeat = () => { const { it } = waiting.shift(); out.push({ ...it, role: 'again', fresh: false, lv: 2 }); };
  for (const it of items) {
    while (waiting.length && waiting[0].at <= out.length) repeat();
    out.push(it);
    if (it.role === 'new') waiting.push({ it, at: out.length - 1 + gap + Math.floor(rng() * 2) });
  }
  while (waiting.length) repeat();
  return out;
}

// ---------- сборка ----------
const stepsDone = (progress) => new Set(Object.keys(progress?.lessons ?? {}).filter((id) => LESSONS.some((l) => l.id === id)));

/** Первое задание — то, что скорее всего получится, и последнее тоже. */
function easeEnds(items, ease) {
  const move = (from, to) => { const [it] = items.splice(from, 1); items.splice(to, 0, it); };
  const first = items.findIndex((it) => ease(it) >= EASY);
  if (first > 0) move(first, 0);
  for (let i = items.length - 1; i > 0; i--) if (ease(items[i]) >= EASY) { if (i < items.length - 1) move(i, items.length - 1); break; }
}

/**
 * compose({ state, learner, progress, today, size, seed, k, spheres })
 * → { items: [{ id, role: review|weak|probe|new|again, kind?, module, type, text }], parts, why, minutes }
 */
export function compose({ state, learner, progress, today, size = 20, seed = 1, k, spheres = selectedSpheres() }) {
  const rng = rngFrom(seed);
  const done = stepsDone(progress);
  const live = Object.entries(state.cards).filter(([id]) => S.isLive(id));
  const first = !live.length && !done.size && !Object.keys(learner.kinds).length;
  const used = new Set();
  const ctx = { state, learner, today, done, used, rng };

  const dueAll = live.filter(([, c]) => c.due <= today);
  const dueWords = dueAll.filter(([id]) => !isStepId(id) && !id.startsWith('r:'));
  const room0to1 = Math.min(1, Math.max(0, (RAMP[1] * size - dueAll.length) / ((RAMP[1] - RAMP[0]) * size)));
  const pile = dueAll.length >= PILE * size;
  const accuracy = recentAccuracy(learner, today);
  const lowAccuracy = accuracy !== null && accuracy < 0.75;

  // слабые виды: с предложениями получают свои задания, карточные влияют на порядок повторений и выбор нового
  const weakAll = first ? [] : weakest(learner, today).filter((x) => x.rate >= WEAK_RATE);
  const weakCards = weakAll.filter((x) => CARD_KINDS[x.id]).map((x) => x.id);

  // новое
  let newN = first ? FIRST.words : Math.round(size * SHARE.fresh * room0to1);
  if (!first && !dueAll.length) newN = Math.round(size * 0.2); // с повторением в том же занятии это 40 %
  if (lowAccuracy) newN = Math.ceil(newN / 2);
  const freshItems = pickFresh(state, spheres, Math.min(newN, S.newLeft(state, today)), today, weakCards)
    .map((id) => make(id, 'new', { fresh: true })).filter(Boolean);
  for (const it of freshItems) used.add(it.id);

  // повторения: по сроку, при завале — сначала те, что ещё можно спасти
  // когда мест на все слабые виды не хватает, первым идёт каждый день другой (из четырёх самых слабых)
  // карточный вид тоже получает предложения, если для него есть банк (форма слова)
  let weakList = weakAll.filter((x) => !CARD_KINDS[x.id] || practiceIds(x.id).length);
  if (weakList.length) { const k = today % Math.min(4, weakList.length); weakList = [...weakList.slice(k), ...weakList.slice(0, k)]; }
  const probeKinds = unknownKinds(learner);
  const probeN = first ? FIRST.probes : probeKinds.length ? 1 : 0; // и при завале: иначе новые слабые места не находятся
  const rest = Math.max(0, size - 2 * freshItems.length - probeN);
  const weakWant = weakList.length ? Math.round(size * (pile ? PILE_SHARE.weak : SHARE.weak)) : 0;
  const reviewQuota = first ? 0 : Math.max(Math.round(size * (pile ? PILE_SHARE.review : SHARE.review)), rest - weakWant);
  const review = S.dueIds(state, today, Math.min(rest, reviewQuota), weakCards.filter((x) => x === 'idioms' || x === 'collocation' || x === 'word-form').map((x) => CARD_KINDS[x])).map((id) => make(id, 'review')).filter(Boolean);
  for (const it of review) used.add(it.id);

  // слабые места: 1–3 вида по 2–3 разных предложения
  const weak = [], weakParts = [];
  let room = Math.min(size - 2 * freshItems.length - probeN - review.length, review.length >= reviewQuota ? Math.max(weakWant, rest - review.length) : pile ? weakWant : MAX_KINDS * PER_KIND[1]);
  const kinds = Math.min(MAX_KINDS, weakList.length, Math.max(1, Math.floor(room / PER_KIND[0])));
  for (const { id: kind } of weakList) {
    // у вида могло не найтись столько предложений: свободные места достаются следующему
    if (room <= 0 || weakParts.length >= MAX_KINDS || (weakParts.length >= kinds && room < PER_KIND[0])) break;
    const want = Math.min(PER_KIND[1], Math.max(PER_KIND[0], Math.ceil(room / Math.max(1, kinds - weakParts.length))), room);
    const got = weakItems(kind, want, ctx);
    if (!got.length) continue;
    for (const it of got) used.add(it.id);
    weak.push(...got);
    room -= got.length;
    weakParts.push({ kind, n: got.length, fresh: got.every((it) => isStepId(it.id) && learner.served[it.id] === undefined) });
  }

  const probes = first
    ? probeItems(probeKinds.slice().sort(() => rng() - 0.5), probeN, ctx)
    : probeItems(probeKinds.slice(today % Math.max(1, probeKinds.length)).concat(probeKinds), probeN, ctx);

  // не набралось (мало просроченного): добавляем то, что подойдёт раньше всего
  const items = [...review, ...weak, ...probes, ...freshItems];
  const short = size - items.length - freshItems.length;
  if (short > 0 && !first) {
    live.filter(([id, c]) => !used.has(id) && c.due > today && c.last < today)
      .map(([id, c]) => ({ id, r: S.retrievability(c, today, k) }))
      .sort((a, b) => a.r - b.r).filter((x) => x.r < 0.95).slice(0, short)
      .forEach(({ id }) => { const it = make(id, 'review'); if (it) { used.add(id); items.push(it); } });
    const still = size - items.length - freshItems.length;
    if (still > 0) items.push(...probeItems(probeKinds, still, ctx));
  }

  const base = arrange(items, rng);
  easeEnds(base, (it) => (state.cards[it.id] ? S.retrievability(state.cards[it.id], today, k) : 0));
  const ordered = withRepeats(base, rng);

  const count = (role) => ordered.filter((x) => x.role === role).length;
  const overdue = new Set(dueAll.map(([id]) => id));
  const planned = ordered.filter((x) => x.role === 'review' && overdue.has(x.id));
  const exercise = (x) => isStepId(x.id) || x.id.startsWith('r:');
  const why = explain({ first, due: dueWords.length, words: planned.filter((x) => !exercise(x)).length, exercises: planned.filter(exercise).length, exDue: dueAll.length - dueWords.length, weakParts, learner, today, noFresh: !first && room0to1 < 1 && !count('new'), lowAccuracy, newN: count('new') });
  return {
    items: ordered,
    parts: { review: count('review'), weak: count('weak'), probe: count('probe'), new: count('new'), again: count('again'), kinds: weakParts },
    why,
    minutes: ordered.length ? Math.max(1, Math.round((ordered.length * (learner.sec || DEFAULT_SEC)) / 60)) : 0,
  };
}

/** Ошибка возвращается один раз через 4+ задания (в расписание не влияет). Меняет items; i — где ошиблись. */
export function requeue(items, i) {
  const it = items[i];
  if (it.retry) return false;
  items.splice(Math.min(items.length, i + 1 + RETRY_AFTER), 0, { ...it, retry: true });
  return true;
}
