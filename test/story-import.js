// Обновить серии из рукописей одной командой: node test/story-import.js <папка с epNN.md>
// Пишет js/data/story/epNN.js (текст как есть), оглавление js/data/story/index.js и строку серий в ASSETS (sw.js).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse, minutesOf } from '../js/story.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'js', 'data', 'story');
const MARK = '// серии сериала (пишет test/story-import.js)';

const from = process.argv[2];
if (!from) { console.error('Укажите папку с рукописями: node test/story-import.js <папка>'); process.exit(1); }
mkdirSync(DATA, { recursive: true });
const sources = readdirSync(from).filter((f) => /^ep\d\d\.md$/.test(f)).sort();
for (const f of sources) {
  const md = readFileSync(join(from, f), 'utf8');
  if (/`|\$\{/.test(md)) throw new Error(`${f}: обратные кавычки и \${ в рукописи не поддерживаются`);
  const ep = parse(md); // ошибка формата остановит импорт до записи
  if (ep.n !== Number(f.slice(2, 4))) throw new Error(`${f}: внутри серия номер ${ep.n}`);
  writeFileSync(join(DATA, f.replace('.md', '.js')), `export default String.raw\`${md}\`;\n`);
}

const files = readdirSync(DATA).filter((f) => /^ep\d\d\.js$/.test(f)).sort();
const rows = [];
for (const f of files) {
  const ep = parse((await import(pathToFileURL(join(DATA, f)).href + `?t=${Date.now()}`)).default);
  const writes = JSON.stringify(ep.blocks.filter((b) => b.t === 'write').map((b) => b.id));
  rows.push(`  { n: ${ep.n}, title: ${JSON.stringify(ep.title)}, teaser: ${JSON.stringify(ep.teaser)}, minutes: ${minutesOf(ep)}, writes: ${writes}, load: () => import('./${f}') },`);
}
writeFileSync(join(DATA, 'index.js'), `// Оглавление сериала. Не править руками: node test/story-import.js <папка>.\nexport default [\n${rows.join('\n')}\n];\n`);

const sw = join(ROOT, 'sw.js');
const line = `  ${files.map((f) => `'js/data/story/${f}'`).join(', ')}, ${MARK}`;
let text = readFileSync(sw, 'utf8');
text = text.includes(MARK)
  ? text.replace(new RegExp(`^.*${MARK.replace(/[()/]/g, '\\$&')}$`, 'm'), line)
  : text.replace("  'manifest.webmanifest'", `${line}\n  'manifest.webmanifest'`);
writeFileSync(sw, text);
console.log(`Серий: ${files.length} (обновлено из рукописей: ${sources.length})`);
