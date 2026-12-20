// Логика модуля «Идиомы»: колоды-темы, поиск выражения в примере, частицы, упражнения, источник повторений.
import * as S from '../js/srs.js';
import * as I from '../js/idioms.js';
import IDIOMS, { THEMES } from '../js/data/idioms.js';
import { fileURLToPath } from 'node:url';

export function run() {
  let failures = 0;
  const check = (cond, msg) => { if (cond) console.log(`  ✓ ${msg}`); else { failures++; console.log(`  ✗ ${msg}`); } };
  const seeded = (n) => () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32);

  console.log('idioms.js: колоды');
  const ds = I.decks();
  check(ds.length === THEMES.length && ds.reduce((n, d) => n + d.ids.length, 0) === IDIOMS.length, `колода = тема: ${ds.length} тем, все ${IDIOMS.length} единиц распределены`);
  check(ds.every((d) => d.ids.length >= 15 && d.ids.length <= 18) || ds.every((d) => d.ids.length >= 10 && d.ids.length <= 25), 'в теме 10–25 единиц');
  check(I.deckById('meeting').ids[0] === 'i:touch-base' && I.getIdiom('i:touch-base').key === 'i:touch-base', 'id карточки — «i:<id>»');
  check(S.isLive('i:touch-base') && !S.isLive('i:no-such'), 'источник «i:» подключён к движку');
  const dp = I.deckProgress({ cards: { 'i:touch-base': { box: 5 }, 'i:set-up': { box: 1 } } }, I.deckById('meeting'));
  check(dp.introduced === 2 && dp.learned === 1, 'deckProgress');

  console.log('idioms.js: выражение в примере');
  const cases = [
    ['Let\'s touch base on Friday to review the numbers.', 'touch base (with sb)', 'touch base'],
    ["I've penciled in Thursday at 2 p.m. for the review, but we can still move it.", 'pencil sth in', 'penciled in'],
    ['Thank you for fitting me in at such short notice.', 'fit sb in', 'fitting me in'],
    ['Sorry, something urgent has come up, so I need to move our call.', 'something comes up', 'come up'],
  ];
  for (const [ex, en, hit] of cases) check(I.findSpan(ex, en)?.hit === hit, `findSpan «${en}» → «${hit}»`);
  check(I.findSpan('We need to talk.', 'touch base') === null, 'нет выражения → null');
  const noSpan = IDIOMS.filter((x) => !I.findSpan(x.ex, x.en));
  check(noSpan.length <= IDIOMS.length * 0.05, `пропуск можно сделать почти везде: без пропуска ${noSpan.length} из ${IDIOMS.length}`);
  check(IDIOMS.every((x) => { const f = I.findSpan(x.ex, x.en); return !f || (f.hit.length > 0 && f.before + f.hit + f.after === x.ex); }), 'найденный фрагмент не пустой и вместе с краями даёт исходное предложение');

  console.log('idioms.js: частицы');
  for (const [en, stem, ans] of [['follow up', 'follow ___', 'up'], ['pencil sth in', 'pencil sth ___', 'in'], ['set up (a meeting)', 'set ___', 'up'], ['get back to sb', 'get ___ sb', 'back to'], ['run sth by sb', 'run sth ___ sb', 'by'], ['look into sth', 'look ___ sth', 'into']]) {
    const p = I.particleOf(en);
    check(p?.stem === stem && p?.answer === ans, `particleOf(«${en}») → ${stem} → ${ans}`);
  }
  check(I.particleOf('touch base') === null, 'у обычной идиомы частицы нет');
  const phr = IDIOMS.filter((x) => x.kind === 'phrasal');
  check(phr.every((x) => I.particleOf(x.en)), `у всех ${phr.length} фразовых глаголов есть частица`);

  console.log('idioms.js: упражнения');
  const rng = seeded(11);
  const bad = [];
  let styleN = 0, particleN = 0, clozeN = 0;
  for (const x of IDIOMS) for (const kind of I.KINDS) {
    const ex = I.makeExercise(I.iid(x.id), kind, rng), where = `${x.id}/${kind}`;
    if (!ex) { bad.push(`${where}: нет упражнения`); continue; }
    if (ex.type === 'choice') {
      if (new Set(ex.options).size !== ex.options.length || ex.options.length < 3) bad.push(`${where}: варианты`);
      if (ex.kind === 'style' ? ex.answer !== I.STYLES.indexOf(x.style) : ex.options[ex.answer] !== (ex.kind === 'en-ru' ? x.ru : x.en)) bad.push(`${where}: верный вариант не тот`);
      if (ex.kind === 'cloze') { clozeN++; if (ex.options.length !== 4) bad.push(`${where}: нужно 4 варианта`); }
      if (ex.kind === 'style') styleN++;
    } else { particleN++; if (!ex.answer || !ex.stem.includes('___')) bad.push(`${where}: ввод`); }
    if (!ex.reveal?.badge || !ex.reveal.title || !ex.reveal.exRu) bad.push(`${where}: нет карточки ответа`);
    if (x.style === 'spoken' && !ex.reveal.alt) bad.push(`${where}: у spoken нет замены в карточке`);
  }
  check(bad.length === 0, bad.length ? bad.slice(0, 5).join('; ') : `все ${IDIOMS.length * I.KINDS.length} упражнений корректны`);
  check(styleN === IDIOMS.length && particleN === phr.length && clozeN >= IDIOMS.length * 0.95, `стиль ${styleN}, частица ${particleN}, вставка ${clozeN}`);
  const st = I.makeExercise('i:down-to-the-wire', 'style', rng);
  check(st.options.length === 3 && st.options[st.answer].includes('Только в разговоре') && st.reveal.why.includes('фамильярно') && st.reveal.alt.includes('tight'), 'style: три варианта, пояснение и замена для spoken');
  const fm = IDIOMS.find((x) => x.style === 'formal');
  check(I.makeExercise(I.iid(fm.id), 'style', rng).options[I.STYLES.indexOf('formal')].includes('Официально'), 'style: formal → «Официально»');
  const cl = I.makeExercise('i:touch-base', 'cloze', seeded(2));
  check(cl.sentence.before === "Let's " && cl.sentence.after === ' on Friday to review the numbers.' && cl.correct === 'touch base (with sb)', 'cloze: выражение вырезано, правильный вариант — en');
  const pt = I.makeExercise('i:set-up', 'particle');
  check(pt.type === 'type' && pt.answer === 'up' && pt.stem === 'set ___' && pt.hint.includes('u'), 'particle: set ___ → up');
  check(I.makeExercise('i:touch-base', 'particle').type === 'choice', 'у не-фразового глагола particle заменяется выбором');
  check(I.makeExercise('i:no-such', 'cloze') === null, 'неизвестный id → null');
  check(JSON.stringify(I.makeExercise('i:touch-base', 'ru-en', seeded(5)).options) === JSON.stringify(I.makeExercise('i:touch-base', 'ru-en', seeded(5)).options), 'воспроизводимо при том же rng');
  const kinds = new Set();
  const spokenPhrasal = IDIOMS.find((x) => x.style === 'spoken' && x.kind === 'phrasal') ?? IDIOMS.find((x) => x.kind === 'phrasal');
  for (let b = 1; b <= 7; b++) for (let k = 0; k < 30; k++) kinds.add(`${b}:${I.kindForBox(b, seeded(b * 100 + k), I.getIdiom(I.iid(spokenPhrasal.id)))}`);
  check([...kinds].every((k) => (+k[0] <= 1 ? ['en-ru', 'ru-en'] : +k[0] === 2 ? ['ru-en', 'cloze'] : ['cloze', 'style', 'particle']).includes(k.slice(2))) && kinds.has('7:particle'), 'kindForBox: низкие коробки — значение, высокие — вставка, стиль, частица');

  console.log('idioms.js: повторения');
  const src = S.sourceOf('i:touch-base');
  check(src.label('i:touch-base').text === 'touch base (with sb)' && src.exercise('i:touch-base', { box: 6, rng: () => 0.9 }).reveal.badge.style === 'email', 'источник «i:»: подпись и упражнение');
  const state = S.fresh();
  for (let k = 0; k < 3; k++) { S.introduce(state, 'i:touch-base', 100); S.introduce(state, 'w:allocate', 100); }
  check(S.stats(state, 101, 'i:').total === 1 && S.stats(state, 101, 'w:').total === 1 && S.stats(state, 101).total === 2, 'stats по префиксам: идиомы и слова считаются отдельно');
  check(S.dueIds(state, 101).sort().join() === 'i:touch-base,w:allocate', 'идиомы и слова — в одной очереди повторения');

  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = run();
  console.log(f ? `\n${f} ошибок` : '\nВсё в порядке');
  process.exit(f ? 1 : 0);
}
