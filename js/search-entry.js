// Входы в окна поверх экрана: поиск (лупа, ⌘K / Ctrl+K, «/», недавние страницы) и карточка слова.
// Это всё, что входит в первую загрузку. Окно поиска с полем появляется сразу (iOS открывает клавиатуру только
// по самому касанию), остальное — js/search-ui.js. Карточка целиком — js/card-ui.js, окно показывается уже готовым.
import { load, reloadOnce, failText } from './reload.js';
import { h } from './dom.js';

export const RECENT_KEY = 'et-recent'; // не english-tutor-: это не прогресс, в копию не идёт
const ROOTS = ['', '#', '#/', '#/course', '#/practice', '#/spheres/first'];
export function recentHashes() {
  try { const a = JSON.parse(localStorage.getItem(RECENT_KEY)); return Array.isArray(a) ? a : []; } catch { return []; }
}
function visit(hash = location.hash) {
  if (ROOTS.includes(hash)) return;
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([hash, ...recentHashes().filter((x) => x !== hash)].slice(0, 20))); } catch { /* без памяти */ }
}

let dialog = null;
/** Высота и отступ видимой части: на телефоне поле должно стоять над клавиатурой. */
function fit() {
  const v = window.visualViewport;
  if (!dialog?.open || !v) return;
  dialog.style.setProperty('--vv-top', `${v.offsetTop}px`);
  dialog.style.setProperty('--vv-h', `${v.height}px`);
}

function create() {
  dialog = h('dialog', { id: 'search', 'aria-label': 'Поиск' },
    h('div', { class: 'se-bar' },
      h('input', { id: 'search-input', type: 'search', role: 'combobox', 'aria-controls': 'search-list', 'aria-expanded': 'true', 'aria-autocomplete': 'list',
        'aria-label': 'Поиск', placeholder: 'Слово, урок или настройка', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go' }),
      h('button', { type: 'button', class: 'se-close', onclick: () => dialog.close() }, 'Отмена')),
    h('div', { id: 'search-list', role: 'listbox', 'aria-label': 'Найденное' }),
    h('p', { id: 'search-note', role: 'status' }));
  document.body.append(dialog);
  window.visualViewport?.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('scroll', fit);
}

export function openSearch() {
  if (!dialog) create();
  if (!dialog.open) {
    dialog.querySelector('input').value = '';
    // прошлая выдача не должна мелькнуть под пустым полем
    dialog.querySelector('#search-list').replaceChildren();
    dialog.querySelector('#search-note').textContent = '';
    dialog.showModal();
    fit();
  }
  dialog.querySelector('input').focus();
  load(() => import('./search-ui.js'), () => dialog.open).then((m) => m.show(dialog)).catch(() => { dialog.querySelector('#search-note').textContent = failText('Поиск не открылся'); });
}

document.addEventListener('click', (e) => { if (e.target.closest?.('[data-search]')) openSearch(); });
document.addEventListener('keydown', (e) => {
  const k = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK';
  const slash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest?.('input, textarea, select, [contenteditable]');
  if (!k && !slash) return;
  e.preventDefault();
  if (dialog?.open) dialog.close(); else openSearch();
});
window.addEventListener('hashchange', () => { dialog?.close(); visit(); });

// ---------- карточка слова ----------
const CARD = /^#\/progress\/(?!sections$)([^/]+)$/;
export const cardId = (href) => {
  try { const m = CARD.exec(href ?? ''); return m ? decodeURIComponent(m[1]) : null; } catch { return null; }
};
export const loadCard = () => import('./card-ui.js');
/** Вместо перехода на страницу карточки — окно; не вышло открыть — обычный переход. */
export function openCard(id, at, from, byKey) {
  const href = `#/progress/${encodeURIComponent(id)}`;
  visit(href);
  // модуль не загрузился: переходим на страницу карточки и перезагружаем уже на ней
  loadCard().then((m) => m.open(id, at, from, byKey).then((ok) => { if (!ok) location.hash = href; }).catch(() => { location.hash = href; }),
    () => { location.hash = href; reloadOnce(); });
}
const cardLink = (e) => e.target.closest?.('[data-card], a[href^="#/progress/"]');
document.addEventListener('pointerdown', (e) => { if (cardLink(e)) loadCard().catch(() => {}); }, { passive: true });
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const el = cardLink(e), id = el && (el.dataset.card ?? cardId(el.getAttribute('href')));
  if (!id) return;
  e.preventDefault();
  openCard(id, el.getBoundingClientRect(), el, e.detail === 0); // detail 0 — нажали с клавиатуры
});
visit();
