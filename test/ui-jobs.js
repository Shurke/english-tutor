// `node test/ui.js --jobs N`: части прогона в N процессах. Вывод каждой — целиком и по порядку,
// успех — только если все части завершились без ошибок и вместе прошли весь список по одному разу.
import { spawn } from 'node:child_process';
import { problems, REPORT } from './ui-parts.js';

export function runJobs(script, names, n, args = []) {
  const children = [];
  const stopAll = () => children.forEach((c) => c.kill());
  process.on('exit', stopAll);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));

  const results = Array.from({ length: n }, (_, i) => new Promise((resolve) => {
    const c = spawn(process.execPath, [script, '--part', `${i + 1}/${n}`, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    children.push(c);
    const chunks = [];
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => chunks.push(d));
    const end = (code, signal) => resolve({ code, signal, output: Buffer.concat(chunks).toString() });
    c.on('error', (e) => { chunks.push(Buffer.from(`${e.message}\n`)); end(1, null); });
    c.on('close', end);
  }));

  return (async () => {
    const parts = [];
    for (const [i, result] of results.entries()) {
      const part = await result;
      console.log(`\n=== часть ${i + 1}/${n} ===`);
      process.stdout.write(part.output);
      parts.push(part);
    }
    const reports = parts.flatMap((p) => p.output.split('\n').filter((l) => l.startsWith(REPORT)).map((l) => JSON.parse(l.slice(REPORT.length))));
    const files = reports.flatMap((r) => r.files);
    console.log(`\nФайлы: ${files.length} из ${names.length}, проверок в них: ${files.reduce((s, f) => s + f.checks, 0)}`);
    for (const f of [...files].sort((a, b) => b.seconds - a.seconds)) console.log(`${String(f.seconds).padStart(7)} с  ${f.name}`);
    const bad = problems(names, parts);
    for (const m of bad) console.log(`  ✗ ${m}`);
    console.log(bad.length ? '\nПрогон по частям не прошёл' : '\nВсё в порядке');
    return bad.length ? 1 : 0;
  })();
}
