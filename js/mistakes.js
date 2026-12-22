// Виды ошибок ученика: какие они бывают и как определить вид по уроку, ответу и карточке.
// Чистые данные и функции без DOM (проверяет test/mistakes.js).
import { LESSONS } from './lessons.js';
import { isExercise, correctText } from './check.js';
import { variants, lev, stripSides } from './answer-check.js';
import irregular from './data/irregular.js';
import { practiceIds } from './practice.js';

const kind = (group, id, title) => ({ id, title, group, lessons: [] });
export const KINDS = [
  kind('structure', 'statement', 'Порядок слов в предложении'),
  kind('structure', 'objects', 'Дополнения и фразовые глаголы'),
  kind('structure', 'adverbs', 'Место наречий'),
  kind('structure', 'questions', 'Вопросы'),
  kind('structure', 'inversion', 'Инверсия'),
  kind('structure', 'adj-order', 'Порядок прилагательных'),
  kind('structure', 'clauses', 'Придаточные и косвенная речь'),
  kind('structure', 'emphasis', 'Смысловое выделение'),
  kind('grammar', 'perfect-past', 'Present Perfect и Past Simple'),
  kind('grammar', 'present', 'Настоящее время'),
  kind('grammar', 'future', 'Будущее время'),
  kind('grammar', 'past-perfect', 'Past Perfect'),
  kind('grammar', 'passive', 'Пассивный залог'),
  kind('grammar', 'modals', 'Модальные глаголы'),
  kind('grammar', 'conditionals', 'Условные предложения'),
  kind('grammar', 'articles', 'Артикли'),
  kind('grammar', 'gerund', 'Герундий и инфинитив'),
  kind('grammar', 'prepositions', 'Предлоги'),
  kind('grammar', 'quantity', 'Исчисляемые и неисчисляемые'),
  kind('grammar', 'verb-form', 'Форма глагола'),
  kind('style', 'nominal', 'Номинализация'),
  kind('style', 'participle', 'Причастные обороты'),
  kind('style', 'hedging', 'Смягчение формулировок'),
  kind('style', 'connectors', 'Связки'),
  kind('style', 'ellipsis', 'Эллипсис и замены'),
  kind('style', 'subjunctive', 'Формальные конструкции'),
  kind('style', 'cohesion', 'Связность абзаца'),
  kind('style', 'register', 'Тон и вежливость'),
  kind('vocab', 'word-choice', 'Выбор слова'),
  kind('vocab', 'collocation', 'Сочетания слов'),
  kind('vocab', 'word-form', 'Форма слова'),
  kind('vocab', 'meaning', 'Значения слов'),
  kind('vocab', 'spelling', 'Правописание'),
  kind('idioms', 'idioms', 'Идиомы и фразовые глаголы'),
];
const BY_ID = new Map(KINDS.map((k) => [k.id, k]));
export const kindById = (id) => BY_ID.get(id);

const ORDER = ['statement', 'objects', 'adverbs', 'questions', 'inversion', 'adj-order', 'clauses', 'emphasis'];
export const LESSON_KIND = {
  ...Object.fromEntries(LESSONS.filter((l) => l.module === 'order').map((l, i) => [l.id, ORDER[i]])),
  'gr-perfect': 'perfect-past', 'gr-present': 'present', 'gr-future': 'future', 'gr-past-perfect': 'past-perfect',
  'gr-passive': 'passive', 'gr-modals': 'modals', 'gr-conditionals': 'conditionals', 'gr-articles': 'articles',
  'gr-zero-article': 'articles', 'gr-gerund': 'gerund', 'gr-prepositions': 'prepositions', 'gr-quantity': 'quantity',
  'adv-nominal': 'nominal', 'adv-participle': 'participle', 'adv-modal': 'modals', 'adv-hedging': 'hedging',
  'adv-connectors': 'connectors', 'adv-ellipsis': 'ellipsis', 'adv-subjunctive': 'subjunctive',
  'adv-emphasis': 'emphasis', 'adv-future': 'future', 'adv-paragraph': 'cohesion',
};
/** Вид урока; у писем — тон, у общего и повседневного английского — выбор слова. */
export const lessonKind = (lessonId) => LESSON_KIND[lessonId] ?? (LESSONS.find((l) => l.id === lessonId)?.module === 'letters' ? 'register' : 'word-choice');
for (const l of LESSONS) kindById(lessonKind(l.id)).lessons.push(l.id);

/** Уроки, где вид действительно разбирают (без писем и общих уроков, приписанных по умолчанию); register — это письма. */
export const teachingLessons = (id) => kindById(id).lessons.filter((l) => id === 'register' || LESSON_KIND[l] === id);

// ---------- сравнение ответа с верным ----------
const set = (s) => new Set(s.split(' '));
const ARTICLES = set('a an the');
const PREPOSITIONS = set('in on at to of for from with by about into onto over under between among through during within without until since before after against towards toward upon off out up down as than');
const AUX = set('am is are was were be been being do does did have has had will would shall should can could may might must not');
const ADVERBS = set('always usually often sometimes never ever already yet still just also only even really very quite almost soon again too here there now then well hardly rarely seldom');
const FORMS = new Map(); // форма неправильного глагола → основа
for (const v of irregular) for (const f of [v.base, ...v.past.split('/'), ...v.pp.split('/')]) if (!FORMS.has(f)) FORMS.set(f, v.base);

/** Основы, из которых слово могло получиться окончанием -s, -es, -ed, -ing (и из неправильных форм). */
function stems(w) {
  const out = new Set([w]);
  if (FORMS.has(w)) out.add(FORMS.get(w));
  for (const [end, add] of [['ies', 'y'], ['ied', 'y'], ['es', ''], ['s', ''], ['ed', ''], ['d', ''], ['ing', ''], ['ing', 'e']]) {
    if (w.length <= end.length + 1 || !w.endsWith(end)) continue;
    const base = w.slice(0, -end.length) + add;
    out.add(base);
    if (/([b-df-hj-np-tv-z])\1$/.test(base)) out.add(base.slice(0, -1));
  }
  return out;
}
const sameLemma = (a, b) => { const sb = stems(b); return [...stems(a)].some((x) => sb.has(x)); };
const sharedStart = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
const minus = (a, b) => { const left = b.slice(); return a.filter((w) => { const i = left.indexOf(w); if (i < 0) return true; left.splice(i, 1); return false; }); };

function orderKind(right, rightWords, givenWords) {
  const isQuestion = /\?\s*$/.test(right) || /^(who|what|when|where|why|how|which|do|does|did|is|are|can|could|would|will|have|has)$/.test(rightWords[0]);
  if (isQuestion) return 'questions';
  // без наречий предложения совпадают — значит, не на месте было наречие
  const rest = (list) => list.filter((w) => !isAdverb(w)).join(' ');
  return rest(rightWords) === rest(givenWords) ? 'adverbs' : 'statement';
}
const isAdverb = (w) => ADVERBS.has(w) || /[a-z]{3}ly$/.test(w);

/** Что именно отличается: список видов (не больше двух) или [], если по словам не понять — тогда решает урок. */
export function compare(right, given) {
  let best = null;
  for (const r of variants(right)) for (const g of variants(given)) {
    const missing = minus(r, g), extra = minus(g, r);
    if (!best || missing.length + extra.length < best.missing.length + best.extra.length) best = { r, g, missing, extra };
  }
  if (!best || !best.g.length) return [];
  const { r, g, missing, extra } = best, all = [...missing, ...extra];
  if (!all.length) return r.join(' ') === g.join(' ') ? [] : [orderKind(String(right), r, g)];
  if (all.every((w) => ARTICLES.has(w) || PREPOSITIONS.has(w))) {
    return [...(all.some((w) => ARTICLES.has(w)) ? ['articles'] : []), ...(all.some((w) => PREPOSITIONS.has(w)) ? ['prepositions'] : [])];
  }
  const has = all.some((w) => w === 'have' || w === 'has');
  const verbOnly = all.every((w) => AUX.has(w) || FORMS.has(w) || /(ed|ing)$/.test(w) || (missing.length && extra.length && missing.some((m) => extra.some((e) => sameLemma(m, e)))));
  if (verbOnly && all.some((w) => AUX.has(w))) {
    if (all.includes('had')) return ['past-perfect'];
    if (all.includes('will') || all.includes('shall')) return ['future'];
    if (has) return ['perfect-past'];
    if (all.some((w) => ['would', 'could', 'should', 'may', 'might', 'must', 'can'].includes(w))) return ['modals'];
    if (r.some((w) => ['is', 'are', 'was', 'were', 'been', 'being', 'be'].includes(w)) && missing.some((w) => FORMS.has(w) || /ed$/.test(w))) return ['passive'];
    return [/\?\s*$/.test(right) ? 'questions' : 'present'];
  }
  if (missing.length === 1 && extra.length === 1) {
    const [m] = missing, [e] = extra;
    if (sameLemma(m, e)) return ['verb-form'];
    const distance = lev(m, e);
    if (distance <= 2 && Math.min(m.length, e.length) >= 5 && m.slice(0, 2) === e.slice(0, 2) && m.slice(-2) === e.slice(-2)) return ['spelling'];
    if (sharedStart(m, e) >= Math.max(4, Math.floor(Math.min(m.length, e.length) * 0.6))) return ['word-form'];
    if (distance === 1 && Math.min(m.length, e.length) >= 4) return ['spelling'];
  }
  return [];
}

// ---------- вид ошибки ----------
export const RULE_KIND = {
  'plural-uncountable': 'quantity', 'a-uncountable': 'quantity', 'uncountable-verb': 'quantity', 'many-uncountable': 'quantity',
  'much-countable': 'quantity', 'people-is': 'quantity', 'discuss-about': 'objects', 'explain-me': 'objects', 'tell-to': 'objects',
  'wait-your': 'objects', 'depend-from': 'prepositions', 'on-my-opinion': 'prepositions', 'on-the-meeting': 'prepositions',
  'time-prep': 'prepositions', 'in-attachment': 'prepositions', 'in-the-end-of': 'prepositions', 'regarding-to': 'prepositions',
  'according-to-me': 'register', 'i-very-like': 'adverbs', 'do-mistake': 'collocation', 'since-period': 'perfect-past',
  'working-since': 'perfect-past', 'am-agree': 'verb-form', 'question-order': 'questions', 'indirect-question': 'questions',
  'suggest-to': 'gerund', 'looking-forward-to': 'gerund', 'could-you-to': 'gerund', 'let-make-to': 'gerund',
  'then-than': 'spelling', 'its-its': 'spelling', 'your-welcome': 'spelling', misspelling: 'spelling', 'lowercase-i': 'spelling',
  'dear-sirs': 'register', 'do-the-needful': 'register', 'kindly-revert': 'register', 'hope-fine': 'register', 'i-want': 'register',
  'passive-formal': 'register', 'chat-shorthand': 'register', wordy: 'register',
};

const STRUCTURE = new Set(ORDER);
const VERB_LESSONS = new Set(['perfect-past', 'present', 'future', 'past-perfect', 'passive', 'modals', 'conditionals', 'gerund']);
/** Причина, названная проверкой ответа (info.kind), → наш вид; order и form уточняются уроком и типом предложения. */
export const INFO_KIND = {
  article: () => 'articles',
  preposition: () => 'prepositions',
  spelling: () => 'spelling',
  order: (lesson, right) => (STRUCTURE.has(lesson) ? lesson : /\?\s*$/.test(right) ? 'questions' : 'statement'),
  form: (lesson) => (VERB_LESSONS.has(lesson) ? lesson : 'verb-form'),
  missing: (lesson) => lesson, extra: (lesson) => lesson, word: (lesson) => lesson, key: (lesson) => lesson,
};

const fixKinds = (step) => (step.goal === 'fix' && step.bad ? compare(step.options[step.answer], step.bad) : []);
/** Верное предложение целиком: выбранный вариант подставляется в пропуск, если он есть. */
export function fullAnswer(step, answer = null) {
  if (answer !== null && (step.goal === 'cloze' || step.goal === 'wordform')) return step.text.replace('___', stripSides(step, answer).core);
  if (answer !== null && step.goal === 'transform') return [step.before, stripSides(step, answer).core, step.after].filter(Boolean).join(' ').replace(/\s+([.,?!:;])/g, '$1');
  if (['choose', 'fix', 'reply'].includes(step.goal) && String(step.text).includes('___')) return step.text.replace('___', answer ?? step.options[step.answer]);
  return answer ?? correctText(step);
}

/** Виды упражнения: given — ответ ученика, если это ошибка; info.kind — причина от проверки ответа. Не больше двух. */
export function kindsOf(step, lessonId, given = null, info = {}) {
  if (step.kinds) return step.kinds.slice(0, 2);
  const lesson = lessonKind(lessonId);
  if (info.kind && INFO_KIND[info.kind]) return [INFO_KIND[info.kind](lesson, fullAnswer(step))];
  if (given && step.goal !== 'order' && step.goal !== 'arrange') {
    const found = compare(fullAnswer(step), fullAnswer(step, given));
    if (found.length) return found.slice(0, 2);
  }
  const fixed = fixKinds(step);
  return fixed.length ? fixed.slice(0, 2) : [lesson];
}

/** Вид ошибки в карточке (не упражнении): id и уровень, на котором спросили. */
export function cardKind(id, level = 1) {
  const [prefix, code] = id.split(':');
  if (prefix === 'w') return level <= 1 ? 'meaning' : 'word-choice';
  if (prefix === 'i' || prefix === 'p') return 'idioms';
  if (prefix === 'd') return { c: 'collocation', f: 'word-form', p: 'word-choice', r: 'register' }[code] ?? 'word-choice';
  if (prefix === 'g') return 'verb-form';
  if (prefix === 'e') return level <= 1 ? 'meaning' : 'word-choice';
  return 'word-choice';
}

// ---------- где тренировать ----------
/** Виды, по которым упражнений в уроках нет: их тренируют карточки с таким префиксом. */
export const CARD_KINDS = { meaning: 'w:', spelling: 'w:', idioms: 'i:', collocation: 'd:c:', 'word-form': 'd:f:' };
// виды упражнения без ответа ученика не меняются: считаем один раз, а не заново для каждого вида
const known = new WeakMap();
const ownKinds = (step, lessonId) => known.get(step) ?? known.set(step, kindsOf(step, lessonId)).get(step);
/** Упражнения вида: «x:урок:шаг» из уроков, «b:вид:ключ» из банка и «e:сценарий:sШаг» из переданных сценариев (js/everyday.js, SCENARIOS). */
export function poolOf(id, scenarios = []) {
  const out = [];
  const scan = (list, lessonId, name) => list.forEach((step, k) => { if (isExercise(step) && ownKinds(step, lessonId).includes(id)) out.push(name(k)); });
  for (const l of LESSONS) scan(l.steps, l.id, (k) => `x:${l.id}:${k}`);
  for (const sc of scenarios) scan(sc.steps, sc.id, (k) => `e:${sc.id}:s${k}`);
  out.push(...practiceIds(id));
  return out;
}
