// «Правильно: …» из шаблона: у каждого шага из нескольких предложений знаки и заглавные на месте.
import * as A from '../js/answer-check.js';
import { parseTemplate } from '../js/answer-graph.js';

/** Все шаги со вводом из всех данных приложения. */
async function typedSteps() {
  const L = await import('../js/lessons.js'), E = await import('../js/everyday.js'), C = (await import('../js/data/checkpoint.js')).default;
  const out = new Set(), seen = new Set();
  const walk = (o) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    if (['translate', 'transform', 'cloze', 'wordform'].includes(o.goal) && o.answers) out.add(o);
    for (const v of Object.values(o)) walk(v);
  };
  walk({ lessons: L.LESSONS, everyday: E.SCENARIOS, C });
  return [...out];
}
/** Случайный путь по шаблону — то, что мог бы набрать ученик. */
const pathOf = (seq, rng) => seq.flatMap((x) => (typeof x === 'string' ? [x] : pathOf(x.alts[Math.floor(rng() * x.alts.length)], rng)));

export default async function run({ check }) {
  console.log('Показ верного варианта (test/shown.js)');
  const { rngFrom } = await import('../js/quick.js');
  const rng = rngFrom(5), bad = [];
  let tried = 0;
  const two = (await typedSteps()).filter((s) => s.answers.some((a) => /[.!?]\s+\S/.test(a)));
  for (const s of two) {
    const need = Math.min(...s.answers.map((a) => (a.match(/[.!?](?=\s+\S)/g) ?? []).length));
    for (const t of [...s.answers, ...(s.accept ?? [])]) {
      for (let k = 0; k < 6; k++) {
        // без знаков и заглавных, с одной ошибкой
        const words = pathOf(parseTemplate(t), rng).join(' ').replace(/[.,!?;:]/g, '').toLowerCase().split(/\s+/).filter(Boolean);
        words.splice(Math.floor(rng() * words.length), 1, 'zzz');
        const r = A.checkAnswer(s, words.join(' '));
        if (r.ok || r.near || !r.best) continue;
        tried++;
        const got = (r.best.match(/[.!?](?=\s+\S)/g) ?? []).length;
        if (got < need || /[.!?]\s+\p{Ll}/u.test(r.best) || /^\p{Ll}/u.test(r.best) || /\bi\b/.test(r.best)) bad.push(r.best);
      }
    }
  }
  check(two.length > 5 && tried > 100 && !bad.length, `шаги из двух предложений (${two.length}, проб ${tried}): знаки и заглавные на месте${bad.length ? ': ' + [...new Set(bad)].slice(0, 5).join(' | ') : ''}`);
}
