// Скорость без браузера: список modulepreload равен настоящему графу импортов, а первая отрисовка новичка — настоящему расчёту.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path/posix';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

/** Всё, что file тянет статическими import (import() не в счёт). */
export function graph(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const m of read(file).matchAll(/^\s*(?:import|export)\b(?:[^'";()]*?\bfrom)?\s*['"](\.[^'"]+)['"]/gm)) graph(join(dirname(file), m[1]), seen);
  return seen;
}

export default async function ({ check }) {
  console.log('скорость (test/speed-data.js)');
  const want = [...graph('js/app.js')].filter((f) => f !== 'js/app.js').sort();
  const got = [...read('index.html').matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]).sort();
  const diff = [...want.filter((f) => !got.includes(f)).map((f) => `+${f}`), ...got.filter((f) => !want.includes(f)).map((f) => `-${f}`)];
  check(!diff.length, `modulepreload в index.html совпадает с импортами js/app.js (${want.length}) ${diff.join(' ')}`);
  const heavy = want.filter((f) => /js\/data\/(verbs|nouns|adjectives|depth|idioms|irregular|reading|everyday)|answer-check|plan\.js|search-(data|ui)|card-(content|ui)/.test(f));
  check(!heavy.length, `большие данные не входят в первую загрузку ${heavy.join(' ')}`);

  // Сам расчёт — в отдельном процессе: модули хранилища помнят состояние, а здесь нужен совсем новый ученик.
  const out = execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--blank'], { encoding: 'utf8' });
  for (const [ok, name] of JSON.parse(out.slice(out.lastIndexOf('\n[') + 1))) check(ok, name);
}

async function blank() {
  const results = [], check = (ok, name) => results.push([!!ok, name]);
  // первое открытие: заготовка совпадает с тем, что посчитает настоящий план, в любой день и с любыми сферами
  const store = new Map(), saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), RealDate = Date;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
    get length() { return store.size; }, key: (i) => [...store.keys()][i] ?? null,
  } });
  try {
    const { homeData } = await import('../js/home-data.js');
    const C = await import('../js/home-cache.js');
    const P = await import('../js/progress.js');
    const { loadSpheres } = await import('../js/topics.js');
    const pick = ({ plan, offer, review, my }) => JSON.stringify([
      ['id', 'href', 'button', 'view', 'minutes', 'why'].map((k) => plan.main[k]), plan.items, plan.back, plan.note, plan.coachDone, offer, review, my]);
    const wrong = [];
    for (const spheres of [[], ['hr'], ['tech'], ['life'], ['hr', 'tech', 'life']]) {
      for (let day = 0; day < 6; day++) {
        store.clear();
        if (spheres.length) store.set('english-tutor-settings', JSON.stringify({ spheres }));
        globalThis.Date = class extends RealDate {
          constructor(...a) { super(...(a.length ? a : [RealDate.now() + day * 86400000])); }
          static now() { return RealDate.now() + day * 86400000; }
        };
        await loadSpheres();
        const start = C.first(), data = await homeData(P.fresh());
        globalThis.Date = RealDate;
        if (!start?.blank || pick(start.data) !== pick(data)) wrong.push(`${spheres}/${day}: ${pick(data)}`);
      }
    }
    check(!wrong.length, `заготовка новичка равна настоящему расчёту (30 сочетаний дней и сфер) ${wrong.slice(0, 2).join(' | ')}`);

    // запомненный экран годится, пока ничего не изменилось
    store.clear();
    store.set('english-tutor-activity', '{"goal":20,"days":{}}');
    C.remember({ plan: { main: null }, mark: 1 });
    check(C.first()?.data.mark === 1 && !C.first().blank, 'после перезапуска в тот же день показывается запомненный экран');
    store.set('english-tutor-srs', '{"cards":{}}');
    check(C.first() === null, 'что-то изменилось в сохранённом — запомненное не показывается');
    check(!C.KEY.startsWith('english-tutor-'), 'запомненный экран не попадает в резервную копию прогресса');
  } finally {
    globalThis.Date = RealDate;
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved); else delete globalThis.localStorage;
  }
  console.log(`\n${JSON.stringify(results)}`);
}
if (process.argv[2] === '--blank') await blank();
