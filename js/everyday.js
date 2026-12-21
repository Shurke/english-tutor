// «Повседневный английский»: практический английский для быта, поездок и общения по сценариям.
// Чистая логика без DOM (проверяет test/everyday.js). Экраны — js/everyday-ui.js, озвучка диалогов — js/everyday-audio.js.
//
// Структура: 8 блоков (BLOCKS), в блоке 3–5 сценариев. Данные блока — один файл js/data/everyday/<блок>.js:
//   export default (s) => ({ id, title, scenarios: [ { id, title, summary, vocab, dialog, functional, steps }, … ] })
// где s — помощники шагов (read, order, choose, fix, arrange, cloze, translate, transform, wordform, reply).
// Чтобы добавить блок: положить файл данных, добавить import и поставить его третьим полем строки блока в LIST ниже.
//
// Карточки повторения (источник «e»): e:<сценарий>:<слово> — слова, e:<сценарий>:f<N> — фразы (N с 1), e:<сценарий>:s<N> —
// упражнение практики, в котором ошиблись (N с 0, как у x: в уроках: нумерацию шагов не меняйте, новые шаги — в конец).
import homeBlock from './data/everyday/home.js';
import foodBlock from './data/everyday/food.js';
import travelBlock from './data/everyday/travel.js';
import healthBlock from './data/everyday/health.js';
import socialBlock from './data/everyday/social.js';
import shoppingBlock from './data/everyday/shopping.js';
import housingBlock from './data/everyday/housing.js';
import leisureBlock from './data/everyday/leisure.js';
import { read, order, choose, fix, arrange } from './lessons.js';
import { cloze, translate, transform, wordform } from './data/input-kit.js';
import { isExercise, correctText } from './check.js';
import { registerSource, LEARNED_BOX } from './srs.js';
import { expandPhrase } from './answer-check.js';
import { formsOf, shuffle, overlaps, toRecall, toTyped } from './words.js';

/** Новый тип шага: реплика собеседника (line, по-английски, озвучивается) и три ответа, верный ровно один. */
const reply = (line, right, wrong, explain) => ({ ...choose('Что ответить?', right, wrong, explain), goal: 'reply', line });
export const STEP_HELPERS = { read, order, choose, fix, arrange, cloze, translate, transform, wordform, reply };

// Блоки по порядку: [id, название, о чём, данные блока | null]. Блок без данных показывается как «скоро».
const LIST = [
  ['home', 'Быт и дом', 'Распорядок, домашние дела, поломки, соседи', homeBlock],
  ['food', 'Еда и рестораны', 'Продукты, магазин, ресторан, готовка', foodBlock],
  ['travel', 'Путешествия и транспорт', 'Аэропорт, отель, транспорт, навигация', travelBlock],
  ['health', 'Здоровье', 'Врач, симптомы, аптека, страховка', healthBlock],
  ['social', 'Общение', 'Знакомство, small talk, приглашения, мнение', socialBlock],
  ['shopping', 'Покупки и услуги', 'Магазины, возвраты, банк, почта, ремонт', shoppingBlock],
  ['housing', 'Жильё и документы', 'Аренда, коммунальные услуги, госучреждения', housingBlock],
  ['leisure', 'Досуг', 'Спорт, кино и книги, события, погода', null],
  ['shopping', 'Покупки и услуги', 'Магазины, возвраты, банк, почта, ремонт', null],
  ['housing', 'Жильё и документы', 'Аренда, коммунальные услуги, госучреждения', null],
  ['leisure', 'Досуг', 'Спорт, кино и книги, события, погода', leisureBlock],
];

// Уроки «Общего английского» и колоды разговорных фраз, которые показываются в своём блоке (id уроков и ситуаций не меняются).
export const EXTRA = {
  food: { lessons: ['g-dining'], situations: ['dining'] },
  travel: { lessons: ['g-travel'], situations: ['travel'] },
  health: { lessons: ['g-health'], situations: ['health'] },
  social: { lessons: ['g-smalltalk-start', 'g-smalltalk-keep', 'g-colleagues', 'g-wishes', 'g-chat', 'g-connectors', 'g-culture'], situations: ['smalltalk', 'office', 'wishes', 'chat', 'connectors'] },
  housing: { lessons: ['g-home'], situations: ['home'] },
  leisure: { lessons: ['g-weekend'], situations: ['plans'] },
};

export const vid = (scenario, word) => `e:${scenario}:${word}`;
export const fid = (scenario, n) => `e:${scenario}:f${n}`;
export const sid = (scenario, k) => `e:${scenario}:s${k}`;

/** Блоки со сценариями: у каждого сценария проставлены block, id карточек (key) и номера фраз. */
export const BLOCKS = LIST.map(([id, title, summary, build]) => {
  const data = build ? build(STEP_HELPERS) : { scenarios: [] };
  const scenarios = data.scenarios.map((sc) => ({
    ...sc, block: id,
    vocab: sc.vocab.map((v) => ({ ...v, key: vid(sc.id, v.id), scenario: sc.id, group: 'vocab' })),
    functional: sc.functional.map((f, i) => ({ ...f, id: `f${i + 1}`, key: fid(sc.id, i + 1), scenario: sc.id, group: 'phrase' })),
  }));
  return { id, title, summary, scenarios, extra: EXTRA[id] ?? { lessons: [], situations: [] } };
});
export const blockById = (id) => BLOCKS.find((b) => b.id === id);
export const SCENARIOS = BLOCKS.flatMap((b) => b.scenarios);
export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id);

export const PARTS = [
  { id: 'words', title: 'Слова' },
  { id: 'dialog', title: 'Диалог' },
  { id: 'phrases', title: 'Фразы' },
  { id: 'practice', title: 'Практика' },
];

// ---------- прогресс ----------
const introduced = (state, ids) => ids.every((id) => !!state.cards[id]);
/** Какие части сценария пройдены: слова и фразы — по карточкам повторения, диалог и практика — по сохранённому прогрессу. */
export function partsDone(prog, state, sc) {
  const e = prog.scenarios[sc.id] ?? {};
  return {
    words: introduced(state, sc.vocab.map((v) => v.key)),
    dialog: !!e.dialog,
    phrases: introduced(state, sc.functional.map((f) => f.key)),
    practice: !!e.practice,
  };
}
export const partsCount = (done) => Object.values(done).filter(Boolean).length;
/** Сколько сценариев блока пройдено полностью (все четыре части). */
export function blockProgress(prog, state, block) {
  const done = block.scenarios.filter((sc) => partsCount(partsDone(prog, state, sc)) === PARTS.length).length;
  return { done, total: block.scenarios.length };
}
/** Сколько карточек сценария выучено (коробка 5 и выше). */
export const learnedCount = (state, sc) => [...sc.vocab, ...sc.functional].filter((x) => state.cards[x.key]?.box >= LEARNED_BOX).length;

// ---------- слова в примере ----------
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/**
 * Где слово или фраза в примере: { before, hit, after } или null. У первого слова допустимы формы (leak → leaking, drop → dropped),
 * остальные слова стоят как в данных. Регистр не важен.
 */
export function findEn(ex, en) {
  const [first, ...rest] = en.split(' ');
  const head = formsOf(first.toLowerCase()).map(esc).join('|');
  const re = new RegExp(`(^|[^A-Za-z’'])((?:${head})${rest.map((w) => ` ${esc(w)}`).join('')})(?![A-Za-z])`, 'i');
  const m = re.exec(ex);
  if (!m) return null;
  const at = m.index + m[1].length;
  return { before: ex.slice(0, at), hit: m[2], after: ex.slice(at + m[2].length) };
}

// ---------- карточки ----------
const ITEMS = new Map();
for (const sc of SCENARIOS) {
  for (const x of [...sc.vocab, ...sc.functional]) ITEMS.set(x.key, x);
}
/** Слово, фраза или упражнение практики по id карточки (или undefined, если данных больше нет). */
export function getItem(id) {
  if (ITEMS.has(id)) return ITEMS.get(id);
  const [, scId, rest] = id.split(':');
  const sc = scenarioById(scId), k = /^s(\d+)$/.exec(rest ?? '');
  const step = k && sc?.steps[Number(k[1])];
  return step && isExercise(step) ? { kind: 'step', key: id, step, scenario: sc.id, block: sc.block } : undefined;
}
export const totalItems = () => ITEMS.size;

const revealOf = (it) => (it.group === 'vocab'
  ? { title: it.en, ru: it.ru, ex: it.ex, parts: findEn(it.ex, it.en), exRu: it.exRu, speak: it.en }
  : { title: it.en, ru: it.ru, speak: it.en, note: it.note });

/** Три отвлекающих того же вида (слова к словам, фразы к фразам): сначала из сценария, потом из блока, потом из всех; без пересечения по смыслу. */
function distractors(it, rng) {
  const sc = scenarioById(it.scenario);
  const same = (x) => x.group === it.group && x.key !== it.key && x.en.toLowerCase() !== it.en.toLowerCase();
  const pool = [
    ...shuffle([...ITEMS.values()].filter((x) => same(x) && x.scenario === it.scenario), rng),
    ...shuffle([...ITEMS.values()].filter((x) => same(x) && x.scenario !== it.scenario && scenarioById(x.scenario).block === sc.block), rng),
    ...shuffle([...ITEMS.values()].filter((x) => same(x) && scenarioById(x.scenario).block !== sc.block), rng),
  ];
  const out = [];
  for (const x of pool) {
    if (overlaps(it.ru, x.ru) || out.some((o) => overlaps(o.ru, x.ru))) continue;
    out.push(x);
    if (out.length === 3) break;
  }
  return out;
}

/** kind: en-ru (выбрать значение), ru-en (выбрать слово или фразу), cloze (вставить в пример; только у слов). */
export function makeExercise(id, kind, rng = Math.random) {
  const it = getItem(id);
  if (!it || it.kind === 'step') return null;
  const options = shuffle([it, ...distractors(it, rng)], rng);
  const base = { id, kind, item: it, reveal: revealOf(it), type: 'choice', answer: options.indexOf(it) };
  if (kind === 'en-ru') {
    return { ...base, prompt: 'Выберите значение', stem: it.en, stemLang: 'en', speak: it.en, options: options.map((x) => x.ru), optLang: 'ru', correct: it.ru };
  }
  const en = { options: options.map((x) => x.en), optLang: 'en', correct: it.en };
  if (kind === 'cloze' && it.group === 'vocab') {
    const f = findEn(it.ex, it.en);
    // смысл по-русски над предложением: без него в пропуск может подойти и другое слово; варианты — в начальной форме
    return { ...base, ...en, prompt: 'Что подходит? Варианты — в начальной форме.', stem: null, stemSub: it.ru, sentence: { before: f.before, after: f.after } };
  }
  return { ...base, ...en, kind: 'ru-en', prompt: it.group === 'vocab' ? 'Выберите английское слово' : 'Выберите фразу', stem: it.ru, stemLang: 'ru' };
}

/** Упражнение-перевод набором: русская фраза → английская (вводится с клавиатуры, проверка прощает регистр и сокращения). */
export const typedExercise = (id) => {
  const it = getItem(id);
  return { id, type: 'step', kind: 'typed', item: it, step: { goal: 'translate', ru: it.ru, answers: expandPhrase(it.en), shown: it.en, note: it.note ?? it.ru } };
};

/** Коробка 1 — значение, 2 — перевод или вставка, с 3-й — вставка или «вспомните перевод». У фраз вставки нет. */
export function kindForBox(box, group, rng = Math.random) {
  if (group === 'phrase') return box <= 1 && rng() < 0.5 ? 'en-ru' : 'ru-en';
  if (box <= 1) return rng() < 0.5 ? 'en-ru' : 'ru-en';
  if (box === 2) return rng() < 0.5 ? 'ru-en' : 'cloze';
  return rng() < 0.5 ? 'cloze' : 'en-ru';
}

registerSource('e', {
  getItem,
  exercise: (id, { box = 1, rng = Math.random } = {}) => {
    const it = getItem(id);
    if (it.kind === 'step') return { id, type: 'step', step: it.step };
    const kind = kindForBox(box, it.group, rng), ex = makeExercise(id, kind, rng);
    return kind === 'cloze' ? ex : toTyped(toRecall(ex, box, it.en), box, it, rng);
  },
  label: (id) => {
    const it = getItem(id);
    if (!it) return null;
    return it.kind === 'step' ? { text: correctText(it.step), sub: scenarioById(it.scenario).title } : { text: it.en, sub: it.ru };
  },
});

