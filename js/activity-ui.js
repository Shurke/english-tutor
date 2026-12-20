// Привычка: строка цели дня на главном, календарь (для «Прогресса») и выбор цели в «Настройках».
import { h, plural } from './dom.js';
import * as A from './activity.js';
import { getActivity, saveActivity, todayDay } from './activity-store.js';

const cardsWord = (n) => plural(n, 'карточка', 'карточки', 'карточек');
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

/** Цель дня одной строкой; полоска и серия — только когда уже есть что показывать. Календарь — на экране «Прогресс». */
export function renderActivity(slot) {
  const { goal: g, history, streak } = A.homeHabit(getActivity(), todayDay());
  const text = g.reached ? 'Цель на сегодня выполнена'
    : history ? `Сегодня: ${g.done} из ${g.goal} ${cardsWord(g.goal)}` : `Цель на день: ${g.goal} ${cardsWord(g.goal)}`;
  slot.replaceChildren(h('section', { class: 'goal', 'aria-label': 'Дневная цель', id: 'goal-card' },
    h('p', { id: 'goal-text' }, text),
    streak ? h('p', { class: 'goal-streak', id: 'streak-text' }, `Серия: ${streak} ${daysWord(streak)}`) : null,
    history ? h('div', { class: 'meter', 'aria-hidden': 'true' }, h('i', { class: g.reached ? 'done' : '', style: `width:${g.ratio * 100}%` })) : null));
}

/** Карточка «Дневная цель» для экрана настроек. */
export function goalSettingsCard() {
  const s = getActivity();
  const status = h('p', { class: 'sub', id: 'goal-status', role: 'status' });
  const group = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Дневная цель, карточек' });
  const draw = () => {
    group.replaceChildren(...A.GOALS.map((n) => h('button', {
      type: 'button', class: `seg-btn${n === s.goal ? ' on' : ''}`, role: 'radio', 'aria-checked': n === s.goal ? 'true' : 'false', 'data-goal': n,
      onclick: () => { A.setGoal(s, n); saveActivity(); draw(); status.textContent = `Цель: ${n} ${cardsWord(n)} в день.`; },
    }, String(n))));
  };
  draw();
  return h('div', { class: 'card' },
    h('h3', { class: 'sec first' }, 'Дневная цель'),
    h('p', {}, 'Сколько карточек в день вы хотите повторять и учить. День засчитывается в серию за повторение или пройденный урок.'),
    group, status);
}
