// Разбор после ответа — про то же, о чём спрашивали: показанная фраза и звук содержат выпавший ответ,
// а заметка, сравнивающая варианты, называет и спрошенный. Подключается из test/run.js.
import D from '../js/data/depth.js';
import * as X from '../js/depth.js';
import * as V from '../js/irregular.js';
import * as I from '../js/idioms.js';
import * as P from '../js/phrases.js';
import PHRASES from '../js/data/phrases.js';
import IDIOMS from '../js/data/idioms.js';
import { rngFrom } from '../js/quick.js';
import { formsOf } from '../js/word-forms.js';
import { spoken } from '../js/speak.js';

// своя, а не из js/depth.js: тест должен идти и на коде, где разбор ещё показывал первый вариант
const straight = (s) => String(s).replace(/’/g, "'");
const has = (text, word) => new RegExp(`(^|[^A-Za-z])${straight(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'i').test(straight(text));
/** Ответ в тексте с учётом формы: require → required; идиома — по всем своим словам. */
const hasForm = (text, answer) => has(text, answer) || (answer.includes(' ') ? !!I.findSpan(String(text), answer) : [...formsOf(answer)].some((f) => has(text, f)));
/** Первый вызов rng выбирает i-й из n вариантов, дальше — обычный генератор. */
const force = (i, n) => { const rest = rngFrom(i + 1); let first = true; return () => (first ? (first = false, (i + 0.5) / n) : rest()); };

export default function run({ check }) {
  console.log('Разбор — про спрошенный ответ (test/asked.js)');
  const phrase = [], sound = [], note = [];
  const compares = (text, variants, asked) => !!text && !has(text, asked) && variants.some((v) => v !== asked && has(text, v));

  let cards = 0;
  for (const c of D.colloc) {
    if (c.answers.length > 1) cards++;
    for (let i = 0; i < c.answers.length; i++) {
      const ex = X.makeExercise(`d:c:${c.id}`, 'choice', force(i, c.answers.length));
      const asked = ex.sentence.hit, want = X.fill(c.text, asked).text, at = `${c.id}: ${asked}`;
      if (ex.options[ex.answer] !== asked || ex.reveal.title !== want) phrase.push(at);
      if (ex.reveal.speak !== want) sound.push(at);
      if (compares(ex.reveal.note, c.answers, asked)) note.push(at);
      // остальные употребимые варианты названы заметкой или строкой «Ещё говорят»
      const said = `${ex.reveal.note ?? ''} ${(ex.reveal.also ?? []).join(' ')}`;
      if ((c.ask ?? c.answers).some((a) => a !== asked && !has(said, a))) phrase.push(`${at} (нет остальных)`);
      if (ex.reveal.also?.some((t) => t === want)) phrase.push(`${at} (повтор)`);
    }
  }

  const other = (ex, answer, variants = []) => {
    const at = `${ex.id} ${ex.kind}: ${answer}`;
    if (!hasForm(`${ex.reveal.title} ${ex.reveal.ex ?? ''}`, answer)) phrase.push(at);
    if (!hasForm(ex.reveal.speak, answer)) sound.push(at);
    if (compares(ex.reveal.note, variants, answer)) note.push(at);
  };
  for (const f of D.family) for (let i = 0; i < f.sentences.length; i++) {
    const ex = X.makeExercise(`d:f:${f.id}`, 'choice', force(i, f.sentences.length));
    other(ex, ex.sentence.hit);
  }
  for (const p of D.pair) for (let i = 0; i < p.items.length; i++) {
    const ex = X.makeExercise(`d:p:${p.id}`, 'choice', force(i, p.items.length));
    other(ex, ex.options[ex.answer], p.words);
  }
  for (const r of D.register) {
    const ex = X.makeExercise(`d:r:${r.id}`, 'choice', rngFrom(1));
    other(ex, ex.options[ex.answer], r.formal);
  }
  for (const id of V.decks().flatMap((d) => d.ids)) {
    const ex = V.makeExercise(id, 'choose', rngFrom(1));
    other(ex, ex.options[ex.answer]);
  }
  for (const x of IDIOMS) for (const kind of ['ru-en', 'cloze', 'particle']) {
    const ex = I.makeExercise(I.iid(x.id), kind, rngFrom(2));
    if (ex.type === 'type') other(ex, ex.answer);
    else if (ex.optLang === 'en') other(ex, ex.options[ex.answer]);
  }
  for (const x of PHRASES) for (const kind of ['ru-en', 'cloze']) {
    const ex = P.makeExercise(P.phid(x.id), kind, rngFrom(3));
    other(ex, ex.options[ex.answer]);
  }

  check(spoken('chase sb/sth up') === 'chase somebody or something up' && spoken('touch base (with sb)') === 'touch base (with somebody)', 'голос не читает sb и sth по буквам');
  check(cards > 100, `сочетаний с несколькими верными словами: ${cards}`);
  check(!phrase.length, `показанная фраза содержит спрошенный ответ (${phrase.length}) ${phrase.slice(0, 4).join('; ')}`);
  check(!sound.length, `звук содержит спрошенный ответ (${sound.length}) ${sound.slice(0, 4).join('; ')}`);
  check(!note.length, `заметка, сравнивающая варианты, называет спрошенный (${note.length}) ${note.slice(0, 4).join('; ')}`);
}
