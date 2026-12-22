// Экран итога занятия — один для урока, колод, повторения, быстрого занятия, диктанта, практики и контрольной;
// им же пользуется экран тренера (js/coach-ui.js).
//
// summary({
//   host,                 // куда рисовать; содержимое заменяется
//   total, right,         // сколько заданий и сколько верно с первого раза; total 0 — без счёта
//   title?,               // свой крупный заголовок вместо «27 из 30 верно»
//   sub?,                 // что это было: название урока и т. п.
//   notes?: [string | Node],   // факты под заголовком («Ещё к повторению: 4 карточки.»)
//   since?,               // начало занятия (Date.now()): если с тех пор выполнена дневная цель, это строка под фактом, а не плашка
//   own?: { sentences, list: [{ text, ru? }] },  // своё, верное с первого раза; показывается, пока нечего в «исправлено»
//   fixed?: [{ id?, wrong?, right, ru? }],  // сначала неверно, потом верно в этом же занятии; не больше 5
//   turned?: [{ right, wrongDay }],    // ошибка прошлых дней, сегодня верно (js/turnarounds.js)
//   back?: [{ id?, en, ru? }],         // ТОЛЬКО то, что действительно вернётся завтра; показанное в fixed (тот же id) не повторяется
//   extra?: Node[],       // своё для занятия (диктант, контрольная), ниже остального
//   next?,                // главная кнопка: { label, href?, onclick?, id? } или Promise такого (кнопка появится, когда он готов); без неё — «Готово»
//   links?: [{ label, href?, onclick?, id? }],  // тихие ссылки под кнопкой
//   close,                // адрес крестика (и кнопки «Готово»)
//   ids?: { title? },
// })
// nextStep() — главный шаг с «Сегодня» (plan.homePlan) в виде next. Звёзд и похвалы здесь нет.
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import { mark, tick } from './pen.js';
import { goalReachedSince, GOAL_TEXT } from './activity-store.js';
import { dayOf } from './srs.js';
import * as turnarounds from './turnarounds.js';

const BACK_MAX = 8;
const FIXED_MAX = 5;

/** Кнопка итога в одну строку и на 375px: без названий разделов и колод. */
function shortLabel(a) {
  if (a.id === 'deck') {
    return a.kind === 'idioms' ? `Учить ${a.size} ${plural(a.size, 'новое выражение', 'новых выражения', 'новых выражений')}`
      : `Учить ${a.size} ${plural(a.size, 'новое слово', 'новых слова', 'новых слов')}`;
  }
  if (a.id === 'lesson') return a.started ? 'Продолжить урок' : 'Следующий урок';
  if (a.id === 'reading') return a.started ? 'Продолжить чтение' : 'Читать дальше';
  return null;
}

export async function nextStep() {
  try {
    const [plan, P] = await Promise.all([import('./plan.js'), import('./progress.js')]);
    let raw = null;
    try { raw = localStorage.getItem(P.KEY); } catch { /* localStorage недоступен */ }
    const main = plan.homePlan(P.load(raw)).main;
    if (!main) return null;
    return { label: shortLabel(main) ?? plan.actionText(main).button, href: main.href };
  } catch { return null; } // без плана останется «Готово»
}

/** Ошибки прошлых дней, сегодня отвеченные верно, среди заданий этого занятия. */
export function turnedToday(seen, fixedIds) {
  const today = dayOf(new Date());
  return turnarounds.list(50).filter((m) => m.rightDay === today && seen.has(m.id) && !fixedIds.has(m.id));
}

/** Ссылка на тот же адрес не вызывает hashchange: запускаем маршрут сами. */
const follow = (href) => (e) => {
  if (href !== location.hash) return;
  e.preventDefault();
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

function control(a, cls) {
  const props = { class: cls, ...(a.id ? { id: a.id } : {}) };
  if (a.href) return h('a', { ...props, href: a.href, onclick: (e) => { a.onclick?.(e); follow(a.href)(e); } }, a.label);
  return h('button', { ...props, type: 'button', onclick: a.onclick }, a.label);
}

const section = (cls, title, ...kids) => h('section', { class: `sum-sec ${cls}` }, h('h3', {}, title), ...kids);
const en = (text, props = {}) => h('span', { lang: 'en', ...props }, text);
const daysAgo = (day) => {
  const n = dayOf(new Date()) - day;
  return n === 1 ? 'Вчера здесь была ошибка' : `${n} ${plural(n, 'день', 'дня', 'дней')} назад здесь была ошибка`;
};

// слово или выражение с карточкой (не упражнение и не предложение из сценария): по нажатию открывается окно
const CARD_ID = /^(?:[wipgud]:|e:(?![^:]+:s\d))/;
const term = (id, el) => (CARD_ID.test(id ?? '') ? h('button', { type: 'button', class: 'wc-open', 'data-card': id }, el) : el);

export function summary({ host, title, sub, total = 0, right = 0, since, own, notes = [], fixed = [], turned = [], back = [], extra = [], next, links = [], close, ids = {} }) {
  const done = { label: 'Готово', href: close };
  const pens = []; // [элемент, штрих] по порядку
  const line = (text, kind, cls, id) => {
    const el = en(text);
    pens.push([el, kind]);
    return h('p', { class: cls }, h('span', { class: 'sr-only' }, kind === 'under' ? 'Верно: ' : 'С ошибкой: '), term(id, el));
  };
  const ru = (text) => (text ? h('p', { class: 'sum-ru' }, text) : null);
  const heading = title ?? (!total ? 'Занятие окончено' : right === total ? `Без ошибок: ${right} из ${total}` : `${right} из ${total} верно`);

  // то, что уже показано в «исправлено», второй раз не пишем: говорим там же, что оно вернётся
  const shown = fixed.slice(0, FIXED_MAX);
  const due = new Set(back.map((b) => b.id).filter(Boolean));
  const again = shown.filter((f) => f.id && due.has(f.id));
  const rest = back.filter((b) => !again.some((f) => f.id === b.id));
  const allAgain = again.length > 0 && again.length === shown.length;
  const reached = since != null && goalReachedSince(since);
  // плашка о цели могла появиться с последним ответом: на итоге вместо неё строка
  for (const t of document.querySelectorAll('.toast')) if (t.textContent === GOAL_TEXT) t.remove();
  const body = h('div', { class: 'sum enter' },
    h('h2', { class: 'sum-title', ...(ids.title ? { id: ids.title } : {}) }, heading),
    reached ? h('p', { class: 'sum-goal' }, tick({ size: 20, animate: true }), GOAL_TEXT) : null,
    sub ? h('p', { class: 'sum-sub' }, sub) : null,
    ...notes.filter(Boolean).map((n) => (typeof n === 'string' ? h('p', { class: 'sum-note' }, n) : n)),
    !shown.length && own?.list.length ? section('sum-own', own.sentences ? 'Ваши предложения' : 'Ваши слова',
      h('ul', {}, ...own.list.map((o) => h('li', {}, line(o.text, 'under', 'sum-right', o.id), ru(o.ru))))) : null,
    shown.length ? section('sum-fixed', 'Сегодня исправлено',
      allAgain ? h('p', { class: 'sum-ru sum-again' }, shown.length > 1 ? 'Завтра они вернутся ещё раз.' : 'Завтра вернётся ещё раз.') : null,
      h('ul', {}, ...shown.map((f) => h('li', {},
        f.wrong ? line(f.wrong, 'strike', 'sum-wrong') : null, line(f.right, 'under', 'sum-right', f.id), ru(f.ru),
        !allAgain && again.includes(f) ? ru('Вернётся завтра') : null)))) : null,
    turned.length ? section('sum-turned', 'Раньше с ошибкой, теперь верно', h('ul', {}, ...turned.slice(0, 3).map((m) => h('li', {},
      line(m.right, 'under', 'sum-right'), h('p', { class: 'sum-ru' }, daysAgo(m.wrongDay)))))) : null,
    rest.length ? section('sum-back', again.length ? 'Ещё вернутся завтра' : 'Вернутся завтра',
      h('ul', {}, ...rest.slice(0, BACK_MAX).map((b) => h('li', {}, h('p', { class: 'sum-en' }, term(b.id, en(b.en))), ru(b.ru)))),
      rest.length > BACK_MAX ? h('p', { class: 'sum-ru' }, `И ещё ${rest.length - BACK_MAX}.`) : null) : null,
    ...extra.filter(Boolean));

  // пока следующий шаг не готов, кнопка занимает место, но не видна
  const waiting = typeof next?.then === 'function';
  let primary = control(waiting || !next ? done : next, 'btn primary sum-next');
  if (waiting) {
    primary.style.visibility = 'hidden';
    next.then((a) => { const ready = control(a ?? done, 'btn primary sum-next'); primary.replaceWith(ready); primary = ready; });
  }
  host.replaceChildren(
    h('header', { class: 'bar' }, h('a', { class: 'back', href: close, 'aria-label': 'Закрыть', onclick: follow(close) }, icon('close'))),
    body,
    h('div', { class: 'dock sum-dock' }, primary,
      links.length ? h('div', { class: 'sum-links' }, ...links.map((l) => control(l, 'sum-link'))) : null));
  window.scrollTo(0, 0);
  // штрихи по очереди, все вместе не дольше 1,2 с
  requestAnimationFrame(() => {
    const step = Math.min(220, Math.floor(900 / Math.max(1, pens.length)));
    pens.forEach(([el, kind], k) => mark(el, kind, { delay: k * step }));
  });
}
