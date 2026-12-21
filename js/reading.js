// Модуль «Чтение»: тексты, прогресс, разбор текста на слова для нажатия, карточки ошибок «r:». Чистая логика без DOM (проверяет test/reading.js).
// Данные — js/data/reading.js. Прогресс — localStorage «english-tutor-reading»: { done: { <id текста>: { day, right, total, summary } }, drafts: { <id>: текст резюме } }.
// Вопрос, в котором ученик ошибся, становится карточкой «r:<id текста>:<номер вопроса>» в общих повторениях (как «x:» у упражнений уроков).
import TEXTS from './data/reading.js';
import { registerSource } from './srs.js';
import { plural } from './dom.js';

export const KEY = 'english-tutor-reading';
export const DRAFT_MAX = 1500;
export const LEVELS = [{ id: 'b2', title: 'B2+' }, { id: 'c1', title: 'C1' }];

export const allTexts = () => TEXTS;
export const textById = (id) => TEXTS.find((t) => t.id === id);
export const textsOf = (level) => TEXTS.filter((t) => t.level === level);
export const total = () => TEXTS.length;

const WORD = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;
const isLetter = (c) => !!c && /[A-Za-z0-9]/.test(c);

/** Слов в тексте (без заголовков писем: «From:», «Subject:» и т. п. тоже считаются словами, как их видит читатель). */
export const wordCount = (t) => (t.paras.join(' ').match(WORD) ?? []).length;

/** Абзац-заголовок (шапка письма, название документа): его не озвучиваем. */
export const isHead = (p) => /^(From:|Subject:|MEMO)/.test(p) || (!/[.!?:]$/.test(p.trim()) && !p.includes('\n') && p.split(/\s+/).length < 14);

// ---------- прогресс ----------
export const fresh = () => ({ done: {}, drafts: {} });
export function load(raw) {
  const p = fresh();
  try {
    const d = JSON.parse(raw);
    for (const [id, v] of Object.entries(d?.done ?? {})) {
      const t = textById(id);
      if (t && Number.isFinite(v?.right) && Number.isFinite(v?.total)) {
        p.done[id] = { day: Number.isFinite(v.day) ? v.day : 0, right: Math.max(0, Math.min(v.right, t.questions.length)), total: t.questions.length, summary: !!v.summary };
      }
    }
    for (const [id, s] of Object.entries(d?.drafts ?? {})) if (textById(id) && typeof s === 'string' && s.trim()) p.drafts[id] = s.slice(0, DRAFT_MAX);
  } catch { /* пустой или повреждённый — начинаем заново */ }
  return p;
}
export function readProgress() { try { return load(localStorage.getItem(KEY)); } catch { return fresh(); } }
export function saveProgress(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* без сохранения */ } }

/** Текст прочитан: ответы на вопросы закончены. Лучший результат сохраняется, отметка о резюме не пропадает. */
export function markRead(p, id, right, totalQ, day) {
  const old = p.done[id];
  const better = !old || right > old.right;
  p.done[id] = { day: better ? day : old.day, right: better ? right : old.right, total: totalQ, summary: !!old?.summary };
  return p;
}
export function markSummary(p, id) {
  if (p.done[id]) p.done[id].summary = true;
  delete p.drafts[id];
  return p;
}
export function setDraft(p, id, text) {
  if (String(text ?? '').trim()) p.drafts[id] = String(text).slice(0, DRAFT_MAX); else delete p.drafts[id];
  return p;
}
export const isRead = (p, id) => !!p.done[id];
export const readCount = (p) => TEXTS.filter((t) => p.done[t.id]).length;
export const levelStats = (p, level) => { const l = textsOf(level); return { read: l.filter((t) => p.done[t.id]).length, total: l.length }; };
/** Подпись у прочитанного текста: «прочитан, 4 из 5». */
export const doneLabel = (d) => `прочитан, ${d.right} из ${d.total}`;

/** Строка раздела на главном: объём, потом «В процессе · N из M», потом «Завершено». */
export function sectionOf(p) {
  const n = readCount(p), all = total();
  if (!n) return { text: `${all} ${plural(all, 'текст', 'текста', 'текстов')}`, bar: null };
  if (n >= all) return { text: 'Завершено', bar: { seen: 1, learned: 1 } };
  return { text: `В процессе · ${n} из ${all} ${plural(all, 'текста', 'текстов', 'текстов')}`, bar: { seen: n / all, learned: n / all } };
}

// ---------- разбор текста для нажатия ----------
/**
 * Абзацы → части для показа. Каждая часть: { type: 'gloss' | 'word' | 'text', text, start, end, gloss? }.
 * Выражение из gloss выделяется один раз за весь текст (первое вхождение), длинные выражения раньше коротких.
 */
export function tokenize(paras, gloss) {
  const used = new Set();
  const order = [...gloss].sort((a, b) => b.en.length - a.en.length);
  const found = paras.map(() => []); // найденные выражения по абзацам
  for (const g of order) {
    for (let i = 0; i < paras.length; i++) {
      let at = paras[i].indexOf(g.en);
      while (at >= 0 && (isLetter(paras[i][at - 1]) || isLetter(paras[i][at + g.en.length]) || found[i].some((m) => at < m.end && at + g.en.length > m.start))) at = paras[i].indexOf(g.en, at + 1);
      if (at >= 0 && !used.has(g.en)) { found[i].push({ start: at, end: at + g.en.length, gloss: g }); used.add(g.en); break; }
    }
  }
  return paras.map((p, i) => {
    const out = [];
    let pos = 0;
    const plain = (from, to) => {
      const s = p.slice(from, to);
      let last = 0;
      for (const m of s.matchAll(WORD)) {
        if (m.index > last) out.push({ type: 'text', text: s.slice(last, m.index), start: from + last, end: from + m.index });
        out.push({ type: 'word', text: m[0], start: from + m.index, end: from + m.index + m[0].length });
        last = m.index + m[0].length;
      }
      if (last < s.length) out.push({ type: 'text', text: s.slice(last), start: from + last, end: to });
    };
    for (const m of found[i].sort((a, b) => a.start - b.start)) {
      plain(pos, m.start);
      out.push({ type: 'gloss', text: p.slice(m.start, m.end), start: m.start, end: m.end, gloss: m.gloss });
      pos = m.end;
    }
    plain(pos, p.length);
    return out;
  });
}

const TITLES = new Set(['mr', 'ms', 'mrs', 'dr', 'vs', 'ltd', 'inc', 'st']); // всегда сокращения
const SOFT = new Set(['etc', 'no', 'p', 'a', 'm']); // сокращение, если дальше не заглавная буква
/** Предложение абзаца, в котором стоит позиция pos (для примера в «Моих фразах»). Конец — . ! ? или перенос строки. */
export function sentenceAt(para, pos) {
  const ends = (i) => {
    const c = para[i];
    if (c === '\n') return true;
    if (!/[.!?]/.test(c)) return false;
    if (para[i + 1] && !/\s/.test(para[i + 1]) && !/["”’)]/.test(para[i + 1])) return false; // «p.m.», «3.5»
    const word = /([A-Za-z]+)$/.exec(para.slice(0, i))?.[1]?.toLowerCase();
    if (c === '.' && word && TITLES.has(word)) return false;
    return !(c === '.' && word && SOFT.has(word) && !/\s[A-Z]/.test(para.slice(i + 1, i + 3)));
  };
  let from = pos;
  while (from > 0 && !ends(from - 1)) from--;
  let to = pos;
  while (to < para.length && !ends(to)) to++;
  if (to < para.length && para[to] !== '\n') to++;
  return para.slice(from, to).replace(/\s+/g, ' ').trim();
}

// ---------- карточки ошибок «r:» ----------
export const rid = (textId, index) => `r:${textId}:${index}`;
export function getItem(id) {
  const [, textId, n] = id.split(':');
  const text = textById(textId), question = text?.questions[Number(n)];
  return question ? { text, question, index: Number(n) } : undefined;
}
registerSource('r', {
  getItem,
  exercise: (id) => {
    const it = getItem(id);
    if (!it) return null;
    const { text, question } = it;
    return { id, type: 'step', step: { goal: 'choose', text: `Текст «${text.title}». ${question.q}`, options: question.options, answer: question.answer, explain: question.explain } };
  },
  label: (id) => { const it = getItem(id); return it ? { text: it.question.q, sub: it.text.title } : null; },
});
