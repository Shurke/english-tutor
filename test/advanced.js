// Модуль «Продвинутая грамматика»: данные десяти уроков, шаг arrange, входная проверка, подбор в «Быстрое занятие». Без браузера.
import { MODULES, LESSONS } from '../js/lessons.js';
import * as K from '../js/check.js';
import * as P from '../js/progress.js';
import * as Pre from '../js/precheck.js';
import * as S from '../js/srs.js';
import * as Q from '../js/quick.js';
import { xid, getStep } from '../js/lesson-cards.js';
import { readFileSync } from 'node:fs';

const TYPED = ['transform', 'cloze', 'wordform']; // шаги с вводом, которые есть в модуле (формат — js/data/input-kit.js)
const ru = (s) => /[а-яё]/i.test(s ?? '');
const lat = (s) => /[a-z]/i.test(s ?? '');
/** Слова ответа: строчные, ’ = ', без знаков препинания (как в js/answer-check.js). */
const words = (s) => s.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)*/g) ?? [];
/** Для сравнения вариантов: сокращения, that и конечный знак не делают предложения разными (запятые и точки с запятой — делают). */
const same = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/won't/g, 'will not').replace(/can't/g, 'can not').replace(/n't\b/g, ' not')
  .replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/'re\b/g, ' are').replace(/'m\b/g, ' am')
  .replace(/\bthat\b/g, '').replace(/[.!?]/g, '').replace(/\s+/g, ' ').trim();
/** Предложение отсылает назад: начинается или содержит слово-отсылку. В правильном абзаце такое — всё, кроме первого. */
const BACK_START = /^(it|this|that|these|those|they|he|she|however|therefore|hence|moreover|furthermore|also|as a result|first|second|third|finally|then|instead|for example|in addition|nevertheless|nonetheless|provided|thus|so)\b/i;
const BACK_ANY = /\b(this|these|therefore|however|hence|as a result|for this)\b/i;
const backRef = (s) => BACK_START.test(s) || BACK_ANY.test(s);

export default async function run({ check, fail }) {
  console.log('\nПродвинутая грамматика (test/advanced.js)');
  let bad = 0;
  const oops = (m) => { fail(m); bad++; };
  const mod = MODULES.find((m) => m.id === 'advanced');
  const L = LESSONS.filter((l) => l.module === 'advanced');
  check(!!mod && L.length === 10, `уроков в модуле: ${L.length}`);
  const ids = MODULES.map((m) => m.id);
  check(ids.indexOf('advanced') === ids.indexOf('grammar') + 1, 'модуль стоит в программе сразу после «Грамматики»');
  check(new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, 'id уроков всех модулей уникальны');

  const questions = new Set();
  let exercises = 0, typed = 0;
  const asyncA = await import('../js/answer-check.js').catch(() => null); // есть после слияния ветки input
  for (const l of L) {
    const n = l.steps.filter((s) => s.goal !== 'upgrade').length; // upgrade проверяет test/upgrade.js
    if (n < 12 || n > 14) oops(`${l.id}: шагов ${n}`);
    const reads = l.steps.map((s, k) => (s.goal === 'read' ? k : -1)).filter((k) => k >= 0);
    if (reads.length !== 2 || reads[0] !== 0) oops(`${l.id}: нужны ровно две теории, первая в начале`);
    const pre = Pre.preIndexes(l);
    if (pre.length < 4 || pre.length > 5) oops(`${l.id}: во входной проверке ${pre.length} упражнений, нужно 4–5`);
    if (l.steps.some((s) => s.pre && (s.goal === 'read' || s.goal === 'write'))) oops(`${l.id}: pre на шаге, который не упражнение`);
    l.steps.forEach((st, k) => {
      const w = `${l.id}, шаг ${k + 1} (${st.goal})`;
      if (st.goal === 'read') { if (!ru(st.text)) oops(`${w}: теория не по-русски`); return; }
      if (st.goal === 'upgrade') return;
      exercises++;
      if (!K.isExercise(st) && !TYPED.includes(st.goal)) return oops(`${w}: неизвестный тип шага`);
      const key = st.bad ?? st.text ?? st.task + st.sentences?.[0] ?? st.ru;
      if (questions.has(key)) oops(`${w}: повтор задания`); else questions.add(key);

      if (TYPED.includes(st.goal)) {
        typed++;
        if (!ru(st.note)) oops(`${w}: нужна note по-русски`);
        if (!Array.isArray(st.answers) || !st.answers.length) return oops(`${w}: нет answers`);
        if (new Set(st.answers.map((a) => words(a).join(' '))).size !== st.answers.length) oops(`${w}: повторы в answers`);
        if (st.answers.some((a) => ru(a) || !lat(a) || /^\s|\s$|\s{2}/.test(a))) oops(`${w}: ответы только на английском, без лишних пробелов`);
        if (st.goal === 'transform') {
          if (!lat(st.text) || ru(st.text)) oops(`${w}: text на английском`);
          if (!/^[a-z]+$/.test(st.key ?? '')) return oops(`${w}: key — одно слово строчными`);
          if (typeof st.before !== 'string' || typeof st.after !== 'string') oops(`${w}: нужны before и after (можно пустые)`);
          for (const a of st.answers) {
            if (!words(a).includes(st.key)) oops(`${w}: ключевое слово ${st.key} должно входить в ответ «${a}» без изменений`);
            const n = words(a).length;
            if (n < 2 || n > 6) oops(`${w}: в «${a}» слов ${n}, нужно 2–6`);
          }
          // ключ не стоит в before/after: ученик не должен получить его дважды
          if (words(`${st.before} ${st.after}`).includes(st.key)) oops(`${w}: ключ уже есть в before/after`);
        } else if (st.goal === 'cloze') {
          if ((st.text.match(/___/g) ?? []).length !== 1) oops(`${w}: ровно один пропуск ___`);
          if (!st.answers.every((a) => /^[A-Za-z’']+$/.test(a))) oops(`${w}: ответы cloze — одно слово`);
        } else {
          if ((st.text.match(/___/g) ?? []).length !== 1) oops(`${w}: ровно один пропуск ___`);
          if (!/^[A-Z]+$/.test(st.base ?? '')) return oops(`${w}: base заглавными`);
          for (const a of st.answers) {
            if (a.toLowerCase() === st.base.toLowerCase()) oops(`${w}: ответ «${a}» равен base`);
            if (a.toLowerCase().slice(0, 3) !== st.base.toLowerCase().slice(0, 3)) oops(`${w}: «${a}» не однокоренное с ${st.base}`);
            if (!/^[a-z]+$/.test(a)) oops(`${w}: ответ wordform — одно слово`);
          }
        }
        // каждый ответ проходит собственную проверку (если движок проверки ответов уже в ветке)
        if (asyncA?.checkAnswer) for (const a of st.answers) if (!asyncA.checkAnswer(st, a).ok) oops(`${w}: ответ «${a}» не проходит проверку`);
        return;
      }
      if (!ru(st.explain)) oops(`${w}: нет пояснения по-русски`);
      if (st.goal === 'arrange') {
        const s = st.sentences;
        if (!ru(st.task)) oops(`${w}: задание не по-русски`);
        if (s.length < 4 || s.length > 6 || new Set(s).size !== s.length) return oops(`${w}: нужно 4–6 разных предложений`);
        if (!s.every((x) => /^[A-Z].*[.?!]$/.test(x))) oops(`${w}: предложение с заглавной и точкой`);
        if ([...st.items].sort().join('|') !== [...s].sort().join('|')) oops(`${w}: items — не перестановка sentences`);
        if (K.checkArrange(st, st.items)) oops(`${w}: предложения уже стоят в верном порядке`);
        if (!K.checkArrange(st, s) || K.checkArrange(st, [...s].reverse())) oops(`${w}: проверка порядка работает неверно`);
        // однозначность: отсылки назад есть у всех, кроме первого, и первое — единственное без отсылки
        if (backRef(s[0])) oops(`${w}: первое предложение отсылает назад («${s[0]}»)`);
        const free = s.filter((x) => !backRef(x));
        if (free.length !== 1) oops(`${w}: предложений без отсылки назад ${free.length}, должно быть одно (первое)`);
        return;
      }
      // choose / fix
      if (!(st.answer >= 0 && st.answer < st.options.length) || st.options.length < 3) return oops(`${w}: мало вариантов или answer вне диапазона`);
      if (new Set(st.options.map(same)).size !== st.options.length) oops(`${w}: варианты различаются только сокращением или that`);
      if (st.options.some((o) => !lat(o))) oops(`${w}: варианты по-английски`);
      if (st.goal === 'fix' && st.options.some((o) => same(o) === same(st.bad))) oops(`${w}: ошибочное предложение среди вариантов`);
      if (st.goal === 'choose' && !ru(st.text)) oops(`${w}: задание не по-русски`);
      if (st.goal === 'fix' && ru(st.bad)) oops(`${w}: bad по-английски`);
    });
  }
  check(bad === 0, `данные уроков: ${exercises} упражнений, форма и ответы`);
  check(typed * 2 > exercises, `со вводом больше половины упражнений: ${typed} из ${exercises}`);
  check(L.some((l) => l.steps.some((s) => s.goal === 'arrange')) && L.find((l) => l.id === 'adv-paragraph').steps.filter((s) => s.goal === 'arrange').length >= 2, 'arrange есть в уроке 10 (не меньше двух)');

  // ---------- arrange ----------
  const st = LESSONS.find((l) => l.id === 'adv-connectors').steps.find((s) => s.goal === 'arrange');
  check(K.isExercise(st) && K.EXERCISES.includes('arrange'), 'arrange — упражнение (звёзды, карточка x:)');
  check(K.checkArrange(st, st.sentences) && !K.checkArrange(st, st.items) && !K.checkArrange(st, st.sentences.slice(0, -1)), 'checkArrange: верный порядок один, неполный ответ не засчитывается');
  const swapped = st.sentences.slice(); [swapped[1], swapped[2]] = [swapped[2], swapped[1]];
  check(!K.checkArrange(st, swapped), 'checkArrange: две соседние перестановки — ошибка');
  check(K.correctText(st) === st.sentences.join(' '), 'correctText arrange: абзац в верном порядке');

  // ---------- входная проверка ----------
  const les = L[0];
  const s = Pre.newPre(les);
  check(s.queue.length >= 4 && s.queue.every((k) => les.steps[k].pre), 'newPre: очередь из помеченных шагов');
  check(!Pre.isKnown(s), 'isKnown: пока не закончена — нет');
  while (!s.finished) { Pre.answerPre(s, true); Pre.advancePre(s); }
  check(Pre.isKnown(s), 'все верно — тема знакома');
  const s2 = Pre.newPre(les);
  while (!s2.finished) { Pre.answerPre(s2, s2.i !== 1); Pre.advancePre(s2); }
  check(!Pre.isKnown(s2) && s2.wrong.length === 1 && s2.wrong[0] === s2.queue[1], 'одна ошибка — урок идёт как обычно');
  // «Мой ответ тоже верный» — не ошибка, но и не зачёт темы
  const s3 = Pre.newPre(les);
  while (!s3.finished) { Pre.answerPre(s3, true, s3.i === 0 ? { disputed: true } : {}); Pre.advancePre(s3); }
  check(!Pre.isKnown(s3) && !s3.wrong.length && s3.unchecked.length === 1, 'ответ, засчитанный по слову ученика, не открывает тему');
  // «Совпало по смыслу» у «перепишите» — тоже самооценка
  const self = { steps: [{ goal: 'upgrade', pre: true }] }, s4 = Pre.newPre(self);
  Pre.answerPre(s4, true); Pre.advancePre(s4);
  check(!Pre.isKnown(s4) && s4.unchecked.length === 1, '«Совпало по смыслу» не открывает тему');
  check(!Pre.hasPre(LESSONS.find((l) => l.module === 'grammar')) && Pre.hasPre(les), 'hasPre: только у уроков с pre');
  const p = P.fresh();
  check(P.markKnown(p, les.id, 5) === 2 && P.isDone(p, les.id) && P.starsOf(p, les.id) === 2, 'markKnown: урок пройден, две звезды');
  P.finishLesson(p, les.id, 0, 6);
  P.markKnown(p, les.id, 7);
  check(P.starsOf(p, les.id) === 3, 'markKnown не уменьшает уже набранные звёзды');
  check(JSON.stringify(P.load(JSON.stringify(p))) === JSON.stringify(p), 'сохранение и загрузка прогресса после markKnown');

  // ---------- карточки ошибок и «Быстрое занятие» ----------
  const arr = L.find((l) => l.id === 'adv-paragraph');
  const k = arr.steps.findIndex((x) => x.goal === 'arrange');
  const id = xid(arr.id, k);
  check(getStep(id)?.step.goal === 'arrange' && Q.describe(id).type === 'arrange' && Q.describe(id).module === 'advanced', 'ошибка в arrange — карточка x: с типом arrange');
  const ex = S.sourceOf(id).exercise(id, { box: 1 });
  check(ex.type === 'step' && ex.step.goal === 'arrange', 'повторение возвращает то же упражнение');
  const state = S.fresh();
  const done = new Set(L.map((l) => l.id));
  const seen = new Set();
  let adj = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const ses = Q.buildSession({ state, today: 20000, done, count: 20, seed });
    ses.forEach((it, i) => { if (it.module === 'advanced') seen.add(it.type); if (i && ses[i - 1].type === it.type && !Q.confusable(ses[i - 1], it)) adj++; });
  }
  // шаги с вводом становятся упражнениями после слияния ветки input; до этого в подборе только выбор и arrange
  const typedLive = K.isExercise({ goal: 'cloze' });
  check(seen.has('arrange') && (!typedLive || (seen.has('cloze') && seen.has('transform'))), `в быстром занятии есть упражнения модуля: ${[...seen].join(', ')}`);
  if (typedLive) check(adj === 0, `подряд не идут два задания одного типа (нарушений ${adj})`);
  else console.log('  · чередование типов проверится после слияния ветки input (шаги с вводом пока не упражнения)');

  // ---------- файлы ----------
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['js/data/advanced.js', 'js/data/advanced2.js', 'js/arrange-ui.js', 'js/precheck.js', 'js/precheck-ui.js', 'css/advanced.css']) check(sw.includes(`'${f}'`), `${f} есть в ASSETS`);
}
