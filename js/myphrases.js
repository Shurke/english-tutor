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
import { expandPhrase } from './answer-check.js';

export const KEY = 'english-tutor-my';
export const MY_NEW_PER_DAY = 20;
export const MAX_CARDS = 1000;
export const TYPED_BOX = 3; // с этой коробки карточка спрашивается вводом с клавиатуры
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
 * Задание из карточки. Коробка 1 — вспомнить фразу по русскому («Вы писали: …», если карточка из ошибки);
 * с коробки 2 и если в примере есть сама фраза — пример с пропуском. Ответ: «Показать ответ» → «Помню / Не помню».
 * С коробки 3 (TYPED_BOX) — перевод набором: русское → набрать en (режим translate из answer-check, опечатка в одну букву прощается).
 */
export function makeExercise(id, { box = 1 } = {}) {
  const c = getCard(id);
  if (!c) return null;
  const sub = c.wrong ? `Вы писали: ${c.wrong}` : null;
  const reveal = { title: c.en, ru: c.ru, ex: c.ex, parts: clozeOf(c), exRu: '', speak: c.en };
  const f = box >= 2 ? clozeOf(c) : null;
  if (box >= TYPED_BOX) {
    const note = c.wrong ? `Вы писали: ${c.wrong}` : null;
    return { id, type: 'step', kind: 'typed', item: c, step: { goal: 'translate', ru: c.ru, answers: expandPhrase(c.en), shown: c.en, note } };
  }
  const base = { id, kind: 'recall', type: 'recall', item: c, reveal };
  if (f) return { ...base, kind: 'cloze', prompt: 'Вспомните пропущенное в примере', stem: c.ru, stemLang: 'ru', stemSub: sub, sentence: { before: f.before, after: f.after } };
  return { ...base, prompt: 'Вспомните фразу по-английски', stem: c.ru, stemLang: 'ru', stemSub: sub };
}

S.registerSource('u', {
  getItem: getCard,
  exercise: (id, { box = 1 } = {}) => makeExercise(id, { box }),
  label: (id) => { const c = getCard(id); return c ? { text: c.en, sub: c.ru } : null; },
});

// Старые и новые карточки сразу доступны в повторениях при каждой загрузке модуля.
syncNow();
