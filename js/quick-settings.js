// Число заданий быстрого занятия: хранение и выбор в «Настройках».
import { h } from './dom.js';
import { timedOn, setTimed } from './timed.js';

const KEY = 'english-tutor-quick-size';
export const SIZES = [10, 20, 30];
export const DEFAULT_SIZE = 20;

export function quickSize() {
  let n = null;
  try { n = Number(localStorage.getItem(KEY)); } catch { /* без сохранения */ }
  return SIZES.includes(n) ? n : DEFAULT_SIZE;
}

export function quickSettingsCard() {
  const status = h('p', { class: 'sub', id: 'quick-status', role: 'status' });
  const group = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Заданий в быстром занятии' });
  const draw = (cur) => group.replaceChildren(...SIZES.map((n) => h('button', {
    type: 'button', class: `seg-btn${n === cur ? ' on' : ''}`, role: 'radio', 'aria-checked': n === cur ? 'true' : 'false', 'data-quick': n,
    onclick: () => { try { localStorage.setItem(KEY, String(n)); } catch { /* ignore */ } draw(n); status.textContent = `В занятии будет ${n} заданий.`; },
  }, String(n))));
  draw(quickSize());
  const timed = h('input', { type: 'checkbox', id: 'quick-timed', onchange: () => { setTimed(timed.checked); status.textContent = timed.checked ? 'Включён режим «На время».' : 'Режим «На время» выключен.'; } });
  timed.checked = timedOn();
  const timedRow = h('label', { class: 'switch-row' }, timed, h('span', {}, h('b', {}, 'На время'),
    h('span', { class: 'sub' }, 'На ответ 10 секунд, на перефразирование и перевод 20. Если ответить верно, но медленно, карточка вернётся на повторение раньше. Ответ после конца времени считается ошибкой.')));
  return h('div', { class: 'card' }, h('h3', { class: 'sec first' }, 'Быстрое занятие'), h('p', {}, 'Сколько заданий в одном занятии.'), group, timedRow, status);
}
