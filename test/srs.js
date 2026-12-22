// Проверки движка повторений (js/srs.js), данных слов и генерации упражнений (js/words.js).
// Подключается из test/run.js; можно запускать и отдельно: `node test/srs.js`.
import * as S from '../js/srs.js';
import * as M from '../js/memory.js';
import * as W from '../js/words.js';
import * as Old from './srs-old.js';
import { pickVoice } from '../js/speak.js';
import verbs from '../js/data/verbs.js';
import nouns from '../js/data/nouns.js';
import adjectives from '../js/data/adjectives.js';
import { fileURLToPath } from 'node:url';

export async function run() {
  let failures = 0;
  const check = (cond, msg) => { if (cond) console.log(`  ✓ ${msg}`); else { failures++; console.log(`  ✗ ${msg}`); } };
  // детерминированный «случайный» генератор
  const seeded = (n) => () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const T = 20000; // произвольный «сегодня»

  console.log('srs.js: дни');
  check(S.dayOf(new Date(2026, 0, 1, 0, 0, 1)) === S.dayOf(new Date(2026, 0, 1, 23, 59, 59)), 'весь локальный день — один номер');
  check(S.dayOf(new Date(2026, 0, 2, 0, 0, 0)) === S.dayOf(new Date(2026, 0, 1, 23, 59, 59)) + 1, 'в местную полночь день меняется');
  check(S.dayOf(new Date(2026, 2, 29, 12)) - S.dayOf(new Date(2026, 2, 28, 12)) === 1 && S.dayOf(new Date(2026, 9, 26, 12)) - S.dayOf(new Date(2026, 9, 25, 12)) === 1, 'переход на летнее/зимнее время не ломает счёт дней');

  console.log('srs.js: коробки и интервалы');
  const fake = { getItem: (id) => ({ id }), exercise: () => null, label: (id) => ({ text: id, sub: '' }) };
  S.registerSource('t', fake);
  let st = S.fresh();
  check(S.introduce(st, 't:a', T) === true && S.introduce(st, 't:a', T + 5) === false, 'introduce: повторный вызов ничего не меняет');
  check(JSON.stringify(st.cards['t:a']) === JSON.stringify({ box: 1, due: T + 1, seen: 0, lapses: 0, last: T, s: 2.31, d: 2.12, lv: 1 }), `новая карточка: коробка 1, уровень 1, первое повторение завтра: ${JSON.stringify(st.cards['t:a'])}`);
  let day = T + 1, prev = { s: 2.31, box: 1 }, grows = true, matches = true;
  for (let k = 0; k < 8; k++) {
    const c = S.grade(st, 't:a', true, day);
    grows &&= c.s > prev.s && c.box >= prev.box && c.due > day && c.due - day <= 365;
    matches &&= c.box === S.boxOf(c.s);
    prev = { ...c }; day = c.due;
  }
  check(grows, 'каждый верный ответ по сроку растит стабильность, коробка не убывает, срок не дальше года');
  check(matches && prev.box === S.MAX_BOX && prev.lv === 3, `коробка выводится из стабильности и не выше последней: ${prev.box}, уровень ${prev.lv}`);
  const c = S.grade(st, 't:a', false, day);
  check(c.box === 1 && c.lapses === 1 && c.due === day + 1 && c.seen === 9 && c.lv === 2, 'ошибка: коробка 1, уровень −1, завтра снова');
  check(c.s > 2 && c.s < prev.s, `после ошибки знание не обнуляется: s ${prev.s} → ${c.s}`);
  const c2 = S.grade(st, 't:new', true, day);
  check(c2.box === 1 && c2.s === 2.31 && c2.due === day + 4 && st.newCount === 1, 'неизвестная карточка заводится сама и в счёт новых не идёт');
  const c4 = S.grade(st, 't:typed', true, day, { typed: true });
  check(c4.s === 8.3 && c4.due - day === 10 && c4.lv === 2, `новую сразу набрали верно: оценка 4, уровень 2, срок ${c4.due - day} дн.`);
  const held = { ...c4 };
  S.hold(st, 't:typed', day + 8);
  check(st.cards['t:typed'].due === day + 9 && st.cards['t:typed'].lv === held.lv && st.cards['t:typed'].box === held.box, 'hold: коробка и уровень на месте, срок завтра');

  console.log('srs.js: уровни');
  const lv = { cards: { 't:l': { box: 2, due: T, seen: 1, lapses: 0, last: T - 3, s: 3, d: 5, lv: 1 } }, newDay: 0, newCount: 0 };
  const up = { ...S.grade(lv, 't:l', true, T) };
  check(up.lv === 2, 'верно на своём уровне при s ≥ 3: уровень 2');
  const plain = S.grade({ cards: { 't:l': { box: 2, due: T, seen: 1, lapses: 0, last: T - 3, s: 3, d: 5, lv: 3 } } }, 't:l', true, T);
  check(up.due - T < plain.due - T, `на новом уровне срок ближе: ${up.due - T} < ${plain.due - T} дн.`);
  const low = S.grade({ cards: { 't:l': { box: 4, due: T, seen: 4, lapses: 0, last: T - 16, s: 16, d: 5, lv: 3 } } }, 't:l', true, T, { lvAsked: 1 });
  check(low.lv === 3, 'вопрос ниже уровня карточки уровень не меняет');
  const card = { box: 3, due: T, seen: 2, lapses: 0, last: T - 7, s: 7, d: 5, lv: 2 };
  check(Math.abs(S.retrievability(card, T) - 0.9) < 1e-9 && S.retrievability(card, T + 30) < 0.8 && S.retrievability(card, T, 2) > S.retrievability(card, T), 'retrievability: 0,9 в срок, дальше падает, поправка k учитывается');

  console.log('srs.js: просрочка, очередь, сводка');
  st = S.fresh();
  for (const [id, due, box] of [['t:a', T - 5, 2], ['t:b', T, 1], ['t:c', T + 1, 1], ['t:d', T - 1, 3], ['t:e', T + 3, 4], ['t:f', T, 5]]) st.cards[id] = { box, due, seen: 1, lapses: 0, last: T - 10 };
  const q = S.dueIds(st, T);
  check(q.length === 4 && q[0] === 't:a' && q[1] === 't:d' && new Set(q.slice(2)).size === 2 && q.slice(2).every((x) => x === 't:b' || x === 't:f'), `просроченные первыми, дальше сегодняшние: ${q.join(' ')}`);
  check(JSON.stringify(S.dueIds(st, T)) === JSON.stringify(q), 'порядок внутри дня стабилен');
  check(S.dueIds(st, T, 2).join() === 't:b,t:a', `не помещаются: сначала те, где повторение даст больше всего: ${S.dueIds(st, T, 2).join()}`);
  const worth = (id, c) => M.gainOf({ s: c.s ?? S.INTERVALS[c.box], d: c.d ?? 5 }, T - c.last) * S.retrievability(c, T);
  const best = ['t:a', 't:b', 't:d', 't:f'].sort((a, b) => worth(b, st.cards[b]) - worth(a, st.cards[a]))[0];
  check(S.dueIds(st, T, 1).join() === best, `завал больше трёх порций: вероятность вспомнить × польза повторения: ${S.dueIds(st, T, 1).join()}`);
  check(S.dueCount(st, T) === 4, 'dueCount считает всех, без лимита');
  const s0 = S.stats(st, T);
  check(JSON.stringify(s0) === JSON.stringify({ total: 6, learned: 1, learning: 5, dueToday: 4, dueTomorrow: 1 }), `stats: ${JSON.stringify(s0)}`);
  check(S.forecast(st, T, 5).join() === '4,1,0,1,0', `forecast: ${S.forecast(st, T, 5).join()}`);
  check(S.nextDueDay(st, T) === T + 1, 'nextDueDay');
  // смена дня в полночь: то, что было «завтра», стало «сегодня»
  check(S.dueIds(st, T + 1).includes('t:c') && S.dueCount(st, T + 1) === 5, 'после полуночи карточка «на завтра» становится сегодняшней');
  // карточка неподключённого источника не мешает
  st.cards['zz:x'] = { box: 1, due: T - 1, seen: 0, lapses: 0, last: 0 };
  check(S.dueCount(st, T) === 4 && S.stats(st, T).total === 6, 'карточки неизвестного источника не считаются');
  // большая очередь
  const big = S.fresh();
  for (let k = 0; k < 100; k++) big.cards['t:' + k] = { box: 1, due: T - (k % 7), seen: 0, lapses: 0, last: 0 };
  for (let k = 0; k < 100; k++) big.cards['t:' + k].last = T - 1 - (k % 50);
  const bq = S.dueIds(big, T);
  const full = S.load(big).cards, value = (id) => M.gainOf({ s: full[id].s ?? S.INTERVALS[full[id].box], d: full[id].d ?? 5 }, T - full[id].last) * S.retrievability(full[id], T);
  check(bq.length === S.SESSION_MAX && bq.every((id, i) => i === 0 || value(bq[i - 1]) >= value(id) - 1e-12), `сессия не длиннее ${S.SESSION_MAX}, по убыванию «вспомнить × польза»`);
  // источники вперемешку
  S.registerSource('u', fake);
  const mix = S.fresh();
  for (let k = 0; k < 20; k++) { mix.cards['t:' + k] = { box: 1, due: T, seen: 0, lapses: 0, last: 0 }; mix.cards['u:' + k] = { box: 1, due: T, seen: 0, lapses: 0, last: 0 }; }
  const mq = S.dueIds(mix, T, 20);
  check(mq.some((x) => x.startsWith('t:')) && mq.some((x) => x.startsWith('u:')) && mq.slice(0, 10).some((x) => x.startsWith('t:')) && mq.slice(0, 10).some((x) => x.startsWith('u:')), 'карточки разных источников идут вперемешку');

  console.log('srs.js: лимит новых за день');
  st = S.fresh();
  check(S.newLeft(st, T) === S.NEW_PER_DAY, 'в начале дня доступен весь лимит');
  for (let k = 0; k < 25; k++) S.introduce(st, 't:n' + k, T);
  check(S.newLeft(st, T) === S.NEW_PER_DAY - 25, 'введённые карточки уменьшают остаток');
  check(S.newLeft(st, T + 1) === S.NEW_PER_DAY, 'на следующий день лимит снова полный');
  for (let k = 0; k < 40; k++) S.introduce(st, 't:m' + k, T);
  check(S.newLeft(st, T) === 0, 'лимит не уходит в минус');

  console.log('srs.js: load и сохранение');
  const rt = S.load(JSON.stringify(st));
  check(JSON.stringify(rt) === JSON.stringify(st), 'сохранение и загрузка возвращают то же самое');
  for (const [name, raw] of [['null', null], ['пустая строка', ''], ['не JSON', '{oops'], ['число', '42'], ['массив', '[1,2]'], ['cards — массив', '{"cards":[1]}'], ['cards — строка', '{"cards":"x"}']]) {
    check(JSON.stringify(S.load(raw)) === JSON.stringify(S.fresh()), `load: ${name} → пустое состояние`);
  }
  const junk = S.load(JSON.stringify({ cards: {
    'w:ok': { box: 3, due: 100, seen: 4, lapses: 1, last: 99 },
    'bad id': { box: 1, due: 1 }, 'w:nobox': { due: 5 }, 'w:str': { box: 'x', due: 5 }, 'w:null': null, 'w:num': 7,
    'w:huge': { box: 99, due: 5.6, seen: -3, lapses: 'z' }, 'w:min': { box: 0, due: 5 },
  }, newDay: 'x', newCount: 5 }));
  check(Object.keys(junk.cards).includes('w:ok') && JSON.stringify(junk.cards['w:ok']) === JSON.stringify({ box: 3, due: 100, seen: 4, lapses: 1, last: 99, s: 7, d: 5.5, lv: 2 }), 'корректная старая карточка сохраняется и дополняется s, d, lv');

  console.log('srs.js: старое и новое сохранение');
  const oldSave = JSON.stringify({ cards: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((box) => [`w:c${box}`, { box, due: T + box, seen: box + 2, lapses: box % 3, last: T - box }])), newDay: T, newCount: 4 });
  const upgraded = S.load(oldSave);
  const fields = ({ box, due, seen, lapses, last }) => [box, due, seen, lapses, last].join();
  check(Object.entries(JSON.parse(oldSave).cards).every(([id, v]) => fields(upgraded.cards[id]) === fields(v)), 'box, due, seen, lapses, last при переходе не меняются');
  check([1, 2, 3, 4, 5, 6, 7].every((box) => { const x = upgraded.cards[`w:c${box}`]; return x.s === S.INTERVALS[box] && x.d >= 1 && x.d <= 9.5 && x.lv === (box <= 2 ? 1 : box <= 4 ? 2 : 3); }), 's, d, lv выводятся из коробки');
  S.grade(upgraded, 'w:c3', true, T + 3);
  const back = Old.load(JSON.stringify(upgraded));
  check(Object.keys(back.cards).length === 7 && Object.entries(upgraded.cards).every(([id, v]) => fields(back.cards[id]) === fields(v)) && back.newDay === T && back.newCount === 4, 'старая версия приложения читает новое сохранение без потерь');
  check(JSON.stringify(S.load(JSON.stringify(upgraded))) === JSON.stringify(upgraded), 'новое сохранение переживает загрузку без изменений');
  const bad = S.load({ cards: { 'w:a': { box: 4, due: 1, seen: 1, lapses: 0, last: 0, s: 'x', d: 99, lv: 7 } } }).cards['w:a'];
  check(bad?.s === 16 && bad.d === 5 && bad.lv === 2, 'плохие s, d, lv не выбрасывают карточку, а восстанавливаются из коробки');
  check(!('bad id' in junk.cards) && !('w:nobox' in junk.cards) && !('w:str' in junk.cards) && !('w:null' in junk.cards) && !('w:num' in junk.cards), 'мусорные карточки отброшены');
  check(junk.cards['w:huge'] === undefined && junk.cards['w:min']?.box === 1, 'коробка вне диапазона подтягивается к границам, нечисловые поля отбрасывают карточку');
  check(junk.newDay === 0 && junk.newCount === 0, 'мусорный счётчик новых сбрасывается');

  console.log('words.js: данные');
  const lists = { verbs, nouns, adjectives };
  const seen = new Map();
  for (const [name, items] of Object.entries(lists)) {
    check(items.length >= 40, `${name}: слов ${items.length} (не меньше 40)`);
    let bad = [];
    for (const it of items) {
      const where = `${name}/${it.w}`;
      if (!/^[a-z][a-z-]*$/.test(it.w ?? '')) bad.push(`${where}: странное слово`);
      for (const f of ['ru', 'ex', 'exRu', 'lvl']) if (typeof it[f] !== 'string' || it[f].trim().length < 2) bad.push(`${where}: нет ${f}`);
      if (!/[а-яё]/i.test(it.ru ?? '') || !/[а-яё]/i.test(it.exRu ?? '')) bad.push(`${where}: перевод не по-русски`);
      if (!/^[A-Z]/.test(it.ex ?? '') || !/[.?!]$/.test(it.ex ?? '')) bad.push(`${where}: пример — предложение с заглавной и точкой`);
      if (!['B2', 'C1'].includes(it.lvl)) bad.push(`${where}: lvl`);
      if (!Array.isArray(it.col) || it.col.length < 2 || it.col.length > 3 || it.col.some((c) => typeof c !== 'string' || !c.trim())) bad.push(`${where}: 2–3 коллокации`);
      if ('unc' in it && it.unc !== true) bad.push(`${where}: unc только true`);
      if (it.unc && name !== 'nouns') bad.push(`${where}: unc только у существительных`);
      if (!W.findInExample(it.ex ?? '', it.w)) bad.push(`${where}: в примере нет слова «${it.w}»`);
      if (seen.has(it.w)) bad.push(`${where}: повтор слова (уже в ${seen.get(it.w)})`); else seen.set(it.w, name);
    }
    check(bad.length === 0, bad.length ? bad.join('; ') : `${name}: все поля на месте, пример содержит слово, слова уникальны`);
  }
  check(nouns.filter((n) => n.unc).length >= 5, 'неисчисляемые существительные отмечены (advice, information…)');
  check(['advice', 'information', 'feedback'].every((w) => nouns.find((n) => n.w === w)?.unc), 'advice, information, feedback — unc');
  check(W.findInExample('The team overcame it.', 'overcome')?.hit === 'overcame' && W.findInExample('They are planning it.', 'plan')?.hit === 'planning' && W.findInExample('It carries on.', 'carry')?.hit === 'carries' && W.findInExample('The cart is here.', 'car') === null && W.findInExample('Carried out.', 'carry')?.hit === 'Carried', 'findInExample: формы слова (неправильные, удвоение, y→ied), слово внутри другого не считается');

  console.log('words.js: колоды');
  const ds = W.allDecks();
  check(ds.length === 75 && ds.every((d) => d.ids.length === 20), '75 колод по 20 слов (три списка по 500)');
  check(new Set(ds.flatMap((d) => d.ids)).size === 1500 && W.totalWords() === 1500, 'в колодах 1500 разных слов');
  check(W.deckById('verbs-2').ids[0] === 'w:accommodate', 'вторая колода начинается с 21-го слова');
  const dp = W.deckProgress({ cards: { 'w:allocate': { box: 5 }, 'w:clarify': { box: 1 } } }, W.deckById('verbs-1'));
  check(dp.introduced === 2 && dp.learned === 1 && dp.total === 20, 'deckProgress: введено и выучено');
  check(S.isLive('w:allocate') && !S.isLive('w:nonexistent'), 'источник «w:» подключён к движку');

  console.log('words.js: упражнения');
  const rng = seeded(7);
  let badEx = [];
  for (const l of W.LISTS) for (const it of l.items) {
    for (const kind of W.KINDS) {
      const ex = W.makeExercise(W.wid(it.w), kind, rng);
      const where = `${it.w}/${kind}`;
      if (!ex) { badEx.push(`${where}: нет упражнения`); continue; }
      if (ex.type === 'choice') {
        if (ex.options.length !== 4 || new Set(ex.options).size !== 4) badEx.push(`${where}: нужно 4 разных варианта`);
        const right = ex.options[ex.answer];
        if (right !== (ex.kind === 'en-ru' ? it.ru : it.w)) badEx.push(`${where}: верный вариант не тот`);
        if (ex.kind === 'en-ru') for (const [i, o] of ex.options.entries()) if (i !== ex.answer && o === it.ru) badEx.push(`${where}: дубль`);
      } else if (ex.answer !== it.w || !ex.hint.includes(it.w[0])) badEx.push(`${where}: ввод`);
      if (ex.kind === 'cloze' && (ex.sentence.before + ex.sentence.after).toLowerCase().includes(` ${it.w} `)) badEx.push(`${where}: пропуск не скрыл слово`);
    }
  }
  check(badEx.length === 0, badEx.length ? badEx.slice(0, 5).join('; ') : 'все 480 упражнений корректны: 4 разных варианта, верный на месте');
  const cz = W.makeExercise('w:allocate', 'cloze', seeded(1));
  check(cz.sentence.before === "We've " && cz.sentence.after === " more of this quarter's budget to testing.", 'cloze: слово вырезано из примера');
  const cz2 = W.makeExercise('w:delegate', 'cloze', seeded(1));
  check(cz2.sentence.before.endsWith(' ') && cz2.sentence.after.startsWith(' the reporting'), 'cloze: форма delegated вырезана целиком');
  check(W.makeExercise('w:nope', 'en-ru') === null, 'неизвестный id → null');
  check(JSON.stringify(W.makeExercise('w:allocate', 'en-ru', seeded(3)).options) === JSON.stringify(W.makeExercise('w:allocate', 'en-ru', seeded(3)).options), 'упражнение воспроизводимо при том же rng');
  const tex = W.makeExercise('w:allocate', 'type');
  for (const [inp, ok] of [['allocate', true], ['  Allocate ', true], ['ALLOCATE', true], ['allo  cate', false], ['to allocate', true], ['allocate.', true], ['allocated', false], ['', false], ['alocate', false]]) {
    check(W.isTypedCorrect(tex, inp) === ok, `ввод «${inp}» → ${ok ? 'верно' : 'неверно'}`);
  }
  check(W.normalizeTyped('  Two   words ') === 'two words', 'нормализация: двойные пробелы и регистр');
  check(W.kindForBox(1, () => 0) === 'en-ru' && W.kindForBox(1, () => 0.9) === 'cloze' && W.kindForBox(2, () => 0) === 'ru-en' && W.kindForBox(4) === 'type' && W.kindForBox(7) === 'type', 'тип упражнения зависит от коробки: низкие — выбор, высокие — ввод');
  const src = S.sourceOf('w:allocate');
  check(src.exercise('w:allocate', { box: 6 }).type === 'type' && src.label('w:allocate').text === 'allocate', 'источник «w:» отдаёт упражнение и подпись');

  console.log('words.js: слово в предложении');
  const s1 = W.inSentence('w:allocate'), s2 = W.inSentence('w:allocate', s1.exIndex);
  check(s1.level === 3 && s1.step.goal === 'cloze' && s1.step.text.includes('___') && s1.step.hint === W.getWord('w:allocate').ru, 'уровень 3: шаг с пропуском и переводом в подсказке');
  check(W.sentencesOf('w:allocate').length < 2 || s2.exIndex !== s1.exIndex, 'в следующий раз другое предложение');
  const formed = W.inSentence('w:delegate');
  const syn = W.inSentence('w:address').step;
  check(syn.near?.[0].answers.includes('deal with') && !syn.answers.some((a) => syn.near[0].answers.includes(a)) && /другое слово/.test(syn.near[0].say), 'синонимы переданы как near: это не ошибка');
  check(formed.step.answers[0] === 'delegated' && formed.step.answers.includes('delegate') && /delegated/.test(formed.step.note), 'нужна форма из примера, начальная принимается с пометкой');
  check(src.exercise('w:allocate', { box: 5, lv: 1 }).type === 'choice' && src.exercise('w:allocate', { box: 1, lv: 2 }).type === 'type' && src.exercise('w:allocate', { box: 1, lv: 3 }).level === 3, 'lv: выбор, ввод, предложение');
  // настоящие источники здесь не импортируем: позже test/progress.js подменяет «p:» заглушкой
  S.registerSource('v', { getItem: (id) => ({ id }), label: () => ({ text: 'v', sub: '' }), exercise: (id, { box = 1, rng = Math.random } = {}) => ({ box, type: box <= 2 || rng() < 0.5 ? 'choice' : 'type' }) });
  let typed = true;
  for (let k = 0; k < 20; k++) typed &&= S.sourceOf('v:a').exercise('v:a', { box: 1, lv: 2, rng: seeded(k + 1) }).type === 'type';
  check(typed && S.sourceOf('v:a').exercise('v:a', { box: 6, lv: 1 }).type === 'choice' && S.sourceOf('v:a').exercise('v:a', { box: 4 }).box === 4, 'источник без уровней: lv 1 — выбор, lv 2 — ввод, без lv — по коробке');

  console.log('speak.js');
  const vs = [{ lang: 'en-US', localService: false, name: 'a' }, { lang: 'en_GB', localService: true, name: 'b' }, { lang: 'ru-RU', localService: true, name: 'c' }, { lang: 'en-US', localService: true, name: 'd' }];
  check(pickVoice(vs)?.name === 'b' && pickVoice(vs.slice(2))?.name === 'd' && pickVoice([vs[2]]) === null, 'голос: en-GB локальный, затем en-US, русский не берём');

  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = await run();
  console.log(f ? `\n${f} ошибок` : '\nВсё в порядке');
  process.exit(f ? 1 : 0);
}
