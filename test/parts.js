// Части UI-прогона: объединение равно полному набору, в ui.js перечислены все файлы проверок браузера.
import { readFileSync, readdirSync } from 'node:fs';
import { pick, partArg } from './ui-parts.js';

export default function ({ check }) {
  console.log('Части UI-прогона (test/parts.js)');
  const src = readFileSync(new URL('ui.js', import.meta.url), 'utf8');
  const files = [...src.matchAll(/\{ name: '([\w-]+)', weight: (\d+)/g)].map((m) => ({ name: m[1], weight: +m[2] }));
  const onDisk = readdirSync(new URL('.', import.meta.url)).filter((f) => /^ui-.+\.js$|-ui\.js$/.test(f) && !['ui-parts.js', 'idioms-ui.js', 'ui-plain.js'].includes(f)).map((f) => f.slice(0, -3));
  check(['core', ...onDisk].sort().join() === files.map((f) => f.name).sort().join(), `в ui.js перечислены все файлы проверок (${onDisk.length})`);
  let ok = true;
  for (let n = 1; n <= 5; n++) {
    const all = Array.from({ length: n }, (_, i) => pick(files, i + 1, n)).flat().map((f) => f.name);
    if (all.length !== files.length || new Set(all).size !== files.length) ok = false;
  }
  check(ok, 'для 1–5 частей каждый файл попадает ровно в одну');
  check(partArg(['node', 'ui.js']).join() === '1,1' && partArg(['--part', '2/3']).join() === '2,3', 'без аргумента — всё, --part 2/3 — вторая из трёх');
}
