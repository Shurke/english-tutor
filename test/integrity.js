// Защита публикации: `node test/integrity.js` (и начало test/run.js).
//  1. синтаксис: каждый .js в js/ и sw.js проходит node --check, каждый модуль js/data/** импортируется;
//  2. каждый путь import (статический и динамический) существует;
//  3. каждый файл js/** и css/** есть в ASSETS;
//  4. стабильность прогресса: id из test/ids.json не исчезают, goal шага с тем же номером не меняется;
//  5. ru карточки не выдаёт ответ: в нём нет изучаемого слова и его форм (ru бывает вопросом).
// Снимок пополняется командой `node test/integrity.js --update` (только добавляет).
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT = join(ROOT, 'test', 'ids.json');
// модули, которых может не быть: грузятся import() с catch (turnarounds.js приезжает из ветки coach)
const OPTIONAL = ['./turnarounds.js'];
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const load = (p) => import(pathToFileURL(join(ROOT, p)).href);
const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true })
  .flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

const syntaxError = (file) => new Promise((done) => {
  execFile(process.execPath, ['--check', join(ROOT, file)], (err, out, stderr) => done(err ? `${file}: ${(stderr.match(/^\w*Error.*$/m)?.[0] ?? err.message)}${stderr.match(/:(\d+)\n/) ? ` (строка ${stderr.match(/:(\d+)\n/)[1]})` : ''}` : null));
});

// ---------- импорты ----------
/** Пути с подстановкой: выражение из кода → все настоящие значения. Новый такой import добавьте сюда. */
async function templateVariants() {
  const { SPHERES } = await load('js/topics.js');
  const lists = [...read('js/topics.js').match(/const LISTS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  // './coach-${name}.js' — необязательный модуль «личного тренера»: проверяем, когда файл появится
  const coach = existsSync(join(ROOT, 'js', 'coach-words.js')) ? ['./coach-words.js'] : [];
  return { './data/ex/${id}-${list}.js': SPHERES.flatMap((s) => lists.map((l) => `./data/ex/${s.id}-${l}.js`)), './coach-${name}.js': coach };
}

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

async function brokenImports(files) {
  const bad = [];
  let templates = null;
  for (const file of files) {
    const src = stripComments(read(file));
    const specs = [...src.matchAll(/(?:^|[\s;}])(?:import|export)\s+(?:[\w*{}\s,$]+?\s+from\s+)?(['"])(\.[^'"\n]+)\1/g)].map((m) => m[2]);
    for (const m of src.matchAll(/(?<![\w.])import\(\s*([^)]*?)\s*\)/g)) {
      const lit = m[1].match(/^(['"`])((?:(?!\1).)*)\1$/);
      if (!lit) { bad.push(`${file}: import(${m[1]}) — путь не проверить, нужна строка`); continue; }
      if (!lit[2].includes('${')) { specs.push(lit[2]); continue; }
      templates ??= await templateVariants();
      if (templates[lit[2]]) specs.push(...templates[lit[2]]);
      else bad.push(`${file}: import(\`${lit[2]}\`) — перечислите варианты в templateVariants() в test/integrity.js`);
    }
    for (const spec of specs) if (!OPTIONAL.includes(spec) && !existsSync(resolve(ROOT, dirname(file), spec))) bad.push(`${file}: нет файла «${spec}»`);
  }
  return bad;
}

// ---------- ответ в переводе ----------
/** Латиница, без которой перевод не написать: «en карточки» → почему. */
const RU_LEAK_ALLOWED = { 'REAL ID': 'название стандарта удостоверения, по-русски не называется' };
/** Служебные слова многословной единицы сами по себе ответ не выдают (lay off → «с частицей off»). */
const SERVICE = new Set('a an the to sb sth s one your my of in on at for and or be is are do it up out off with'.split(' '));
const latin = (s) => s.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:['-][a-z]+)*/g) ?? [];

/** Карточки [источник, en, ru]: слова, неправильные глаголы, идиомы, фразы, everyday. */
async function ruCards() {
  const data = async (p) => (await load(p)).default;
  const cards = [];
  for (const k of ['verbs', 'nouns', 'adjectives']) cards.push(...(await data(`js/data/${k}.js`)).map((x) => [k, x.w, x.ru]));
  cards.push(...(await data('js/data/irregular.js')).map((x) => ['irregular', x.base, x.ru]));
  for (const k of ['idioms', 'phrases']) cards.push(...(await data(`js/data/${k}.js`)).map((x) => [k, x.en, x.ru]));
  for (const s of (await load('js/everyday.js')).SCENARIOS) cards.push(...[...s.vocab, ...s.functional].map((x) => [s.id, x.en, x.ru]));
  return cards;
}

/** Карточки, где в ru есть изучаемое слово или его форма. */
export async function ruLeaks(cards) {
  const { formsOf, IRREGULAR } = await load('js/word-forms.js');
  return cards.filter(([, en, ru]) => {
    if (en in RU_LEAK_ALLOWED) return false;
    const all = latin(en);
    const words = all.length > 1 ? all.filter((w) => !SERVICE.has(w)) : all;
    const forms = new Set(words.flatMap((w) => [w, ...formsOf(w), ...(IRREGULAR[w] ?? [])]));
    return latin(ru).some((t) => forms.has(t) || t.split('-').some((part) => words.includes(part)));
  });
}

// ---------- id прогресса ----------
/** Всё, на что ссылается localStorage: { ids: [id карточек, уроков, сценариев, текстов], steps: { урок или сценарий: [goal] } }. */
export async function progressIds() {
  const [L, W, I, G, V, E, DP, R] = await Promise.all(['lessons', 'words', 'idioms', 'phrases', 'irregular', 'everyday', 'depth', 'reading'].map((m) => load(`js/${m}.js`)));
  const ids = [], steps = {};
  for (const l of W.LISTS) ids.push(...l.items.map((x) => W.wid(x.w)));
  ids.push(...(await load('js/data/idioms.js')).default.map((x) => I.iid(x.id)));
  ids.push(...(await load('js/data/phrases.js')).default.map((x) => G.phid(x.id)));
  ids.push(...(await load('js/data/irregular.js')).default.map((x) => V.gid(x.base)));
  for (const k of DP.KINDS) ids.push(...DP.idsOf(k));
  for (const l of L.LESSONS) { ids.push(`lesson:${l.id}`); steps[`x:${l.id}`] = l.steps.map((s) => s.goal); }
  for (const s of E.SCENARIOS) {
    ids.push(`scenario:${s.id}`, ...[...s.vocab, ...s.functional].map((x) => x.key));
    steps[`e:${s.id}`] = s.steps.map((x) => x.goal);
  }
  for (const t of (await load('js/data/reading.js')).default) {
    ids.push(`text:${t.id}`, ...t.questions.map((_, i) => R.rid(t.id, i)));
  }
  return { ids, steps };
}

/** Что пропало или поменялось по сравнению со снимком. */
export function compareIds(snap, now) {
  const bad = [], have = new Set(now.ids);
  const gone = snap.ids.filter((id) => !have.has(id));
  if (gone.length) bad.push(`пропали id, на них держится прогресс ученика: ${gone.slice(0, 10).join(', ')}${gone.length > 10 ? ` и ещё ${gone.length - 10}` : ''}. Верните прежние id`);
  for (const [key, goals] of Object.entries(snap.steps)) {
    const cur = now.steps[key];
    if (!cur) { bad.push(`${key}: шаги пропали целиком`); continue; }
    if (cur.length < goals.length) bad.push(`${key}: шагов стало ${cur.length} вместо ${goals.length}. Шаги нельзя удалять: номер шага — часть id карточки ошибки`);
    const i = goals.findIndex((g, k) => k < cur.length && cur[k] !== g);
    if (i >= 0) bad.push(`${key}:${i}: тип шага был ${goals[i]}, стал ${cur[i]}. Новые шаги добавляйте только в конец`);
  }
  return bad;
}

/** Только добавляет: новые id и новые шаги в конце; прежнее не переписывается. */
export function mergeIds(snap, now) {
  const ids = [...new Set([...(snap?.ids ?? []), ...now.ids])].sort();
  const steps = { ...(snap?.steps ?? {}) };
  for (const [k, goals] of Object.entries(now.steps)) {
    const old = steps[k] ?? [];
    steps[k] = [...old, ...goals.slice(old.length)];
  }
  return { ids, steps: Object.fromEntries(Object.entries(steps).sort(([a], [b]) => (a < b ? -1 : 1))) };
}

/** В отдельном процессе: модули приложения регистрируют источники карточек, другим тестам это мешает. */
const apart = (flag) => new Promise((done, no) => {
  execFile(process.execPath, [fileURLToPath(import.meta.url), flag], { maxBuffer: 1 << 24 }, (err, out, stderr) => (err ? no(new Error(stderr.match(/^\w*Error.*$/m)?.[0] ?? err.message)) : done(JSON.parse(out))));
});

const readSnapshot = () => (existsSync(SNAPSHOT) ? JSON.parse(readFileSync(SNAPSHOT, 'utf8')) : null);

export default async function run({ check, fail }) {
  console.log('Защита публикации (test/integrity.js)');
  const step = async (name, fn) => { try { await fn(); } catch (e) { fail(`${name}: ${e.message}`); } };
  const scripts = [...walk('js').filter((f) => f.endsWith('.js')), 'sw.js'];

  await step('синтаксис', async () => {
    const errors = (await Promise.all(scripts.map(syntaxError))).filter(Boolean);
    check(!errors.length, errors.length ? `синтаксис: ${errors.join('; ')}` : `синтаксис: ${scripts.length} файлов`);
  });
  await step('данные', async () => {
    const data = scripts.filter((f) => f.startsWith('js/data/'));
    const errors = (await Promise.all(data.map((f) => load(f).then(() => null, (e) => `${f}: ${e.message}`)))).filter(Boolean);
    check(!errors.length, errors.length ? `не загружаются: ${errors.join('; ')}` : `все модули js/data загружаются: ${data.length}`);
  });
  await step('импорты', async () => {
    const bad = await brokenImports(scripts);
    check(!bad.length, bad.length ? `импорты: ${bad.join('; ')}` : 'все пути import существуют');
  });
  await step('ASSETS', async () => {
    const assets = new Set([...read('sw.js').match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));
    const lost = [...walk('js'), ...walk('css')].filter((f) => !assets.has(f));
    check(!lost.length, lost.length ? `нет в ASSETS (без сети не откроются): ${lost.join(', ')}` : 'все файлы js/ и css/ есть в ASSETS');
  });
  await step('перевод без ответа', async () => {
    const cards = await apart('--cards');
    const bad = await ruLeaks(cards);
    check(!bad.length, bad.length ? `в ru карточки есть само слово: ${bad.slice(0, 10).map(([k, en, ru]) => `${k} ${en} «${ru}»`).join('; ')}` : `ru карточек не выдаёт ответ: ${cards.length}`);
  });
  await step('id прогресса', async () => {
    const snap = readSnapshot();
    if (!snap) return fail('нет снимка test/ids.json: node test/integrity.js --update');
    const bad = compareIds(snap, await apart('--ids'));
    check(!bad.length, bad.length ? `прогресс: ${bad.join('; ')}` : `id прогресса на месте: ${snap.ids.length}`);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--ids')) {
    process.stdout.write(JSON.stringify(await progressIds()));
  } else if (process.argv.includes('--cards')) {
    process.stdout.write(JSON.stringify(await ruCards()));
  } else if (process.argv.includes('--update')) {
    const next = mergeIds(readSnapshot(), await progressIds());
    writeFileSync(SNAPSHOT, `{\n"ids": ${JSON.stringify(next.ids)},\n"steps": {\n${Object.entries(next.steps).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n}\n`);
    console.log(`test/ids.json: ${next.ids.length} id (${relative(process.cwd(), SNAPSHOT)})`);
  } else {
    let failures = 0;
    const fail = (m) => { failures++; console.log(`  ✗ ${m}`); };
    await run({ fail, check: (c, m) => (c ? console.log(`  ✓ ${m}`) : fail(m)) });
    process.exit(failures ? 1 : 0);
  }
}
