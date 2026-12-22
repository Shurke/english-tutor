// Шаблоны accept не должны порождать неверный английский. Шаблон разбирается как граф слов: соседние слова,
// повторы на расстоянии и обороты «ask кого-то …» проверяются по всем путям, без случайной развёртки.
// Шаги не перечисляются по файлам: берётся всё с полем accept из js/data (включая подпапки) и сборщиков.
import { readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseTemplate } from '../js/answer-graph.js';
import { checkAnswer } from '../js/answer-check.js';
import { LESSONS } from '../js/lessons.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.js') ? [join(dir, e.name)] : []));

async function collect() {
  const steps = [];
  const seen = new Set();
  const walk = (o) => {
    if (!o || typeof o !== 'object' || seen.has(o) || o instanceof Set) return;
    seen.add(o);
    if (o instanceof Map) { for (const v of o.values()) walk(v); return; }
    if (Array.isArray(o.accept) || o.also || o.near || o.traps) steps.push(o);
    for (const v of Object.values(o)) walk(v);
  };
  const modules = [...files(join(ROOT, 'js/data')), ...['lessons', 'everyday', 'checkpoint'].map((n) => join(ROOT, `js/${n}.js`))];
  for (const f of modules) walk({ ...(await import(pathToFileURL(f))) });
  return steps;
}

/** Шаблон → позиции слов: word[i], next[i] — что может идти следом (null — конец). */
function graph(template) {
  const word = [];
  const next = [];
  const seq = (items) => {
    let first = [];
    let last = [];
    let empty = true;
    for (const item of items) {
      let part;
      if (typeof item === 'string') {
        if (!/[\p{L}\p{N}]/u.test(item)) continue;
        const i = word.push(item) - 1;
        next.push(new Set());
        part = { first: [i], last: [i], empty: false };
      } else {
        const alts = item.alts.map(seq);
        part = { first: alts.flatMap((a) => a.first), last: alts.flatMap((a) => a.last), empty: alts.some((a) => a.empty) };
      }
      for (const a of last) for (const b of part.first) next[a].add(b);
      if (empty) first = first.concat(part.first);
      last = part.empty ? last.concat(part.last) : part.last;
      empty &&= part.empty;
    }
    return { first, last, empty };
  };
  seq(parseTemplate(template));
  return { word, next };
}

const bare = (w) => w.replace(/^[("“«]+|[.,!?;:)"”»]+$/g, '');
const low = (w) => bare(w).toLowerCase();

/** Начинается ли слово с гласного звука (для a / an). */
function vowelSound(raw) {
  const w = bare(raw);
  if (/^[A-Z]{2,}(s|\b)/.test(w)) return /^[AEFHILMNORSX]/.test(w); // аббревиатура читается по буквам: an HR, a UK
  if (/^\$?\d/.test(w)) return /^\$?(8|(11|18)(\D|$))/.test(w);
  const l = w.toLowerCase();
  if (/^(hour|honest|honou?r|heir)/.test(l)) return true;
  if (/^(univers|uniqu|unit|union|uniform|unanim|use|usu|utilit|eu|one\b|one-|once|u-)/.test(l)) return false;
  return /^[aeiou]/.test(l);
}

const ONCE = new Set(['urgently', 'already', 'yet', 'just', 'originally', 'please']);
const ADVERB = /^(also|often|always|usually|normally|sometimes|never|still|really|just|actually|currently|generally)$/;
const QUANTITY = /^(few|lot|couple|number|pair|good)$/;
const NUMERAL = /^(two|three|four|five|six|seven|eight|nine|ten|twelve|\d+)$/;
const PLURAL = /^(interviews|times|children|expenses|costs|years|minutes|courses|candidates|allergies|tickets|options|issues|problems|emails|messages|days|hours|weeks|months|files|documents|questions|reports|meetings|schedules|timelines|updates|refunds|copays)$/;
const AFTER_NOUN = /^(for|of|to|and|or|by|in|on|at|with|from|before|after|is|are|was|were)$/;
// ask / tell + кого: дальше идёт to + глагол, «how…», «if…» и т. п., но не глагол сразу
const BASE_VERB = /^(leave|drop|bring|send|deliver|put|call|come|give|take|check|confirm|wait|ring|knock|hold|look|review|reply|move|keep)$/;
const STOP = /^(to|how|what|that|if|whether|about|when|where|why|not|and|or|for|i|we|he|she|they|it|there|this)$/;

/** Нарушения в одном шаблоне: строки «что не так». */
export function problems(template) {
  const { word, next } = graph(template);
  const out = new Set();
  word.forEach((raw, i) => {
    const w = low(raw);
    const stop = /[.!?]$/.test(raw);
    for (const j of next[i]) {
      const n = low(word[j]);
      const pair = `«${bare(raw)} ${bare(word[j])}»`;
      if (stop) continue;
      if (w === 'a' && vowelSound(word[j])) out.add(`a перед гласным звуком: ${pair}`);
      if (w === 'an' && !vowelSound(word[j])) out.add(`an перед согласным: ${pair}`);
      if (w === n && !/[,;:]$/.test(raw) && w !== 'that' && w !== 'had') out.add(`слово дважды: ${pair}`);
      if ((w === 'will' || w === 'would') && n === 'going') out.add(`после ${w} не бывает going: ${pair}`);
      // согласование, в том числе через наречие: we needs, we normally needs
      if (/^(we|they|you|i)$/.test(w)) {
        const verbs = ADVERB.test(n) ? [...next[j]].map((k) => word[k]) : [word[j]];
        for (const v of verbs) if (/^(needs|has|is|was|does|takes|makes)$/.test(low(v)) && !(w === 'i' && low(v) === 'was')) out.add(`согласование: «${bare(raw)} … ${bare(v)}»`);
      }
      // will probably not going to (а are not going to — верно)
      if (/^(will|would|shall|won['’]t)$/.test(w) && /^(probably|not|also|definitely)$/.test(n)) {
        const todo = [...next[j]];
        while (todo.length) {
          const k = todo.pop(), v = low(word[k]);
          if (v === 'going') out.add(`после ${w} не бывает going: ${pair} going`);
          else if (/^(probably|not|also|definitely)$/.test(v)) todo.push(...next[k]);
        }
      }
      if (w === 'a' || w === 'an') {
        // a meetings, an interviews, a long working hours; a few hours и a couple of days — верно
        if (!QUANTITY.test(n)) for (const k of [j, ...next[j]]) if (PLURAL.test(low(word[k])) && (next[k].size === 0 || [...next[k]].some((m) => AFTER_NOUN.test(low(word[m]))))) out.add(`${w} + множественное: «${bare(word[k])}»`);
        // a ten-years-old car, a three-days course, a three days course
        if (/^[a-z]+-(years|months|weeks|days|hours|minutes|miles)(-|$)/.test(n)) out.add(`мера в составном определении без -s: «${bare(word[j])}»`);
        if (NUMERAL.test(n)) for (const k of next[j]) {
          if (/^(years|months|weeks|days|hours|minutes)$/.test(low(word[k])) && [...next[k]].some((m) => !AFTER_NOUN.test(low(word[m])) && !/^(ago|later|old)$/.test(low(word[m])))) out.add(`${w} + число + множественное: «${bare(word[j])} ${bare(word[k])}»`);
        }
      }
    }
    if (ONCE.has(w)) {
      const todo = [...next[i]];
      const seen = new Set();
      while (todo.length) {
        const j = todo.pop();
        if (seen.has(j)) continue;
        seen.add(j);
        if (low(word[j]) === w) out.add(`«${w}» дважды в одной фразе`);
        todo.push(...next[j]);
      }
    }
    if (/^(ask|asks|asked|tell|tells|told)$/.test(w)) {
      const go = (at, path) => {
        for (const j of next[at]) {
          const n = low(word[j]);
          if (path.length && BASE_VERB.test(n)) out.add(`после ${w} кого-то нужен to: «${[w, ...path, n].join(' ')}»`);
          else if (path.length < 3 && !STOP.test(n)) go(j, [...path, n]);
        }
      };
      go(i, []);
    }
  });
  return [...out];
}

// Найденное проверкой опубликованных заданий: [эталон, по которому найти шаг, ответ, чем он должен быть].
// reject — не засчитан и не «почти»; near — «верно, но не то»; trap — ловушка с пояснением.
const CASES = [
  ['Please ask the driver to leave the order at the door.', 'Please ask the driver leave the order on the doorstep', 'trap'],
  ['Please ask the driver to leave the order at the door.', 'Could you tell the courier leave it at the door?', 'trap'],
  ['It might be worth considering another option.', 'Maybe it be worth considering another option.', 'reject'],
  ['Please look into this issue urgently.', 'I urge you to urgently investigate the issue urgently', 'reject'],
  ['Please look into this issue urgently.', 'Could you deal with the issue?', 'near'],
  ['Please look into this issue urgently.', 'Please look into this situation', 'near'],
  ['=followup', 'I just would just like to follow up on my email from Monday', 'reject'],
  ['=followup', 'I would like to follow up on my message I sent on Monday', 'reject'],
  ['were going to', 'were originally going to originally', 'reject'],
  ['I feel like I’m doing more than my fair share.', 'I think I do more than my weight', 'reject'],
  ['I feel like I’m doing more than my fair share.', 'I feel I am carrying more than my part', 'reject'],
  ['Come over around five, and we’ll cook together.', 'Come at five, and we will cook', 'near'],
  ['I need to reschedule my appointment for next week.', 'Can I move my appointment for next week', 'reject'],
  ['Unfortunately, the tickets are already sold out.', 'Unfortunately, the tickets have been already sold out', 'reject'],
  ['Unfortunately, the tickets are already sold out.', 'Unfortunately, the tickets have been sold out', 'reject'],
  ['only after the audit that', 'only following the audit was completed that', 'reject'],
];

/** Ответы из near / traps шага: [{ answers, say }]. */
const list = (x) => (Array.isArray(x) ? x.flatMap((n) => n.answers ?? []) : []);

export default async function testPatterns({ check, fail }) {
  console.log('шаблоны accept');
  let bad = 0;
  const oops = (msg) => { bad++; fail(msg); };
  const steps = await collect();
  let templates = 0;
  for (const step of steps) {
    // near ученику показывают как «верно, но…»: он тоже должен быть грамотным
    for (const t of [...(step.accept ?? []), ...list(step.also), ...list(step.near)]) {
      templates++;
      for (const p of problems(t)) oops(`${p} — ${t.slice(0, 140)}`);
    }
    // ловушка неграмотна намеренно, но не должна засчитываться: иначе accept её перекрывает
    for (const t of step.answers ? list(step.traps) : []) {
      if (/[[\]|]/.test(t)) continue;
      if (checkAnswer(step, t).ok) oops(`ловушка засчитывается: «${t}»`);
    }
  }
  check(steps.length >= 186 && !bad, `${steps.length} заданий, ${templates} шаблонов без неверных сочетаний`);

  const wrong = ['a ten-years-old car', 'we have only invited two candidates for an interviews', 'we normally needs around three weeks', 'a three-days course', 'a three days course', 'we will probably not going to hire', 'she has an [two|] expenses'];
  const fine = ['we are not going to hire', 'they are probably not going to come', 'a few hours later', 'a ten-year-old car', 'it takes a couple of days', 'you usually need a week', 'a good three days of work'];
  check(wrong.every((t) => problems(t).length) && !fine.some((t) => problems(t).length), `правила ловят неграмотное и не трогают верное: ${[...wrong.filter((t) => !problems(t).length), ...fine.filter((t) => problems(t).length)].join(' | ')}`);

  bad = 0;
  for (const [key, answer, want] of CASES) {
    const hit = steps.filter((s) => (key === '=followup'
      ? Array.isArray(s.accept) && s.accept.some((a) => a.includes('follow up on my [email|message]'))
      : s.answers?.includes(key)));
    if (!hit.length) { oops(`не найден шаг «${key}»`); continue; }
    for (const step of hit) {
      const r = checkAnswer(step, answer);
      const got = r.ok ? 'ok' : r.near ? 'near' : r.trap ? 'trap' : 'reject';
      if (got !== want) oops(`«${answer}»: ${got}, а должно быть ${want}`);
    }
  }
  const cloze = LESSONS.flatMap((l) => l.steps).find((s) => s.text?.includes('but to some ___ it still depends'));
  if (!cloze || checkAnswer(cloze, 'measure').ok || !checkAnswer(cloze, 'degree').ok) oops('to some ___: measure не годится, degree годится');
  check(!bad, `найденные проверкой ошибки (${CASES.length + 1}) не засчитываются`);
}
