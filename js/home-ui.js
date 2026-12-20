// Главный экран: блок «Сегодня» и разделы программы. Данные слов и идиом сюда не импортируются — только отрисовка.
import { h, plural } from './dom.js';
import { icon, moduleIcon } from './icons.js';
import * as P from './progress.js';
import { read } from './lesson-resume.js';

const rowIcon = (a) => (a.id === 'quick' ? icon('shuffle') : moduleIcon(a.module)); // повторение всегда на главной кнопке, в списке его нет

/** Блок «Сегодня»: главная кнопка, пояснение и до трёх быстрых действий (plan — из plan.homePlan). */
export function renderToday(host, plan) {
  const { main, items, note } = plan;
  const box = h('section', { class: 'today', 'aria-labelledby': 'today-title', id: 'today-box' }, h('h2', { id: 'today-title' }, 'Сегодня'));
  if (main) box.append(h('a', { class: 'btn primary', id: 'today-go', href: main.href, 'data-action': main.id }, main.button));
  if (note) box.append(h('p', { class: 'today-note', id: 'today-note' }, note));
  if (items.length) {
    box.append(h('ul', { class: 'plan', id: 'plan', 'aria-label': 'Другие занятия на сегодня' }, ...items.map((a) => h('li', {},
      h('a', { class: 'plan-item', href: a.href, 'data-plan': a.id },
        h('span', { class: 'plan-ico' }, rowIcon(a)),
        h('span', { class: 'txt' }, h('b', {}, a.title), a.sub ? h('small', {}, a.sub) : null),
        icon('chevron'))))));
  }
  host.replaceChildren(box);
}

const bar = (seen, learned = seen) => h('span', { class: 'sec-bar', 'aria-hidden': 'true' },
  h('i', { class: 'seen', style: `width:${seen * 100}%` }), h('i', { style: `width:${learned * 100}%` }));

function lessonsStatus(progress, m, started) {
  const { done, total } = P.moduleStats(progress, m.lessons.map((l) => l.id));
  if (done === total) return 'Завершено';
  if (!done && !m.lessons.some((l) => l.id === started)) return 'Не начато';
  return `В процессе · ${done} из ${total} ${plural(total, 'урока', 'уроков', 'уроков')}`;
}

/** Строки разделов. Уроки считаются сразу; «Слова» и «Идиомы» дозаполняет fillProgram, когда загрузятся данные. */
export function renderProgram(host, modules, progress) {
  const started = read()?.id;
  host.replaceChildren(...modules.map((m) => {
    const lessons = m.lessons.length;
    const done = lessons ? P.moduleStats(progress, m.lessons.map((l) => l.id)).done / lessons : 0;
    return h('a', { class: 'row', href: `#/m/${m.id}`, 'data-module': m.id },
      h('span', { class: 'ico' }, moduleIcon(m.id)),
      h('span', { class: 'txt' },
        h('span', { class: 'head' }, h('b', {}, m.title)),
        h('small', { class: 'status', 'data-badge': m.id }, lessons ? lessonsStatus(progress, m, started) : '…'),
        bar(done)));
  }));
}

export function fillProgram(host, { sections, next }) {
  for (const [id, s] of Object.entries(sections)) {
    const row = host.querySelector(`[data-module="${id}"]`);
    row.querySelector('.status').textContent = s.status;
    row.querySelector('.sec-bar').replaceWith(bar(s.seen, s.learned));
  }
  host.querySelector(`[data-module="${next}"] .head`)?.append(h('span', { class: 'next' }, 'Дальше'));
}
