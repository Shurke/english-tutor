// Показ упражнения урока (order / choose / fix / arrange): общий код для урока, повторения и быстрого занятия.
import { h, mixed, isMixed } from './dom.js';
import { checkOrder, checkChoice, correctText, capFirst, TYPED } from './check.js';
import { renderTyped } from './typed-ui.js';
import { buzz } from './fx.js';
import { renderArrange } from './arrange-ui.js';
import { renderUpgrade } from './upgrade-ui.js';
import { canSpeak, speak } from './speak.js';
import { icon } from './icons.js';

/**
 * Нарисовать упражнение в конец host. onAnswer(ok) — сразу после ответа, onNext() — по кнопке «Дальше».
 * wrongNote — фраза под разбором неверного ответа, last — подписать кнопку «Готово».
 */
export function renderStepExercise(host, step, { onAnswer, onNext, wrongNote = null, last = false }) {
  if (TYPED.includes(step.goal)) return renderTyped(host, step, { onAnswer, onNext, wrongNote, last }); // ответ набирают с клавиатуры
  if (step.goal === 'upgrade') return renderUpgrade(host, step, { onAnswer, onNext, wrongNote, last }); // своё предложение и самопроверка
  function answered(ok) {
    onAnswer(ok);
    buzz(ok ? 10 : [30, 40, 30]);
    const fb = h('div', { class: `feedback ${ok ? 'right' : 'wrong'}`, id: 'feedback', role: 'status', 'aria-live': 'polite' },
      h('p', { class: 'verdict' }, ok ? 'Верно!' : 'Не совсем.'));
    if (!ok) fb.append(h('p', { class: 'correct' }, `Правильно: ${correctText(step)}`));
    fb.append(h('p', {}, step.explain));
    if (!ok && wrongNote) fb.append(h('p', { class: 'sub' }, wrongNote));
    const nextBtn = h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: onNext }, last ? 'Готово' : 'Дальше');
    host.append(fb, h('div', { class: 'dock' }, nextBtn));
    nextBtn.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (step.goal === 'order') renderOrder(host, step, answered);
  else if (step.goal === 'arrange') renderArrange(host, step, answered);
  else renderChoice(host, step, answered);
}

function renderChoice(host, step, answered) {
  if (step.goal === 'reply') {
    host.append(h('p', { class: 'task' }, 'Что ответить?'),
      h('p', { class: 'reply-line', lang: 'en' }, step.line,
        canSpeak() ? h('button', { type: 'button', class: 'speak', 'aria-label': 'Прослушать реплику', onclick: () => speak(step.line) }, icon('sound')) : null));
  } else if (step.goal === 'fix') {
    host.append(h('p', { class: 'task' }, 'Найдите ошибку и выберите исправленное предложение'),
      h('p', { class: 'wrong-sentence', lang: 'en' }, step.bad));
  } else {
    host.append(h('p', { class: 'task' }, step.text));
  }
  const opts = h('div', { class: 'opts' });
  step.options.forEach((text, i) => {
    opts.append(h('button', {
      type: 'button', class: 'opt', 'data-i': i, lang: isMixed(text) ? null : 'en',
      onclick: () => {
        const ok = checkChoice(step, i);
        for (const b of opts.children) {
          b.disabled = true;
          const bi = Number(b.dataset.i);
          if (bi === step.answer) b.classList.add('right');
          else if (bi === i) b.classList.add('wrong');
        }
        answered(ok);
      },
    }, ...(isMixed(text) ? mixed(text) : [text])));
  });
  host.append(opts);
}

function renderOrder(host, step, answered) {
  const picked = []; // индексы слов из step.words в порядке ученика
  let locked = false;
  const answer = h('div', { class: 'answer', id: 'answer', lang: 'en', 'aria-label': 'Ваше предложение' });
  const bank = h('div', { class: 'bank', id: 'bank', lang: 'en', 'aria-label': 'Слова' });
  const check = h('button', { type: 'button', class: 'btn primary', id: 'btn-check', disabled: true, onclick: onCheck }, 'Проверить');
  const dockEl = h('div', { class: 'dock' }, check);

  function draw() {
    // Первое слово собранного предложения показываем с заглавной, в конце — знак препинания
    answer.replaceChildren(...picked.map((wi, pos) => h('button', {
      type: 'button', class: 'tok', 'data-w': wi, disabled: locked,
      onclick: () => { picked.splice(picked.indexOf(wi), 1); draw(); },
    }, pos === 0 ? capFirst(step.words[wi]) : step.words[wi])));
    if (picked.length) answer.append(h('span', { class: 'end-mark', 'aria-hidden': 'true' }, step.end));
    bank.replaceChildren(...step.words.map((w, wi) => (picked.includes(wi)
      ? h('span', { class: 'tok ghost', 'aria-hidden': 'true' }, w)
      : h('button', { type: 'button', class: 'tok', 'data-w': wi, disabled: locked, onclick: () => { picked.push(wi); draw(); } }, w))));
    check.disabled = picked.length !== step.words.length;
  }
  function onCheck() {
    locked = true;
    const ok = checkOrder(step, picked.map((wi) => step.words[wi]));
    answer.classList.add(ok ? 'right' : 'wrong');
    draw();
    dockEl.remove();
    answered(ok);
  }

  host.append(
    h('p', { class: 'task' }, 'Составьте предложение', h('span', { class: 'ru' }, step.ru)),
    answer, bank, dockEl);
  draw();
}
