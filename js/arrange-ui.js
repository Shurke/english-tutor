// Шаг arrange: расставить предложения абзаца по порядку. Нажатие по предложению даёт ему следующий номер,
// нажатие по пронумерованному снимает номер (следующие сдвигаются). Проверка — check.checkArrange.
import { h } from './dom.js';
import { checkArrange } from './check.js';
import { answerInfo } from './answer-info.js';
import { mark } from './pen.js';
import { TRACE } from './answer-ui.js';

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
  /** После ответа абзац стоит в верном порядке; у переставленных предложений виден и свой номер, зачёркнутый. */
  function onCheck() {
    locked = true;
    const texts = picked.map((i) => step.items[i]);
    const ok = checkArrange(step, texts);
    list.classList.add(ok ? 'right' : 'wrong');
    const moved = [], kept = [];
    list.replaceChildren(...step.sentences.map((text, k) => {
      const was = texts.indexOf(text) + 1;
      const old = was === k + 1 ? null : h('span', { class: 'arr-was', 'aria-hidden': 'true' }, String(was));
      if (!old) kept.push(k);
      if (old) moved.push(old);
      return h('li', {}, h('button', { type: 'button', class: 'arr-item picked', disabled: true },
        h('span', { class: 'arr-n', 'aria-hidden': 'true' }, String(k + 1)), h('span', { class: 'arr-t' }, h('span', {}, text)), old));
    }));
    dockEl.remove();
    answered(ok, answerInfo(texts.join(' '), step.sentences.join(' ')));
    for (const el of moved) mark(el, 'strike');
    const lines = list.querySelectorAll('.arr-t > span');
    for (const k of kept) mark(lines[k], 'under', { delay: ok ? 0 : TRACE });
  }

  host.append(h('p', { class: 'task' }, step.task, h('span', { class: 'hint' }, 'Нажимайте предложения в том порядке, в котором они идут в абзаце')), list, dockEl);
  draw();
}
