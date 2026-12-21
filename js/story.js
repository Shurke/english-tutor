// Сериал «Not Lost Yet»: разбор рукописи, слова и предложения, перевод по касанию, прогресс. Чистая логика без DOM
// (проверяет test/story.js). Формат рукописи: блоки прозы, «***», документы «:::вид | заголовок», «:::write id»,
// «:::if w1=b», «{{w1}}» и хвост «== gloss» со строками «выражение | перевод».

export const KEY = 'english-tutor-story';
export const TOTAL = 8; // серий в сезоне
export const DOC_KINDS = ['form', 'letter', 'tag', 'note', 'chat', 'clipping', 'sign'];
export const WPM = 150; // скорость чтения B2 на втором языке
export const MIN_WORDS = 5; // короче письмо не отправляется
export const TEXT_MAX = 4000;

// ---------- кавычки ----------
/** Прямые кавычки → типографские. Длина строки не меняется: позиции в тексте остаются теми же. */
export const typographize = (s) => String(s)
  .replace(/(^|[\s([{—–-])"/g, '$1“').replace(/"/g, '”')
  .replace(/(^|[\s([{—–“-])'/g, '$1‘').replace(/'/g, '’');
/** Любые кавычки → прямые (для поиска и ключей). */
export const straighten = (s) => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const norm = (s) => straighten(s).toLowerCase().replace(/\s+/g, ' ').trim();

// ---------- разбор ----------
/** Строка с разметкой → { text, marks: [{ a, b, k: 'i'|'b' }] }. */
export function rich(src) {
  const marks = [];
  let text = '';
  const open = {};
  for (const part of String(src).split(/(\*\*|\*)/)) {
    if (part !== '*' && part !== '**') { text += part; continue; }
    const k = part === '**' ? 'b' : 'i';
    if (open[k] == null) open[k] = text.length;
    else { marks.push({ a: open[k], b: text.length, k }); open[k] = null; }
  }
  return { text: typographize(text), marks };
}

const WRITE_FIELD = /^(task|pick a|pick b|show|words|model|model b):\s?(.*)$/;
function parseWrite(id, body) {
  const raw = {};
  let cur = null;
  for (const line of body) {
    const m = WRITE_FIELD.exec(line);
    if (m) { cur = m[1]; raw[cur] = m[2]; } else if (cur) raw[cur] += '\n' + line;
  }
  const get = (k) => (raw[k] ?? '').trim();
  return {
    t: 'write', id, task: get('task'),
    later: get('show') === 'later', // письмо появится ниже через {{id}}, а не на месте
    picks: ['a', 'b'].filter((x) => get(`pick ${x}`)).map((x) => ({ id: x, ru: get(`pick ${x}`) })),
    words: get('words').split('|').map((w) => typographize(w.trim())).filter(Boolean),
    models: { a: get('model'), b: get('model b') || get('model') },
  };
}

/** Блоки до закрывающей «:::» (или конца). inDoc — внутри документа перевод строки значим. */
function parseBlocks(lines, at, inDoc) {
  const out = [];
  let i = at, para = [];
  const flush = () => { if (para.length) { out.push({ t: 'p', ...rich(para.join(' ')) }); para = []; } };
  while (i < lines.length) {
    const line = lines[i].trimEnd();
    if (line === ':::') { flush(); return { blocks: out, next: i + 1, closed: true }; }
    if (line.startsWith('== ')) break;
    let m;
    if ((m = /^:::if\s+(\w+)=([ab])\s*$/.exec(line))) {
      flush();
      const r = parseBlocks(lines, i + 1, inDoc);
      if (!r.closed) throw new Error(`не закрыт блок «${line}»`);
      out.push({ t: 'if', id: m[1], pick: m[2], blocks: r.blocks });
      i = r.next;
      continue;
    }
    if ((m = /^:::write\s+(\w+)\s*$/.exec(line))) {
      flush();
      const end = lines.findIndex((l, k) => k > i && l.trimEnd() === ':::');
      if (end < 0) throw new Error(`не закрыт блок «${line}»`);
      out.push(parseWrite(m[1], lines.slice(i + 1, end)));
      i = end + 1;
      continue;
    }
    if (line.startsWith(':::')) {
      flush();
      m = /^:::(\w+)(?:\s+voice=(\w+))?(?:\s*\|\s*(.*))?$/.exec(line);
      if (!m || !DOC_KINDS.includes(m[1])) throw new Error(`неизвестный блок «${line}»`);
      const r = parseBlocks(lines, i + 1, true);
      if (!r.closed) throw new Error(`не закрыт блок «${line}»`);
      out.push({ t: 'doc', kind: m[1], voice: m[2] ?? null, title: m[3] ? rich(m[3]) : null, blocks: trimGaps(r.blocks) });
      i = r.next;
      continue;
    }
    const ref = /^\{\{(\w+)\}\}$/.exec(line);
    if (ref) { flush(); out.push({ t: 'ref', id: ref[1] }); }
    else if (line === '***') { flush(); out.push({ t: 'break' }); }
    else if (inDoc) out.push(line ? { t: 'line', ...rich(line) } : { t: 'gap' });
    else if (line) para.push(line);
    else flush();
    i++;
  }
  flush();
  return { blocks: out, next: i, closed: false };
}
const trimGaps = (a) => {
  while (a[0]?.t === 'gap') a.shift();
  while (a[a.length - 1]?.t === 'gap') a.pop();
  return a;
};

/** Рукопись → { n, title, teaser, blocks, gloss: [{ en, ru }] }. */
export function parse(md) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  const head = /^#\s*(\d+)\s*\|\s*(.+)$/.exec(lines[i] ?? '');
  if (!head) throw new Error('первая строка — «# номер | название»');
  i++;
  let teaser = '';
  while (i < lines.length && (lines[i].startsWith('>') || !lines[i].trim())) teaser = (teaser + ' ' + lines[i++].replace(/^>/, '').trim()).trim();
  const r = parseBlocks(lines, i, false);
  if (r.closed) throw new Error('лишняя «:::»');
  const gloss = [];
  for (const line of lines.slice(r.next + 1)) {
    const at = line.indexOf('|');
    if (at > 0) gloss.push({ en: line.slice(0, at).trim(), ru: line.slice(at + 1).trim() });
  }
  return { n: Number(head[1]), title: typographize(head[2].trim()), teaser, blocks: r.blocks, gloss };
}

// ---------- ветки и письма ----------
/** Выбор ученика; пропущенное письмо и письмо без выбора идут по ветке a. */
export const pickOf = (picks, id) => (picks?.[id] === 'b' ? 'b' : 'a');
/** Блоки с раскрытыми :::if под выбор ученика. */
export const resolveIfs = (blocks, picks) => blocks.flatMap((b) => {
  if (b.t === 'if') return pickOf(picks, b.id) === b.pick ? resolveIfs(b.blocks, picks) : [];
  return b.t === 'doc' ? [{ ...b, blocks: resolveIfs(b.blocks, picks) }] : [b];
});
/** Все блоки, включая обе ветки и вложенные. */
export const walk = (blocks) => blocks.flatMap((b) => [b, ...(b.blocks ? walk(b.blocks) : [])]);
export const writesOf = (ep) => walk(ep.blocks).filter((b) => b.t === 'write');
export const modelOf = (write, pick) => write.models[pick === 'b' ? 'b' : 'a'];
/** Что показать на месте {{w1}}: письмо ученика, а если пропустил или ещё не писал — образец. */
export function letterFor(store, write, id = write?.id) {
  const sent = store.texts[id];
  if (sent?.text) return { text: sent.text, own: true };
  return { text: write ? modelOf(write, pickOf(store.picks, id)) : '', own: false };
}
/** Письмо на этом месте ещё не отправлено и не пропущено: дальше серия не показывается. */
export const isOpenWrite = (store, id) => !store.texts[id];

/** Весь английский текст серии кусками { text, marks } — обе ветки, заголовки, образцы и «Пригодятся». */
export function englishOf(ep) {
  const out = [];
  for (const b of walk(ep.blocks)) {
    if (b.t === 'p' || b.t === 'line') out.push(b);
    else if (b.t === 'doc' && b.title) out.push(b.title);
    else if (b.t === 'write') {
      for (const w of b.words) out.push({ text: w, marks: [] });
      for (const m of new Set([b.models.a, b.models.b])) for (const line of m.split('\n')) if (line.trim()) out.push(rich(line));
    }
  }
  return out;
}

export const countWords = (ep) => walk(ep.blocks).reduce((n, b) => n + (b.t === 'p' || b.t === 'line' ? tokenize(b.text).length : 0), 0);
export const minutesOf = (ep) => Math.max(1, Math.round(countWords(ep) / WPM));

// ---------- слова, выражения, предложения ----------
/** Слова с буквами: [{ w, a, b }]. Числа и время не считаются. */
export function tokenize(text) {
  const out = [];
  for (const m of String(text).matchAll(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu)) {
    if (/\p{L}/u.test(m[0])) out.push({ w: m[0], a: m.index, b: m.index + m[0].length });
  }
  return out;
}

/** Где в тексте стоят выражения gloss: [{ a, b, g }] без пересечений, длинные первыми. Регистр и кавычки не важны. */
export function glossSpans(text, gloss) {
  const low = straighten(text).toLowerCase(), found = [];
  const isWord = (c) => !!c && /[\p{L}\p{N}]/u.test(c);
  for (const g of [...gloss].sort((x, y) => y.en.length - x.en.length)) {
    const q = straighten(g.en).toLowerCase();
    for (let a = low.indexOf(q); a >= 0; a = low.indexOf(q, a + 1)) {
      const b = a + q.length;
      if ((isWord(q[0]) && isWord(low[a - 1])) || (isWord(q[q.length - 1]) && isWord(low[b]))) continue;
      if (!found.some((s) => a < s.b && b > s.a)) found.push({ a, b, g });
    }
  }
  return found.sort((x, y) => x.a - y.a);
}

const ABBR = new Set(['mr', 'mrs', 'ms', 'dr', 'apt', 'st', 'no', 'vs', 'p.m', 'a.m', 'e.g', 'i.e']);
/** Предложения: [{ a, b }]. Не режет после «Mr.», инициала и номера строки в бланке. */
export function sentences(text) {
  const out = [];
  let from = 0;
  const push = (to) => {
    let a = from, b = to;
    while (a < b && /\s/.test(text[a])) a++;
    while (b > a && /\s/.test(text[b - 1])) b--;
    if (b > a) out.push({ a, b });
    from = to;
  };
  for (const m of text.matchAll(/[.!?…]+["'”’)]*(?=\s|$)|\n/g)) {
    const end = m.index + m[0].length;
    if (m[0] !== '\n' && m[0][0] === '.') {
      const before = text.slice(from, m.index).trim();
      const last = (before.split(/\s+/).pop() ?? '').replace(/^["'“‘(]+/, '').toLowerCase();
      const next = text.slice(end).trimStart()[0] ?? '';
      if (ABBR.has(last) && !(/m$/.test(last) && /[A-Z“]/.test(next))) continue;
      if (/^[a-z]$/.test(last) && /[A-Z]\.$/.test(text.slice(0, m.index + 1))) continue;
      if (/^\d+$/.test(before)) continue;
      if (/[a-z]/.test(next)) continue;
    }
    push(end);
  }
  push(text.length);
  return out;
}
export const sentenceAt = (text, at) => {
  const s = sentences(text).find((x) => at >= x.a && at < x.b);
  return s ? text.slice(s.a, s.b).replace(/\n/g, ' ') : text;
};

// ---------- леммы и перевод ----------
const EXCEPTIONS = {
  am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be', has: 'have', had: 'have', does: 'do', did: 'do',
  done: 'do', goes: 'go', teeth: 'tooth', feet: 'foot', men: 'man', women: 'woman', children: 'child', shelves: 'shelf',
  halves: 'half', knives: 'knife', wives: 'wife', mice: 'mouse', lying: 'lie', dying: 'die',
  tying: 'tie', scarves: 'scarf',
};

/** Формы из списка неправильных глаголов (js/data/irregular.js) → начальная форма. */
export function irregularForms(list) {
  const out = {};
  for (const v of list) for (const f of [...v.past.split('/'), ...v.pp.split('/')]) out[f] ??= v.base;
  return out;
}

/** Возможные начальные формы слова, самая вероятная первой. */
export function lemmas(word, irregular = {}) {
  const w = norm(word);
  const out = [w];
  const add = (x) => { if (x && x.length > 1 && !out.includes(x)) out.push(x); };
  if (w.endsWith("'s") || w.endsWith("s'")) {
    const bare = w.replace(/'s?$/, '');
    for (const x of lemmas(bare, irregular)) add(x);
    return out;
  }
  add(EXCEPTIONS[w]);
  add(irregular[w]);
  const stem = (s) => { add(s + 'e'); add(s); if (/([b-df-hj-np-tv-z])\1$/.test(s)) add(s.slice(0, -1)); };
  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('s')) add(w.slice(0, -1));
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ed')) stem(w.slice(0, -2));
  if (w.endsWith('ing')) stem(w.slice(0, -3));
  if (w.endsWith('ier')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('iest')) add(w.slice(0, -4) + 'y');
  if (w.endsWith('er')) stem(w.slice(0, -2));
  if (w.endsWith('est')) stem(w.slice(0, -3));
  if (w.endsWith('ily')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ly')) { add(w.slice(0, -2)); add(w.slice(0, -1) + 'e'); }
  return out;
}

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** Имя собственное (их переводить не нужно). */
export const isName = (word, names) => names.has(straighten(word).replace(/'s$/, ''));
/**
 * Перевод слова: { lemma, ru } или null. lex = { words: {лемма: перевод}, contractions: {форма: [раскрытие, перевод]} }.
 * extra(lemma) → перевод из данных приложения, если в словаре сериала слова нет.
 */
export function translate(word, lex, irregular = {}, extra = () => null) {
  const w = norm(word);
  if (has(lex.contractions, w)) { const [full, ru] = lex.contractions[w]; return { lemma: full, ru }; }
  for (const c of lemmas(w, irregular)) if (has(lex.words, c)) return { lemma: c, ru: lex.words[c] };
  for (const c of lemmas(w, irregular)) { const ru = extra(c); if (ru) return { lemma: c, ru }; }
  return null;
}

// ---------- сохранение слова ----------
/** Ключ записи о сохранённом слове или выражении. */
export const saveKey = (en) => norm(en);
/**
 * Что сделать по кнопке «Сохранить». item = { en, ru, ex }; ctx: cardId(en) → id слова/идиомы приложения или null,
 * cards — карточки повторений, newLeft — сколько новых можно ввести сегодня, inMine(en) — есть ли в «Моих фразах».
 */
export function planSave(item, { cardId, cards, newLeft, inMine }) {
  const id = cardId(item.en);
  if (id && cards[id]) return { kind: 'known', label: 'Уже учите' };
  if (inMine(item.en)) return { kind: 'known', label: 'Уже в ваших фразах' };
  if (id && newLeft > 0) return { kind: 'card', id };
  return { kind: 'my', fields: { en: item.en, ru: item.ru, ex: item.ex.slice(0, 400) } };
}

// ---------- прогресс ----------
export const fresh = () => ({ v: 1, eps: {}, texts: {}, picks: {}, drafts: {}, saved: {} });
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const str = (x) => (typeof x === 'string' ? x.slice(0, TEXT_MAX) : '');
const W_ID = /^w\w{0,12}$/;

/** Разобрать сохранённое; битое отбрасывается, а не ломает экран. */
export function load(raw) {
  const s = fresh();
  let d = null;
  try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { d = null; }
  d = obj(d);
  for (const [n, e] of Object.entries(obj(d.eps))) {
    if (!/^\d{1,3}$/.test(n) || !e || typeof e !== 'object') continue;
    s.eps[n] = { pos: Number.isInteger(e.pos) && e.pos > 0 ? e.pos : 0, done: e.done === true, day: Number.isInteger(e.day) ? e.day : 0 };
  }
  for (const [id, t] of Object.entries(obj(d.texts))) {
    if (!W_ID.test(id)) continue;
    if (t?.skip === true) s.texts[id] = { skip: true };
    else if (str(t?.text).trim()) s.texts[id] = { text: str(t.text) };
  }
  for (const [id, p] of Object.entries(obj(d.picks))) if (W_ID.test(id) && (p === 'a' || p === 'b')) s.picks[id] = p;
  for (const [id, t] of Object.entries(obj(d.drafts))) if (W_ID.test(id) && str(t)) s.drafts[id] = str(t);
  for (const [k, v] of Object.entries(obj(d.saved))) {
    if (!v || typeof v !== 'object' || !['card', 'my'].includes(v.kind) || typeof v.id !== 'string' || !str(v.en)) continue;
    Object.defineProperty(s.saved, k, { value: { kind: v.kind, id: v.id, ep: Number(v.ep) || 0, en: str(v.en), ru: str(v.ru), ex: str(v.ex) }, enumerable: true, writable: true, configurable: true });
  }
  return s;
}

export const epState = (store, n) => (store.eps[n] ??= { pos: 0, done: false, day: 0 });
export const started = (store) => Object.keys(store.eps).length > 0;
/** Первая непрочитанная серия (номер может быть ещё не написанной), null — прочитан весь сезон. */
export function nextEpisode(store) {
  for (let n = 1; n <= TOTAL; n++) if (!store.eps[n]?.done) return n;
  return null;
}
