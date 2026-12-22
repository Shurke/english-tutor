// Показ упражнения урока (order / choose / fix / arrange): общий код для урока, повторения и быстрого занятия.
import { h, mixed, isMixed } from './dom.js';
import { checkOrder, checkChoice, correctText, capFirst, assemble, TYPED } from './check.js';
import { answerInfo } from './answer-info.js';
import { nearest } from './answer-check.js';
import { renderTyped } from './typed-ui.js';
import { ORDER_TASK, REPLY_TASK, FIX_TASK } from './task-text.js';
import { signal, feedbackEl, inkOptions, underlined, nextButton, reveal } from './answer-ui.js';
import { markupEl } from './markup.js';
import { renderArrange } from './arrange-ui.js';
import { renderUpgrade } from './upgrade-ui.js';
import { canSpeak, speak } from './speak.js';
import { icon } from './icons.js';

/**
 * Нарисовать упражнение в конец host. onAnswer(ok, info) — сразу после ответа (info.given, info.expected — js/answer-info.js),
 * onNext() — по кнопке «Дальше».
 * wrongNote — фраза под разбором неверного ответа, last — подписать кнопку «Готово».
 */
export function renderStepExercise(host, step, { onAnswer, onNext, wrongNote = null, last = false, giveUp = false }) {
  if (TYPED.includes(step.goal)) return renderTyped(host, step, { onAnswer, onNext, wrongNote, last, giveUp }); // ответ набирают с клавиатуры
  if (step.goal === 'upgrade') return renderUpgrade(host, step, { onAnswer, onNext, wrongNote, last }); // своё предложение и самопроверка
  host.classList.add('enter');
  function answered(ok, info) {
    onAnswer(ok, info);
    signal(ok);
    const fb = feedbackEl({ ok, right: ok ? null : correctText(step) });
    fb.append(h('p', {}, step.explain));
    if (!ok && wrongNote) fb.append(h('p', { class: 'sub' }, wrongNote));
    const nextBtn = nextButton({ last, onclick: onNext });
    host.append(fb, h('div', { class: 'dock' }, nextBtn));
    reveal(fb, nextBtn);
  }
  if (step.goal === 'order') renderOrder(host, step, answered);
  else if (step.goal === 'arrange') renderArrange(host, step, answered);
  else renderChoice(host, step, answered);
}

function renderChoice(host, step, answered) {
  if (step.goal === 'reply') {
    host.append(h('p', { class: 'task' }, REPLY_TASK),
      h('p', { class: 'reply-line', lang: 'en' }, step.line,
        canSpeak() ? h('button', { type: 'button', class: 'speak', 'aria-label': 'Прослушать реплику', onclick: () => speak(step.line) }, icon('sound')) : null));
  } else if (step.goal === 'fix') {
    host.append(h('p', { class: 'task' }, FIX_TASK),
      h('p', { class: 'wrong-sentence', lang: 'en' }, step.bad));
  } else {
    host.append(h('p', { class: 'task' }, step.text));
  }
  const opts = h('div', { class: 'opts' });
  step.options.forEach((text, i) => {
    opts.append(h('button', {
      type: 'button', class: 'opt', 'data-i': i, lang: isMixed(text) ? null : 'en',
      onclick: () => {
        answered(checkChoice(step, i), answerInfo(text, step.options[step.answer]));
        inkOptions([...opts.children], i, step.answer);
      },
    }, h('span', { class: 'opt-t' }, ...(isMixed(text) ? mixed(text) : [text]))));
  });
  host.append(opts);
}

/** Слово перелетает на новое место (FLIP). Следующее нажатие прерывает полёт: измеряем там, где слово сейчас. */
function fly(el, move) {
  const from = el.getBoundingClientRect();
  el.getAnimations().forEach((a) => a.cancel());
  move();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const to = el.getBoundingClientRect();
  el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
}

function renderOrder(host, step, answered) {
  const picked = []; // индексы слов из step.words в порядке ученика
  let locked = false;
  const answer = h('div', { class: 'answer', id: 'answer', lang: 'en', 'aria-label': 'Ваше предложение' });
  const bank = h('div', { class: 'bank', id: 'bank', lang: 'en', 'aria-label': 'Слова' });
  const check = h('button', { type: 'button', class: 'btn primary', id: 'btn-check', disabled: true, onclick: onCheck }, 'Проверить');
  const dockEl = h('div', { class: 'dock' }, check);
  const endMark = h('span', { class: 'end-mark', 'aria-hidden': 'true' }, step.end);
  // у каждого слова своё место в наборе: пока слово в предложении, там пустое место той же ширины
  const toks = step.words.map((w, wi) => h('button', { type: 'button', class: 'tok', 'data-w': wi, onclick: () => toggle(wi) }, w));
  const slots = toks.map((b) => h('span', { class: 'slot' }, b));
  bank.append(...slots);

  /** Показать picked: слова в ответе по порядку, в банке на месте ушедших — пустые места. */
  function place() {
    toks.forEach((b, k) => {
      if (!picked.includes(k)) { if (b.parentNode !== slots[k]) slots[k].replaceChildren(b); }
      else if (!slots[k].querySelector('.ghost')) slots[k].replaceChildren(h('span', { class: 'tok ghost', 'aria-hidden': 'true' }, step.words[k]));
    });
    picked.forEach((wi, i) => { if (answer.children[i] !== toks[wi]) answer.insertBefore(toks[wi], answer.children[i] ?? null); });
    // Первое слово собранного предложения — с заглавной, в конце — знак препинания
    toks.forEach((b, k) => { b.textContent = picked[0] === k ? capFirst(step.words[k]) : step.words[k]; });
    if (picked.length) answer.append(endMark); else endMark.remove();
    check.disabled = picked.length !== step.words.length;
  }
  function toggle(wi) {
    drag?.cancel();
    if (locked) return;
    const btn = toks[wi], at = picked.indexOf(wi), focused = document.activeElement === btn;
    fly(btn, () => {
      if (at < 0) picked.push(wi); else picked.splice(at, 1);
      place();
    });
    if (focused) btn.focus({ preventScroll: true });
  }
  // Перенос пальцем и мышью — отдельным модулем: без него всё работает нажатиями
  let drag = null;
  import('./drag.js').then(({ attachDrag }) => {
    if (!locked) drag = attachDrag({
      answer, bank, toks, endMark, picked: () => picked, locked: () => locked,
      move: (wi, at) => {
        const was = picked.indexOf(wi);
        if (was >= 0) picked.splice(was, 1);
        if (at != null) picked.splice(at, 0, wi);
        place();
      },
    });
  }).catch(() => {});
  function onCheck() {
    drag?.cancel();
    locked = true;
    const words = picked.map((wi) => step.words[wi]);
    const ok = checkOrder(step, words);
    const given = assemble(words, step.end ?? step.answers[0].match(/[.?!]$/)?.[0] ?? '');
    const expected = ok ? given : step.answers.length > 1 ? nearest(given, step.answers).answer : step.answers[0];
    const line = ok ? underlined(given) : markupEl(given, expected);
    line.id = 'answer';
    line.classList.add('order-done', ok ? 'right' : 'wrong');
    line.removeAttribute('aria-hidden');
    answer.replaceWith(line);
    bank.remove();
    dockEl.remove();
    answered(ok, answerInfo(given, expected));
  }

  host.append(
    h('p', { class: 'task' }, ORDER_TASK, h('span', { class: 'ru' }, step.ru)),
    answer, bank, dockEl);
}
