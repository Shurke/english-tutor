// Полный разворот accept и near банка: все строки, которые приложение примет. Их читают глазами.
//   node test/practice-expand.mjs <файл или папка для списка>
// Здесь же lint — машинные признаки неграмотной строки (его гоняет и test/practice.js, в том числе по near).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANK } from '../js/practice.js';
import { expandPattern } from './input-data.js';
import { problems } from './patterns.js';

// Соседние слова (a / an, повтор, will going, we needs) и повтор please / yet / already проверяет test/patterns.js.
// Здесь только то, что он пропускает: наречие или лишние слова между частями.
const AGREE = [/\b(we|they|you) (?:\w+ly |also |often )(needs|has|is|was|does|takes|makes)\b/i, /\bI (?:\w+ly |also |often )(needs|has|is|does)\b/i];
const RULES = [
  ['повтор обстоятельства', /\b(yesterday|tomorrow|next week|last month|still)\b[^.?!]*\b\1\b|\bstill\b.*\byet\b.*\byet\b|\byet\b.*\byet\b/i],
  ['согласование через наречие', (s) => AGREE.some((re) => re.test(s))],
  ['a + множественное', /\ban? (?!(?:few|lot|couple|number|pair|good night’s)\b)(?:[\w’-]+ ){0,2}?(?:hours|interviews|times|children|expenses|costs)\b|\ban? (?:\w+[- ])?(?:years|weeks|months|days)[- ]old\b/i],
  ['will + going to через наречие', /\b(will|would|shall|won['’]t)(?: probably| not)+ going to\b/i],
];
/** Что не так со строкой: замечания test/patterns.js и названия сработавших правил отсюда. */
export const lint = (s) => [...problems(s), ...RULES.filter(([, r]) => (typeof r === 'function' ? r(s) : r.test(s))).map(([name]) => name)];
export const LIMIT = 150;

/** Всё, что принимают accept и near одного задания: [['accept' | 'near', строка]] без повторов. */
export function expandStep(step) {
  const out = new Map();
  for (const [name, list] of [['accept', step.accept ?? []], ['near', (step.near ?? []).flatMap((n) => n.answers)]]) {
    for (const p of list) for (const v of expandPattern(p)) if (!out.has(v)) out.set(v, name);
  }
  return [...out].map(([v, name]) => [name, v]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) { console.error('нужна папка для списка'); process.exit(1); }
  mkdirSync(dir, { recursive: true });
  let total = 0, flagged = 0;
  for (const { kind, items } of BANK) {
    const lines = [];
    for (const [key, step] of Object.entries(items)) {
      const list = expandStep(step);
      if (!list.length) continue;
      lines.push(`## ${key} (${list.length}) ${step.ru ?? step.text ?? `${step.before} ___ ${step.after}`}`);
      for (const [name, v] of list) {
        const bad = lint(v);
        if (bad.length) flagged++;
        lines.push(`${name === 'near' ? '~ ' : ''}${v}${bad.length ? `   <<< ${bad.join(', ')}` : ''}`);
      }
      total += list.length;
    }
    writeFileSync(join(dir, `${kind}.txt`), `${lines.join('\n')}\n`);
    console.log(kind, lines.filter((l) => !l.startsWith('##')).length);
  }
  console.log('всего строк', total, 'с замечаниями', flagged);
}
