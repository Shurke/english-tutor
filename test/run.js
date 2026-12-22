// Автопроверки без зависимостей: `node test/run.js` (или `npm test`).
//  1. офлайн-кэш — каждый файл из ASSETS в sw.js существует, VERSION задан.
//  2. манифест — валидный JSON с нужными полями, иконки на месте и нужного размера.
//  3. данные уроков — уникальные id, нужные поля у каждого шага, слова в order, единственный верный вариант в choose/fix.
//  4. логика — проверка ответов, ход урока с повтором ошибок, звёзды и прогресс.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// модули приложения — динамически: сначала test/integrity.js, чтобы сломанный файл был назван по имени
let failures = 0;
const fail = (msg) => { failures++; console.log(`  ✗ ${msg}`); };
const ok = (msg) => console.log(`  ✓ ${msg}`);
const check = (cond, msg) => (cond ? ok(msg) : fail(msg));

await (await import('./integrity.js')).default({ check, fail });
const { MODULES, LESSONS: ALL_LESSONS } = await import('../js/lessons.js');
const K = await import('../js/check.js');
const P = await import('../js/progress.js');

// эти проверки — про модуль «Порядок слов»; другие модули проверяют свои тесты (test/letters.js и т. д.)
const LESSONS = ALL_LESSONS.filter((l) => l.module === 'order');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// ---------------- sw.js ----------------
console.log('sw.js');
const sw = read('sw.js');
const version = sw.match(/const VERSION = '([^']+)'/)?.[1];
check(/^english-tutor-v\d+$/.test(version ?? ''), `VERSION: ${version}`);
const assetsSrc = sw.match(/const ASSETS = \[([\s\S]*?)\];/)?.[1];
const assets = assetsSrc ? [...assetsSrc.matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];
check(assets.length > 0, `ASSETS: ${assets.length} файлов`);
check(new Set(assets).size === assets.length, 'в ASSETS нет повторов');
const missing = assets.filter((a) => {
  const full = join(ROOT, a === './' ? 'index.html' : a);
  return !existsSync(full) || !statSync(full).isFile();
});
check(missing.length === 0, missing.length ? `нет файлов из ASSETS: ${missing.join(', ')}` : 'все файлы из ASSETS существуют');
check(assets.includes('./') && assets.includes('index.html'), 'в ASSETS есть ./ и index.html');

// ---------------- manifest ----------------
console.log('manifest.webmanifest');
let man = null;
try { man = JSON.parse(read('manifest.webmanifest')); ok('валидный JSON'); } catch (e) { fail(`манифест не разбирается: ${e.message}`); }
if (man) {
  for (const k of ['name', 'short_name', 'start_url', 'display', 'icons']) check(man[k] != null, `есть поле ${k}`);
  check(man.lang === 'ru', `lang: ${man.lang}`);
  check(assets.includes('manifest.webmanifest'), 'манифест есть в ASSETS');
  const pngSize = (buf) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  for (const ic of man.icons ?? []) {
    const full = join(ROOT, ic.src);
    if (!existsSync(full)) { fail(`нет иконки ${ic.src}`); continue; }
    const buf = readFileSync(full);
    const isPng = buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const [w, h] = isPng ? pngSize(buf) : [0, 0];
    check(isPng && `${w}x${h}` === ic.sizes, `иконка ${ic.src}: ${ic.sizes}${ic.purpose ? ` (${ic.purpose})` : ''}`);
    check(assets.includes(ic.src), `иконка ${ic.src} есть в ASSETS`);
  }
}

// apple-touch-icon из index.html тоже должна существовать и кэшироваться
const touch = read('index.html').match(/rel="apple-touch-icon" href="([^"]+)"/)?.[1];
check(touch && existsSync(join(ROOT, touch)) && assets.includes(touch), `apple-touch-icon: ${touch}`);

// ---------------- данные уроков ----------------
console.log('уроки');
const ms = (words) => [...words].sort().join('\u0000');
const hasRu = (t) => /[а-яё]/i.test(t);
const hasLatin = (t) => /[a-z]/i.test(t);
const ids = new Set();
let steps = 0, exercises = 0;
check(MODULES.some((m) => m.id === 'order') && MODULES.filter((m) => m.soon).length === 0, 'все модули открыты, пометок «скоро» нет');
check(LESSONS.length === 8, `в модуле «Порядок слов» ${LESSONS.length} уроков`);
for (const l of LESSONS) {
  const where = `урок ${l.id}`;
  if (ids.has(l.id) || !/^[a-z-]+$/.test(l.id)) fail(`${where}: id не уникален или с неверными символами`);
  ids.add(l.id);
  if (!l.title || !hasRu(l.title) || !l.summary || !l.icon) fail(`${where}: нужны title (по-русски), summary и icon`);
  if (l.steps.length < 8 || l.steps.length > 15) fail(`${where}: шагов ${l.steps.length}, нужно 8–15`); // в конце — шаги с вводом (test/input-data.js)
  if (l.steps[0].goal !== 'read') fail(`${where}: урок должен начинаться с теории (read)`);
  if (!l.steps.some(K.isExercise)) fail(`${where}: нет упражнений`);
  l.steps.forEach((st, k) => {
    const w = `${where}, шаг ${k + 1} (${st.goal})`;
    steps++;
    if (K.TYPED.includes(st.goal) || st.goal === 'upgrade') { exercises++; return; } // transform / cloze / wordform / translate проверяет test/input-data.js, upgrade — test/upgrade.js
    if (!['read', 'order', 'choose', 'fix'].includes(st.goal)) return fail(`${w}: неизвестный тип`);
    if (st.goal === 'read') {
      if (typeof st.text !== 'string' || !hasRu(st.text) || !hasLatin(st.text)) fail(`${w}: теория — по-русски с примерами на английском`);
      return;
    }
    exercises++;
    if (typeof st.explain !== 'string' || !hasRu(st.explain)) fail(`${w}: нужно пояснение explain по-русски`);
    if (st.goal === 'order') {
      if (!st.ru || !hasRu(st.ru)) fail(`${w}: нужен русский смысл ru`);
      if (!Array.isArray(st.answers) || !st.answers.length) return fail(`${w}: нужен непустой answers`);
      if (new Set(st.answers).size !== st.answers.length) fail(`${w}: повторы в answers`);
      if (!Array.isArray(st.words) || st.words.length < 3 || st.words.length > 14) return fail(`${w}: слов должно быть 3–14`);
      if (!/^[.?!]$/.test(st.end ?? '')) fail(`${w}: нужен конечный знак end`);
      for (const a of st.answers) {
        if (ms(K.tokensOf(a)) !== ms(st.words)) fail(`${w}: слова из words не совпадают с ответом «${a}»`);
        if (!/^[A-Z]/.test(a) || a.slice(-1) !== st.end || /[.?!]/.test(a.slice(0, -1))) fail(`${w}: ответ «${a}» без заглавной буквы или с другим конечным знаком`);
        if (/  |^ | $/.test(a)) fail(`${w}: лишние пробелы в «${a}»`);
        // сборка из слов банка в порядке ответа должна давать ровно этот ответ (ловит имена собственные вне K.PROPER)
        if (K.assemble(K.tokensOf(a), st.end) !== a) fail(`${w}: ответ «${a}» не собирается из слов банка — добавьте имя собственное в PROPER`);
      }
      // в банке заглавная буква не подсказывает начало предложения: заглавные только I и имена собственные
      const caps = st.words.filter((x) => /^[A-Z]/.test(x) && !K.PROPER.has(x));
      if (caps.length) fail(`${w}: в банке слова с заглавной буквы: ${caps.join(', ')}`);
      if (st.words.some((x) => /[.?!]$/.test(x))) fail(`${w}: в банке не должно быть конечного знака`);
      if (K.checkOrder(st, st.words)) fail(`${w}: слова уже стоят в правильном порядке`);
    } else {
      if (st.goal === 'choose' && (!st.text || !hasRu(st.text))) fail(`${w}: нужен text`);
      if (st.goal === 'fix' && (!st.bad || !hasLatin(st.bad))) fail(`${w}: нужен bad с ошибочным предложением`);
      if (!Array.isArray(st.options) || st.options.length < 2 || st.options.length > 4) return fail(`${w}: вариантов должно быть 2–4`);
      if (new Set(st.options).size !== st.options.length) fail(`${w}: одинаковые варианты`);
      if (!Number.isInteger(st.answer) || st.answer < 0 || st.answer >= st.options.length) return fail(`${w}: answer вне диапазона`);
      if (st.goal === 'fix' && st.options.includes(st.bad)) fail(`${w}: ошибочное предложение не должно быть среди вариантов`);
      const right = st.options.filter((_, i) => K.checkChoice(st, i));
      if (right.length !== 1) fail(`${w}: верных вариантов ${right.length}, нужен ровно один`);
    }
  });
}
ok(`${steps} шагов, из них упражнений ${exercises}`);
const posCount = [0, 1, 2, 3].map((p) => LESSONS.flatMap((l) => l.steps).filter((s) => s.options && s.answer === p).length);
check(posCount.filter((n) => n > 0).length >= 3, `верный вариант стоит на разных местах: ${posCount.join('/')}`);

// ---------------- логика проверки ----------------
console.log('логика');
const ord = LESSONS[0].steps.find((s) => s.goal === 'order');
check(!K.checkOrder(ord, ord.words), 'checkOrder отвергает перемешанный порядок');
check(!K.checkOrder(ord, K.tokensOf(ord.answers[0]).slice(1)), 'checkOrder отвергает неполный ответ');
check(K.checkOrder(ord, K.tokensOf(ord.answers[0])), 'checkOrder принимает слова банка в правильном порядке (первое — со строчной)');
check(K.assemble(['we', 'will', 'meet', 'in', 'Berlin'], '.') === 'We will meet in Berlin.' && K.assemble(['i', 'agree'], '.') === 'I agree.', 'assemble делает первое слово заглавным');
check(K.tokensOf('I think Berlin is ready.').join(' ') === 'I think Berlin is ready' && K.tokensOf('Never have we won.')[0] === 'never', 'tokensOf: I и имена собственные остаются, остальное — строчными');
const multi = LESSONS.flatMap((l) => l.steps).filter((s) => s.goal === 'order' && s.answers.length > 1);
check(multi.length >= 2, `есть упражнения с несколькими допустимыми порядками: ${multi.length}`);
check(multi.every((st) => st.answers.every((a) => K.checkOrder(st, K.tokensOf(a)))), 'checkOrder принимает все допустимые порядки');
const berlin = multi.find((st) => st.answers.includes('We will meet in Berlin on Monday.'));
check(berlin && !K.checkOrder(berlin, ['we', 'will', 'meet', 'Berlin', 'in', 'on', 'Monday']) && !K.checkOrder(berlin, 'on Monday we will meet in Berlin'.split(' ').map((x) => x.toLowerCase())), 'неверный порядок отвергается; Berlin и Monday требуют заглавной в банке');
const ch = LESSONS[0].steps.find((s) => s.goal === 'choose');
check(K.checkChoice(ch, ch.answer) && !K.checkChoice(ch, (ch.answer + 1) % ch.options.length), 'checkChoice различает верный и неверный вариант');
check(K.correctText(ch) === ch.options[ch.answer] && K.correctText(ord) === ord.answers[0], 'correctText возвращает правильный ответ');
check([0, 1, 2, 3, 6].map(K.starsFor).join() === '3,2,2,1,1', 'звёзды: 0 ошибок — 3, 1–2 — 2, больше — 1');

// Урок без ошибок
const les = LESSONS[0];
const total = les.steps.length;
let s = K.newSession(les), n = 0;
while (!s.finished) { if (K.isExercise(K.currentStep(s))) K.submit(s, true); K.advance(s); n++; }
check(n === total && s.mistakes === 0 && s.phase === 'main', 'без ошибок: урок проходится за все шаги, повтора нет');

// Две ошибки: повтор содержит только ошибочные упражнения, звёзды считаются по первому кругу
s = K.newSession(les); n = 0;
const wrongAt = [];
while (!s.finished) {
  const st = K.currentStep(s);
  if (K.isExercise(st)) {
    const bad = s.phase === 'main' && wrongAt.length < 2;
    if (bad) wrongAt.push(K.currentIndex(s));
    K.submit(s, !bad);
  }
  K.advance(s); n++;
}
check(s.mistakes === 2 && s.failed.join() === wrongAt.join(), 'ошибки запоминаются по номерам шагов');
check(n === total + 2, `повтор: ${n - total} ошибочных упражнения после основного круга`);
check(s.phase === 'retry' && K.starsFor(s.mistakes) === 2, 'после повтора звёзды остаются по первому кругу');

// Ошибка в повторе не считается и не зацикливает урок
s = K.newSession(les);
let guard = 0;
while (!s.finished && guard++ < 200) { if (K.isExercise(K.currentStep(s))) K.submit(s, s.phase !== 'main' ? false : K.currentIndex(s) !== 1); K.advance(s); }
check(s.finished && s.mistakes === 1, 'ошибка в повторе не добавляет ошибок и не зацикливает');

// ---------------- прогресс ----------------
console.log('прогресс');
check(P.KEY.startsWith('english-tutor-'), `ключ хранения: ${P.KEY}`);
check(JSON.stringify(P.load(null)) === JSON.stringify(P.fresh()) && JSON.stringify(P.load('{мусор')) === JSON.stringify(P.fresh()), 'пустые и битые данные дают чистый прогресс');
check(Object.keys(P.load('{"lessons":{"a":{"stars":9},"b":{"stars":2,"runs":3,"at":5},"c":null}}').lessons).join() === 'b', 'load отбрасывает неверные записи');
let p = P.fresh();
check(P.finishLesson(p, 'basics', 4, 1000) === 1 && P.starsOf(p, 'basics') === 1, 'finishLesson: 4 ошибки — одна звезда');
check(P.finishLesson(p, 'basics', 0, 2000) === 3 && P.starsOf(p, 'basics') === 3 && p.lessons.basics.runs === 2, 'лучший результат заменяет худший');
P.finishLesson(p, 'basics', 2, 3000);
check(P.starsOf(p, 'basics') === 3, 'худшая повторная попытка звёзды не снижает');
P.finishLesson(p, 'objects', 1, 4000);
const stats = P.moduleStats(p, LESSONS.map((l) => l.id));
check(stats.done === 2 && stats.total === 8 && stats.stars === 5 && stats.maxStars === 24, `сводка модуля: ${JSON.stringify(stats)}`);
check(P.nextLessonId(p, LESSONS.map((l) => l.id)) === 'adverbs', 'nextLessonId: первый непройденный урок');
check(JSON.stringify(P.load(JSON.stringify(p))) === JSON.stringify(p), 'сохранение и загрузка возвращают то же самое');

// сервис-воркер знает про все модули приложения
for (const f of ['js/lessons.js', 'js/check.js', 'js/progress.js', 'js/srs.js', 'js/words.js', 'js/words-ui.js', 'js/review-ui.js', 'css/words.css', 'js/idioms.js', 'js/idioms-ui.js', 'js/deck-ui.js', 'css/idioms.css']) check(assets.includes(f), `${f} есть в ASSETS`);

console.log('\nПовторения и слова (test/srs.js)');
failures += await (await import('./srs.js')).run();
console.log('\nИдиомы: логика (test/idioms-ui.js)');
failures += (await import('./idioms-ui.js')).run();

(await import('./idioms.js')).default({ check, fail, ok }); // данные модуля «Идиомы»
await (await import('./vocab.js')).default({ check, fail, ok }); // словарь: слова 41–500
await (await import('./synonyms.js')).default({ check, fail, ok }); // синонимы вместо целевого слова

failures += await (await import('./letters.js')).run(); // модуль «Письма»

console.log('\nПолировка: привычка, PWA, цвета (test/polish.js)');
failures += (await import('./polish.js')).run();
console.log('\nПрогресс и правила интерфейса (test/progress.js)');
failures += (await import('./progress.js')).run();

(await import('./grammar.js')).default({ check, fail }); // модуль «Грамматика»
await (await import('./advanced.js')).default({ check, fail }); // «Продвинутая грамматика»
(await import('./quick.js')).default({ check }); // «Быстрое занятие» и STIC
(await import('./home.js')).default({ check }); // главный экран
(await import('./general.js')).default({ check, fail }); // модуль «Общий английский»
(await import('./placement.js')).default({ check }); // входной тест словаря
(await import('./myphrases.js')).default({ check, fail }); // «Мои фразы» и резервная копия
(await import('./answer-check.js')).default({ check }); // ответы с клавиатуры
(await import('./input-data.js')).default({ check, fail }); // шаги с вводом: данные
(await import('./checkfix.js')).default({ check, fail });
await (await import('./depth.js')).default({ check, fail }); // глубина слов
(await import('./recall.js')).default({ check }); // повторение фраз: пропуск или подсказка
await (await import('./asked.js')).default({ check, fail }); // разбор — про спрошенный ответ

(await import('./dictation.js')).default({ check, fail }); // диктант
(await import('./upgrade.js')).default({ check, fail }); // «Перепиши точнее» и режим «на время»

(await import('./checkpoint.js')).default({ check, fail }); // контрольная и «Путь к C1»

(await import('./reading.js')).default({ check, fail }); // модуль «Чтение»

await (await import('./topics.js')).default({ check, fail, ok }); // сферы для примеров

(await import('./tracks.js')).default({ check, fail }); // три направления
(await import('./everyday.js')).default({ check, fail }); // «Повседневный английский»
(await import('./tabs.js')).default({ check, fail }); // нижнее меню
await (await import('./story.js')).default({ check, fail }); // сериал «Not Lost Yet»
(await import('./design.js')).default({ check }); // облик: перо, подписи
(await import('./parts.js')).default({ check }); // деление UI-прогона на части
for (const m of ['./memory.js', './mistakes.js', './learner.js', './coach.js', './coach-session.js', './sim.js']) await (await import(m)).default({ check, fail }); // личный тренер
(await import('./markup.js')).default({ check }); // правка в своём предложении
(await import('./practice.js')).default({ check, fail }); // банк предложений для слабых мест

await (await import('./shown.js')).default({ check }); // «Правильно:» — знаки и заглавные
await (await import('./diag-honest.js')).default({ check }); // пояснение не утверждает неверного
await (await import('./trust.js')).default({ check, fail }); // проверка ответов: шаблоны, разбор, спорные
await (await import('./patterns.js')).default({ check, fail }); // шаблоны accept не порождают неверный английский
await (await import('./slips.js')).default({ check }); // общие правила об ошибках
(await import('./hooks.js')).default({ check }); // git-хуки из scripts/
await (await import('./speed-data.js')).default({ check }); // скорость: modulepreload и первая отрисовка
await (await import('./search.js')).default({ check }); // поиск по всему

console.log(failures ? `\n${failures} ошибок` : '\nВсё в порядке');
process.exit(failures ? 1 : 0);
