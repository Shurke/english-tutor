// Git-хуки из scripts/: во временном репозитории, где test/run.js и test/ui.js заменены заглушками.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts');

export default ({ check }) => {
  console.log('\nGit-хуки (test/hooks.js)');
  const base = mkdtempSync(join(tmpdir(), 'hooks test ')); // пробел в пути — намеренно
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  Object.assign(env, { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' });
  const repo = join(base, 'repo');
  const git = (...a) => execFileSync('git', a, { cwd: repo, env, encoding: 'utf8', stdio: 'pipe' });
  const passes = (...a) => spawnSync('git', a, { cwd: repo, env }).status === 0;
  const put = (file, text) => { mkdirSync(dirname(join(repo, file)), { recursive: true }); writeFileSync(join(repo, file), text); };
  const commit = () => passes('commit', '-qam', 'x');
  const version = (n) => put('sw.js', `const VERSION = 'english-tutor-v${n}';\n`);
  try {
    mkdirSync(repo);
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(base, 'origin.git')], { env });
    git('init', '-q', '-b', 'main');
    git('remote', 'add', 'origin', join(base, 'origin.git'));
    cpSync(SCRIPTS, join(repo, 'scripts'), { recursive: true });
    // заглушки: падают, если в js/app.js есть соответствующее слово
    for (const [name, word] of [['run', 'BROKEN'], ['ui', 'UGLY']]) {
      put(`test/${name}.js`, `require('fs').appendFileSync(${JSON.stringify(join(base, `${name}.args`))}, process.argv.slice(2).join(' ') + '\\n');\nif (require('fs').readFileSync('js/app.js', 'utf8').includes('${word}')) { console.log('✗ ${name}'); process.exit(1); }\n`);
    }
    put('js/app.js', 'ok\n');
    put('node_modules/playwright/package.json', '{}');
    put('.gitignore', 'node_modules/\n');
    version(1);
    git('add', '-A');
    git('commit', '-qm', 'start');
    execFileSync('sh', ['scripts/install-hooks.sh'], { cwd: repo, env, stdio: 'pipe' });
    check(passes('push', '-q', 'origin', 'main'), 'push в main проходит');

    put('js/app.js', 'BROKEN\n');
    git('add', '-A');
    put('js/app.js', 'ok, рабочая папка\n');
    check(!passes('commit', '-qm', 'x'), 'pre-commit: испорченное только в индексе не проходит');
    put('js/app.js', 'ok, индекс\n');
    git('add', '-A');
    put('js/app.js', 'BROKEN\n');
    check(passes('commit', '-qm', 'x'), 'pre-commit: испорченное только в рабочей папке проходит');
    put('js/app.js', '<<<<<<< HEAD\n');
    check(!commit(), 'pre-commit: маркеры конфликта не проходят');
    git('checkout', '-q', 'js/app.js');

    git('switch', '-qc', 'side');
    put('js/side.js', 'BROKEN\n');
    git('add', '-A');
    git('commit', '-qm', 'x', '--no-verify');
    put('js/app.js', 'BROKEN\n');
    git('commit', '-qam', 'x', '--no-verify');
    check(!passes('push', '-q', 'origin', 'side'), 'pre-push: ветка с падающим тестом не уходит');
    git('switch', '-q', 'main');
    check(!passes('merge', '-q', '--no-ff', '-m', 'm', 'side'), 'pre-merge-commit: слияние с падающим тестом не коммитится');
    git('merge', '--abort');

    put('js/app.js', 'UGLY\n');
    version(2);
    check(commit(), 'pre-commit не гоняет ui.js');
    check(passes('push', '-q', 'origin', 'main:refs/heads/feature'), 'pre-push: для ветки ui.js не нужен');
    check(!passes('push', '-q', 'origin', 'main'), 'pre-push: в main с падающим ui.js не уходит');
    put('js/app.js', 'fine\n');
    check(commit() && passes('push', '-q', 'origin', 'main'), 'pre-push: исправленный коммит уходит в main');
    const uiArgs = () => readFileSync(join(base, 'ui.args'), 'utf8').trim().split('\n');
    check(uiArgs().every((a) => a === '--jobs 4'), 'pre-push: старый ui.js (без --wide-font) запускается один раз с --jobs 4 и идёт целиком');
    const tree = git('rev-parse', 'HEAD^{tree}').trim();
    check(existsSync(join(repo, '.git/test-passed/ui', tree)), 'pre-push: прошедшее дерево запомнено');

    // ui.js убит или вышел с ошибкой без слова «✗» — дерево не запоминается
    put('test/ui.js', "process.kill(process.pid, 'SIGKILL');\n");
    check(commit() && !passes('push', '-q', 'origin', 'main'), 'pre-push: убитый ui.js не пропускает');
    check(!existsSync(join(repo, '.git/test-passed/ui', git('rev-parse', 'HEAD^{tree}').trim())), 'pre-push: непрошедшее дерево не запомнено');
    put('test/ui.js', "console.log('Playwright не найден');\n");
    check(commit() && !passes('push', '-q', 'origin', 'main'), 'pre-push: «Playwright не найден» не пропускает');
    git('checkout', '-q', 'HEAD~2', '--', 'test/ui.js');

    // ui.js, знающий --wide-font: два прогона, отметка только после обоих
    const argsFile = JSON.stringify(join(base, 'ui.args'));
    const wideStub = `// --wide-font\nconst a = process.argv.slice(2).join(' ');\nrequire('fs').appendFileSync(${argsFile}, a + '\\n');\n`
      + `if (a.includes('--wide-font') && require('fs').readFileSync('js/app.js', 'utf8').includes('NARROW')) process.exit(1);\n`;
    put('test/ui.js', wideStub);
    put('js/app.js', 'NARROW\n');
    version(3);
    writeFileSync(join(base, 'ui.args'), '');
    const marks = () => ['ui', 'ui-both'].filter((d) => existsSync(join(repo, '.git/test-passed', d, git('rev-parse', 'HEAD^{tree}').trim())));
    check(commit() && !passes('push', '-q', 'origin', 'main'), 'pre-push: падает только с широким шрифтом — в main не уходит');
    check(uiArgs().join('; ') === '--jobs 4; --jobs 4 --wide-font' && !marks().length, 'pre-push: прошедший один прогон из двух не запоминается');
    put('js/app.js', 'wide ok\n');
    check(commit() && passes('push', '-q', 'origin', 'main') && marks().join() === 'ui-both', 'pre-push: прошли оба прогона — уходит и запоминается');
    put('js/app.js', 'more\n');
    check(commit() && !passes('push', '-q', 'origin', 'main'), 'pre-push: без подъёма VERSION в main не уходит');
    version(4);
    check(commit(), 'коммит с новой VERSION');
    rmSync(join(repo, 'node_modules'), { recursive: true });
    check(!passes('push', '-q', 'origin', 'main'), 'pre-push: без Playwright в main не уходит');
    put('node_modules/playwright/package.json', '{}');
    check(passes('push', '-q', 'origin', 'main'), 'pre-push: с Playwright уходит');

    // main на сервере ушёл вперёд
    git('push', '-q', '--no-verify', 'origin', 'main:main');
    git('switch', '-qc', 'old', 'HEAD~1');
    put('js/other.js', 'ok\n');
    git('add', '-A');
    git('commit', '-qm', 'x');
    // обычный push git отклоняет сам, до хука; с --force отставший коммит останавливает только хук
    const stale = spawnSync('git', ['push', '--force', 'origin', 'old:main'], { cwd: repo, env, encoding: 'utf8' });
    check(stale.status !== 0 && /сначала rebase/.test(stale.stderr), 'pre-push: отставший от main коммит отклонён сразу');

    check(passes('push', '-q', 'origin', '--delete', 'feature'), 'pre-push: удаление ветки не проверяется');
    check(!passes('push', '-q', 'origin', '--delete', 'main'), 'pre-push: main удалить нельзя');

    // чужой хук не затирается
    writeFileSync(join(repo, '.git/hooks/pre-commit'), '#!/bin/sh\nexit 0\n');
    check(spawnSync('sh', ['scripts/install-hooks.sh'], { cwd: repo, env }).status !== 0, 'install-hooks: чужой хук не затирает');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
};
