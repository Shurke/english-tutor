// Поверхности: лист, клавиша, нажатие в тот же кадр, углубление на месте взятой плитки, недоступная главная кнопка.
// Подключается из test/ui.js.
import { LESSONS } from '../js/lessons.js';

export default async function ({ newPage, URL0, phone, check }) {
  console.log('Поверхности (test/ui-surface.js)');
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await p.goto(URL0 + '#/course');
  const css = (sel, prop) => p.evaluate(([s, k]) => getComputedStyle(document.querySelector(s))[k], [sel, prop]);
  const lists = await p.evaluate(() => [...document.querySelectorAll('#course .list')].map((l) => getComputedStyle(l).boxShadow !== 'none' && !l.parentElement.closest('.list')));
  check(lists.length >= 4 && lists.every(Boolean), 'на «Курсе» каждая группа строк — лист, листа в листе нет');
  const lesson = LESSONS.find((l) => l.steps.some((s) => s.goal === 'order'));
  await p.goto(URL0 + '#/settings');
  await p.evaluate(async (id) => {
    const [{ LESSONS: all }, { renderStepExercise }, { h }] = await Promise.all(['lessons', 'step-ui', 'dom'].map((m) => import(`./js/${m}.js`)));
    const host = h('div', { id: 'probe' });
    document.querySelector('main').replaceChildren(h('section', { class: 'screen' }, host));
    renderStepExercise(host, all.find((l) => l.id === id).steps.find((s) => s.goal === 'order'), { onAnswer: () => {}, onNext: () => {} });
  }, lesson.id);
  const off = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#btn-check:disabled')); return [s.opacity, s.boxShadow]; });
  check(off.join() === '1,none', 'недоступная главная кнопка — ровная заливка без тени и прозрачности');
  const tok = '#bank button.tok';
  const before = await p.locator(tok).first().boundingBox();
  await p.mouse.move(before.x + 5, before.y + 5);
  await p.mouse.down();
  const pressed = await p.evaluate((s) => { const e = document.querySelector(s), c = getComputedStyle(e); return [e.classList.contains('press'), c.transform, c.boxShadow.includes('inset')]; }, tok);
  check(pressed[0] && pressed[1] === 'matrix(1, 0, 0, 1, 0, 1)' && pressed[2], `нажатая клавиша в том же кадре уходит на 1px, тень внутри (${pressed.join(' ')})`);
  await p.mouse.up();
  await p.waitForSelector('#bank .tok.ghost');
  await p.waitForTimeout(250);
  const hole = await p.locator('#bank .tok.ghost').first().boundingBox();
  check((await css('#bank .tok.ghost', 'visibility')) === 'visible' && (await css('#bank .tok.ghost', 'boxShadow')).includes('inset')
    && Math.abs(hole.width - before.width) < 1 && Math.abs(hole.height - before.height) < 1, 'на месте взятой плитки — углубление того же размера');

  await p.goto(URL0 + '#/spheres');
  await p.reload(); // в main стояла проба
  await p.waitForSelector('#spheres .tick-row');
  check((await css('#spheres', 'boxShadow')) !== 'none', '«Примеры к словам»: строки с галочками на листе');
  await p.goto(URL0 + '#/settings');
  await p.reload();
  await p.waitForSelector('#spheres .tick-row');
  check((await css('#spheres', 'boxShadow')) === 'none', 'в «Настройках» они уже на листе, второго листа внутри нет');
  console.log('Движение');
  await p.goto(URL0 + '#/course');
  await p.reload();
  const nav = async (click) => { await p.waitForFunction(() => !document.documentElement.dataset.nav); await p.click(click); return (await p.waitForFunction(() => document.documentElement.dataset.nav)).jsonValue(); };
  check((await nav('#course [data-module="order"]')) === 'fwd', 'в раздел — новый экран приходит справа');
  check((await nav('#module .back')) === 'back', 'назад — слева');
  check((await nav('#tabs [data-tab="practice"]')) === 'tab', 'между вкладками — только появление');
  await p.click('#tools [data-tool="quick"]');
  await p.click('.opt >> nth=0').catch(() => {});
  const chosen = await p.evaluate(() => { const o = document.querySelector('.opt.chosen'); return o ? getComputedStyle(o).boxShadow.includes('inset') : document.querySelector('.opt') ? false : null; });
  check(chosen !== false, 'выбранный вариант остаётся вдавленным');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(URL0 + '#/course');
  await p.click('#course [data-module="order"]');
  check((await p.evaluate(() => getComputedStyle(document.querySelector('#module > .bar')).animationName)) === 'none', 'при «уменьшить движение» переходы выключены');
  await p.context().close();
}
