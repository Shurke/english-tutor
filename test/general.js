// Модуль «Общий английский»: уроки, разговорные фразы и их карточки. Без зависимостей.
import { MODULES, LESSONS } from '../js/lessons.js';
import * as K from '../js/check.js';
import { analyze } from '../js/writecheck.js';
import PHRASES from '../js/data/phrases.js';
import * as G from '../js/phrases.js';
import * as S from '../js/srs.js';
import { overlaps } from '../js/words.js';
import { describe } from '../js/quick.js';

/** Сравнение вариантов без учёта регистра, знаков и сокращений: иначе два «разных» ответа могут быть одним. */
const same = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/won't/g, 'will not').replace(/n't\b/g, ' not')
  .replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/'m\b/g, ' am').replace(/'d\b/g, ' would').replace(/[.,!?—-]/g, ' ').replace(/\s+/g, ' ').trim();
const ms = (w) => [...w].sort().join('|');

export default function run({ check, fail }) {
  console.log('\nОбщий английский (test/general.js)');
  let count = 0;
  const bad = (msg) => { fail(msg); count++; };
  const L = LESSONS.filter((l) => l.module === 'general');
  check(MODULES.some((m) => m.id === 'general') && L.length >= 10 && L.length <= 12, `уроков: ${L.length}`);
  const questions = new Set();
  for (const l0 of L) {
    const l = { ...l0, steps: l0.steps.filter((s) => !K.TYPED.includes(s.goal)) }; // шаги с вводом в конце проверяет test/input-data.js
    if (l.steps.length < 10 || l.steps.length > 12) bad(`${l.id}: шагов ${l.steps.length}`);
    if (l.steps[0].goal !== 'read') bad(`${l.id}: нет теории в начале`);
    if (l.steps.at(-1).goal !== 'write' || l.steps.filter((s) => s.goal === 'write').length !== 1) bad(`${l.id}: последним должен быть один шаг write`);
    l.steps.forEach((st, k) => {
      const w = `${l.id}, шаг ${k + 1}`;
      if (st.goal === 'read') {
        for (const m of st.text.matchAll(/<li class="good">(.*?)<\/li>/g)) {
          const errs = analyze(m[1].replace(/<[^>]+>/g, '').split(' — ')[0], { kind: 'chat' }).issues.filter((i) => i.level === 'error');
          if (errs.length) bad(`${w}: проверка текста ругает пример «${m[1]}» (${errs[0].rule})`);
        }
        return;
      }
      if (st.goal === 'write') {
        if (!/[а-яё]/i.test(st.ru) || st.checklist.length < 3 || st.kind !== 'chat') bad(`${w}: нужны ru, checklist и kind`);
        const issues = analyze(st.model, { kind: st.kind }).issues;
        if (issues.length) bad(`${w}: замечания к образцу: ${issues.map((i) => i.rule)}`);
        return;
      }
      if (!/[а-яё]/i.test(st.explain ?? '')) bad(`${w}: нет пояснения`);
      const key = st.goal === 'order' ? st.ru : st.bad ?? st.text;
      if (questions.has(key)) bad(`${w}: повтор задания`); else questions.add(key);
      if (st.goal === 'order') {
        for (const a of st.answers) if (ms(K.tokensOf(a)) !== ms(st.words) || K.assemble(K.tokensOf(a), st.end) !== a) bad(`${w}: «${a}» не собирается из банка`);
        if (K.checkOrder(st, st.words)) bad(`${w}: банк уже в верном порядке`);
        return;
      }
      if (st.options.length < 3 || new Set(st.options.map(same)).size !== st.options.length) bad(`${w}: нужно три разных варианта`);
      if (st.goal === 'fix' && st.options.some((o) => same(o) === same(st.bad))) bad(`${w}: ошибочное предложение среди вариантов`);
    });
  }
  check(!count, 'шаги уроков: один верный вариант, образцы и примеры проходят проверку текста');

  count = 0;
  check(PHRASES.length >= 110 && PHRASES.length <= 130 && G.decks().length === G.SITUATIONS.length, `фраз: ${PHRASES.length}, колод: ${G.decks().length}`);
  for (const key of ['id', 'en', 'ru']) if (new Set(PHRASES.map((p) => p[key].toLowerCase())).size !== PHRASES.length) bad(`повторы ${key}`);
  for (const p of PHRASES) {
    if (!/^[a-z0-9-]+$/.test(p.id) || !/[а-яё]/i.test(p.ru) || !/[а-яё]/i.test(p.exRu) || (p.note && !/[а-яё]/i.test(p.note))) bad(`${p.id}: поля`);
    if (!G.findPhrase(p.ex, p.en)) bad(`${p.id}: фразы нет в примере`);
    // «без рецепта» и «рецепт на лекарство» — общее слово, но значения противоположные (в выборе они всё равно не встают рядом)
    const twin = PHRASES.find((x) => x !== p && x.situation === p.situation && overlaps(x.ru, p.ru) && [x.id, p.id].sort().join() !== 'over-the-counter,prescription');
    if (twin) bad(`${p.id} и ${twin.id}: похожий перевод в одной колоде`);
    for (const kind of ['en-ru', 'ru-en', 'cloze']) {
      let seed = 1;
      const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const ex = G.makeExercise(G.phid(p.id), kind, rng);
      const right = kind === 'en-ru' ? p.ru : p.en;
      if (ex.options.length !== 4 || new Set(ex.options).size !== 4 || ex.options[ex.answer] !== right) bad(`${p.id}/${kind}: варианты`);
    }
  }
  check(G.decks().every((d) => d.ids.length >= 10), 'в каждой колоде не меньше 10 фраз');
  check(!count, 'фразы: поля, пример, один верный вариант в каждом упражнении');

  const state = S.load(null), id = G.phid(PHRASES[0].id);
  S.introduce(state, id, 100);
  check(S.isLive(id) && S.sourceOf(id).label(id).text === PHRASES[0].en && describe(id).module === 'phrases', 'карточка «p:» живая и видна повторению и быстрому занятию');
  check([1, 2, 3, 5].every((box) => S.sourceOf(id).exercise(id, { box, rng: () => 0.9 })) && S.sourceOf(id).exercise(id, { box: 4, rng: () => 0.9 }).step?.goal === 'translate', 'с ростом коробки выбор сменяется вводом');
}
