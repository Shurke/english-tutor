// Модуль «Идиомы»: темы-колоды, поиск выражения в примере и упражнения. Чистая логика без DOM (проверяет test/idioms-ui.js).
// Данные — js/data/idioms.js (формат в COURSE.md). Единицы попадают в повторения как карточки «i:<id>» (источник регистрируется ниже).
import IDIOMS, { THEMES } from './data/idioms.js';
import { registerSource, LEARNED_BOX } from './srs.js';
import { formsOf, shuffle, overlaps, sameRu } from './words.js';
import { toTyped, registerPool } from './recall.js';

export { THEMES };
export const iid = (id) => 'i:' + id;
const BY_ID = new Map(IDIOMS.map((x) => [iid(x.id), { ...x, key: iid(x.id) }]));
export const getIdiom = (id) => BY_ID.get(id);
export const totalIdioms = () => BY_ID.size;

export const KIND_LABEL = { idiom: 'идиома', phrasal: 'фразовый глагол', phrase: 'фраза письма' };
export const STYLE = {
  email: { label: 'Уместно в письме', why: 'Такую фразу можно писать в рабочем письме.' },
  spoken: { label: 'Только в разговоре', why: 'В письме звучит фамильярно или жаргонно: годится для разговора и чата.' },
  formal: { label: 'Официально', why: 'Официальный стиль: для писем внешним партнёрам, клиентам, руководству. С коллегой в чате прозвучит слишком чопорно.' },
};
export const STYLES = ['email', 'spoken', 'formal'];
export const styleText = (s) => STYLE[s].label;

/** Темы как колоды: одна тема — одна колода (id колоды = id темы). */
export const decks = () => THEMES.map((t, i) => ({ ...t, n: i + 1, ids: IDIOMS.filter((x) => x.theme === t.id).map((x) => iid(x.id)) }));
export const deckById = (id) => decks().find((d) => d.id === id);
export function deckProgress(state, deck) {
  let introduced = 0, learned = 0;
  for (const id of deck.ids) { const c = state.cards[id]; if (c) { introduced++; if (c.box >= LEARNED_BOX) learned++; } }
  return { introduced, learned, total: deck.ids.length };
}

// ---------- где в примере сама идиома ----------
// Ключи единицы — слова из en без скобок и без sb/sth/артиклей. В примере ищем кучку слов, покрывающую все ключи
// (допускаем до двух «чужих» слов между ними: fit sb in → «fitting me in»), и выделяем её от первого до последнего слова.
const SKIP = new Set(['a', 'an', 'the', 'sb', 'sth', 'sbs', 'be', 'is', 'one', 'someone', 'something']);
const IRREGULAR = {
  go: ['went', 'gone'], get: ['got', 'gotten'], come: ['came'], run: ['ran'], bring: ['brought'], take: ['took', 'taken'],
  keep: ['kept'], fall: ['fell', 'fallen'], hold: ['held'], give: ['gave', 'given'], see: ['saw', 'seen'], catch: ['caught'],
  strike: ['struck'], drive: ['drove', 'driven'], bear: ['bore', 'borne'], break: ['broke', 'broken'], sit: ['sat'],
  leave: ['left'], shoot: ['shot'], think: ['thought'], find: ['found'], send: ['sent'], build: ['built'], make: ['made'],
  put: ['putting'], set: ['setting'], cut: ['cutting'], hit: ['hitting'], lose: ['lost'], mean: ['meant'], say: ['said'],
  tell: ['told'], speak: ['spoke', 'spoken'], write: ['wrote', 'written'], know: ['knew', 'known'], do: ['did', 'done', 'does'],
  have: ['had', 'has'], be: ['was', 'were', 'been'], draw: ['drew', 'drawn'], throw: ['threw', 'thrown'], pay: ['paid'],
  stand: ['stood'], understand: ['understood'], lead: ['led'], win: ['won'], sell: ['sold'], spend: ['spent'], wind: ['wound'],
};
export const keysOf = (en) => (en.replace(/\([^)]*\)/g, ' ').toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length > 1 && !SKIP.has(w));
const formSet = (key) => new Set([...formsOf(key), ...(IRREGULAR[key] ?? []), ...(key.length > 3 && key.endsWith('s') ? formsOf(key.slice(0, -1)) : [])]);

export function findSpan(ex, en) {
  const keys = [...new Set(keysOf(en))];
  if (!keys.length) return null;
  const sets = keys.map(formSet);
  const toks = [...ex.matchAll(/[A-Za-z]+(?:'[a-z]+)?/g)].map((m) => ({ w: m[0].toLowerCase().replace(/'.*$/, ''), a: m.index, b: m.index + m[0].length }));
  const keyOf = (t) => sets.findIndex((s) => s.has(t.w) || s.has(t.w.replace(/'.*$/, '')));
  let best = null;
  for (let i = 0; i < toks.length; i++) {
    const k0 = keyOf(toks[i]);
    if (k0 < 0) continue;
    const covered = new Set([k0]);
    let last = i;
    for (let j = i + 1; j < toks.length && covered.size < keys.length; j++) {
      if (j - last - 1 > 2) break;
      const k = keyOf(toks[j]);
      if (k >= 0 && !covered.has(k)) { covered.add(k); last = j; }
    }
    if (covered.size === keys.length && (!best || last - i < best.last - best.first)) best = { first: i, last };
  }
  if (!best) return null;
  if ((best.last - best.first + 1) > 0.7 * toks.length) return null; // пропуск съел бы всё предложение
  const a = toks[best.first].a, b = toks[best.last].b;
  return { before: ex.slice(0, a), hit: ex.slice(a, b), after: ex.slice(b) };
}

// ---------- частица фразового глагола ----------
const PARTICLES = new Set(['up', 'down', 'out', 'in', 'on', 'off', 'over', 'through', 'back', 'around', 'away', 'forward', 'along', 'ahead', 'aside',
  'with', 'into', 'to', 'for', 'across', 'apart', 'by', 'after', 'about', 'against', 'at', 'from', 'of', 'together', 'under', 'onto', 'behind']);

/** follow up → { stem: 'follow ___', answer: 'up' }; pencil sth in → { stem: 'pencil sth ___', answer: 'in' }. Нет частицы → null. */
export function particleOf(en) {
  const toks = en.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/);
  let end = toks.length;
  while (end > 1 && /^(sb|sth|sb's|sth's)$/i.test(toks[end - 1])) end--;
  let start = end;
  while (start > 1 && PARTICLES.has(toks[start - 1].toLowerCase())) start--;
  if (start === end || start < 1 || /^(sb|sth)/i.test(toks[0])) return null;
  const answer = toks.slice(start, end).join(' ').toLowerCase();
  return { stem: [...toks.slice(0, start), '___', ...toks.slice(end)].join(' '), answer };
}

// ---------- упражнения ----------
// Формат — как у слов (см. js/words.js): choice/type, reveal для карточки после ответа.
export const KINDS = ['en-ru', 'ru-en', 'cloze', 'style', 'particle'];

function revealOf(it, extra = {}) {
  return { title: it.en, ru: it.ru, ex: it.ex, parts: findSpan(it.ex, it.en), exRu: it.exRu, speak: it.en,
    badge: { style: it.style, text: styleText(it.style) }, alt: it.style === 'spoken' ? it.alt : null, note: it.note ?? null, ...extra };
}

function distractors(it, rng, byRu) {
  const pool = shuffle([...BY_ID.values()].filter((x) => x.id !== it.id && x.kind === it.kind), rng);
  const out = [];
  for (const x of pool) {
    if (sameRu(it.ru, x.ru) || out.some((o) => sameRu(o.ru, x.ru))) continue; // общее значение — два верных варианта
    if (byRu && (overlaps(it.ru, x.ru) || out.some((o) => overlaps(o.ru, x.ru)))) continue;
    if (!byRu && out.some((o) => o.en === x.en)) continue;
    out.push(x);
    if (out.length === 3) break;
  }
  return out;
}
const pick = (right, wrong, key, rng) => { const o = shuffle([right, ...wrong], rng); return { options: o.map((x) => x[key]), answer: o.indexOf(right) }; };

export function makeExercise(id, kind, rng = Math.random) {
  const it = getIdiom(id);
  if (!it) return null;
  const base = { id, kind, item: it, reveal: revealOf(it) };
  if (kind === 'cloze') {
    const f = findSpan(it.ex, it.en);
    if (f) return { ...base, type: 'choice', prompt: 'Какое выражение подходит? Варианты — в начальной форме.', stem: null, sentence: { before: f.before, hit: f.hit, after: f.after }, sentenceRu: it.exRu, ...pick(it, distractors(it, rng, false), 'en', rng), optLang: 'en', correct: it.en };
    kind = 'ru-en';
  }
  if (kind === 'style') {
    return { ...base, kind, type: 'choice', prompt: 'Где уместна эта фраза?', stem: it.en, stemLang: 'en', stemSub: it.ru, speak: it.en,
      options: STYLES.map(styleText), answer: STYLES.indexOf(it.style), optLang: 'ru', correct: styleText(it.style),
      reveal: revealOf(it, { why: STYLE[it.style].why }) };
  }
  if (kind === 'particle') {
    const p = it.kind === 'phrasal' ? particleOf(it.en) : null;
    if (p) return { ...base, type: 'type', prompt: 'Впишите частицу или предлог', stem: p.stem, stemLang: 'en', stemSub: it.ru, answer: p.answer, correct: `${p.answer} (${it.en})`,
      hint: `Первая буква: ${p.answer[0]} · букв: ${p.answer.replace(/ /g, '').length}` };
    kind = 'en-ru';
  }
  if (kind === 'en-ru') {
    return { ...base, kind, type: 'choice', prompt: 'Выберите значение', stem: it.en, stemLang: 'en', speak: it.en, ...pick(it, distractors(it, rng, true), 'ru', rng), optLang: 'ru', correct: it.ru };
  }
  return { ...base, kind: 'ru-en', type: 'choice', prompt: 'Выберите выражение', stem: it.ru, stemLang: 'ru', ...pick(it, distractors(it, rng, true), 'en', rng), optLang: 'en', correct: it.en };
}

/** Тип упражнения для повторения: низкие коробки — значение, средние — вставить в пример, высокие — стиль и частица. */
export function kindForBox(box, rng = Math.random, it = null) {
  if (box <= 1) return rng() < 0.5 ? 'en-ru' : 'ru-en';
  if (box === 2) return rng() < 0.5 ? 'ru-en' : 'cloze';
  const r = rng();
  if (it?.kind === 'phrasal' && box >= 4 && r < 0.6 && particleOf(it.en)) return 'particle';
  if (it && it.style !== 'email' && r < 0.5) return 'style';
  return r < 0.8 ? 'cloze' : (it?.kind === 'phrasal' && particleOf(it.en) ? 'particle' : 'style');
}

registerPool(() => [...BY_ID.values()]);
registerSource('i', {
  getItem: getIdiom,
  exercise: (id, { box = 1, rng = Math.random } = {}) => toTyped(makeExercise(id, kindForBox(box, rng, getIdiom(id)), rng), box, getIdiom(id)),
  label: (id) => { const it = getIdiom(id); return it ? { text: it.en, sub: it.ru } : null; },
});
