// Проверка ответов, набранных с клавиатуры (transform, cloze, wordform, translate и перевод фраз). Чистые функции без DOM.
// Что прощаем всегда: регистр, лишние пробелы, конечную пунктуацию, вид кавычек и апострофов, сокращения (don’t = do not).
// Опечатку в одну букву прощает только перевод (typo: true), и только в слове от 6 букв. Орфография в cloze/wordform/transform
// — часть навыка, там опечатки не прощаются.
// Написание British / American, дефисы известных слов и числа — js/normalize-en.js.
// В допустимых ответах sb / sth / sb’s — любые слова (от нуля до трёх) на их месте: так сверяются фразы и идиомы.
// Кроме answers у шага могут быть accept (шаблоны, засчитываются, не показываются сами по себе), also (засчитываются с заметкой), near и traps: { answers, say, exact? };
// формат шаблонов «[a|b c|]» — js/answer-graph.js.
import { canon } from './normalize-en.js';
import { slips } from './grammar-slips.js';
import { compile, accepts, align } from './answer-graph.js';
import { diagnose, typoOk, sameLemma, adverbOf, ELSEWHERE } from './answer-diag.js';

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

/** Варианты одного слова (как оно набрано) списками канонических слов. loose — ’s после существительного ещё и как is / has. */
function wordVariants(w, loose = false) {
  const alts = expandWord(w).map((a) => a.split(' '));
  if (loose && alts.length === 1 && w.endsWith("'s") && alts[0][0] === w) alts.push([w.slice(0, -2), 'is'], [w.slice(0, -2), 'has']);
  return alts.map((a) => a.flatMap(canon));
}

/** Все варианты строки как массивы слов: сокращения раскрыты (’d и ’s неоднозначны — оба варианта). */
export function variants(s, { loose = false } = {}) {
  let out = [[]];
  for (const w of words(s)) {
    const alts = wordVariants(w, loose);
    out = out.flatMap((pre) => alts.map((a) => pre.concat(a)));
    if (out.length > 64) out = out.slice(0, 64);
  }
  return out;
}

// ---------- сверка с ответами ----------
const slotVariants = (slot) => words(slot).reduce((out, w) => out.flatMap((pre) => wordVariants(w).map((a) => pre.concat(a))), [[]]);
const graphs = new Map();
const graphOf = (template) => {
  if (!graphs.has(template)) graphs.set(template, compile(template, slotVariants));
  return graphs.get(template);
};

/** Строка ученика совпадает с одним из ответов или шаблонов. Возвращает найденный или null. */
export function matchAny(input, answers) {
  const uv = variants(input, { loose: true });
  if (!uv.length || !uv[0].length) return null;
  return answers.find((a) => uv.some((u) => accepts(graphOf(a), u))) ?? null;
}

/** Выравнивание с самым близким путём по всем ответам (первые в списке выигрывают при равенстве). */
function closest(input, answers) {
  let best = null;
  for (const u of variants(input, { loose: true })) {
    for (const a of answers) {
      const r = align(graphOf(a), u);
      // при равенстве: больше совпавших слов, затем меньше замен на совсем другое слово
      const same = r.ops.filter((o) => o.op === 'eq').length, other = r.ops.filter((o) => o.op === 'sub' && !sameLemma(o.u, o.a) && !adverbOf(o.u, o.a)).length;
      if (!best || r.cost < best.cost || (r.cost === best.cost && (same > best.same || (same === best.same && other < best.other)))) best = { ...r, same, other, template: a };
    }
  }
  return best;
}

/** Сколько предложений внутри строки заканчивается до последнего. */
const breaks = (s) => (s.match(/[.!?](?=\s+\S)/g) ?? []).length;
const plain = (t) => variants(t)[0].join(' ');

/** Вернуть знаки между словами по образцам из answers: «early our» → «early? Our», «Unfortunately I» → «Unfortunately, I». */
function punctuate(out, answers) {
  const list = out.split(' ');
  for (const a of answers) {
    const w = a.split(/\s+/);
    for (let i = 0; i + 1 < w.length; i++) {
      const mark = w[i].match(/[.,!?;:]$/)?.[0];
      if (!mark) continue;
      const k = list.findIndex((t, j) => j + 1 < list.length && !/[.,!?;:]$/.test(t) && plain(t) === plain(w[i])
        && (plain(list[j + 1]) === plain(w[i + 1]) || (i === 0 && j === 0)));
      if (k >= 0) list[k] += mark;
    }
  }
  return list.join(' ');
}

/**
 * Путь графа как предложение для показа: слова как в шаблоне, знаки и заглавные — как в образцах answers.
 * null — границы предложений восстановить не удалось: тогда показываем вариант из answers.
 */
function sentenceOf(ops, answers) {
  const sample = answers[0];
  let out = ops.filter((o) => o.op !== 'ins' && o.op !== 'skip').map((o) => o.s).filter(Boolean).join(' ');
  out = punctuate(out, answers).replace(/\bi\b/g, 'I').replace(/([.!?]\s+)(\p{Ll})/gu, (m, p, c) => p + c.toUpperCase());
  if (/^[A-Z]/.test(sample)) out = out.charAt(0).toUpperCase() + out.slice(1);
  const end = sample.match(/[.!?]$/)?.[0];
  if (end && !/[.!?]$/.test(out)) out += end;
  return breaks(out) < Math.min(...answers.map(breaks)) ? null : out;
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
  for (const u of variants(input, { loose: true })) {
    for (const a of answers) {
      const { cost, ops } = align(graphOf(a), u);
      const o = cost === 1 && ops.find((x) => x.op === 'sub');
      if (o && lev(o.u, o.a) === 1 && typoOk(o.u, o.a, TYPO_MIN_LEN)) return { got: o.u, want: o.a };
    }
  }
  return null;
}

// ---------- ближайший ответ и подсветка различий ----------
const keyOf = (w) => variants(w)[0].join(' ');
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

/**
 * Ближайший к вводу вариант из ответов и шаблонов: { answer, diff, ops, cost } или null.
 * shown — ответы, которые можно показать как есть (answers без шаблонов): по ним знаки и заглавные.
 */
export function nearest(input, answers, shown = answers) {
  let c = answers.length ? closest(input, answers) : null;
  if (!c) return null;
  let answer = sentenceOf(c.ops, shown);
  if (answer === null) { c = closest(input, shown); answer = c.template; }
  return { answer, diff: wordDiff(input, answer), ops: c.ops, cost: c.cost };
}

/** Общего с вариантом больше половины слов (слово в другой форме — тоже общее). */
function close(n) {
  if (!n) return false;
  const same = n.ops.filter((o) => o.op === 'eq' || (o.op === 'sub' && sameLemma(o.u, o.a))).length;
  return same * 2 > words(n.answer).length;
}

// ---------- ловушка рядом с другой ошибкой ----------
const at = (list, seq) => list.findIndex((_, i) => seq.every((w, k) => list[i + k] === w));
/**
 * Есть ли во вводе то самое место, которым ловушка отличается от верного ответа (вместе с соседними словами).
 * → номера этих слов ученика или null. Надёжность: все расхождения ловушки на месте и она ближе к вводу, чем верный ответ.
 */
/**
 * Слово, на котором построена ловушка, — первое английское слово пояснения, которое есть в её пути («Return уже значит…»);
 * «ask и tell» — годится любое из двух. Нет его в ответе — ловушка не о нём.
 */
function hasKey(say, path, user) {
  const same = (a, b) => a === b || sameLemma(a, b); // sameLemma коротких слов (if, by) не сравнивает
  const list = [...say.matchAll(/[A-Za-z][A-Za-z’']*/g)].map((m) => ({ w: variants(m[0])[0][0], at: m.index, end: m.index + m[0].length }));
  const first = list.findIndex((x) => path.some((w) => same(w, x.w)));
  if (first < 0) return true;
  const has = (k) => user.some((w) => same(w, k));
  // оборот из нескольких слов подряд (quite a few, look forward) нужен целиком, артикли не в счёт
  const phrase = [list[first].w];
  for (let i = first + 1; i < list.length && say.slice(list[i - 1].end, list[i].at) === ' '; i++) if (path.some((w) => same(w, list[i].w))) phrase.push(list[i].w);
  const either = [];
  for (let i = first + 1; i < list.length && /^\s+(и|или)\s+$/.test(say.slice(list[i - 1].end, list[i].at)); i++) either.push(list[i].w);
  return phrase.filter((k) => !/^(a|an|the)$/.test(k)).every(has) || either.some(has);
}
function trapSpot(input, traps, answers, say) {
  for (const u of variants(input, { loose: true })) {
    const right = Math.min(...answers.map((a) => align(graphOf(a), u).cost));
    for (const t of traps) {
      const near = align(graphOf(t), u);
      if (near.cost >= right) continue;
      const path = near.ops.filter((o) => o.a !== undefined).map((o) => o.a);
      if (!hasKey(say, path, u)) continue;
      const good = answers.map((a) => align(graphOf(a), path)).sort((x, y) => x.cost - y.cost)[0];
      const ops = good.ops.filter((o) => o.op !== 'skip');
      const spans = []; // [с, по] в словах пути ловушки, по одному соседу с каждой стороны
      let k = 0;
      for (const o of ops) {
        if (o.op !== 'eq') spans.push([Math.max(0, k - 1), Math.min(path.length, k + (o.u === undefined ? 1 : 2))]);
        if (o.u !== undefined) k++;
      }
      if (!spans.length) continue;
      const found = new Set();
      const all = spans.every(([from, to]) => {
        const seq = path.slice(from, to), i = seq.length > 1 ? at(u, seq) : -1;
        if (i >= 0) seq.forEach((_, j) => found.add(i + j));
        return i >= 0;
      });
      if (all) return Object.assign(found, { words: new Set([...found].map((i) => u[i])) });
    }
  }
  return null;
}
/** Есть ли в шаблоне путь, где эти слова идут подряд. */
function follows(g, words) {
  const from = (node, i) => i === words.length || g.edges[node].some((e) => (e.w === null ? from(e.to, i) : e.w === words[i] && from(e.to, i + 1)));
  return g.edges.some((_, node) => from(node, 0));
}
/** Слова сверки (строчные, без сокращений) → тот же кусок, как его набрал ученик. */
const asTyped = (input) => (words) => {
  const raw = String(input).split(/\s+/).filter(Boolean);
  for (let i = 0; i < raw.length; i++) for (let j = i + 1; j <= raw.length; j++) {
    const piece = raw.slice(i, j).join(' ');
    if (plain(piece) === words) return piece.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/\bi\b/g, 'I');
  }
  return words.replace(/\bi\b/g, 'I');
};
const latin = (s) => s.toLowerCase().match(/[a-z’']+/g) ?? [];
/** say не добавляет к пояснению ловушки ничего нового. */
const repeats = (say, trap) => say === ELSEWHERE || (latin(say).length > 0 && latin(say).every((w) => latin(trap.say).includes(w)));
/** Ловушка уже объясняет своё место: вторым пояснением идёт только ошибка из другого. */
const withTrap = (diag, trap, rest) => {
  if (!trap) return diag;
  const { also, ...main } = diag;
  // ошибка названа ловушкой: «не совпало» и повтор того же другими словами рядом лишние
  if (main.say && repeats(main.say, trap)) delete main.say;
  return rest?.say && !repeats(rest.say, trap) ? { ...main, also: { kind: rest.kind, say: rest.say, ...(rest.sure === false ? { sure: false } : {}) } } : main;
};

// ---------- общие правила рядом с разбором по образцу ----------
const shown = ({ words: _, ...d }) => d;
/**
 * Рядом с ловушкой — только вторым пояснением. Без неё правило заменяет разбор, кроме случая, когда разбор по образцу
 * уверенно называет нужную форму того же слова (he arrive, а в образце arrived).
 */
function withSlips(diag, trap, wrong) {
  if (!wrong.length) return diag;
  const [first, second] = wrong.map(shown);
  if (trap) {
    const extra = wrong.map(shown).find((w) => !repeats(w.say, trap));
    return extra ? { ...diag, also: extra } : diag;
  }
  if (diag.sure !== false && diag.kind === 'form' && diag.say?.startsWith('Нужна другая форма') && wrong[0].words.some((w) => diag.say.includes(`а не «${w}»`))) {
    return second ? { ...diag, also: second } : diag;
  }
  return { ...first, ...(second ? { also: second } : {}) };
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
  const pw = variants(pre)[0], sw = variants(post)[0];
  const wordsOf = (arr) => variants(arr.join(' '))[0];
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
 * Порядок: answers и accept → also → near → ловушка дословно → ошибки, неверные всегда (js/grammar-slips.js) → ловушка по месту → опечатка → разбор.
 * → { ok, typo: { got, want } | null, best, diff, keyMissing, core, near: { say } | null, also: { say } | null, trap: { say } | null, diag: { kind, say?, sure?, also? } | null }; sure: false — причина не доказана, тренер её не записывает
 * ok — засчитано; typo — засчитано с опечаткой (только translate); best/diff — для неверного ответа; core — ввод без начала и конца.
 * near — верный английский, но тренируем другое (не ошибка: повторный ввод); diag — вид ошибки (js/answer-diag.js).
 */
export function checkAnswer(step, input) {
  const answers = answersOf(step);
  const all = [...answers, ...(step.accept ?? [])];
  const sd = stripSides(step, input);
  const cuts = sd.pre || sd.post
    ? [...new Set([input, sd.tokens.slice(sd.pre).join(' '), sd.tokens.slice(0, sd.tokens.length - sd.post).join(' '), sd.core])]
    : [input];
  const res = { ok: false, typo: null, best: null, diff: null, keyMissing: false, core: sd.core, near: null, also: null, trap: null, diag: null };
  const find = (list) => { for (const c of cuts) { const hit = matchAny(c, list); if (hit) return hit; } return null; };
  const hit = find(all);
  if (hit) return { ...res, ok: true, best: hit };
  // верный английский с тем же смыслом: засчитан сразу, заметка говорит, чему учит задание; образец — основной ответ
  const also = step.also?.find((n) => find(n.answers));
  if (also) return { ...res, ok: true, best: answers[0] ?? '', also: { say: also.say } };
  const near = step.near?.find((n) => find(n.answers));
  if (near) return { ...res, near: { say: near.say } };
  const base = sd.core || String(input ?? '');
  let trap = step.traps?.find((t) => find(t.answers)), inTrap = new Set();
  // неверное в любом предложении называем, не сверяясь с образцом
  const sides = sidesOf(step);
  let wrong = trap ? [] : slips(base, sides.pre, sides.post);
  if (!trap) { // кроме типичной ошибки в ответе есть другая: узнаём ловушку по месту, где она расходится с верным ответом
    for (const t of step.traps ?? []) {
      if (t.exact) continue; // только дословно: по месту такая ловушка путает причину
      const at = trapSpot(base, t.answers, all, t.say);
      // общее правило о тех же словах точнее догадки по месту
      if (at && !wrong.some((w) => w.words.some((x) => at.words.has(x)))) { trap = t; inTrap = at; break; }
    }
  }
  if (!trap && !wrong.length) {
    const typo = step.goal === 'translate' || step.typo ? findTypo(base, all) : null;
    if (typo) return { ...res, ok: true, typo };
  }
  // ближайший вариант показываем, только если с ним совпало больше половины слов; иначе основной, про него написана заметка
  let n = nearest(base, all, answers.length ? answers : all);
  if (answers.length && !close(n)) n = nearest(base, [answers[0]]) ?? n;
  const keyMissing = step.goal === 'transform' && !!step.key && !variants(input)[0].includes(canon(step.key.toLowerCase()).join(' '));
  const fits = (list) => all.some((a) => accepts(graphOf(a), list));
  const inARow = (list) => all.some((a) => follows(graphOf(a), list));
  const diag = (skip) => diagnose(step, n, keyMissing, skip, fits, asTyped(input), inARow);
  const main = withTrap(diag(), trap, inTrap.size ? diag(inTrap) : null);
  return { ...res, best: n?.answer ?? answers[0] ?? '', diff: n?.diff ?? null, keyMissing, trap: trap ? { say: trap.say } : null,
    diag: keyMissing ? main : withSlips(main, trap, wrong) };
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
