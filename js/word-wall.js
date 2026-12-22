// Стена слов на «Прогрессе»: все начатые слова и выражения сплошным текстом, чем крепче помнится, тем темнее и жирнее.
import { h } from './dom.js';
import * as S from './srs.js';
import { shade, strengthText } from './progress-stats.js';

export const WALL_FIRST = 80;

const word = (c) => h('li', {},
  h('a', { class: `wall-word s${shade(c.box)}`, href: `#/progress/${encodeURIComponent(c.id)}`, 'data-id': c.id },
    h('span', { lang: 'en' }, S.sourceOf(c.id).label(c.id).text),
    h('span', { class: 'sr-only' }, `, ${strengthText(c)}`)), ' ');

/** cards — из wallCards(): свежие первыми. Больше WALL_FIRST — остальные по кнопке. */
export function wallEl(cards) {
  const list = h('ul', { class: 'wall', id: 'wall' }, ...cards.slice(0, WALL_FIRST).map(word));
  if (cards.length <= WALL_FIRST) return [list];
  const more = h('button', {
    type: 'button', class: 'btn', id: 'wall-more',
    onclick: () => {
      const rest = cards.slice(WALL_FIRST).map(word);
      list.append(...rest);
      more.remove();
      rest[0].querySelector('a').focus({ preventScroll: true });
    },
  }, `Показать все ${cards.length}`);
  return [list, more];
}
