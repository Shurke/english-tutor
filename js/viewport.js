// iPhone, приложение на экране «Домой»: после запуска и клавиатуры закреплённые снизу панели иногда остаются приподнятыми,
// пока не переключить вкладку (bugs.webkit.org 313800 и 297779). Пересчитываем их положение сами: сняли закрепление,
// заставили посчитать вёрстку и вернули в том же кадре — на экране ничего не мигает.
const PANELS = '#tabs, .dock, .rd-pop, .st-bottom, .banner';
const vv = window.visualViewport;

/** Открыта ли клавиатура: в фокусе поле, в которое печатают. */
export const typingNow = (el = document.activeElement) => !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable
  || (el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|file|color)$/.test(el.type)));

/** Есть ли смещение: окно уехало или панель стоит не там, где велит её bottom. */
function displaced() {
  if (vv && (Math.abs(vv.offsetTop) > 1 || Math.abs(window.innerHeight - vv.height) > 1)) return true;
  return [...document.querySelectorAll(PANELS)].some((el) => {
    const css = getComputedStyle(el), box = el.getBoundingClientRect();
    return css.position === 'fixed' && box.height > 0 && Math.abs(window.innerHeight - box.bottom - parseFloat(css.bottom)) > 1;
  });
}

function repin(force) {
  if (typingNow() || (vv && vv.scale > 1.01)) return; // клавиатура или увеличенная щипком страница: не трогаем
  document.documentElement.style.setProperty('--kb', '0px');
  if (!force && !displaced()) return;
  const panels = [...document.querySelectorAll(PANELS)], x = window.scrollX, y = window.scrollY;
  document.body.classList.add('repin'); // то же для гашения под меню (псевдоэлемент)
  for (const el of panels) el.style.position = 'absolute'; // не static: высота страницы не меняется
  void document.body.offsetHeight;
  for (const el of panels) el.style.position = '';
  document.body.classList.remove('repin');
  void document.body.offsetHeight;
  window.scrollTo({ left: x, top: y, behavior: 'instant' });
}

const later = (...delays) => { for (const ms of delays) setTimeout(repin, ms); };
// запуск: первый пересчёт после первой отрисовки обязателен, дальше — только если что-то стоит не на месте
requestAnimationFrame(() => requestAnimationFrame(() => repin(true)));
later(100, 300, 1000);
window.addEventListener('pageshow', () => repin(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') repin(); });
document.addEventListener('focusout', () => later(100, 400)); // клавиатура закрывается с анимацией
window.addEventListener('resize', () => repin());
window.addEventListener('orientationchange', () => later(100, 400));
vv?.addEventListener('resize', () => repin());
