// «Перепиши точнее» (upgrade) и режим «на время»: данные и чистая логика. Подключается из test/run.js.
import UPGRADE from '../js/data/upgrade.js';
import { LESSONS, moduleById } from '../js/lessons.js';
import { isExercise, correctText, TYPED } from '../js/check.js';
import { checkMust, shownIssues, cleanInput } from '../js/upgrade.js';
import { analyze } from '../js/writecheck.js';
import * as T from '../js/timed.js';
import * as Q from '../js/quick.js';
import * as S from '../js/srs.js';
import { xid } from '../js/lesson-cards.js';

export default function run({ check, fail }) {
  console.log('\n«Перепиши точнее» и режим «на время» (test/upgrade.js)');
  const bad = (m) => (fail ? fail(m) : check(false, m));

  // ---------- данные ----------
  const advanced = moduleById('advanced').lessons, letters = moduleById('letters').lessons;
  const steps = (l) => l.steps.filter((s) => s.goal === 'upgrade');
  check(advanced.length === 10 && advanced.every((l) => steps(l).length === 2), 'в каждом из 10 уроков продвинутой грамматики по 2 шага upgrade');
  check(letters.length === 12 && letters.every((l) => steps(l).length === 1), 'в каждом из 12 уроков «Писем» по 1 шагу upgrade');
  check(Object.keys(UPGRADE).every((id) => LESSONS.some((l) => l.id === id)), 'у каждого ключа данных есть урок');
  check(advanced.every((l) => l.steps.slice(-2).every((s) => s.goal === 'upgrade') && l.steps.length >= 14), 'в продвинутой грамматике upgrade — два последних шага урока');
  check(letters.every((l) => { const w = l.steps.findIndex((x) => x.goal === 'write'); return w > 0 && l.steps[w - 1].goal === 'upgrade'; }), 'в «Письмах» upgrade стоит прямо перед write (в ходе урока write всё равно последний)');
  check(!TYPED.includes('upgrade') && isExercise({ goal: 'upgrade' }), 'upgrade — упражнение (ошибка становится карточкой x:), но не из TYPED');

  let total = 0;
  for (const l of LESSONS) {
    l.steps.forEach((s, k) => {
      if (s.goal !== 'upgrade') return;
      total++;
      const w = `${l.id}:${k}`;
      if (!s.text || !s.task || !/[а-яё]/i.test(s.task)) bad(`${w}: нужны text по-английски и task по-русски`);
      if (/[а-яё]/i.test(s.text) || s.models.some((m) => /[а-яё]/i.test(m))) bad(`${w}: в английском тексте русские буквы`);
      if (!(s.models.length >= 2 && s.models.length <= 3)) bad(`${w}: образцов должно быть 2–3`);
      if (!(s.checklist.length >= 2 && s.checklist.length <= 3)) bad(`${w}: в чек-листе 2–3 пункта`);
      if (!s.must?.length || !s.must.every((re) => re instanceof RegExp)) bad(`${w}: must — непустой массив RegExp`);
      if (new Set(s.models).size !== s.models.length) bad(`${w}: образцы повторяются`);
      for (const m of s.models) {
        if (!checkMust(s, m).ok) bad(`${w}: образец не проходит свой must: ${m}`);
        const errs = analyze(m, { kind: 'chat' }).issues.filter((i) => i.level === 'error' || i.level === 'style');
        if (errs.length) bad(`${w}: writecheck находит в образце замечания (${errs.map((i) => i.rule)}): ${m}`);
        if (!/[.?!]$/.test(m) || !/^[A-Z]/.test(m)) bad(`${w}: образец без заглавной или точки: ${m}`);
      }
      if (checkMust(s, s.text).ok) bad(`${w}: исходное предложение уже проходит must — задание ничего не требует`);
      if (correctText(s) !== s.models[0]) bad(`${w}: correctText должен давать первый образец`);
    });
  }
  check(total === 32, `всего шагов upgrade: ${total} (20 + 12)`);

  // ---------- проверка must ----------
  const s0 = UPGRADE['adv-nominal'][0];
  check(checkMust(s0, 'The decision to wait was due to the failed tests.').ok, 'must: нужное слово найдено');
  check(!checkMust(s0, 'We decided to delay the launch.').ok && checkMust(s0, 'We decided to delay the launch.').missing === 1, 'must: слова нет — ошибка, missing = 1');
  check(!checkMust(s0, '   ').ok && !checkMust(s0, '').ok && !checkMust(s0, null).ok, 'must: пустой ответ не проходит');
  check(checkMust(s0, '  the   DECISION to wait ').ok, 'must: регистр и лишние пробелы не важны');
  check(cleanInput('  a \n b ') === 'a b', 'cleanInput схлопывает пробелы и переносы');
  const two = UPGRADE.delay[0];
  check(checkMust(two, 'Sorry, I will send it by Thursday.').ok && !checkMust(two, 'Sorry.').ok && checkMust(two, 'Sorry.').missing === 1, 'must: нужны все выражения');
  check(shownIssues([{ level: 'error' }, { level: 'style' }, { level: 'tip' }]).length === 2, 'показываются только ошибки и стиль');

  // ---------- режим «на время» ----------
  check(T.LIMIT_MS === 10000 && T.LONG_LIMIT_MS === 20000, 'лимиты: 10 и 20 секунд');
  const stepEx = (goal) => ({ type: 'step', step: { goal } });
  check(T.limitFor(stepEx('transform')) === 20000 && T.limitFor(stepEx('translate')) === 20000, 'transform и translate — 20 секунд');
  check(T.limitFor(stepEx('cloze')) === 10000 && T.limitFor(stepEx('wordform')) === 10000, 'cloze и wordform — 10 секунд');
  check(['choice', 'recall', 'type', 'forms'].every((t) => T.limitFor({ type: t }) === 10000), 'карточки — 10 секунд');
  check(['order', 'choose', 'fix', 'arrange', 'upgrade'].every((g) => T.limitFor(stepEx(g)) === null) && T.limitFor(null) === null, 'упражнения без ввода и upgrade — без лимита');
  check(T.pace(0, 10000) === 'fast' && T.pace(7000, 10000) === 'fast' && T.pace(7001, 10000) === 'slow' && T.pace(10000, 10000) === 'slow' && T.pace(10001, 10000) === 'late', 'скорость: быстро до 70 %, медленно до лимита, потом поздно');
  const j = (ok, ms) => T.judge(ok, ms, 10000);
  check(j(true, 3000).ok && j(true, 3000).promote, 'быстрый верный: верно и коробка растёт');
  check(j(true, 9000).ok && !j(true, 9000).promote, 'медленный верный: верно, коробка не растёт');
  check(!j(true, 12000).ok && !j(true, 12000).promote, 'после лимита верный ответ — ошибка');
  check(!j(false, 1000).ok && !j(false, 1000).promote, 'неверный остаётся неверным');
  check(T.judge(true, 99999, null).ok && T.judge(true, 99999, null).promote, 'без лимита всё как раньше');

  let clock = 1000;
  const tm = T.makeTimer(10000, () => clock);
  clock += 4000;
  check(tm.elapsed() === 4000 && tm.left() === 6000 && !tm.stopped(), 'таймер: подставляемые часы');
  tm.stop(); clock += 50000;
  check(tm.elapsed() === 4000 && tm.stopped() && tm.stop() === 4000, 'после остановки время не идёт');
  const tm2 = T.makeTimer(1000, () => clock); clock += 5000;
  check(tm2.left() === 0, 'остаток не бывает отрицательным');

  // ---------- запись ответа ----------
  const today = 20000;
  const mk = (box) => { const st = S.fresh(); st.cards['w:x'] = { box, due: today, seen: 1, lapses: 0, last: today - 5 }; return st; };
  const item = { id: 'w:x' };
  let st = mk(2); Q.applyAnswer(st, item, true, today);
  check(st.cards['w:x'].box === 3, 'applyAnswer: верный ответ по сроку повышает коробку');
  st = mk(2); Q.applyAnswer(st, item, true, today, false);
  check(st.cards['w:x'].box === 2 && st.cards['w:x'].seen === 2 && st.cards['w:x'].last === today && st.cards['w:x'].due === today, 'медленный верный: коробка и срок прежние, показ учтён');
  st = mk(3); Q.applyAnswer(st, item, false, today, false);
  check(st.cards['w:x'].box === 1, 'ошибка возвращает в коробку 1');

  // ошибка upgrade становится карточкой x: и описывается как задание
  const idx = advanced.find((l) => l.id === 'adv-hedging').steps.findIndex((s) => s.goal === 'upgrade');
  const st3 = S.fresh();
  Q.applyAnswer(st3, { id: xid('adv-hedging', idx) }, false, today);
  check(st3.cards[xid('adv-hedging', idx)]?.box === 1, 'ошибка в upgrade — карточка x: в коробке 1');
  const d = Q.describe(xid('adv-hedging', idx));
  check(d?.type === 'upgrade' && d.module === 'advanced' && d.text === UPGRADE['adv-hedging'][0].models[0], 'describe: задание upgrade с первым образцом');
}
