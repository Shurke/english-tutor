// Диктант: подбор предложений, пословное сравнение и разбор ошибок. Чистая логика без DOM (проверяет test/dictation.js).
// Сравнение терпимо к регистру, пунктуации, апострофам, сокращениям (don’t = do not) и цифрам/числам словами (3 = three).
// Артикли, окончания и предлоги не прощаются: в этом и смысл упражнения.
import { words, variants, lev } from './answer-check.js';

export const SESSION = 10;
export const LEVELS = { short: { min: 8, max: 12, label: 'Короткие' }, long: { min: 13, max: 25, label: 'Длинные' } };
export const MIN_WORDS = 8, MAX_WORDS = 25;
export const SEEN_SHARE = 0.7; // доля предложений из того, что ученик уже видел

// ---------- числа ----------
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** Число 0–999 словами (массив слов) или null. */
export function numberWords(n) {
  if (!Number.isInteger(n) || n < 0 || n > 999) return null;
  if (n < 20) return [ONES[n]];
  if (n < 100) return n % 10 ? [TENS[Math.floor(n / 10)], ONES[n % 10]] : [TENS[n / 10]];
  const rest = n % 100;
  return [ONES[Math.floor(n / 100)], 'hundred', ...(rest ? numberWords(rest) : [])];
}

// ---------- слова и их разбор ----------
/** Единицы текста: слова как написаны (t) и их канонические слова (toks). Дефис между буквами = пробел. */
export function units(text) {
  const out = [];
  for (const raw of String(text ?? '').replace(/(\w)[-‐‑](\w)/g, '$1 $2').trim().split(/\s+/)) {
    const ws = words(raw);
    for (const w of ws) {
      let toks, amb = false;
      if (/^\d{1,3}$/.test(w)) toks = numberWords(Number(w));
      else {
        const vs = variants(w);
        toks = vs[0] ?? [w];
        amb = vs.length > 1; // 's и 'd: is/has, would/had
      }
      out.push({ t: ws.length === 1 ? raw : w, toks, amb });
    }
  }
  return out;
}

const AMB = [new Set(['is', 'has']), new Set(['would', 'had'])];
const same = (a, b) => a.k === b.k || ((a.amb || b.amb) && AMB.some((g) => g.has(a.k) && g.has(b.k)));

/** Слова в разных формах: общая основа без -s, -es, -ed, -d, -ing, -ly, y/ies. */
const stem = (w) => w.replace(/(ies|ied)$/, 'y').replace(/(ing|ed|es|ly|s|d)$/, '');
export const ARTICLES = new Set(['a', 'an', 'the']);
export const PREPOSITIONS = new Set(['in', 'on', 'at', 'to', 'of', 'for', 'with', 'by', 'from', 'about', 'into', 'onto', 'over', 'under', 'between', 'through', 'during',
  'after', 'before', 'up', 'down', 'out', 'off', 'around', 'across', 'against', 'among', 'within', 'without', 'until', 'since', 'toward', 'towards', 'behind', 'beyond', 'per', 'via']);

/** Вид ошибки: article | preposition | ending | other. got и want — слова (одно из них может быть пустым). */
export function classify(got, want) {
  const a = got || '', b = want || '';
  if (ARTICLES.has(a) || ARTICLES.has(b)) return 'article';
  if (PREPOSITIONS.has(a) || PREPOSITIONS.has(b)) return 'preposition';
  if (a && b && a !== b) {
    const sa = stem(a), sb = stem(b);
    if (sa.length >= 2 && sa === sb) return 'ending';
    if (a.length >= 4 && b.length >= 4 && lev(a, b) <= 2 && (a.startsWith(b) || b.startsWith(a))) return 'ending';
  }
  return 'other';
}
export const ERROR_LABELS = { article: 'Артикли', ending: 'Окончания слов', preposition: 'Предлоги', other: 'Другие слова' };
export const ERROR_TYPES = Object.keys(ERROR_LABELS);

/**
 * Сравнить набранное с эталоном пословно.
 * → { score 0..1, target: [{ t, st }], user: [{ t, st }], errors: [{ type, kind, got, want }], perfect }
 * st слова: ok | wrong (не то слово) | missing (в эталоне есть, ученик пропустил) | extra (лишнее у ученика).
 * kind ошибки: wrong | missing | extra.
 */
export function compare(typed, target) {
  const U = units(typed), T = units(target);
  const ut = [], tt = [];
  U.forEach((u, i) => u.toks.forEach((k) => ut.push({ k, i, amb: u.amb })));
  T.forEach((u, i) => u.toks.forEach((k) => tt.push({ k, i, amb: u.amb })));
  const n = ut.length, m = tt.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    L[i][j] = same(ut[i], tt[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  }
  const uSt = ut.map(() => 'extra'), tSt = tt.map(() => 'missing');
  const errors = [];
  let gapU = [], gapT = [];
  const flush = () => {
    const k = Math.min(gapU.length, gapT.length);
    for (let x = 0; x < k; x++) {
      uSt[gapU[x]] = 'wrong'; tSt[gapT[x]] = 'wrong';
      errors.push({ kind: 'wrong', got: ut[gapU[x]].k, want: tt[gapT[x]].k, type: classify(ut[gapU[x]].k, tt[gapT[x]].k) });
    }
    for (const x of gapU.slice(k)) errors.push({ kind: 'extra', got: ut[x].k, want: '', type: classify(ut[x].k, '') });
    for (const x of gapT.slice(k)) errors.push({ kind: 'missing', got: '', want: tt[x].k, type: classify('', tt[x].k) });
    gapU = []; gapT = [];
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (same(ut[i], tt[j]) && L[i][j] === L[i + 1][j + 1] + 1) { flush(); uSt[i] = 'ok'; tSt[j] = 'ok'; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) gapU.push(i++); else gapT.push(j++);
  }
  while (i < n) gapU.push(i++);
  while (j < m) gapT.push(j++);
  flush();
  // слово — «верно», только если верны все его части; иначе берём самую тяжёлую
  const RANK = { ok: 0, extra: 1, missing: 1, wrong: 2 };
  const fold = (units_, toks, st) => units_.map((u, idx) => {
    let s = 'ok';
    toks.forEach((tk, x) => { if (tk.i === idx && RANK[st[x]] >= RANK[s] && st[x] !== 'ok') s = st[x]; });
    return { t: u.t, st: s };
  });
  const user = fold(U, ut, uSt), tgt = fold(T, tt, tSt);
  const denom = Math.max(n, m); // считаем слова после раскрытия сокращений: don’t и do not — одно и то же
  return { score: denom ? L[0][0] / denom : 0, target: tgt, user, errors, perfect: !errors.length && m > 0 };
}

// ---------- итог сессии ----------
/** results — массив результатов compare(). → { avg (0..1), count, perfect, top: [{ type, label, n }] } (по убыванию числа ошибок). */
export function summarize(results) {
  const count = results.length;
  const avg = count ? results.reduce((s, r) => s + r.score, 0) / count : 0;
  const tally = Object.fromEntries(ERROR_TYPES.map((t) => [t, 0]));
  for (const r of results) for (const e of r.errors) tally[e.type]++;
  const top = ERROR_TYPES.map((type) => ({ type, label: ERROR_LABELS[type], n: tally[type] })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return { avg, count, perfect: results.filter((r) => r.perfect).length, top };
}
export const percent = (x) => `${Math.round(x * 100)}%`;

// ---------- материал ----------
/** Годится ли предложение для диктанта: 8–25 слов, одно предложение, без имён собственных и странных знаков. */
export function suitable(text) {
  const t = String(text ?? '').trim();
  const n = words(t).length;
  if (n < MIN_WORDS || n > MAX_WORDS) return false;
  if (/[_/\\()[\]{}<>@#*=+|~]|\bsb\b|\bsth\b|\.\.\./.test(t)) return false;
  if (/[.!?]["”’']?\s+\S/.test(t.replace(/\b(Mr|Mrs|Ms|Dr)\./g, ''))) return false; // два предложения и больше
  if (/\d{4}|\d[.,:]\d|%|\$|€|£/.test(t)) return false; // годы, суммы и время трудно писать на слух
  // заглавное слово не в начале предложения (кроме I): имена, города, компании, дни и месяцы
  const toks = t.split(/\s+/);
  for (let i = 1; i < toks.length; i++) {
    const w = toks[i].replace(/^[“"‘'(]+/, '');
    if (/^[A-Z]/.test(w) && !/^I(['’]|$|[.,!?;:])/.test(w) && !/[.!?]$/.test(toks[i - 1])) return false;
  }
  return true;
}

const htmlText = (s) => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

/** Верные примеры из теории урока: <li class="good">…</li> в шагах read. */
export function lessonExamples(lesson) {
  const out = [];
  for (const step of lesson.steps) {
    if (step.goal !== 'read') continue;
    for (const m of step.text.matchAll(/<li class="good">([\s\S]*?)<\/li>/g)) out.push(htmlText(m[1]));
  }
  return out;
}

/**
 * Собрать материал из источников: [{ id, text, ru, seen }]. Источники — массивы { key, ex, exRu } и уроки.
 * Одно предложение берётся один раз (без учёта регистра и пунктуации).
 */
export function buildPool({ cards = [], lessons = [] }) {
  const pool = [], used = new Set();
  const add = (id, text, ru, seen) => {
    const key = words(text).join(' ');
    if (used.has(key) || !suitable(text)) return;
    used.add(key);
    pool.push({ id, text: text.trim(), ru: ru || '', seen: !!seen });
  };
  for (const c of cards) add(c.key, c.ex ?? '', c.exRu, c.seen);
  for (const l of lessons) lessonExamples(l).forEach((t, i) => add(`l:${l.id}:${i}`, t, '', l.seen));
  return pool;
}

/** Выбрать count предложений нужной длины; примерно SEEN_SHARE — из того, что ученик уже видел. rng — функция 0..1. */
export function pick(pool, { level = 'short', count = SESSION, rng = Math.random }) {
  const { min, max } = LEVELS[level] ?? LEVELS.short;
  const ok = pool.filter((x) => { const n = words(x.text).length; return n >= min && n <= max; });
  const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const seen = shuffle(ok.filter((x) => x.seen)), fresh = shuffle(ok.filter((x) => !x.seen));
  const wantSeen = Math.min(seen.length, Math.round(count * SEEN_SHARE));
  let chosen = [...seen.slice(0, wantSeen), ...fresh.slice(0, count - wantSeen)];
  if (chosen.length < count) chosen = [...chosen, ...seen.slice(wantSeen).slice(0, count - chosen.length)];
  return shuffle(chosen).slice(0, count);
}
