// Главный экран: блок «Сегодня» и разделы программы. Данные слов и идиом сюда не импортируются — только отрисовка.
import { h } from './dom.js';
import { icon, moduleIcon } from './icons.js';
import { read } from './lesson-resume.js';
import { lessonSection } from './section-status.js';

const rowIcon = (a) => (a.id === 'quick' ? icon('shuffle') : moduleIcon(a.module)); // повторение всегда на главной кнопке, в списке его нет

/** Общая строка главного экрана: значок фиксированной ширины, текст, стрелка. Так же устроены строки «Инструментов» в index.html. */
const row = (attrs, ico, ...txt) => h('a', { class: 'row', ...attrs },
  h('span', { class: 'ico' }, ico),
  h('span', { class: 'txt' }, ...txt),
  h('span', { class: 'go' }, icon('chevron')));

/** Блок «Сегодня»: главная кнопка, пояснение и до двух второстепенных действий (plan — из plan.homePlan). */
export function renderToday(host, plan) {
  const { main, items, note, checkpoint } = plan;
  const box = h('section', { class: 'today', 'aria-labelledby': 'today-title', id: 'today-box' }, h('h2', { id: 'today-title' }, 'Сегодня'));
  if (main) box.append(h('a', { class: 'btn primary', id: 'today-go', href: main.href, 'data-action': main.id },
    h('span', {}, main.button), main.id === 'lesson' ? h('small', {}, main.sub) : null));
  if (note) box.append(h('p', { class: 'today-note', id: 'today-note' }, note));
  if (checkpoint) box.append(h('p', { class: 'today-cp', id: 'today-cp' }, h('a', { id: 'today-checkpoint', href: '#/checkpoint' },
    checkpoint === 'continue' ? 'Продолжить контрольную' : 'Пора контрольную: 15–20 минут')));
  if (items.length) {
    box.append(h('ul', { class: 'plan', id: 'plan', 'aria-label': 'Другие занятия на сегодня' }, ...items.map((a) => h('li', {},
      row({ href: a.href, 'data-plan': a.id }, rowIcon(a), h('b', {}, a.title), a.sub ? h('small', {}, a.sub) : null)))));
  }
  host.replaceChildren(box);
}

const bar = ({ seen, learned }) => h('span', { class: 'sec-bar', 'aria-hidden': 'true' },
  h('i', { class: 'seen', style: `width:${seen * 100}%` }), h('i', { style: `width:${learned * 100}%` }));

function setSection(el, { text, bar: b }) {
  el.querySelector('.status').textContent = text;
  el.querySelector('.sec-bar')?.remove();
  if (b) el.querySelector('.txt').append(bar(b));
}

/** Строки разделов. Уроки считаются сразу; «Слова», «Идиомы» и фразы дозаполняет fillProgram, когда загрузятся данные. */
export function renderProgram(host, modules, progress) {
  const resume = read()?.id;
  host.replaceChildren(...modules.map((m) => {
    const el = row({ href: `#/m/${m.id}`, 'data-module': m.id }, moduleIcon(m.id),
      h('b', {}, m.title), h('small', { class: 'status', 'data-badge': m.id }, '…'));
    if (m.lessons.length) setSection(el, lessonSection(progress, m, resume));
    return el;
  }));
}

export function fillProgram(host, { sections, offer }) {
  for (const [id, s] of Object.entries(sections)) setSection(host.querySelector(`[data-module="${id}"]`), s);
  host.querySelector('#placement-offer')?.remove();
  if (offer) host.querySelector('[data-module="words"]')?.after(h('a', { class: 'offer', id: 'placement-offer', href: '#/placement' },
    'Знаете часть слов? Тест на 5–7 минут уберёт их из новых колод.'));
}
