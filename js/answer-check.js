// Проверка ответов, набранных с клавиатуры (transform, cloze, wordform, translate и перевод фраз). Чистые функции без DOM.
// Что прощаем всегда: регистр, лишние пробелы, конечную пунктуацию, вид кавычек и апострофов, сокращения (don’t = do not).
// Опечатку в одну букву прощает только перевод (typo: true), и только в слове от 6 букв. Орфография в cloze/wordform/transform
// — часть навыка, там опечатки не прощаются.
// В допустимых ответах sb / sth / sb’s — любые слова (от нуля до трёх) на их месте: так сверяются фразы и идиомы.

const QUOTES = /[“”«»"]/g;
const APOS = /[’‘`´ʼ]/g;
const PUNCT = /[.,!?;:()[\]{}…—–]/g;

/** Слова строки: строчные, без пунктуации и кавычек, апостроф внутри слова — прямой. */
export function words(s) {
  return String(s ?? '').toLowerCase().replace(/\b([ap])\.m\./g, '$1m').replace(APOS, "'").replace(QUOTES, ' ').replace(PUNCT, ' ')
    .split(/\s+/).map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);
}
/** Строка в канонической форме: слова через один пробел. */
export const normalize = (s) => words(s).join(' ');

// ---------- сокращения ----------
const AUX = new Set(['is', 'are', 'was', 'were', 'do', 'does', 'did', 'have', 'has', 'had', 'would', 'could', 'should', 'must', 'need', 'might', 'ought', 'dare']);
const WHOLE = { "won't": ['will not'], "can't": ['can not'], cannot: ['can not'], "shan't": ['shall not'], "let's": ['let us'], "y'all": ["y'all"] };
const S_HEADS = new Set(['i', 'he', 'she', 'it', 'that', 'there', 'here', 'what', 'who', 'where', 'how', 'when', 'why', 'everyone', 'someone', 'everything', 'nothing', 'something', 'everybody', 'somebody']);
const SUFFIX = { "'m": ['am'], "'re": ['are'], "'ve": ['have'], "'ll": ['will'] };

/** Варианты слова после раскрытия сокращения (массив строк из одного или двух слов). */
function expandWord(w) {
  if (WHOLE[w]) return WHOLE[w];
  if (w.endsWith("n't") && w.length > 3) {
    const base = w.slice(0, -3);
    return AUX.has(base) ? [`${base} not`] : [w];
  }
  const m = w.match(/^(.+?)('m|'re|'ve|'ll|'d|'s)$/);
  if (!m) return [w];
  const [, head, suf] = m;
  if (SUFFIX[suf]) return [`${head} ${SUFFIX[suf][0]}`];
  if (suf === "'d") return [`${head} would`, `${head} had`];
  return S_HEADS.has(head) ? [`${head} is`, `${head} has`] : [w]; // 's после существительного — принадлежность
}

/** Все варианты строки как массивы слов: сокращения раскрыты (’d и ’s неоднозначны — оба варианта). */
export function variants(s) {
  let out = [[]];
  for (const w of words(s)) {
    const alts = expandWord(w);
    out = out.flatMap((pre) => alts.map((a) => pre.concat(a.split(' '))));
    if (out.length > 64) out = out.slice(0, 64);
  }
  return out;
}

// ---------- сверка со словами-заменителями sb / sth ----------
const isWild = (w) => /^(sb|sth)('s)?$/.test(w);
const WILD_MAX = 3;
/** Совпадают ли слова ученика со словами ответа (sb/sth в ответе заменяют от 0 до 3 любых слов). */
export function sameWords(user, answer) {
  const memo = new Map();
  const go = (i, j) => {
    const key = i * 1000 + j;
    if (memo.has(key)) return memo.get(key);
    let r;
    if (j === answer.length) r = i === user.length;
    else if (isWild(answer[j])) {
      r = false;
      for (let k = 0; k <= WILD_MAX && i + k <= user.length && !r; k++) r = go(i + k, j + 1);
    } else r = i < user.length && user[i] === answer[j] && go(i + 1, j + 1);
    memo.set(key, r);
    return r;
  };
  return go(0, 0);
}

/** Строка ученика совпадает с одним из ответов (с учётом сокращений). Возвращает найденный ответ или null. */
export function matchAny(input, answers) {
  const uv = variants(input);
  if (!uv.length || !uv[0].length) return null;
  for (const a of answers) {
    const av = variants(a);
    if (uv.some((u) => av.some((x) => sameWords(u, x)))) return a;
  }
  return null;
}

// ---------- опечатки ----------
/** Расстояние Левенштейна. */
export function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
export const TYPO_MIN_LEN = 6;

/** Ответ верен с одной опечаткой: отличается ровно одно слово, на одну букву, и в правильном слове от 6 букв. { got, want } или null. */
export function findTypo(input, answers) {
  const uv = variants(input);
  for (const a of answers) {
    for (const x of variants(a)) {
      if (x.some(isWild)) continue;
      for (const u of uv) {
        if (u.length !== x.length) continue;
        const diff = u.map((w, i) => i).filter((i) => u[i] !== x[i]);
        if (diff.length === 1 && x[diff[0]].length >= TYPO_MIN_LEN && lev(u[diff[0]], x[diff[0]]) === 1) return { got: u[diff[0]], want: x[diff[0]] };
      }
    }
  }
  return null;
}

// ---------- ближайший ответ и подсветка различий ----------
const keyOf = (w) => normalize(w);
/** Слова строки как есть (с регистром и знаками) и их ключи для сверки. */
const shownWords = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).map((t) => ({ t, k: keyOf(t) }));

/** Пословное сопоставление (наибольшая общая подпоследовательность): какие слова совпали. */
export function wordDiff(input, answer) {
  const u = shownWords(input), a = shownWords(answer);
  const n = u.length, m = a.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    L[i][j] = u[i].k === a[j].k ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  }
  const user = u.map((x) => ({ t: x.t, ok: false })), right = a.map((x) => ({ t: x.t, ok: false }));
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (u[i].k === a[j].k) { user[i].ok = true; right[j].ok = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  return { user, answer: right, same: L[0][0] };
}

/** Допустимый ответ, ближайший к вводу (по числу совпавших слов, затем по длине). */
export function nearest(input, answers) {
  let best = null;
  for (const a of answers) {
    const d = wordDiff(input, a);
    const gap = Math.abs(shownWords(a).length - shownWords(input).length);
    if (!best || d.same > best.d.same || (d.same === best.d.same && gap < best.gap)) best = { a, d, gap };
  }
  return best ? { answer: best.a, diff: best.d } : null;
}

// ---------- проверка шага ----------
/** Список допустимых ответов шага. */
export const answersOf = (step) => step.answers ?? [];

// ---------- напечатанные начало и конец ----------
/** Напечатанные вокруг поля начало и конец: transform — before / after, cloze и wordform — текст до и после «___». */
export function sidesOf(step) {
  if (step.goal === 'transform') return { pre: step.before ?? '', post: step.after ?? '' };
  if ((step.goal === 'cloze' || step.goal === 'wordform') && typeof step.text === 'string') {
    const [a, b] = step.text.split('___');
    return { pre: a ?? '', post: b ?? '' };
  }
  return { pre: '', post: '' };
}
const sameList = (a, b) => a.length === b.length && a.every((w, i) => w === b[i]);

/**
 * Срезать с ввода ученика начало и конец, которые уже напечатаны вокруг поля (регистр, пробелы и знаки не важны).
 * → { tokens, pre, post, core } — слова ввода, сколько слов срезано с начала и с конца, остаток строкой.
 */
export function stripSides(step, input) {
  const tokens = String(input ?? '').trim().split(/\s+/).filter(Boolean);
  const { pre, post } = sidesOf(step);
  const pw = words(pre), sw = words(post);
  const wordsOf = (arr) => words(arr.join(' '));
  let p = 0, s = 0;
  if (pw.length) for (let i = 1; i <= tokens.length; i++) {
    const ws = wordsOf(tokens.slice(0, i));
    if (ws.length > pw.length) break;
    if (sameList(ws, pw)) { p = i; break; }
  }
  if (sw.length) for (let k = 1; k + p <= tokens.length; k++) {
    const ws = wordsOf(tokens.slice(tokens.length - k));
    if (ws.length > sw.length) break;
    if (sameList(ws, sw)) { s = k; break; }
  }
  return { tokens, pre: p, post: s, core: tokens.slice(p, tokens.length - s).join(' ') };
}

/**
 * Проверить ответ на шаг (transform / cloze / wordform / translate или карточка-перевод).
 * Если ученик напечатал и готовое начало или конец, они срезаются: сначала сверяется ввод как есть, потом остаток.
 * → { ok, typo: { got, want } | null, best, diff, keyMissing, core }
 * ok — засчитано; typo — засчитано с опечаткой (только translate); best/diff — для неверного ответа; core — ввод без начала и конца.
 */
export function checkAnswer(step, input) {
  const answers = answersOf(step);
  const sd = stripSides(step, input);
  const cuts = sd.pre || sd.post
    ? [...new Set([input, sd.tokens.slice(sd.pre).join(' '), sd.tokens.slice(0, sd.tokens.length - sd.post).join(' '), sd.core])]
    : [input];
  for (const c of cuts) {
    const hit = matchAny(c, answers);
    if (hit) return { ok: true, typo: null, best: hit, diff: null, keyMissing: false, core: sd.core };
  }
  const base = sd.core || String(input ?? '');
  const typo = step.goal === 'translate' ? findTypo(base, answers) : null;
  if (typo) return { ok: true, typo, best: null, diff: null, keyMissing: false, core: sd.core };
  const near = nearest(base, answers);
  const keyMissing = step.goal === 'transform' && !!step.key && !words(input).includes(step.key.toLowerCase());
  return { ok: false, typo: null, best: near?.answer ?? answers[0] ?? '', diff: near?.diff ?? null, keyMissing, core: sd.core };
}

// ---------- фразы и идиомы: «touch base (with sb)», «chase sb/sth up», «a / b» ----------
/** Раскрыть запись en в допустимые ответы: варианты через «/», необязательное в скобках. */
export function expandPhrase(en) {
  const flat = String(en).replace(/\bsb\/sth\b|\bsth\/sb\b/g, 'sb');
  const out = new Set();
  const optional = (s) => {
    const m = s.match(/\(([^()]*)\)/);
    if (!m) return [s];
    const rest = (inner) => optional(s.slice(0, m.index) + inner + s.slice(m.index + m[0].length));
    return [...rest(m[1]), ...rest('')];
  };
  for (const part of flat.split('/')) for (const v of optional(part)) {
    const t = v.replace(/\s+/g, ' ').trim();
    if (t) out.add(t);
  }
  return [...out];
}
