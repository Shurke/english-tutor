// Строка-ссылка на колоду (слова, идиомы, фразы, глаголы, сочетания и формы): стрелка справа, пройденное отмечено галочкой ручкой.
import { h } from './dom.js';
import { icon } from './icons.js';
import { tick } from './pen.js';

/** attrs — href и data-атрибуты ссылки; done — все карточки колоды уже введены в повторения. */
export function deckRow({ attrs, done, title, sub, subProps = {}, end = null }) {
  return h('a', { class: `row${done ? ' done' : ''}`, ...attrs },
    h('span', { class: 'txt' }, h('b', {}, title), h('small', subProps, ...[sub].flat())),
    h('span', { class: 'end' }, end),
    done ? h('span', { class: 'mark' }, tick({ size: 22 }), h('span', { class: 'sr-only' }, 'пройдено')) : null,
    h('span', { class: 'go' }, icon('chevron')));
}
