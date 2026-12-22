// Переход между экранами: вглубь — новый приходит справа, назад — слева, между вкладками — только появление.
// Направление решается по смене адреса, а data-nav ставится, когда новый экран появляется (playNav из app.js):
// пока он грузится, на месте прежний, и ему двигаться незачем. Анимацию делает css/motion.css.
import { tabOf } from './tabs.js';

let trail = [location.hash || '#/'], next = null, timer = 0;
window.addEventListener('hashchange', () => {
  const hash = location.hash || '#/';
  const at = trail.lastIndexOf(hash);
  let dir = 'fwd';
  if (tabOf(hash)) { dir = tabOf(trail.at(-1)) ? 'tab' : 'back'; trail = [hash]; }
  else if (at >= 0) { dir = 'back'; trail.length = at + 1; }
  else trail.push(hash);
  next = dir;
});

export function playNav() {
  if (!next) return;
  const root = document.documentElement;
  clearTimeout(timer);
  delete root.dataset.nav;
  void root.offsetWidth; // быстрый второй переход проигрывается заново
  root.dataset.nav = next;
  next = null;
  timer = setTimeout(() => delete root.dataset.nav, 220);
}
