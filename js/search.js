// Поиск по всему: нормализация, индекс и сопоставление. Чистая логика без DOM (проверяет test/search.js).
// Запись: { kind, title, sub, href, more?, hidden? } — по title и sub ищем в первую очередь, по more — тоже, но ниже.
// hidden (сюжет неоткрытой серии) ищется и показывается, только когда entry.open.

/** Нижний регистр, ё=е, без апострофов: «we’ve» = «weve». */
export const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/['’‘ʼ]/g, '');
export const tokensOf = (s) => norm(s).match(/[a-zа-я0-9]+/g) ?? [];
/** Слова записи; у слов через дефис — ещё и слитно («follow-up» находится по «followup»). */
const wordsOf = (s) => [...tokensOf(s), ...(norm(s).match(/[a-zа-я0-9]+(?:-[a-zа-я0-9]+)+/g) ?? []).map((x) => x.replace(/-/g, ''))];

export const TYPO_FROM = 5; // одна опечатка прощается в словах от стольких букв

/** Начинается ли слово с q, если в q одна опечатка: замена, лишняя или пропущенная буква, соседние переставлены. */
export function nearPrefix(w, q) {
  if (w.length < q.length - 1) return false;
  let i = 0;
  while (i < q.length && w[i] === q[i]) i++;
  if (i === q.length) return true;
  const rest = (from, at) => w.startsWith(q.slice(from), at);
  return rest(i + 1, i + 1) || rest(i + 1, i) || rest(i, i + 1) || (w[i] === q[i + 1] && w[i + 1] === q[i] && rest(i + 2, i + 2));
}

// чем меньше, тем лучше: слово целиком, начало слова, внутри, с опечаткой; поле «ещё» и «скрытое» — ниже названия
const EXACT = 0, PREFIX = 1, INSIDE = 3, TYPO = 6, MORE = 2, FIRST = -.5;

export class Index {
  constructor() {
    this.entries = [];
    this.vocab = new Map(); // слово → [номер записи, вес поля, …]
    this.words = null;
  }

  add(entry) {
    const n = this.entries.push(entry) - 1;
    const put = (text, weight) => wordsOf(text).forEach((w, i) => {
      let at = this.vocab.get(w);
      if (!at) { this.vocab.set(w, (at = [])); this.words = null; }
      at.push(n, weight + (!weight && !i ? FIRST : 0));
    });
    put(entry.title, 0);
    put(entry.sub, 0);
    if (entry.more) put(entry.more, MORE);
    if (entry.hidden) put(entry.hidden, -1); // -1: только для открытого
    return entry;
  }

  /** Лучший вес каждой записи для одного слова запроса. */
  match(q) {
    const best = new Map(), fuzzy = q.length >= TYPO_FROM;
    this.words ??= [...this.vocab.keys()];
    for (const w of this.words) {
      const at = w.indexOf(q);
      const tier = at === 0 ? (w.length === q.length ? EXACT : PREFIX) : at > 0 ? INSIDE : fuzzy && nearPrefix(w, q) ? TYPO : -1;
      if (tier < 0) continue;
      const list = this.vocab.get(w);
      for (let i = 0; i < list.length; i += 2) {
        const n = list[i], weight = list[i + 1];
        if (weight === -1 && !this.entries[n].open) continue;
        const score = tier + (weight === -1 ? MORE : weight);
        const was = best.get(n);
        if (was === undefined || score < was) best.set(n, score);
      }
    }
    return best;
  }

  /** Записи, где нашлись все слова запроса: [{ entry, score }]. */
  find(query) {
    const q = tokensOf(query);
    if (!q.length) return [];
    let total = null;
    for (const t of q) {
      const m = this.match(t);
      if (!total) total = m;
      else for (const [n, s] of total) { const x = m.get(n); if (x === undefined) total.delete(n); else total.set(n, s + x); }
    }
    const whole = q.join(' ');
    return [...total].map(([n, score]) => {
      const entry = this.entries[n];
      const name = (entry.key ??= tokensOf(entry.title).join(' '));
      return { entry, score: score + (name === whole ? -3 : name.startsWith(whole) ? -1 : 0) + Math.min(name.length, 60) / 1000 };
    });
  }
}

export const GROUPS = [
  ['word', 'Слова'], ['idiom', 'Идиомы'], ['phrase', 'Фразы'], ['lesson', 'Уроки и разделы'],
  ['text', 'Тексты'], ['story', 'Сериал'], ['setting', 'Настройки'],
];

/**
 * Выдача по нескольким индексам: группы по видам, выше та, где лучше первая находка.
 * В группе не больше per строк, всего не больше max: рисовать длинный список на каждую букву незачем.
 */
export function search(indexes, query, { per = 6, max = 20 } = {}) {
  const found = indexes.flatMap((i) => i.find(query)).sort((a, b) => a.score - b.score);
  const groups = new Map();
  const seen = new Set();
  for (const f of found) {
    // одно слово в нескольких списках — одна строка, с выбранной карточкой (entry.show)
    const entry = f.entry.show ?? f.entry, { score } = f;
    if (seen.has(entry)) continue;
    seen.add(entry);
    let g = groups.get(entry.kind);
    if (!g) groups.set(entry.kind, (g = { kind: entry.kind, title: GROUPS.find(([k]) => k === entry.kind)[1], best: score, items: [] }));
    if (g.items.length < per) g.items.push(entry);
  }
  let left = max;
  return [...groups.values()].map((g) => { const items = g.items.slice(0, left); left -= items.length; return { ...g, items }; }).filter((g) => g.items.length);
}

// ---------- недавние страницы ----------
export const RECENT_MAX = 8;
/** Запись для адреса; у внутренних экранов («…/words») — ближайшая вышестоящая. */
export function entryFor(byHref, hash) {
  const parts = String(hash).split('/');
  while (parts.length > 1) {
    const hit = byHref.get(parts.join('/'));
    if (hit) return hit;
    parts.pop();
  }
  return null;
}
export function recentEntries(byHref, hashes) {
  return [...new Set(hashes.map((x) => entryFor(byHref, x)).map((e) => e?.show ?? e).filter(Boolean))].slice(0, RECENT_MAX);
}
