// «Мои фразы»: собственные карточки ученика (из рабочих писем и разбора ошибок) и их источник повторений «u:<id>».
// Логика без DOM (проверяет test/myphrases.js). Хранение — localStorage, ключ english-tutor-my: массив карточек, новые первыми.
//
// Карточка: { id: 'u:<время в 36-ричной>', en, ru, ex, wrong, created (мс), intro? }
//   en — фраза (обязательно), ru — перевод или пояснение (обязательно), ex — пример, wrong — «как я написал неправильно»,
//   intro — номер дня, когда карточка попала в повторения (нужен для лимита MY_NEW_PER_DAY, не показывается).
// Новая карточка сразу получает срок «сегодня» (коробка 1), в общий лимит новых карточек за день (S.NEW_PER_DAY) не входит;
// своих карточек в повторения за день заходит не больше MY_NEW_PER_DAY, остальные ждут следующего дня.
import * as S from './srs.js';
import { getState, saveState, today } from './srs-store.js';
import { findSpan } from './idioms.js';
import { plural } from './dom.js';
import { shuffle, typable, TYPED_FROM } from './words.js';
import { recallStep, registerPool } from './recall.js';
import PHRASES from './data/phrases.js';

export const KEY = 'english-tutor-my';
export const MY_NEW_PER_DAY = 20;
export const MAX_CARDS = 1000;
export const LIMITS = { en: 200, ru: 300, ex: 400, wrong: 200 };

const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** Ключ для поиска дублей: без регистра, пробелов по краям и лишних пробелов внутри. */
export const dupKey = (en) => String(en ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Разобрать сохранённую строку. Мусор и карточки без en или ru отбрасываются; повторяющиеся id и en не дублируются. */
export function load(raw) {
  let a = null;
  try { a = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { a = null; }
  if (!Array.isArray(a)) return [];
  const ids = new Set(), keys = new Set(), out = [];
  for (const c of a) {
    if (!c || typeof c !== 'object') continue;
    const en = str(c.en, LIMITS.en), ru = str(c.ru, LIMITS.ru);
    const id = typeof c.id === 'string' && /^u:[0-9a-z]{1,40}$/.test(c.id) ? c.id : null;
    if (!en || !ru || !id || ids.has(id) || keys.has(dupKey(en))) continue;
    const created = Number(c.created);
    const card = { id, en, ru, ex: str(c.ex, LIMITS.ex), wrong: str(c.wrong, LIMITS.wrong), created: Number.isFinite(created) ? created : 0 };
    if (Number.isFinite(Number(c.intro)) && c.intro != null) card.intro = Math.round(Number(c.intro));
    ids.add(id); keys.add(dupKey(en)); out.push(card);
    if (out.length >= MAX_CARDS) break;
  }
  return out.sort((x, y) => y.created - x.created);
}

/** Проверить поля формы: { ok, fields } или { ok: false, error, field }. */
export function validate(f) {
  const fields = { en: str(f?.en, 1e4), ru: str(f?.ru, 1e4), ex: str(f?.ex, 1e4), wrong: str(f?.wrong, 1e4) };
  for (const k of Object.keys(LIMITS)) if (fields[k].length > LIMITS[k]) return { ok: false, field: k, error: `Слишком длинно: не больше ${LIMITS[k]} знаков.` };
  if (!fields.en) return { ok: false, field: 'en', error: 'Впишите фразу по-английски.' };
  if (!fields.ru) return { ok: false, field: 'ru', error: 'Впишите перевод или пояснение.' };
  return { ok: true, fields };
}

export const hasDuplicate = (list, en, exceptId = null) => list.some((c) => c.id !== exceptId && dupKey(c.en) === dupKey(en));

const newId = (list, now) => {
  let n = now;
  while (list.some((c) => c.id === 'u:' + n.toString(36))) n++;
  return 'u:' + n.toString(36);
};

/** Добавить карточку. { ok, list, card } или { ok: false, error, field, duplicate? }. Список не меняется на месте. */
export function addCard(list, fields, now = Date.now()) {
  const v = validate(fields);
  if (!v.ok) return v;
  if (hasDuplicate(list, v.fields.en)) return { ok: false, field: 'en', duplicate: true, error: 'Уже в ваших фразах.' };
  if (list.length >= MAX_CARDS) return { ok: false, error: `Можно хранить до ${MAX_CARDS} фраз.` };
  const card = { id: newId(list, now), ...v.fields, created: now };
  return { ok: true, card, list: [card, ...list] };
}

export function updateCard(list, id, fields) {
  const i = list.findIndex((c) => c.id === id);
  if (i < 0) return { ok: false, error: 'Карточки больше нет.' };
  const v = validate(fields);
  if (!v.ok) return v;
  if (hasDuplicate(list, v.fields.en, id)) return { ok: false, field: 'en', duplicate: true, error: 'Уже в ваших фразах.' };
  const card = { ...list[i], ...v.fields };
  return { ok: true, card, list: list.map((c, k) => (k === i ? card : c)) };
}

export const removeCard = (list, id) => list.filter((c) => c.id !== id);

/** Поиск по любому полю карточки, без учёта регистра. Пустой запрос — всё. */
export function search(list, q) {
  const s = String(q ?? '').trim().toLowerCase();
  return s ? list.filter((c) => [c.en, c.ru, c.ex, c.wrong].some((t) => t.toLowerCase().includes(s))) : list;
}

// ---------- карточка из замечания проверки текста ----------
/** Предложение вокруг места [start, end) в тексте. */
export function sentenceAround(text, start, end) {
  const before = text.slice(0, start), after = text.slice(end);
  const a = Math.max(before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf('\n')) + 1;
  const m = /[.!?\n]/.exec(after);
  const b = m ? end + m.index + 1 : text.length;
  return { from: a, to: b, text: text.slice(a, b) };
}

/** Поля формы по замечанию: wrong — фрагмент ученика, en — исправление (может быть пустым), ru — пояснение, ex — его предложение с исправлением. */
export function fromIssue(text, issue) {
  const fix = issue.fix ?? '';
  let ex = '';
  if (fix) {
    const s = sentenceAround(text, issue.start, issue.end);
    ex = (text.slice(s.from, issue.start) + fix + text.slice(issue.end, s.to)).replace(/\s+/g, ' ').trim().slice(0, LIMITS.ex);
  }
  return { wrong: String(issue.found ?? '').slice(0, LIMITS.wrong), en: fix.slice(0, LIMITS.en), ru: String(issue.message ?? '').slice(0, LIMITS.ru), ex };
}

// ---------- связь с повторениями ----------
/**
 * Ввести новые карточки в повторения: срок «сегодня», коробка 1, в счётчик новых за день не идёт.
 * За день — не больше limit своих карточек (считая уже введённые сегодня), старые карточки первыми.
 * Меняет list (поле intro) и state; возвращает, сколько карточек введено.
 */
export function syncSrs(list, state, day, limit = MY_NEW_PER_DAY) {
  let used = list.filter((c) => c.intro === day).length, n = 0;
  for (const c of [...list].reverse()) {
    if (state.cards[c.id]) { if (c.intro == null) c.intro = day - 1; continue; }
    if (used >= limit) break;
    state.cards[c.id] = { box: 1, due: day, seen: 0, lapses: 0, last: day };
    c.intro = day; used++; n++;
  }
  return n;
}

/** Сколько фраз и сколько из них пора повторить. */
export function counts(list, state, day) {
  const ids = new Set(list.map((c) => c.id));
  const due = Object.entries(state.cards).filter(([id, c]) => ids.has(id) && c.due <= day).length;
  return { total: list.length, due };
}
export const phrasesWord = (n) => `${n} ${plural(n, 'фраза', 'фразы', 'фраз')}`;
export const countText = ({ total, due }) => `${total} ${plural(total, 'фраза', 'фразы', 'фраз')}, ${due} к повторению`;

// ---------- хранение ----------
let list = null;
export function getCards() {
  if (!list) { try { list = load(localStorage.getItem(KEY)); } catch { list = []; } }
  return list;
}
export const saveCards = (next) => {
  list = next;
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* localStorage недоступен — работаем без сохранения */ }
};

/** Ввести новые карточки в повторения и сохранить, если что-то изменилось. */
export function syncNow() {
  const l = getCards(), state = getState();
  const n = syncSrs(l, state, today());
  if (n) { saveState(); saveCards(l); }
  return n;
}

export function add(fields) {
  const r = addCard(getCards(), fields);
  if (r.ok) { saveCards(r.list); syncNow(); }
  return r;
}
export function update(id, fields) {
  const r = updateCard(getCards(), id, fields);
  if (r.ok) saveCards(r.list);
  return r;
}
export function remove(id) {
  saveCards(removeCard(getCards(), id));
  const state = getState();
  if (state.cards[id]) { delete state.cards[id]; saveState(); }
}

// ---------- упражнения ----------
export const getCard = (id) => getCards().find((c) => c.id === id);

/** Пример с пропуском: только если в примере находится сама фраза. */
export const clozeOf = (c) => (c.ex ? findSpan(c.ex, c.en) : null);

/**
 * Задание из карточки: перевод набором по русскому (опечатка в одну букву прощается), «Вы писали: …» — в пояснении.
 * Длинное предложение дословно не набрать: выбор из вариантов (другие свои фразы и фразы из разговорника).
 */
export function makeExercise(id, { box = 1, rng = Math.random } = {}) {
  const c = getCard(id);
  if (!c) return null;
  const note = c.wrong ? `Вы писали: ${c.wrong}` : null;
  if (typable(c)) return { id, type: 'step', kind: 'typed', item: c, step: recallStep(c, { withExample: box >= TYPED_FROM, note }) };
  const mine = getCards().filter((x) => x.id !== id).map((x) => x.en);
  const wrong = [...shuffle(mine, rng), ...shuffle(PHRASES.map((x) => x.en), rng)].filter((x) => x.toLowerCase() !== c.en.toLowerCase()).slice(0, 3);
  const options = shuffle([c.en, ...wrong], rng);
  return { id, type: 'choice', kind: 'ru-en', item: c, prompt: 'Выберите фразу по-английски', stem: c.ru, stemLang: 'ru', stemSub: note,
    options, answer: options.indexOf(c.en), optLang: 'en', reveal: { title: c.en, ru: c.ru, ex: c.ex, parts: clozeOf(c), exRu: '', speak: c.en } };
}

registerPool(() => getCards());
S.registerSource('u', {
  getItem: getCard,
  exercise: (id, { box, rng } = {}) => makeExercise(id, { box, rng }),
  label: (id) => { const c = getCard(id); return c ? { text: c.en, sub: c.ru } : null; },
});

// Старые и новые карточки сразу доступны в повторениях при каждой загрузке модуля.
syncNow();
