// Автопроверки без зависимостей: `node test/run.js` (или `npm test`).
//  1. офлайн-кэш — каждый файл из ASSETS в sw.js существует, VERSION задан.
//  2. манифест — валидный JSON с нужными полями, иконки на месте и нужного размера.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

let failures = 0;
const fail = (msg) => { failures++; console.log(`  ✗ ${msg}`); };
const ok = (msg) => console.log(`  ✓ ${msg}`);
const check = (cond, msg) => (cond ? ok(msg) : fail(msg));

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

console.log(failures ? `\n${failures} ошибок` : '\nВсё в порядке');
process.exit(failures ? 1 : 0);
