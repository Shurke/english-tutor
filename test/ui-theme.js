// Выбор темы: переключатель в «Настройках», применение до первой отрисовки, смена системной темы на лету.
// Подключается из test/ui.js. Скриншоты обеих тем — /private/tmp/theme-*.png (если каталог есть).
import { existsSync } from 'node:fs';
import { LESSONS } from '../js/lessons.js';

const LIGHT = { bg: 'rgb(239, 241, 239)', hex: '#eff1ef' };
const DARK = { bg: 'rgb(12, 14, 13)', hex: '#0c0e0d' };

export default async function ({ newPage, URL0, check, noOverflow, stored }) {
  const view = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'reduce' };
  const state = (p) => p.evaluate(() => ({
    attr: document.documentElement.dataset.theme,
    bg: getComputedStyle(document.body).backgroundColor,
    metas: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content).join(' '),
    bar: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]').content,
  }));
  const is = (s, t) => s.bg === t.bg && s.metas === `${t.hex} ${t.hex}` && s.bar === (t === DARK ? 'black-translucent' : 'default');
  const asSystem = (s) => s.attr === 'system' && s.metas === `${LIGHT.hex} ${DARK.hex}`;

  console.log('Тема: переключатель и применение');
  {
    const p = await newPage({ ...view, colorScheme: 'light' });
    await p.goto(URL0 + '#/settings');
    check((await p.locator('[role="radiogroup"] [data-theme-choice]').count()) === 3 && (await p.textContent('[data-theme-choice][aria-checked="true"]')) === 'Системная', 'три варианта, по умолчанию «Системная»');
    let s = await state(p);
    check(asSystem(s) && s.bg === LIGHT.bg && s.bar === 'default', 'системная светлая');
    await p.emulateMedia({ colorScheme: 'dark' });
    await p.waitForFunction(() => document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]').content === 'black-translucent');
    s = await state(p);
    check(asSystem(s) && s.bg === DARK.bg, 'системная тема сменилась на тёмную — приложение за ней, без перезагрузки');
    await p.click('[data-theme-choice="light"]');
    check(is(await state(p), LIGHT), 'выбрана светлая при тёмной системе: фон, theme-color и строка состояния');
    check((await stored(p, 'english-tutor-settings')).theme === 'light', 'выбор сохранён в english-tutor-settings');
    check((await p.getAttribute('[data-theme-choice="light"]', 'aria-checked')) === 'true', 'выбранный вариант отмечен');
    check(await noOverflow(p), 'настройки помещаются по ширине');
    // до первой отрисовки: модули приложения не грузятся, а тема уже стоит
    await p.route('**/js/app.js', (r) => r.abort());
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => location.reload())]); // p.reload ждёт запуска приложения
    check(is(await state(p), LIGHT), 'после перезагрузки тема стоит ещё до запуска приложения');
    await p.unroute('**/js/app.js');
    await p.reload();
    await p.click('[data-theme-choice="dark"]');
    await p.emulateMedia({ colorScheme: 'light' });
    check(is(await state(p), DARK), 'выбрана тёмная при светлой системе');
    await p.goto(URL0);
    const [menu, mark] = await p.locator('#tabs').evaluate((n) => [getComputedStyle(n).backgroundColor, getComputedStyle(n, '::before').backgroundColor]);
    const sum = (rgb) => rgb.match(/\d+/g).slice(0, 3).reduce((a, b) => a + +b, 0);
    check(menu === 'rgb(27, 31, 29)' && mark === 'rgb(45, 51, 47)' && sum(mark) > sum(menu), 'выбранная тёмная: меню и отметка вкладки тёмные, отметка светлее меню');
    await p.goto(URL0 + '#/settings');
    await p.click('[data-theme-choice="system"]');
    s = await state(p);
    check(asSystem(s) && s.bg === LIGHT.bg && s.bar === 'default', '«Системная» возвращает системную');
    await p.context().close();
  }

  if (!existsSync('/private/tmp')) return;
  console.log('Тема: скриншоты');
  const lesson = LESSONS.find((l) => l.module === 'order');
  for (const theme of ['light', 'dark']) {
    const p = await newPage({ ...view, colorScheme: theme });
    const shot = (name) => p.screenshot({ path: `/private/tmp/theme-${name}-${theme}.png` });
    await p.goto(URL0);
    await shot('home');
    await p.goto(URL0 + '#/l/' + lesson.id);
    await shot('lesson');
    await p.goto(URL0 + '#/w/verbs-1');
    await p.waitForSelector('#wscreen h2, #wscreen .btn');
    await shot('word');
    await p.goto(URL0 + '#/check');
    await p.fill('#check-text', 'Hi Anna, i very like your idea. Please explain me how it works?');
    await p.click('#btn-analyze');
    await p.waitForSelector('#analysis');
    await shot('check');
    await p.goto(URL0 + '#/settings');
    await shot('settings');
    check(await noOverflow(p) && p.errors.length === 0, `${theme}: экраны сняты без ошибок ${p.errors.join('; ')}`);
    await p.context().close();
  }
}
