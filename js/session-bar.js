// Полоса занятия — одна на все экраны с заданиями. До 40 шагов чёрточки: верно — зелёная, ошибка — красная, пройденное
// без оценки (теория) — чернильное, текущая — тёмная, впереди серые. Больше 40 — сплошная линия.
// Числа на экране не показаны, но доступны озвучке экрана.
import { h } from './dom.js';
import { icon } from './icons.js';

export const DASH_MAX = 40;

/** id — id скрытого текста «3 / 30»; noun — что считаем («Задание», «Вопрос»). */
export function sessionTrack(id, noun = 'Задание') {
  const count = h('span', { class: 'sr-only', id });
  const line = h('span', { class: 'sbar-line', 'aria-hidden': 'true' });
  const el = h('span', { class: 'sbar', role: 'img' }, count, line);
  let results = [], i = 0, n = 0;
  function draw() {
    const solid = n > DASH_MAX;
    line.classList.toggle('solid', solid);
    line.classList.toggle('tight', !solid && n > 30); // иначе на 375 чёрточка уже 6px
    if (line.childElementCount !== (solid ? 1 : n)) line.replaceChildren(...Array.from({ length: solid ? 1 : n }, () => h('i')));
    if (solid) line.firstChild.style.width = `${(i / n) * 100}%`;
    else [...line.children].forEach((dash, k) => { dash.className = results[k] ?? (k < i ? 'done' : k === i ? 'cur' : ''); });
  }
  return {
    el,
    /** Текущий шаг index (с нуля) из total; index === total — всё пройдено. */
    set(index, total) {
      i = index;
      n = total;
      const at = Math.min(i + 1, n);
      count.textContent = `${at} / ${n}`;
      el.setAttribute('aria-label', `${noun} ${at} из ${n}`);
      draw();
    },
    /** Ответ на текущий шаг. */
    mark(ok) { results[i] = ok ? 'right' : 'wrong'; draw(); },
    reset() { results = []; },
  };
}

/** Верхняя панель занятия: крестик слева и полоса. */
export function sessionBar(href, id, noun) {
  const track = sessionTrack(id, noun);
  return { ...track, header: h('header', { class: 'bar' }, h('a', { class: 'back', href, 'aria-label': 'Закрыть' }, icon('close')), track.el) };
}
