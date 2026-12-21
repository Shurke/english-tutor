// Главный экран: блок «Сегодня» и разделы программы. Данные слов и идиом сюда не импортируются — только отрисовка.
import { h } from './dom.js';
import { icon, moduleIcon } from './icons.js';
import { read } from './lesson-resume.js';
import { lessonSection } from './section-status.js';
import { TRACKS, sphereLine } from './tracks.js';

const rowIcon = (a) => (a.id === 'quick' ? icon('shuffle') : a.id === 'checkpoint' ? icon('progress') : moduleIcon(a.module)); // повторение всегда на главной кнопке, в списке его нет

/** Общая строка главного экрана: значок фиксированной ширины, текст, стрелка. Так же устроены строки «Инструментов» в index.html. */
const row = (attrs, ico, ...txt) => h('a', { class: 'row', ...attrs },
  h('span', { class: 'ico' }, ico),
  h('span', { class: 'txt' }, ...txt),
  h('span', { class: 'go' }, icon('chevron')));

/** Блок «Сегодня»: главная кнопка, пояснение и до двух второстепенных действий (plan — из plan.homePlan). */
export function renderToday(host, plan) {
  const { main, items, note, offer } = plan;
  const box = h('section', { class: 'today', 'aria-labelledby': 'today-title', id: 'today-box' }, h('h2', { id: 'today-title' }, 'Сегодня'));
  if (main) box.append(h('a', { class: 'btn primary', id: 'today-go', href: main.href, 'data-action': main.id },
    h('span', {}, main.button), main.id === 'lesson' ? h('small', {}, main.sub) : null));
  if (note) box.append(h('p', { class: 'today-note', id: 'today-note' }, note));
  if (items.length) {
    box.append(h('ul', { class: 'plan', id: 'plan', 'aria-label': 'Другие занятия на сегодня' }, ...items.map((a) => h('li', {},
      row({ href: a.href, 'data-plan': a.id }, rowIcon(a), h('b', {}, a.title), a.sub ? h('small', {}, a.sub) : null)))));
  }
  if (offer) box.append(h('p', { class: 'today-cp', id: 'today-cp' }, offer.id === 'checkpoint'
    ? h('a', { id: 'today-checkpoint', href: '#/checkpoint' }, offer.kind === 'continue' ? 'Продолжить контрольную' : 'Пора контрольную: 15–20 минут')
    : h('a', { id: 'placement-offer', href: '#/placement' }, 'Знаете часть слов? Тест на 5–7 минут уберёт их из новых колод.')));
  host.replaceChildren(box);
}

const bar = ({ seen, learned }) => h('span', { class: 'sec-bar', 'aria-hidden': 'true' },
  h('i', { class: 'seen', style: `width:${seen * 100}%` }), h('i', { style: `width:${learned * 100}%` }));

function setSection(el, { text, bar: b }) {
  el.querySelector('.status').textContent = text;
  el.querySelector('.sec-bar')?.remove();
  if (b) el.querySelector('.txt').append(bar(b));
}

/** Три направления: заголовок и строки модулей, ссылок и «Моя сфера». Уроки считаются сразу; «Слова», «Идиомы» и фразы дозаполняет fillProgram. */
export function renderProgram(host, modules, progress, settingsRaw = null) {
  const resume = read()?.id;
  const rowOf = (r) => {
    if (r.type === 'sphere') return row({ href: r.href, 'data-track-row': 'sphere' }, icon('formal'), h('b', {}, r.title), h('small', {}, sphereLine(settingsRaw)));
    if (r.type === 'link') return row({ href: r.href, 'data-track-row': r.id, ...(r.tool ? { 'data-tool': r.tool } : {}) }, icon(r.icon), h('b', {}, r.title), h('small', {}, r.sub));
    const m = modules.find((x) => x.id === r.id);
    const href = typeof r.href === 'function' ? r.href() : `#/m/${m.id}`;
    const el = row({ href, 'data-module': m.id }, moduleIcon(m.id), h('b', {}, r.title ?? m.title), h('small', { class: 'status', 'data-badge': m.id }, '…'));
    if (m.lessons.length) setSection(el, lessonSection(progress, m, resume));
    return el;
  };
  host.replaceChildren(...TRACKS.map((t) => h('section', { class: 'track', id: `track-${t.id}`, 'aria-labelledby': `track-${t.id}-title` },
    h('h2', { id: `track-${t.id}-title` }, t.title), h('div', { class: 'list' }, ...t.rows.map(rowOf)))));
}

export function fillProgram(host, { sections }) {
  for (const [id, s] of Object.entries(sections)) setSection(host.querySelector(`[data-module="${id}"]`), s);
}
