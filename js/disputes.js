// Спорные ответы («Мой ответ тоже верный»): список для разбора и строка в «Настройках». Хранится в english-tutor-disputes
// (входит в резервную копию). Чистые load / add / asText — без DOM.
import { h } from './dom.js';

export const KEY = 'english-tutor-disputes';
export const MAX = 200;

/** Разобрать сохранённую строку; мусор отбрасывается. */
export function load(raw) {
  let a = null;
  try { a = JSON.parse(raw); } catch { a = null; }
  return Array.isArray(a) ? a.filter((e) => e && typeof e.task === 'string' && typeof e.answer === 'string').slice(-MAX) : [];
}
export const add = (list, entry) => [...list, entry].slice(-MAX);
export const asText = (list) => list.map((e) => `${e.date}${e.id ? ` · ${e.id}` : ''}\n${e.task}\nОтвет: ${e.answer}`).join('\n\n');

const read = () => { try { return load(localStorage.getItem(KEY)); } catch { return []; } };

/** Задание шага одной строкой — по нему ответ разбирают и без id. */
export const taskOf = (step) => (step.goal === 'transform' ? `${step.text} (${step.key.toUpperCase()}) ${step.before ?? ''} … ${step.after ?? ''}`
  : step.goal === 'wordform' ? `${step.text} (${step.base})` : step.goal === 'translate' ? step.ru : step.text).replace(/\s+/g, ' ').trim();

export function record({ id = '', task, answer }, now = new Date()) {
  try { localStorage.setItem(KEY, JSON.stringify(add(read(), { id, task, answer: String(answer).slice(0, 300), date: now.toISOString().slice(0, 10) }))); } catch { /* без сохранения */ }
}

/** Карточка «Настроек» или null, если спорных ответов нет. */
export function disputesCard() {
  const list = read();
  if (!list.length) return null;
  const status = h('p', { class: 'sub', role: 'status' });
  const copy = h('button', { type: 'button', class: 'btn', id: 'disputes-copy', onclick: async () => {
    try { await navigator.clipboard.writeText(asText(list)); status.textContent = 'Список скопирован.'; } catch { status.textContent = 'Не удалось скопировать.'; }
  } }, 'Скопировать список');
  return h('div', { class: 'data-block', id: 'disputes-card' },
    h('h4', {}, `Спорные ответы: ${list.length}`),
    h('ul', {}, ...list.slice().reverse().map((e) => h('li', {}, h('span', { lang: 'en' }, e.answer), h('p', { class: 'sub' }, e.task)))),
    h('div', { class: 'actions' }, copy), status);
}
