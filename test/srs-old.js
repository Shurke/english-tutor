// Фикстура: js/srs.js из main до «тренера» (без изменений). Проверяет, что старое приложение читает новое сохранение; нужна и симуляции.
// Интервальные повторения (система Лейтнера). Чистый модуль без DOM: его проверяет test/srs.js.
// Состояние хранится в localStorage под ключом KEY (префикс english-tutor-).
//
// Карточка: { box, due, seen, lapses, last }
//   box    — коробка 1..7 (индекс в INTERVALS); коробки 0 нет: карточка появляется в коробке 1 после знакомства со словом;
//   due    — номер ЛОКАЛЬНОГО дня, когда карточку пора повторить (не UTC: день меняется в полночь по местному времени);
//   seen   — сколько раз карточку повторяли; lapses — сколько раз ошиблись; last — день последнего повторения.
//
// Почему так (выбор и обоснование):
//  • Интервалы 1, 3, 7, 16, 35, 80, 180 дней — растут примерно вдвое-втрое, как в классической схеме Лейтнера, но
//    без длинных «хвостов»: через ~4 месяца карточка уже в последней коробке, а слово из рабочей лексики
//    раз в полгода достаточно освежить. Первое повторение — на следующий день (самая крутая кривая забывания).
//  • Верно — коробка +1. Неверно — сразу коробка 1 (интервал 1 день): слово, которое забыли, надо учить заново,
//    а в маленькой коробке карточки стоят дёшево. Кнопку «легко» не делаем — меньше решений, проще для ежедневной привычки.
//  • «Выучено» = коробка ≥ 5 (интервал ≥ 35 дней): слово пережило несколько повторений с большими паузами.
//  • Новых карточек не больше NEW_PER_DAY в день, сессия повторения — не больше SESSION_MAX карточек;
//    просроченные идут первыми (чем дольше ждёт, тем раньше), внутри одного дня порядок «вперемешку» (по хэшу id и дня).
//  • Источники карточек (слова «w:», идиомы «i:») подключаются через registerSource: движок знает только id.

export const KEY = 'english-tutor-srs';
export const INTERVALS = [0, 1, 3, 7, 16, 35, 80, 180];
export const MAX_BOX = INTERVALS.length - 1;
export const LEARNED_BOX = 5;
export const NEW_PER_DAY = 40;
export const SESSION_MAX = 30;
const DAY_MS = 86400000;

/** Номер локального дня: одинаковый для всех моментов между местными полуночами (переход на летнее время не мешает). */
export function dayOf(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export const fresh = () => ({ cards: {}, newDay: 0, newCount: 0 });

const ID_RE = /^[a-z]{1,8}:\S.{0,78}$/;
const int = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null; };

/** Разобрать сохранённую строку; мусор и неверные поля отбрасываются (карточка с плохими полями пропадает целиком). */
export function load(raw) {
  const s = fresh();
  let d = null;
  try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { d = null; }
  if (!d || typeof d !== 'object' || !d.cards || typeof d.cards !== 'object' || Array.isArray(d.cards)) return s;
  for (const [id, v] of Object.entries(d.cards)) {
    if (!ID_RE.test(id) || !v || typeof v !== 'object') continue;
    const box = int(v.box, 1, MAX_BOX), due = int(v.due, 0, 1e6), seen = int(v.seen ?? 0, 0, 1e6),
      lapses = int(v.lapses ?? 0, 0, 1e6), last = int(v.last ?? 0, 0, 1e6);
    if (box === null || due === null || seen === null || lapses === null || last === null) continue;
    s.cards[id] = { box, due, seen, lapses, last };
  }
  const nd = int(d.newDay, 0, 1e6), nc = int(d.newCount, 0, 1e6);
  if (nd !== null && nc !== null) { s.newDay = nd; s.newCount = nc; }
  return s;
}

// ---------- источники ----------
const sources = new Map();
/** Подключить источник карточек. src: { getItem(id) → объект или undefined, exercise(id, { box, rng }) → упражнение, label(id) → { text, sub } }. */
export function registerSource(prefix, src) { sources.set(prefix, src); }
export const sourceOf = (id) => sources.get(id.slice(0, id.indexOf(':')));
/** Карточка «живая», если её источник подключён и знает такой id (слова могут быть убраны из данных, идиомы подключат позже). */
export const isLive = (id) => !!sourceOf(id)?.getItem(id);

// ---------- действия ----------
const newCard = (today) => ({ box: 1, due: today + INTERVALS[1], seen: 0, lapses: 0, last: today });

/** Сколько новых карточек уже введено сегодня. */
export const newUsed = (state, today) => (state.newDay === today ? state.newCount : 0);
export const newLeft = (state, today) => Math.max(0, NEW_PER_DAY - newUsed(state, today));

/** Ввести карточку после знакомства со словом: коробка 1, первое повторение завтра. Повторный вызов ничего не меняет. */
export function introduce(state, id, today) {
  if (state.cards[id]) return false;
  state.cards[id] = newCard(today);
  if (state.newDay !== today) { state.newDay = today; state.newCount = 0; }
  state.newCount++;
  return true;
}

/** Записать ответ при повторении. Неизвестная карточка заводится сама (в счёт новых за день не идёт). */
export function grade(state, id, ok, today) {
  const c = state.cards[id] ?? (state.cards[id] = newCard(today));
  c.seen++;
  c.last = today;
  if (ok) c.box = Math.min(MAX_BOX, c.box + 1);
  else { c.box = 1; c.lapses++; }
  c.due = today + INTERVALS[c.box];
  return c;
}

/** Слабый верный ответ (синоним вместо слова, затем верный ввод): коробка не растёт и не сбрасывается, повторение — завтра. */
export function hold(state, id, today) {
  const c = state.cards[id] ?? (state.cards[id] = newCard(today));
  c.seen++;
  c.last = today;
  c.due = today + INTERVALS[1];
  return c;
}

// ---------- выборки ----------
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const liveEntries = (state, prefix = '') => Object.entries(state.cards).filter(([id]) => id.startsWith(prefix) && isLive(id));

/** Сколько карточек пора повторить (всего, без лимита сессии). */
export const dueCount = (state, today) => liveEntries(state).filter(([, c]) => c.due <= today).length;

/** Карточки к повторению: просроченные первыми, дальше по дню; в одном дне — вперемешку (стабильно в течение дня). */
export function dueIds(state, today, limit = SESSION_MAX) {
  return liveEntries(state)
    .filter(([, c]) => c.due <= today)
    .sort((a, b) => a[1].due - b[1].due || hash(a[0] + today) - hash(b[0] + today) || (a[0] < b[0] ? -1 : 1))
    .slice(0, limit)
    .map(([id]) => id);
}

/** Сводка: всего карточек, выучено (коробка ≥ LEARNED_BOX), в процессе, на сегодня (с просроченными), на завтра.
 *  prefix — только карточки одного источника («w:», «i:»); без него — все. */
export function stats(state, today, prefix = '') {
  const r = { total: 0, learned: 0, learning: 0, dueToday: 0, dueTomorrow: 0 };
  for (const [, c] of liveEntries(state, prefix)) {
    r.total++;
    if (c.box >= LEARNED_BOX) r.learned++; else r.learning++;
    if (c.due <= today) r.dueToday++;
    else if (c.due === today + 1) r.dueTomorrow++;
  }
  return r;
}

/** Прогноз: сколько карточек подойдёт в каждый из ближайших days дней (день 0 — сегодня, с просроченными). */
export function forecast(state, today, days) {
  const out = new Array(Math.max(0, days)).fill(0);
  for (const [, c] of liveEntries(state)) {
    const i = Math.max(0, c.due - today);
    if (i < out.length) out[i]++;
  }
  return out;
}

/** Ближайший день после сегодняшнего, когда что-то подойдёт, или null. */
export function nextDueDay(state, today) {
  let best = null;
  for (const [, c] of liveEntries(state)) if (c.due > today && (best === null || c.due < best)) best = c.due;
  return best;
}
