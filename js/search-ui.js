// Окно поиска: выдача, стрелки и Enter. Индекс строится в простое порциями, а не при вводе.
import { h, mixed } from './dom.js';
import { builder, fresh } from './search-data.js';
import { search, recentEntries } from './search.js';
import { recentHashes, cardId, openCard } from './search-entry.js';

const SLICE = 8; // мс работы за один заход
let index = null, byHref = null, mine = null, building = null, urgent = false;
let dialog = null, input, list, note;
let items = [], at = 0;

const pause = () => new Promise((done) => {
  if (!urgent && window.requestIdleCallback) window.requestIdleCallback(done, { timeout: 500 });
  else setTimeout(done);
});

/** Собрать индекс (один раз). */
export function prepare() {
  return (building ??= (async () => {
    const b = builder();
    let next = 0;
    while (next < b.steps.length) {
      await pause();
      const t = performance.now();
      do b.steps[next++](); while (next < b.steps.length && performance.now() - t < SLICE);
    }
    // список слов индекса и прогрев сопоставления — тоже заранее, а не на первой букве
    for (const q of ['a', 'по', 'qqqqq']) { await pause(); search([b.index], q); }
    index = b.index;
    byHref = new Map();
    for (const e of index.entries) if (!byHref.has(e.href)) byHref.set(e.href, e);
  })().catch((e) => { building = null; throw e; }));
}

function row(entry, n) {
  const sub = [entry.note, entry.sub, entry.open ? entry.hidden : null].filter(Boolean).join(', ');
  return h('div', { class: 'se-item', role: 'option', id: `se-${n}`, 'aria-selected': 'false', 'data-href': entry.href, 'data-n': String(n) },
    h('b', entry.en ? { lang: 'en' } : {}, entry.title),
    // у серии номер и анонс — отдельными предложениями
    sub ? h('small', {}, ...mixed(entry.kind === 'story' && entry.open ? `${entry.sub}. ${entry.hidden}` : sub)) : null);
}

function select(n, scroll = true) {
  const rows = list.querySelectorAll('.se-item');
  rows[at]?.setAttribute('aria-selected', 'false');
  at = rows.length ? (n + rows.length) % rows.length : 0;
  const el = rows[at];
  if (!el) return input.removeAttribute('aria-activedescendant');
  el.setAttribute('aria-selected', 'true');
  input.setAttribute('aria-activedescendant', el.id);
  if (scroll) { if (at) el.scrollIntoView({ block: 'nearest' }); else list.scrollTop = 0; }
}

function render() {
  if (!index) return;
  const q = input.value.trim();
  const groups = q ? search([index, mine], q) : [{ title: 'Недавнее', items: recentEntries(byHref, recentHashes()) }].filter((g) => g.items.length);
  items = [];
  list.replaceChildren(...groups.map((g, i) => h('div', { role: 'group', 'aria-labelledby': `se-g${i}` },
    h('div', { class: 'se-head', id: `se-g${i}`, role: 'presentation' }, g.title),
    ...g.items.map((e) => row(e, items.push(e) - 1)))));
  note.textContent = items.length ? '' : q ? 'Ничего не нашлось.' : 'Слова, уроки, тексты и настройки: по-английски или по-русски.';
  list.scrollTop = 0;
  select(0, false);
}

/** Прокрутить «Настройки» к найденной группе, когда экран нарисуется. */
function scrollToSection(title, tries = 60) {
  const hd = [...document.querySelectorAll('#settings:not([hidden]) h3, #settings:not([hidden]) h2')].find((x) => x.textContent === title);
  if (hd) hd.scrollIntoView({ block: 'start' });
  else if (tries) requestAnimationFrame(() => scrollToSection(title, tries - 1));
}

function go(entry) {
  if (!entry) return;
  const id = cardId(entry.href);
  // слово открывается карточкой поверх поиска: закрыли её — выдача на месте
  if (id) return openCard(id, list.querySelector(`.se-item[data-n="${items.indexOf(entry)}"]`)?.getBoundingClientRect(), input);
  dialog.close();
  // не сразу: прежний экран «Настроек» должен успеть перерисоваться
  if (entry.sec) window.addEventListener('hashchange', () => setTimeout(() => scrollToSection(entry.sec)), { once: true });
  if (location.hash === entry.href) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = entry.href;
}

function wire(el) {
  dialog = el;
  input = el.querySelector('input');
  list = el.querySelector('#search-list');
  note = el.querySelector('#search-note');
  input.addEventListener('input', render);
  el.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') return; // его разбирает search-entry: открыть или закрыть
    e.stopPropagation(); // остальные клавиши окна не доходят до экрана под ним
    if (e.key === 'Escape') { e.preventDefault(); el.close(); return; }
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list.classList.add('se-picking'); select(at + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Enter' && e.target === input) { e.preventDefault(); go(items[at]); }
  });
  list.addEventListener('click', (e) => { const r = e.target.closest('.se-item'); if (r) go(items[+r.dataset.n]); });
  list.addEventListener('pointermove', (e) => {
    const r = e.pointerType === 'mouse' && e.target.closest('.se-item');
    if (!r) return;
    list.classList.add('se-picking');
    if (+r.dataset.n !== at) select(+r.dataset.n, false);
  });
  el.addEventListener('click', (e) => { if (e.target === el) el.close(); }); // мимо окна
}

export async function show(el) {
  if (!dialog) wire(el);
  if (!index) {
    list.replaceChildren();
    note.textContent = '';
    urgent = true;
    await prepare();
    urgent = false;
  }
  list.classList.remove('se-picking');
  mine = fresh(index);
  render();
}
