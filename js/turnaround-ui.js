// «Раньше с ошибкой, теперь верно»: одна запись из js/turnarounds.js. Модуля или записи нет — блока нет.
// Ручка проводит по предложениям, когда блок впервые виден на экране, один раз за открытие приложения.
import { h } from './dom.js';
import { mark } from './pen.js';
import { dayOf } from './srs.js';

let drawn = false;
let watcher = null;

/** Номер локального дня → «сегодня», «вчера», «3 декабря». */
export function dayWords(day, today = dayOf(new Date())) {
  if (day === today) return 'сегодня';
  if (day === today - 1) return 'вчера';
  return new Date(day * 86400000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export async function renderTurnaround(host) {
  let item = null;
  try { item = (await import('./turnarounds.js')).list(1)[0]; } catch { /* модуля нет — блока нет */ }
  watcher?.disconnect();
  if (!item?.wrong || !item?.right) return host.replaceChildren();
  const wrong = h('span', { lang: 'en' }, item.wrong), right = h('span', { lang: 'en' }, item.right);
  const box = h('section', { class: 'turn', id: 'turn', 'aria-labelledby': 'turn-title' },
    h('h2', { id: 'turn-title' }, 'Раньше с ошибкой, теперь верно'),
    h('p', {}, h('span', { class: 'sr-only' }, 'С ошибкой: '), wrong),
    h('p', {}, h('span', { class: 'sr-only' }, 'Верно: '), right),
    h('p', { class: 'turn-when' }, `Ошибка ${dayWords(item.wrongDay)}, верный ответ ${dayWords(item.rightDay)}`));
  host.replaceChildren(box);
  const pen = (animate) => {
    const at = mark(wrong, 'strike', { animate });
    mark(right, 'under', { animate, delay: at + 120 });
  };
  if (drawn || typeof IntersectionObserver !== 'function') return pen(false);
  watcher = new IntersectionObserver((seen) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    watcher.disconnect();
    drawn = true;
    pen(true);
  }, { threshold: .6 });
  watcher.observe(box);
}
