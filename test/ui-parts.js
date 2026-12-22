// `node test/ui.js --part k/n`: файлы проверок делятся на n частей, каждый попадает ровно в одну.
// Раскладка — по весу (примерные секунды), чтобы части кончались примерно одновременно.

export function pick(files, k, n) {
  const loads = new Array(n).fill(0), parts = Array.from({ length: n }, () => []);
  for (const f of [...files].sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name))) {
    const i = loads.indexOf(Math.min(...loads));
    loads[i] += f.weight;
    parts[i].push(f);
  }
  return files.filter((f) => parts[k - 1].includes(f)); // порядок запуска — как в общем списке
}

/** «2/3» → [2, 3]; без аргумента — всё одной частью. */
export function partArg(argv) {
  const i = argv.indexOf('--part');
  if (i < 0) return [1, 1];
  const m = /^(\d+)\/(\d+)$/.exec(argv[i + 1] ?? '');
  if (!m || +m[1] < 1 || +m[1] > +m[2]) throw new Error('--part k/n: например --part 1/3');
  return [+m[1], +m[2]];
}

/** `--jobs N` → N; без аргумента — 0 (один процесс, как обычно). */
export function jobsArg(argv) {
  const i = argv.indexOf('--jobs');
  if (i < 0) return 0;
  const n = /^\d+$/.test(argv[i + 1] ?? '') ? +argv[i + 1] : 0;
  if (!n || argv.includes('--part')) throw new Error('--jobs N: например --jobs 4 (без --part)');
  return n;
}

// Последняя строка вывода части: по ней `--jobs` сверяет, что пройдено.
export const REPORT = '@@part ';

/**
 * Что не так с прогоном по частям (пустой список — всё в порядке).
 * names — весь список файлов; parts — по одному { code, signal, output } на часть, по порядку.
 */
export function problems(names, parts) {
  const bad = [], done = [];
  parts.forEach(({ code, signal, output }, i) => {
    const part = `часть ${i + 1}/${parts.length}`;
    if (signal) bad.push(`${part} убита (${signal})`);
    else if (code !== 0) bad.push(`${part} завершилась с кодом ${code}`);
    const line = output.split('\n').findLast((l) => l.startsWith(REPORT));
    let r = null;
    try { r = JSON.parse(line.slice(REPORT.length)); } catch { /* нет отчёта */ }
    if (!r || r.part !== `${i + 1}/${parts.length}`) { bad.push(`${part} не отчиталась`); return; }
    if (r.failed) bad.push(`${part}: ошибок ${r.failed}`);
    done.push(...r.files.map((f) => f.name));
  });
  const missed = names.filter((n) => !done.includes(n));
  const extra = done.filter((n, i) => !names.includes(n) || done.indexOf(n) !== i);
  if (missed.length) bad.push(`не пройдены: ${missed.join(', ')}`);
  if (extra.length) bad.push(`пройдены лишний раз или не из списка: ${extra.join(', ')}`);
  return bad;
}
