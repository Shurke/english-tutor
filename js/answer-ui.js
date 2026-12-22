// Ритм ответа, одинаковый во всех заданиях: отклик (звук, вибрация), вердикт для озвучки экрана, штрихи по вариантам,
// слово, вписанное в предложение, и нижняя панель, где «Дальше» стоит на месте «Проверить».
import { typingNow } from './viewport.js';
import { h, mixed } from './dom.js';
import { mark } from './pen.js';
import { buzz } from './fx.js';
import { penRight, penWrong } from './sound.js';

/** Пауза перед зелёным следом после красного штриха, мс. */
export const TRACE = 350;

export function signal(ok) {
  buzz(ok ? 10 : [30, 40, 30]);
  (ok ? penRight : penWrong)();
}

/**
 * Начало пояснения. На экране верный и неверный ответ показывает перо, слова «Верно» и «Неверно. Правильно: …» — только
 * для озвучки. note — то, чего штрихом не покажешь («Почти: опечатка.»): оно видно всем.
 */
export function feedbackEl({ ok, right = null, note = null }) {
  return h('div', { class: `feedback ${ok ? 'right' : 'wrong'}`, id: 'feedback', role: 'status', 'aria-live': 'polite' },
    h('p', { class: note ? 'verdict' : 'verdict sr-only' }, note ?? (ok ? 'Верно' : 'Неверно.')),
    right ? h('p', { class: 'correct sr-only' }, 'Правильно: ', ...mixed(right)) : null);
}

/** Штрихи по кнопкам вариантов: выбранное неверное зачёркнуто, верное подчёркнуто, остальные гаснут. */
export function inkOptions(buttons, chosen, answer) {
  const text = (b) => b.querySelector('.opt-t');
  buttons.forEach((b, i) => {
    b.disabled = true;
    if (i === answer) b.classList.add('right'); else if (i === chosen) b.classList.add('wrong'); else b.classList.add('dim');
  });
  if (chosen !== answer) mark(text(buttons[chosen]), 'strike');
  mark(text(buttons[answer]), 'under', { delay: chosen === answer ? 0 : TRACE });
}

/**
 * Слово на месте поля или пропуска: верное подчёркнуто; неверное зачёркнуто, рядом верное зелёным.
 * Вставлять в документ в том же такте, что и создано: штрихи проводятся сами.
 */
export function filled(mine, right, ok) {
  const cut = !ok && mine ? h('span', { class: 'mk-cut' }, mine) : null;
  const good = h('span', { class: ok ? 'mk-ok' : 'mk-add' }, ok ? mine : right);
  const el = h('span', { class: 'filled', lang: 'en', 'aria-hidden': 'true' }, cut, cut ? ' ' : null, good);
  queueMicrotask(() => {
    if (!el.isConnected) return;
    if (cut) mark(cut, 'strike');
    if (ok) mark(good, 'under');
  });
  return el;
}

/** Своё предложение, принятое как есть: текст с зелёной чертой. */
export function underlined(text) {
  const span = h('span', {}, text);
  queueMicrotask(() => { if (span.isConnected) mark(span, 'under'); });
  return h('p', { class: 'markup', lang: 'en', 'aria-hidden': 'true' }, span);
}

export const nextButton = ({ last = false, onclick }) => h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick }, last ? 'Готово' : 'Дальше');

/** Фокус на «Дальше» (Enter ведёт дальше) и прокрутка, только если пояснение не видно. */
export function reveal(fb, button) {
  button.focus({ preventScroll: true });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  fb.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
}

/**
 * Поле с клавиатуры: пока оно в фокусе, снизу есть запас для прокрутки, а панель с кнопкой стоит над клавиатурой
 * (её высоту в --kb даёт visualViewport: страница под клавиатурой iPhone не сжимается).
 */
export function typingField(host, field) {
  field.addEventListener('focus', () => {
    host.classList.add('typing');
    // прокручиваем, только если поле не видно над панелью с кнопкой (и над клавиатурой)
    setTimeout(() => {
      const r = field.getBoundingClientRect(), bottom = (window.visualViewport?.height ?? window.innerHeight) - 96;
      if (r.top < 0 || r.bottom > bottom) field.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 300);
  });
}

const vv = typeof window === 'undefined' ? null : window.visualViewport;
if (vv) {
  // без поля в фокусе всегда 0: iOS после клавиатуры не всегда возвращает offsetTop, и кнопка повисала бы
  const place = () => document.documentElement.style.setProperty('--kb', `${typingNow() ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0}px`);
  vv.addEventListener('resize', place);
  vv.addEventListener('scroll', place);
}

// Фокус на «Дальше» переводим сами (чтобы работал Enter): рамку при этом не показываем, пока ученик не нажал Tab.
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab') document.documentElement.classList.add('tabbing'); }, true);
  document.addEventListener('pointerdown', () => document.documentElement.classList.remove('tabbing'), true);
}

let forms = 0;
/** id формы, чтобы кнопка «Проверить» в нижней панели отправляла её. */
export const formId = () => `answer-form-${++forms}`;
