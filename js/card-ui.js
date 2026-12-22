// Карточка слова поверх экрана: одно общее окно. Снизу на телефоне, у места нажатия на компьютере.
// Закрывается свайпом вниз, нажатием мимо, Esc, крестиком и «назад». Экран под ним не трогается.
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import { getState, today } from './srs-store.js';
import { loadSpheres } from './topics.js';
import { cardFor } from './card-content.js';

// стили грузятся вместе с кодом: окно не показываем, пока их нет
const styled = new Promise((done) => {
  const link = h('link', { rel: 'stylesheet', href: 'css/card.css' });
  link.onload = link.onerror = done;
  document.head.append(link);
});

const WIDE = window.matchMedia('(min-width: 700px)');
const AWAY = 90; // px: дальше этого отпущенная карточка уходит
let dialog = null, body, opener = null;

/** Открыли касанием или мышью: вернувшийся фокус без рамки — до ухода с элемента или первой клавиши Tab. */
function quiet(el) {
  if (!el?.matches?.('a, button')) return;
  el.setAttribute('data-quiet', '');
  const done = () => {
    el.removeAttribute('data-quiet');
    el.removeEventListener('blur', blur);
    document.removeEventListener('keydown', tab);
  };
  const blur = () => { if (!dialog?.open) done(); };
  const tab = (e) => { if (e.key === 'Tab' && !dialog?.open) done(); };
  el.addEventListener('blur', blur);
  document.addEventListener('keydown', tab);
}
let popping = null; // ждём, пока «назад», сделанный нами, дойдёт

if (history.state?.card) history.replaceState(null, ''); // перезагрузка с открытой карточкой

/** Когда карточка придёт на повторение. */
export function whenText(card, day) {
  if (!card) return 'Ещё не в повторениях.';
  const n = card.due - day;
  return n <= 0 ? 'Повторить сегодня.' : n === 1 ? 'Повторение завтра.' : `Повторение через ${n} ${plural(n, 'день', 'дня', 'дней')}.`;
}

/** Закрыть по просьбе ученика: вместе с записью в истории. */
function close() {
  if (!dialog?.open) return;
  dialog.close();
  if (history.state?.card) {
    popping = new Promise((done) => window.addEventListener('popstate', () => { popping = null; done(); }, { once: true }));
    history.back();
  }
}

function closed() {
  dialog.style.cssText = '';
  body.replaceChildren();
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
}

/** Свайп вниз: карточка идёт за пальцем. Страница под окном не прокручивается. */
function swipe(el) {
  let y0 = null, x0 = 0, dy = 0, dragging = false, t0 = 0;
  el.addEventListener('touchstart', (e) => {
    y0 = e.touches.length === 1 ? e.touches[0].clientY : null;
    x0 = e.touches[0].clientX;
    dy = 0; dragging = false; t0 = e.timeStamp;
    el.style.transition = '';
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    const scrolls = body.contains(e.target) && body.scrollHeight > body.clientHeight;
    if (!dragging && dy > 0 && dy > Math.abs(e.touches[0].clientX - x0) && !WIDE.matches && (!scrolls || body.scrollTop <= 0)) dragging = true;
    if (dragging) {
      e.preventDefault();
      el.style.animation = 'none';
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
    } else if (!scrolls) e.preventDefault();
  }, { passive: false });
  const end = (e) => {
    if (!dragging) { y0 = null; return; }
    y0 = null; dragging = false;
    const away = e.type === 'touchend' && (dy > AWAY || (dy > 30 && dy / Math.max(1, e.timeStamp - t0) > .5));
    el.style.transition = 'transform 160ms ease-out';
    el.style.transform = away ? 'translateY(105%)' : '';
    if (away) setTimeout(close, 160);
  };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
}

function create() {
  body = h('div', { class: 'cd-body' });
  dialog = h('dialog', { id: 'card', tabindex: '-1' },
    h('div', { class: 'cd-grab', 'aria-hidden': 'true' }),
    h('button', { type: 'button', class: 'cd-close', 'aria-label': 'Закрыть', onclick: close }, icon('close')),
    body);
  document.body.append(dialog);
  dialog.addEventListener('close', closed);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation(); // клавиши окна не доходят до экрана под ним
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  // мимо окна: нажатие начато и закончено на затемнении
  let outside = false;
  const beyond = (e) => { const r = dialog.getBoundingClientRect(); return e.target === dialog && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right); };
  dialog.addEventListener('pointerdown', (e) => { outside = beyond(e); });
  dialog.addEventListener('click', (e) => { if (outside && beyond(e)) close(); });
  window.addEventListener('popstate', () => { if (dialog.open && !history.state?.card) dialog.close(); });
  window.addEventListener('hashchange', () => dialog.close());
  swipe(dialog);
}

/** На компьютере — рядом с местом нажатия: под ним, а если не помещается, над ним. */
function place(at) {
  if (!WIDE.matches || !at) return;
  const gap = 8, edge = 12, { width, height } = dialog.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const below = at.bottom + gap, above = at.top - gap - height;
  const top = below + height <= vh - edge ? below : above >= edge ? above : Math.max(edge, vh - edge - height);
  dialog.style.left = `${Math.round(Math.min(Math.max(edge, at.left), vw - width - edge))}px`;
  dialog.style.top = `${Math.round(top)}px`;
}

/** Открыть карточку. at — прямоугольник нажатого. false — такой карточки нет. */
export async function open(id, at, from, byKey = false) {
  await Promise.all([styled, loadSpheres().catch(() => {}), popping]);
  const card = cardFor(id);
  if (!card) return false;
  if (!dialog) create();
  card.el.classList.remove('enter');
  body.replaceChildren(card.el, h('p', { class: 'cd-when' }, whenText(getState().cards[id], today())));
  dialog.setAttribute('aria-label', card.title);
  dialog.dataset.id = id;
  if (!dialog.open) {
    // слово в тексте фокуса не берёт: возвращаем туда, где он был
    opener = from?.matches('a, button, [tabindex]') ? from : document.activeElement;
    if (!byKey) quiet(opener);
    dialog.style.cssText = '';
    dialog.showModal();
    if (!history.state?.card) history.pushState({ card: true }, '');
  }
  body.scrollTop = 0;
  place(at);
  dialog.focus({ preventScroll: true });
  return true;
}
