// Привычка: последние 7 дней на «Сегодня», календарь (для «Прогресса») и выбор цели в «Настройках».
import { h, plural } from './dom.js';
import * as A from './activity.js';
import { getActivity, saveActivity, todayDay } from './activity-store.js';
import { tick } from './pen.js';

const tasksWord = (n) => plural(n, 'задание', 'задания', 'заданий');
const daysWord = (n) => plural(n, 'день', 'дня', 'дней');

export function calendarEl(s, today, count = 8) {
  const weeks = A.calendar(s, today, count);
  const grid = h('div', { class: 'cal', role: 'img', 'aria-label': `Активность: ${A.activeDaysIn(s, today, count * 7)} из последних ${count * 7} дней с занятиями` });
  for (const week of weeks) {
    const col = h('div', { class: 'cal-col' });
    for (const c of week) col.append(h('i', { class: `cal-cell l${c.level}${c.today ? ' is-today' : ''}${c.future ? ' future' : ''}`, 'data-day': c.day }));
    grid.append(col);
  }
  return grid;
}

const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
let ticked = null; // дни с галочкой при прошлом показе: перо проводит только по новой

/** «Последние 7 дней» (сегодня справа): галочка ручкой в дни с занятиями и счёт заданий за сегодня. visible — блок сейчас на экране. */
export function renderActivity(slot, visible = true) {
  const act = getActivity(), today = todayDay();
  const days = Array.from({ length: 7 }, (_, i) => today - 6 + i);
  const done = days.filter((d) => A.isActive(act, d));
  const { done: n, goal, reached } = A.goalProgress(act, today);
  const tasks = (k) => plural(k, 'задание', 'задания', 'заданий');
  slot.replaceChildren(h('section', { id: 'goal-card', 'aria-labelledby': 'week-title' },
    h('div', { class: 'week-head' },
      h('h2', { id: 'week-title' }, 'Последние 7 дней'),
      done.length ? h('span', { id: 'week-days' }, `${done.length} ${daysWord(done.length)} с занятиями`) : null),
    h('ul', { class: 'week' }, ...days.map((d) => {
      const active = done.includes(d), name = WEEKDAYS[A.weekdayOf(d)];
      return h('li', { class: d === today ? 'is-today' : '', 'data-day': d, 'aria-label': `${name}: ${active ? 'занимались' : 'без занятий'}` },
        h('span', { class: active ? '' : 'dot' }, active ? tick({ size: 22, animate: visible && !!ticked && !ticked.has(d) }) : null),
        name);
    })),
    h('p', { class: 'week-goal', id: 'goal-text' }, reached ? `Сегодня: ${n} ${tasks(n)}, цель выполнена` : `Сегодня: ${n} из ${goal} заданий`)));
  if (visible) ticked = new Set(done);
}

/** Карточка «Дневная цель» для экрана настроек. */
export function goalSettingsCard() {
  const s = getActivity();
  const status = h('p', { class: 'sub', id: 'goal-status', role: 'status' });
  const group = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Дневная цель, заданий' });
  const draw = () => {
    group.replaceChildren(...A.GOALS.map((n) => h('button', {
      type: 'button', class: `seg-btn${n === s.goal ? ' on' : ''}`, role: 'radio', 'aria-checked': n === s.goal ? 'true' : 'false', 'data-goal': n,
      onclick: () => { A.setGoal(s, n); saveActivity(); draw(); status.textContent = `Цель: ${n} ${tasksWord(n)} в день.`; },
    }, String(n))));
  };
  draw();
  return h('div', { class: 'card' },
    h('h3', { class: 'sec first' }, 'Дневная цель'),
    h('p', {}, 'Сколько заданий в день вы хотите делать. День с занятиями отмечается за повторение или пройденный урок.'),
    group, status);
}
