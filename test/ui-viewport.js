// Нижнее меню и кнопка не остаются приподнятыми после запуска и клавиатуры (js/viewport.js), стиль строки состояния
// не меняется на ходу. Подключается из test/ui.js. На настоящем iPhone это не проверяется: visualViewport здесь подменён.
export default async function ({ newPage, URL0, phone, check }) {
  console.log('Окно iPhone (test/ui-viewport.js)');
  const view = { ...phone, viewport: { width: 390, height: 844 } };

  for (const [theme, scheme, max] of [['system', 'light', 0], ['light', 'dark', 0], ['system', 'dark', 1], ['dark', 'light', 1]]) {
    const p = await newPage({ ...view, colorScheme: scheme });
    await p.addInitScript((theme) => {
      localStorage.setItem('english-tutor-settings', JSON.stringify({ theme }));
      window.__bar = [];
      new MutationObserver((list) => {
        for (const m of list) if (m.target.name === 'apple-mobile-web-app-status-bar-style') window.__bar.push(performance.getEntriesByType('paint').length);
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['content'] });
    }, theme);
    await p.goto(URL0);
    await p.waitForTimeout(1200);
    const changes = await p.evaluate(() => window.__bar);
    check(changes.length <= max && changes.every((painted) => painted === 0), `тема «${theme}», система ${scheme}: стиль строки состояния меняется не больше ${max} раз и до отрисовки (${changes.length})`);
    await p.context().close();
  }

  const p = await newPage(view);
  await p.addInitScript(() => {
    const fake = Object.assign(new EventTarget(), { offsetTop: 0, offsetLeft: 0, scale: 1, width: 390, height: 844 });
    Object.defineProperty(window, 'visualViewport', { get: () => fake });
    window.__pins = 0;
    document.addEventListener('DOMContentLoaded', () => new MutationObserver((list) => {
      window.__pins += list.filter((m) => m.target.style.position === '' && m.oldValue?.includes('absolute')).length;
    }).observe(document.body, { subtree: true, attributeFilter: ['style'], attributeOldValue: true }));
  });
  await p.goto(URL0);
  await p.waitForTimeout(1200);
  check((await p.evaluate(() => window.__pins)) >= 1, 'после запуска положение меню пересчитано');
  const state = () => p.evaluate(() => {
    const el = document.querySelector('#tabs:not([hidden]), .dock');
    return { gap: Math.round(innerHeight - el.getBoundingClientRect().bottom - parseFloat(getComputedStyle(el).bottom)), kb: document.documentElement.style.getPropertyValue('--kb'), pins: window.__pins };
  });
  const shrink = (event = 'resize') => p.evaluate((type) => { Object.assign(visualViewport, { offsetTop: 39, height: 500 }); visualViewport.dispatchEvent(new Event(type)); }, event);
  const restore = () => p.evaluate(() => Object.assign(visualViewport, { offsetTop: 0, height: 844 }));
  const back = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

  const before = await state();
  await back();
  check((await state()).pins === before.pins, 'возврат из фона без смещения: ничего не пересчитывается');
  const anim = await p.evaluate(() => { window.__anim = 0; for (const t of ['animationstart', 'transitionstart']) document.addEventListener(t, () => window.__anim++, true); return 0; });
  await shrink();
  let s = await state();
  check(s.gap === 0 && s.kb === '0px' && s.pins > before.pins, `окно сместилось без клавиатуры: меню у края, --kb = 0 (${s.gap}, ${s.kb})`);
  await p.waitForTimeout(250);
  check((await p.evaluate(() => window.__anim)) === anim && !(await p.evaluate(() => document.body.classList.contains('repin'))), 'пересчёт не запускает анимаций');
  await restore();

  await p.goto(URL0 + '#/check');
  await p.waitForSelector('#check textarea');
  await p.focus('#check textarea');
  const pins = await p.evaluate(() => window.__pins);
  await shrink();
  const typing = await p.evaluate(() => [document.documentElement.style.getPropertyValue('--kb'), window.__pins]);
  check(typing[0] === '305px' && typing[1] === pins, `поле в фокусе: --kb по высоте клавиатуры, панели не трогаем (${typing}, было ${pins})`);
  await p.evaluate(() => document.activeElement.blur());
  await p.waitForTimeout(600);
  check((await p.evaluate(() => document.documentElement.style.getPropertyValue('--kb'))) === '0px', 'поле потеряло фокус, а offsetTop не вернулся: --kb = 0');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
