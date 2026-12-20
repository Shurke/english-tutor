// Выбор темы в «Настройках». Тему применяет скрипт в <head> (index.html) ещё до первой отрисовки,
// палитры — в css/style.css; здесь только хранение (поле theme в english-tutor-settings) и переключатель.
import { h } from './dom.js';

const KEY = 'english-tutor-settings';
export const THEMES = [['system', 'Как в системе'], ['light', 'Светлая'], ['dark', 'Тёмная']];

const parse = (raw) => {
  try { const o = JSON.parse(raw); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; }
};
export const themeOf = (raw) => { const t = parse(raw).theme; return THEMES.some(([id]) => id === t) ? t : 'system'; };
/** Новая строка настроек: patch поверх уже сохранённого, чтобы разделы настроек не стирали друг друга. */
export const settingsWith = (raw, patch) => JSON.stringify({ ...parse(raw), ...patch });

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function themeSettingsCard() {
  const group = h('div', { class: 'seg seg-theme', role: 'radiogroup', 'aria-label': 'Тема оформления' });
  const draw = (cur) => group.replaceChildren(...THEMES.map(([id, label]) => h('button', {
    type: 'button', class: `seg-btn${id === cur ? ' on' : ''}`, role: 'radio', 'aria-checked': id === cur ? 'true' : 'false', 'data-theme-choice': id,
    onclick: () => {
      try { localStorage.setItem(KEY, settingsWith(read(), { theme: id })); } catch { /* без сохранения: тема до перезапуска */ }
      window.applyTheme(id);
      draw(id);
      group.querySelector('.on').focus();
    },
  }, label)));
  draw(themeOf(read()));
  return h('div', { class: 'card' }, h('h3', { class: 'sec first' }, 'Тема'), group);
}
