// Переход между экранами: вглубь — новый приходит справа, назад — слева, между вкладками — только появление.
// Ставит data-nav на <html> до отрисовки (импорт раньше обработчика адреса в app.js), анимацию делает css/motion.css.
import { tabOf } from './tabs.js';

let trail = [location.hash || '#/'], timer = 0;
window.addEventListener('hashchange', () => {
  const hash = location.hash || '#/', root = document.documentElement;
  const at = trail.lastIndexOf(hash);
  let dir = 'fwd';
  if (tabOf(hash)) { dir = tabOf(trail.at(-1)) ? 'tab' : 'back'; trail = [hash]; }
  else if (at >= 0) { dir = 'back'; trail.length = at + 1; }
  else trail.push(hash);
  clearTimeout(timer);
  delete root.dataset.nav;
  void root.offsetWidth; // быстрый второй переход проигрывается заново
  root.dataset.nav = dir;
  timer = setTimeout(() => delete root.dataset.nav, 220);
});
