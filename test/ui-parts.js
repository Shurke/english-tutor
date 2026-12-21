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
