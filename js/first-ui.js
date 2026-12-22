// Первый запуск (#/spheres/first): три коротких экрана — проба задания, сфера примеров, с чего начать.
// Показ один раз и только без прогресса решает js/app.js.
import { h, mixed } from './dom.js';
import { mark } from './pen.js';
import { spheresPicker } from './topics-ui.js';

const WORDS = ['I', 'am', 'agree', 'with', 'you.'];
const EXTRA = 'am';

export function renderFirst(host) {
  const show = (...kids) => {
    host.replaceChildren(h('div', { class: 'firstrun' },
      h('header', { class: 'first-top' }, h('a', { class: 'first-skip', id: 'first-skip', href: '#/' }, 'Пропустить')),
      ...kids));
    window.scrollTo(0, 0);
  };
  const focus = () => { const el = host.querySelector('h1'); el.tabIndex = -1; el.focus({ preventScroll: true }); };
  const next = (go) => h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id: 'first-next', onclick: () => { go(); focus(); } }, 'Дальше'));

  function probe() {
    const note = h('div', { class: 'first-note', id: 'first-note', role: 'status' });
    let solved = false;
    const words = WORDS.map((w) => {
      const word = h('span', {}, w);
      const btn = h('button', { type: 'button', class: 'first-word' }, word);
      btn.addEventListener('click', () => {
        if (solved) return;
        if (w !== EXTRA) { note.replaceChildren(h('p', {}, 'Это слово на месте. Посмотрите, где два глагола подряд.')); return; }
        solved = true;
        mark(word, 'strike');
        // ученик исправил предложение сам: оставшееся подчёркивается зелёным. Кнопки соседних слов больше не нужны
        const sentence = host.querySelector('.first-sentence');
        const before = h('span', { class: 'first-right first-lead' }, `${WORDS[0]} `), // с пробелом: черта под одной буквой выглядела бы точкой
           after = h('span', { class: 'first-right' }, WORDS.slice(2).join(' '));
        sentence.replaceChildren(before, btn, ' ', after);
        mark(after, 'under', { delay: 250 + mark(before, 'under', { delay: 250 }) });
        btn.setAttribute('aria-label', `${w}, лишнее слово`);
        note.replaceChildren(
          h('p', {}, ...mixed('Agree уже глагол, am не нужно.')),
          h('p', { class: 'sub' }, 'Так устроены занятия: короткие задания на настоящих фразах. Ошибки возвращаются, пока не станут верными ответами.'));
        host.querySelector('.firstrun').append(next(sphere));
      });
      return btn;
    });
    show(h('h1', { class: 'first-task' }, 'Одно слово здесь лишнее. Нажмите на него.'),
      h('p', { class: 'first-sentence', lang: 'en' }, ...words.flatMap((el, i) => (i ? [' ', el] : [el]))),
      note);
    fit();
    document.fonts?.ready.then(fit);
  }

  // Без Avenir запасной шрифт шире: кегль уменьшается, пока предложение не встанет в одну строку.
  function fit() {
    const el = host.querySelector('.first-sentence');
    if (!el?.firstElementChild) return;
    el.style.fontSize = '';
    const wrapped = () => el.lastElementChild.offsetTop - el.firstElementChild.offsetTop > 20;
    for (let size = parseFloat(getComputedStyle(el).fontSize); wrapped() && size > 24; ) el.style.fontSize = `${--size}px`;
  }

  function sphere() {
    show(h('h1', {}, 'О чём вам нужны примеры?'), spheresPicker(), next(start));
  }

  function start() {
    show(h('h1', {}, 'С чего начать?'),
      h('div', { class: 'first-ways' },
        h('a', { class: 'btn primary', id: 'first-placement', href: '#/placement' }, 'Проверить, какие слова я знаю'),
        h('p', { class: 'sub' }, 'Тест на 5–10 минут'),
        h('a', { class: 'btn', id: 'first-words', href: '#/w/verbs-1' }, 'Начать с первых слов'),
        h('a', { class: 'btn ghost', id: 'first-look', href: '#/' }, 'Просто посмотреть приложение')));
  }

  probe();
}
