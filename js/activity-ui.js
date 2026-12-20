// Главный экран: компактная шапка, серия и дневная цель с мини-календарём, «План на сегодня»; выбор цели в «Настройках».
import { h, plural } from './dom.js';
import * as A from './activity.js';
import { icon, moduleIcon } from './icons.js';
import { getActivity, saveActivity, todayDay } from './activity-store.js';
import { lessonById } from './lessons.js';

const cardsWord = (n) => plural(n, 'карточка', 'карточки', 'карточек');
const daysWord = (n) => plural(n, 'день', 'дня', 'дней');

function ring(ratio, reached) {
  const R = 26, C = 2 * Math.PI * R;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('class', 'ring'); svg.setAttribute('aria-hidden', 'true');
  const mk = (cls, extra = {}) => {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', 32); c.setAttribute('cy', 32); c.setAttribute('r', R); c.setAttribute('class', cls);
    for (const [k, v] of Object.entries(extra)) c.setAttribute(k, v);
    return c;
  };
  svg.append(mk('ring-bg'));
  if (ratio > 0) svg.append(mk(`ring-fg${reached ? ' done' : ''}`, { 'stroke-dasharray': `${(C * ratio).toFixed(1)} ${C.toFixed(1)}`, transform: 'rotate(-90 32 32)' }));
  return svg;
}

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

/** Шапка (логотип и название в одну строку) и карточка «серия + цель + календарь». Синхронно, без данных слов и идиом. */
export function renderActivity(chipSlot, goalSlot) {
  const s = getActivity(), t = todayDay();
  const st = A.streak(s, t), g = A.goalProgress(s, t);
  const streakText = st.current > 0 ? `${st.current} ${daysWord(st.current)} подряд` : 'Серия начнётся сегодня';
  const chip = h('div', { class: `streak-chip${st.current > 0 ? '' : ' off'}`, id: 'streak', 'aria-label': st.current > 0 ? `Серия: ${st.current} ${daysWord(st.current)} подряд` : 'Серии пока нет' },
    icon('flame'), h('b', {}, String(st.current)));
  const goalCard = h('section', { class: 'card goal', 'aria-label': 'Дневная цель', id: 'goal-card' },
    h('div', { class: 'goal-ring' }, ring(g.ratio, g.reached), h('b', { id: 'goal-num' }, String(g.done))),
    h('div', { class: 'goal-txt' },
      h('p', { class: 'goal-head', id: 'goal-text' }, g.reached ? 'Цель на сегодня выполнена' : `Сегодня: ${g.done} из ${g.goal} ${cardsWord(g.goal)}`),
      h('p', { class: 'sub', id: 'streak-text' }, `${streakText}${st.best > st.current ? ` · рекорд ${st.best}` : ''}`)),
    calendarEl(s, t));
  chipSlot.replaceChildren(chip);
  goalSlot.replaceChildren(goalCard);
  return { streak: st, goal: g };
}

const PLAN_TEXT = {
  quick: (i) => ['Быстрое занятие', `${i.count} заданий вперемешку`],
  review: (i) => [`Повторить ${i.count} ${cardsWord(i.count)}`, 'Займёт пару минут'],
  lesson: (i) => ['Продолжить урок', i.title],
  deck: (i) => ['Новая колода', i.title],
};

const planIcon = (it) => (it.id === 'quick' ? icon('progress') : it.id === 'lesson' ? moduleIcon(it.href.includes('/l/') ? lessonById(it.href.split('/')[2])?.module : '') : moduleIcon(it.href.includes('/i/') ? 'idioms' : 'words'));

/** «План на сегодня»: список из 2–3 пунктов-ссылок. */
export function planEl(items) {
  if (!items.length) return null;
  const ol = h('ol', { class: 'plan', id: 'plan', 'aria-label': 'План на сегодня' });
  for (const it of items) {
    const [title, sub] = PLAN_TEXT[it.id](it);
    ol.append(h('li', {}, h('a', { class: 'plan-item', href: it.href, 'data-plan': it.id },
      h('span', { class: 'plan-ico' }, planIcon(it)),
      h('span', { class: 'txt' }, h('b', {}, title), h('small', {}, sub)),
      icon('chevron'))));
  }
  return ol;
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
