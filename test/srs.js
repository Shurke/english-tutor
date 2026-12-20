// Проверки движка повторений (js/srs.js), данных слов и генерации упражнений (js/words.js).
// Подключается из test/run.js; можно запускать и отдельно: `node test/srs.js`.
import * as S from '../js/srs.js';
import * as W from '../js/words.js';
import { pickVoice } from '../js/speak.js';
import verbs from '../js/data/verbs.js';
import nouns from '../js/data/nouns.js';
import adjectives from '../js/data/adjectives.js';
import { fileURLToPath } from 'node:url';

export function run() {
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
  check(JSON.stringify(st.cards['t:a']) === JSON.stringify({ box: 1, due: T + 1, seen: 0, lapses: 0, last: T }), 'новая карточка: коробка 1, первое повторение завтра');
  let day = T + 1;
  const boxes = [];
  for (let k = 0; k < 8; k++) { const c = S.grade(st, 't:a', true, day); boxes.push(c.box); check(c.due === day + S.INTERVALS[c.box], `верно ×${k + 1}: коробка ${c.box}, следующее через ${S.INTERVALS[c.box]} дн.`); day = c.due; }
  check(Math.max(...boxes) === S.MAX_BOX && boxes.at(-1) === S.MAX_BOX, 'выше последней коробки не поднимается');
  const c = S.grade(st, 't:a', false, day);
  check(c.box === 1 && c.lapses === 1 && c.due === day + 1 && c.seen === 9, 'ошибка: коробка 1, lapses+1, завтра снова');
  const c2 = S.grade(st, 't:new', true, day);
  check(c2.box === 2 && st.newCount === 1, 'неизвестная карточка заводится сама и в счёт новых не идёт');

  console.log('srs.js: просрочка, очередь, сводка');
  st = S.fresh();
  for (const [id, due, box] of [['t:a', T - 5, 2], ['t:b', T, 1], ['t:c', T + 1, 1], ['t:d', T - 1, 3], ['t:e', T + 3, 4], ['t:f', T, 5]]) st.cards[id] = { box, due, seen: 1, lapses: 0, last: T - 10 };
  const q = S.dueIds(st, T);
  check(q.length === 4 && q[0] === 't:a' && q[1] === 't:d' && new Set(q.slice(2)).size === 2 && q.slice(2).every((x) => x === 't:b' || x === 't:f'), `просроченные первыми, дальше сегодняшние: ${q.join(' ')}`);
  check(JSON.stringify(S.dueIds(st, T)) === JSON.stringify(q), 'порядок внутри дня стабилен');
  check(S.dueIds(st, T, 2).join() === 't:a,t:d', 'лимит сессии режет хвост очереди');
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
  const bq = S.dueIds(big, T);
  check(bq.length === S.SESSION_MAX && bq.every((id, i) => i === 0 || big.cards[bq[i - 1]].due <= big.cards[id].due), `сессия не длиннее ${S.SESSION_MAX}, по возрастанию срока`);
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
  check(Object.keys(junk.cards).includes('w:ok') && JSON.stringify(junk.cards['w:ok']) === JSON.stringify({ box: 3, due: 100, seen: 4, lapses: 1, last: 99 }), 'корректная карточка сохраняется');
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

  console.log('speak.js');
  const vs = [{ lang: 'en-US', localService: false, name: 'a' }, { lang: 'en_GB', localService: true, name: 'b' }, { lang: 'ru-RU', localService: true, name: 'c' }, { lang: 'en-US', localService: true, name: 'd' }];
  check(pickVoice(vs)?.name === 'b' && pickVoice(vs.slice(2))?.name === 'd' && pickVoice([vs[2]]) === null, 'голос: en-GB локальный, затем en-US, русский не берём');

  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = run();
  console.log(f ? `\n${f} ошибок` : '\nВсё в порядке');
  process.exit(f ? 1 : 0);
}
