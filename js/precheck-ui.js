// Экран входной проверки урока (js/precheck.js): предложение пройти проверку, упражнения, итог.
import { h } from './dom.js';
import { renderStepExercise } from './step-ui.js';
import * as K from './precheck.js';

/**
 * Нарисовать входную проверку в host. ctx:
 *   lesson; onAnswer(index) — ошибка в упражнении (становится карточкой повторения);
 *   progress(i, n) — обновить полоску и счётчик; onKnown() — «Отметить урок пройденным»; onStart() — перейти к обычному уроку.
 */
export function renderPrecheck(host, { lesson, onAnswer, progress, onKnown, onStart }) {
  const s = K.newPre(lesson), n = s.queue.length;
  const box = (...kids) => { host.replaceChildren(h('div', { class: 'pre-box', id: 'precheck' }, ...kids)); window.scrollTo(0, 0); };
  const btn = (id, label, onclick, cls = 'primary') => h('button', { type: 'button', class: `btn ${cls}`, id, onclick }, label);

  function intro() {
    progress(0, n, false);
    box(h('p', { class: 'task' }, 'Проверить, знаю ли я тему'),
      h('p', {}, `Ответьте на ${n} ${n < 5 ? 'задания' : 'заданий'} из урока без теории. Если все ответы верны, урок можно отметить пройденным. Если есть ошибки, урок начнётся как обычно.`),
      btn('pre-start', 'Проверить', step), btn('pre-skip', 'Начать урок', onStart, 'ghost'));
  }
  function step() {
    progress(s.i, n, true);
    host.replaceChildren();
    window.scrollTo(0, 0);
    renderStepExercise(host, K.preStep(s), {
      last: s.i === n - 1,
      onAnswer: (ok, info) => { onAnswer(K.preIndex(s), ok, info); K.answerPre(s, ok, info); },
      onNext: () => { K.advancePre(s); if (s.finished) done(); else step(); },
    });
  }
  function done() {
    progress(n, n, true);
    if (K.isKnown(s)) {
      box(h('p', { class: 'task' }, 'Тема знакома'),
        h('p', {}, `Все ${n} ${n < 5 ? 'задания' : 'заданий'} выполнены верно. Урок можно отметить пройденным (две звезды) или всё равно пройти с теорией.`),
        btn('pre-known', 'Отметить урок пройденным', onKnown), btn('pre-full', 'Пройти урок всё равно', onStart, 'ghost'));
    } else if (!s.wrong.length) {
      box(h('p', { class: 'task' }, 'Пройдите урок'),
        h('p', {}, `${s.unchecked.length === 1 ? 'Один ответ мы не смогли проверить' : 'Часть ответов мы не смогли проверить'}, поэтому тему засчитаем после урока.`),
        btn('pre-begin', 'Начать урок', onStart));
    } else {
      const ok = n - s.wrong.length;
      box(h('p', { class: 'task' }, `Верно ${ok} из ${n}`),
        h('p', {}, 'Урок начнётся с теории. Упражнения, в которых вы ошиблись, встретятся в нём снова и вернутся на повторение.'),
        btn('pre-begin', 'Начать урок', onStart));
    }
  }
  intro();
}
