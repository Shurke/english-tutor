// «Повседневный английский»: структура блоков, данные сценариев, карточки повторения, прогресс. Без зависимостей.
import { readFileSync, readdirSync } from 'node:fs';
import { BLOCKS, SCENARIOS, EXTRA, PARTS, blockById, scenarioById, getItem, findEn, makeExercise, typedExercise, partsDone, blockProgress, vid, fid, sid } from '../js/everyday.js';
import * as P from '../js/everyday-progress.js';
import * as K from '../js/check.js';
import * as A from '../js/answer-check.js';
import * as S from '../js/srs.js';
import { overlaps } from '../js/words.js';
import { describe } from '../js/quick.js';
import { LESSONS } from '../js/lessons.js';
import PHRASES, { SITUATIONS } from '../js/data/phrases.js';
import { analyze } from '../js/writecheck.js';

const BLOCK_IDS = ['home', 'food', 'travel', 'health', 'social', 'shopping', 'housing', 'leisure'];
const ru = (s) => /[а-яё]/i.test(s ?? '');
const lat = (s) => /[a-z]/i.test(s ?? '');
const norm = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/[.,!?—-]/g, ' ').replace(/\s+/g, ' ').trim();
const ms = (w) => [...w].sort().join('|');
// британское написание в американских примерах
const BRIT = /\b(colour|favourite|neighbour|organis|realis|apologis|centre|metre|litre|grey|cheque|programme|travell|cancell(?:ed|ing)|flat\b(?! rate)|lift\b|rubbish|petrol|holiday home|queue)/i;

export default function run({ check, fail }) {
  console.log('\nПовседневный английский (test/everyday.js)');
  let bad = 0;
  const oops = (m) => { fail(m); bad++; };
  const done = (label) => { check(bad === 0, label); bad = 0; };

  // ---------- блоки ----------
  check(BLOCKS.map((b) => b.id).join() === BLOCK_IDS.join(), 'восемь блоков по порядку');
  for (const b of BLOCKS) {
    if (!ru(b.title) || !ru(b.summary)) oops(`${b.id}: название и описание по-русски`);
    if (b.scenarios.length && (b.scenarios.length < 3 || b.scenarios.length > 5)) oops(`${b.id}: сценариев ${b.scenarios.length}, нужно 3–5`);
  }
  check(blockById('home').scenarios.length === 4, 'блок «Быт и дом»: 4 сценария');
  done('блоки: названия и число сценариев');

  // файл данных блока подключён строкой списка и лежит в ASSETS
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const files = readdirSync(new URL('../js/data/everyday/', import.meta.url)).filter((f) => f.endsWith('.js'));
  for (const f of files) if (!sw.includes(`'js/data/everyday/${f}'`)) oops(`js/data/everyday/${f} нет в ASSETS`);
  for (const f of ['js/everyday.js', 'js/everyday-ui.js', 'js/everyday-audio.js', 'js/everyday-progress.js', 'css/everyday.css']) if (!sw.includes(`'${f}'`)) oops(`${f} нет в ASSETS`);
  const src = readFileSync(new URL('../js/everyday.js', import.meta.url), 'utf8');
  for (const f of files) if (!src.includes(`./data/everyday/${f}`)) oops(`js/data/everyday/${f} не подключён в js/everyday.js`);
  for (const b of BLOCKS.filter((x) => x.scenarios.length)) if (!files.includes(`${b.id}.js`)) oops(`${b.id}: нет файла данных`);
  done('файлы блоков в ASSETS и в списке блоков');

  // ---------- сценарии ----------
  const ids = new Set(), keys = new Set(), enSeen = new Set(), prompts = new Set();
  for (const b of BLOCKS) for (const sc of b.scenarios) {
    const w = sc.id;
    if (!new RegExp(`^${b.id}-[a-z0-9-]+$`).test(sc.id) || ids.has(sc.id)) oops(`${w}: id вида ${b.id}-… и уникальный`);
    ids.add(sc.id);
    if (!ru(sc.title) || !ru(sc.summary)) oops(`${w}: title и summary по-русски`);

    // слова
    if (sc.vocab.length < 15 || sc.vocab.length > 25) oops(`${w}: слов ${sc.vocab.length}, нужно 15–25`);
    const vids = new Set();
    for (const v of sc.vocab) {
      const q = `${w}/${v.id}`;
      if (!/^[a-z0-9-]+$/.test(v.id) || /^f\d+$|^s\d+$/.test(v.id) || vids.has(v.id)) oops(`${q}: id (kebab-case, не f<N>/s<N>, уникальный в сценарии)`);
      vids.add(v.id);
      if (keys.has(v.key)) oops(`${q}: повтор карточки`); keys.add(v.key);
      if (!lat(v.en) || ru(v.en) || /[()/]|\bsb\b|\bsth\b/.test(v.en)) oops(`${q}: en — обычные английские слова без скобок и sb/sth`);
      if (!ru(v.ru) || !ru(v.exRu) || ru(v.ex)) oops(`${q}: ru, exRu по-русски, ex по-английски`);
      if (enSeen.has(v.en.toLowerCase())) oops(`${q}: слово повторяется в другом сценарии`); enSeen.add(v.en.toLowerCase());
      if (!findEn(v.ex, v.en)) oops(`${q}: «${v.en}» нет в примере «${v.ex}»`);
      if (BRIT.test(v.ex + v.en)) oops(`${q}: британское написание`);
    }
    // у каждого слова есть три отвлекающих без пересечения по смыслу, в сценарии
    for (const v of sc.vocab) {
      const others = sc.vocab.filter((x) => x !== v && !overlaps(v.ru, x.ru));
      let picked = 0; const got = [];
      for (const x of others) if (!got.some((o) => overlaps(o.ru, x.ru))) { got.push(x); picked++; }
      if (picked < 3) oops(`${w}/${v.id}: мало непохожих по смыслу слов для вариантов (${picked})`);
      if (sc.vocab.some((x) => x !== v && x.ru === v.ru)) oops(`${w}/${v.id}: ru повторяется`);
    }

    // диалог
    const d = sc.dialog;
    if (!ru(d.setting)) oops(`${w}: setting по-русски`);
    if (d.lines.length < 10 || d.lines.length > 16) oops(`${w}: реплик ${d.lines.length}, нужно 10–16`);
    if (new Set(d.lines.map((l) => l[0])).size !== 2 || !d.lines.every((l) => l[0] === 'A' || l[0] === 'B')) oops(`${w}: два участника A и B`);
    d.lines.forEach((l, i) => {
      if (l.length !== 3 || !lat(l[1]) || ru(l[1]) || !ru(l[2])) oops(`${w}: реплика ${i + 1} — [A|B, en, ru]`);
      if (i && l[0] === d.lines[i - 1][0]) oops(`${w}: реплика ${i + 1}: участники должны чередоваться`);
      if (BRIT.test(l[1])) oops(`${w}: реплика ${i + 1}: британское написание`);
    });
    if (d.questions.length < 3 || d.questions.length > 4) oops(`${w}: вопросов ${d.questions.length}, нужно 3–4`);
    for (const q of d.questions) checkChoiceStep(q, `${w}, вопрос «${q.text}»`, oops, prompts, 'choose');

    // фразы задачи
    if (sc.functional.length < 5 || sc.functional.length > 8) oops(`${w}: фраз ${sc.functional.length}, нужно 5–8`);
    const fen = new Set();
    for (const f of sc.functional) {
      const q = `${w}/${f.id}`;
      if (!lat(f.en) || ru(f.en) || !ru(f.ru) || !ru(f.note)) oops(`${q}: en по-английски, ru и note по-русски`);
      if (fen.has(f.en.toLowerCase())) oops(`${q}: повтор фразы`); fen.add(f.en.toLowerCase());
      if (keys.has(f.key)) oops(`${q}: повтор карточки`); keys.add(f.key);
      const sol = sc.functional.filter((x) => x !== f && !overlaps(f.ru, x.ru));
      if (sol.length < 3) oops(`${q}: мало непохожих по смыслу фраз для вариантов`);
      const st = { goal: 'translate', ru: f.ru, answers: A.expandPhrase(f.en) };
      if (!st.answers.every((a) => A.checkAnswer(st, a).ok) || /[()/]/.test(st.answers.join(''))) oops(`${q}: фраза не принимается как ответ`);
      if (BRIT.test(f.en)) oops(`${q}: британское написание`);
    }

    // практика
    if (sc.steps.length < 8 || sc.steps.length > 10) oops(`${w}: шагов ${sc.steps.length}, нужно 8–10`);
    const goals = sc.steps.map((x) => x.goal);
    if (!goals.includes('reply') || !goals.includes('translate')) oops(`${w}: в практике нужны reply и translate`);
    sc.steps.forEach((st, k) => checkStep(st, `${w}, шаг ${k + 1}`, oops, prompts));
  }
  done(`сценарии: ${SCENARIOS.length}, слова, диалоги, фразы, шаги`);

  // ---------- карточки повторения ----------
  const sc = scenarioById('home-repair');
  const state = S.fresh();
  const wid = vid(sc.id, 'leak'), phid = fid(sc.id, 1), stid = sid(sc.id, 2);
  for (const id of [wid, phid, stid]) {
    if (!S.isLive(id) || !S.sourceOf(id).label(id)?.text) oops(`${id}: карточка не живая`);
  }
  if (S.isLive(vid(sc.id, 'nope')) || S.isLive('e:no-such:leak') || S.isLive(sid(sc.id, 99)) || S.isLive(sid(sc.id, 0)) === false) oops('«живость» карточек неверна');
  done('карточки e: живые, лишние id отсекаются');

  for (const it of SCENARIOS.flatMap((x) => [...x.vocab, ...x.functional])) {
    const kinds = it.group === 'vocab' ? ['en-ru', 'ru-en', 'cloze'] : ['en-ru', 'ru-en'];
    for (const kind of kinds) {
      let seed = 1;
      const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const ex = makeExercise(it.key, kind, rng);
      const right = kind === 'en-ru' ? it.ru : it.en;
      if (ex.options.length !== 4 || new Set(ex.options).size !== 4 || ex.options[ex.answer] !== right) oops(`${it.key}/${kind}: варианты`);
      if (kind === 'cloze' && !(ex.sentence.before + ex.sentence.after)) oops(`${it.key}: пустая вставка`);
    }
    const t = typedExercise(it.key);
    if (!A.checkAnswer(t.step, it.en).ok) oops(`${it.key}: перевод набором не принимает «${it.en}»`);
  }
  done('упражнения по карточкам: четыре разных варианта, один верный');

  const rng = () => 0.9;
  for (const box of [1, 2, 3, 5]) for (const id of [wid, phid, stid]) if (!S.sourceOf(id).exercise(id, { box, rng })) oops(`${id}: нет упражнения в коробке ${box}`);
  if (S.sourceOf(stid).exercise(stid, { box: 1 }).step !== sc.steps[2]) oops('упражнение практики возвращается тем же шагом');
  if (describe(wid)?.module !== 'everyday' || describe(stid)?.module !== 'everyday') oops('быстрое занятие не знает карточки e:');
  S.introduce(state, wid, 100);
  if (!S.isLive(wid) || S.stats(state, 100, 'e:').total !== 1) oops('карточка e: считается в сводке');
  done('упражнения с ростом коробки и быстрое занятие');

  // ---------- шаг reply и проверки ----------
  const rp = sc.steps[0];
  check(rp.goal === 'reply' && K.isExercise(rp) && K.checkChoice(rp, rp.answer) && K.correctText(rp) === rp.options[rp.answer], 'шаг reply: упражнение, верный ответ один, правильный ответ показывается');

  // ---------- прогресс ----------
  const p = P.load(null);
  check(P.load('мусор').scenarios && Object.keys(P.load('{"scenarios":{"x":{"practice":9},"home-repair":{"dialog":5,"practice":2}}}').scenarios).join() === 'home-repair', 'прогресс: мусор отбрасывается');
  const none = partsDone(p, state, sc);
  check(!none.words && !none.dialog && !none.phrases && !none.practice, 'новый сценарий: ничего не пройдено');
  P.markDialog(p, sc.id, 100);
  P.markPractice(p, sc.id, 3);
  check(P.markPractice(p, sc.id, 0) === 3 && p.scenarios[sc.id].practice === 3, 'практика: звёзды — лучший результат');
  for (const x of [...sc.vocab, ...sc.functional]) S.introduce(state, x.key, 100);
  const all = partsDone(p, state, sc);
  check(all.words && all.dialog && all.phrases && all.practice, 'все четыре части пройдены');
  check(blockProgress(p, state, blockById('home')).done === 1 && blockProgress(p, state, blockById('home')).total === 4, 'блок: пройден 1 сценарий из 4');
  P.markDone(p, sc.id, 100);
  check(P.doneCount(p) === 1 && P.isDone(p, sc.id) && P.doneCount(P.load(JSON.stringify(p))) === 1, 'отметка «пройден» сохраняется');

  // ---------- старые уроки и фразы показываются в блоках ----------
  const lessonIds = new Set(LESSONS.filter((l) => l.module === 'general').map((l) => l.id));
  const sits = new Set(SITUATIONS.map((x) => x.id));
  const usedL = Object.values(EXTRA).flatMap((e) => e.lessons), usedS = Object.values(EXTRA).flatMap((e) => e.situations);
  check(usedL.every((x) => lessonIds.has(x)) && new Set(usedL).size === usedL.length && [...lessonIds].every((x) => usedL.includes(x)), 'каждый урок «Общего английского» стоит ровно в одном блоке');
  check(usedS.every((x) => sits.has(x)) && new Set(usedS).size === usedS.length && [...sits].every((x) => usedS.includes(x)), 'каждая колода фраз стоит ровно в одном блоке');
  check(PHRASES.length >= 110 && PARTS.length === 4, 'старые фразы на месте');
}

/** choose / reply / fix: ≥3 различных варианта, верный один (индекс answer), пояснение по-русски. */
function checkChoiceStep(st, w, oops, prompts, goal = st.goal) {
  if (st.goal !== goal) oops(`${w}: ожидался тип ${goal}`);
  if (!ru(st.explain)) oops(`${w}: нет пояснения по-русски`);
  if (st.options.length < 3 || new Set(st.options.map(norm)).size !== st.options.length) oops(`${w}: нужно ≥3 разных варианта`);
  if (!(st.answer >= 0 && st.answer < st.options.length)) oops(`${w}: answer вне вариантов`);
  if (st.options.some((o) => ru(o) || !lat(o))) oops(`${w}: варианты по-английски`);
  const key = st.line ?? st.bad ?? st.text;
  if (prompts.has(key)) oops(`${w}: повтор задания`); prompts.add(key);
  const right = st.options[st.answer];
  if (norm(right).length < 3) oops(`${w}: верный вариант слишком короткий`);
}

function checkStep(st, w, oops, prompts) {
  if (!K.isExercise(st) && st.goal !== 'read') return oops(`${w}: неизвестный тип ${st.goal}`);
  if (st.goal === 'read') return;
  if (['choose', 'reply', 'fix'].includes(st.goal)) {
    checkChoiceStep(st, w, oops, prompts);
    if (st.goal === 'reply' && !lat(st.line)) oops(`${w}: нет реплики собеседника`);
    if (st.goal === 'fix' && st.options.some((o) => norm(o) === norm(st.bad))) oops(`${w}: ошибочное предложение среди вариантов`);
    return;
  }
  if (!ru(st.explain ?? st.note)) oops(`${w}: нет пояснения`);
  if (st.goal === 'order') {
    if (prompts.has(st.ru)) oops(`${w}: повтор задания`); prompts.add(st.ru);
    for (const a of st.answers) if (ms(K.tokensOf(a)) !== ms(st.words) || K.assemble(K.tokensOf(a), st.end) !== a) oops(`${w}: «${a}» не собирается из банка`);
    if (K.checkOrder(st, st.words)) oops(`${w}: банк уже в верном порядке`);
    return;
  }
  if (K.TYPED.includes(st.goal)) {
    const id = st.text ?? st.ru;
    if (prompts.has(id)) oops(`${w}: повтор задания`); prompts.add(id);
    if (!ru(st.note)) oops(`${w}: нужна note по-русски`);
    if (!st.answers.length || new Set(st.answers.map(A.normalize)).size !== st.answers.length) oops(`${w}: ответы пусты или повторяются`);
    st.answers.forEach((a) => { if (!A.checkAnswer(st, a).ok) oops(`${w}: ответ «${a}» не проходит проверку`); if (ru(a)) oops(`${w}: ответ по-русски`); });
    if (st.goal === 'translate') {
      if (!ru(st.ru) || st.answers.length < 2 || st.answers.length > 4) oops(`${w}: translate — ru и 2–4 ответа`);
      for (const a of st.answers) {
        if (a.split(' ').length < 2) oops(`${w}: слишком короткий ответ «${a}»`);
        if (analyze(a, { kind: 'chat' }).issues.some((i) => i.level === 'error')) oops(`${w}: проверка текста ругает ответ «${a}»`);
      }
    } else if (st.goal === 'cloze') {
      if ((st.text.match(/___/g) ?? []).length !== 1 || !st.answers.every((a) => /^[A-Za-z’']+$/.test(a))) oops(`${w}: cloze — один пропуск и ответы из одного слова`);
    }
  }
}
