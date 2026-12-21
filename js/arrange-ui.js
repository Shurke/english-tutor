// Шаг arrange: расставить предложения абзаца по порядку. Нажатие по предложению даёт ему следующий номер,
// нажатие по пронумерованному снимает номер (следующие сдвигаются). Проверка — check.checkArrange.
import { h } from './dom.js';
import { checkArrange } from './check.js';
import { answerInfo } from './answer-info.js';

/** Нарисовать шаг в конец host. answered(ok, info) — после «Проверить». */
export function renderArrange(host, step, answered) {
  const picked = []; // индексы из step.items в порядке ученика
  let locked = false;
  const list = h('ol', { class: 'arr-list', id: 'arrange', lang: 'en' });
  const check = h('button', { type: 'button', class: 'btn primary', id: 'btn-check', disabled: true, onclick: onCheck }, 'Проверить');
  const dockEl = h('div', { class: 'dock' }, check);

  function draw() {
    list.replaceChildren(...step.items.map((text, i) => {
      const n = picked.indexOf(i) + 1;
      return h('li', {}, h('button', {
        type: 'button', class: `arr-item${n ? ' picked' : ''}`, 'data-i': i, disabled: locked,
        'aria-label': n ? `${text} (номер ${n}; нажмите, чтобы снять)` : text,
        onclick: () => { if (n) picked.splice(n - 1, 1); else picked.push(i); draw(); },
      }, h('span', { class: 'arr-n', 'aria-hidden': 'true' }, n ? String(n) : ''), h('span', { class: 'arr-t' }, text)));
    }));
    check.disabled = picked.length !== step.items.length;
  }
  function onCheck() {
    locked = true;
    const ok = checkArrange(step, picked.map((i) => step.items[i]));
    list.classList.add(ok ? 'right' : 'wrong');
    draw();
    dockEl.remove();
    answered(ok, answerInfo(picked.map((i) => step.items[i]).join(' '), step.sentences.join(' ')));
  }

  host.append(h('p', { class: 'task' }, step.task, h('span', { class: 'hint' }, 'Нажимайте предложения в том порядке, в котором они идут в абзаце')), list, dockEl);
  draw();
}
