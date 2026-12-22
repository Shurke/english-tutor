// Части UI-прогона: объединение равно полному набору, в ui.js перечислены все файлы проверок браузера.
import { readFileSync, readdirSync } from 'node:fs';
import { pick, partArg, jobsArg, problems, REPORT } from './ui-parts.js';
import { widen, WIDE_SKIP } from './ui-wide.js';

export default function ({ check }) {
  console.log('Части UI-прогона (test/parts.js)');
  const src = readFileSync(new URL('ui.js', import.meta.url), 'utf8');
  const files = [...src.matchAll(/\{ name: '([\w-]+)', weight: (\d+)/g)].map((m) => ({ name: m[1], weight: +m[2] }));
  const onDisk = readdirSync(new URL('.', import.meta.url)).filter((f) => /^ui-.+\.js$|-ui\.js$/.test(f) && !['ui-parts.js', 'ui-jobs.js', 'ui-wide.js', 'idioms-ui.js', 'ui-plain.js'].includes(f)).map((f) => f.slice(0, -3));
  check(['core', ...onDisk].sort().join() === files.map((f) => f.name).sort().join(), `в ui.js перечислены все файлы проверок (${onDisk.length})`);
  let ok = true;
  for (let n = 1; n <= 5; n++) {
    const all = Array.from({ length: n }, (_, i) => pick(files, i + 1, n)).flat().map((f) => f.name);
    if (all.length !== files.length || new Set(all).size !== files.length) ok = false;
  }
  check(ok, 'для 1–5 частей каждый файл попадает ровно в одну');
  check(partArg(['node', 'ui.js']).join() === '1,1' && partArg(['--part', '2/3']).join() === '2,3', 'без аргумента — всё, --part 2/3 — вторая из трёх');

  // --jobs: успех только когда все части отчитались без ошибок и прошли весь список по одному разу
  check(jobsArg(['node', 'ui.js']) === 0 && jobsArg(['--jobs', '4']) === 4, 'без --jobs — один процесс, --jobs 4 — четыре');
  const throws = (argv) => { try { jobsArg(argv); return false; } catch { return true; } };
  check(throws(['--jobs']) && throws(['--jobs', '0']) && throws(['--jobs', '2', '--part', '1/2']), '--jobs без числа и вместе с --part не принимается');
  const part = (k, names, over = {}) => ({ code: 0, signal: null, output: `  ✓ что-то\n${REPORT}${JSON.stringify({ part: `${k}/2`, failed: 0, files: names.map((name) => ({ name })) })}\n`, ...over });
  const run = (a, b) => problems(['a', 'b', 'c'], [a, b]).join('; ');
  check(run(part(1, ['a', 'c']), part(2, ['b'])) === '', 'все части прошли весь список — успех');
  check(/часть 2\/2 завершилась с кодом 1/.test(run(part(1, ['a', 'c']), part(2, ['b'], { code: 1 }))), 'часть с ошибкой — отказ');
  check(/часть 1\/2 убита \(SIGKILL\)/.test(run(part(1, ['a', 'c'], { code: null, signal: 'SIGKILL' }), part(2, ['b']))), 'убитая часть — отказ');
  check(/часть 2\/2 не отчиталась.*не пройдены: b/.test(run(part(1, ['a', 'c']), part(2, ['b'], { output: 'Playwright не найден\n' }))), 'часть без отчёта — отказ');
  check(/не пройдены: c/.test(run(part(1, ['a']), part(2, ['b']))), 'пропущенный файл — отказ');
  check(/лишний раз.*a/.test(run(part(1, ['a', 'c']), part(2, ['a', 'b']))), 'файл дважды — отказ');

  // GitHub гоняет те же части: matrix в workflow вместе даёт весь список
  const yml = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
  const matrix = (/^\s*part: \[([\d, ]+)\]$/m.exec(yml)?.[1] ?? '').split(',').map(Number);
  const total = +(/node test\/ui\.js --part \$\{\{ matrix\.part \}\}\/(\d+)$/m.exec(yml)?.[1] ?? 0);
  check(total > 0 && matrix.join() === Array.from({ length: total }, (_, i) => i + 1).join(), `workflow: части matrix ${matrix.join()} — это все ${total}`);
  const inCi = matrix.flatMap((k) => (k >= 1 && k <= total ? pick(files, k, total) : [])).map((f) => f.name);
  check(inCi.sort().join() === files.map((f) => f.name).sort().join(), 'части из workflow вместе дают весь список');
  check(/fail-fast: false/.test(yml) && /needs: \[test, ui\]/.test(yml), 'workflow: части идут до конца, deploy ждёт все');

  // --wide-font: подменяются все объявления шрифта приложения — новое со своим списком не останется узким незамеченным
  const css = readdirSync(new URL('../css/', import.meta.url)).filter((f) => f.endsWith('.css'))
    .map((f) => widen(readFileSync(new URL(`../css/${f}`, import.meta.url), 'utf8'), f)).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\s*\{[^}]*\}/g, '');
  const own = [...css.matchAll(/(?<![\w-])(?:font-family|font|--font[\w-]*):\s*([^;}]+)/g)].map((m) => m[1].trim())
    .filter((v) => !/^(inherit|var\(--font-en\)|Arial, sans-serif|"Avenir GH"(, sans-serif)?)$/.test(v));
  check(!own.length, `--wide-font: все шрифты приложения подменены${own.length ? `: ${own.join(' | ')}` : ''}`);
  check(WIDE_SKIP.every((n) => files.some((f) => f.name === n)), `--wide-font: пропускаются только проверки шрифта (${WIDE_SKIP.join(', ')})`);
}
