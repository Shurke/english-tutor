// «Сегодня» и «Курс»: только отрисовка. Данные слов и идиом сюда не импортируются.
import { h, mixed, plural } from './dom.js';
import { icon } from './icons.js';
import { TRACKS } from './tracks.js';
import { storyStatus } from './story-entry.js';
import * as P from './progress.js';
import { read } from './lesson-resume.js';
import { lessonSection } from './section-status.js';

/** Общая строка: название с пояснением, справа (необязательно) число и стрелка. */
const row = (attrs, end, ...txt) => h('a', { class: 'row', ...attrs },
  h('span', { class: 'txt' }, ...txt),
  end != null ? h('span', { class: 'end' }, end) : null,
  h('span', { class: 'go' }, icon('chevron')));

/** Ближайшее задание: что сделать и с каким предложением. Всё вместе — одна ссылка на это задание. */
function previewEl({ task, en, gap, ru }, href) {
  if (!en && !ru) return null;
  const line = en && (gap
    ? [en.slice(0, gap[0]), h('span', { class: 'gap', role: 'img', 'aria-label': 'пропуск' }), en.slice(gap[1])]
    : [en]);
  return h('a', { class: 'preview', id: 'today-preview', href },
    h('span', { class: 'pv-task' }, ...mixed(task)),
    line ? h('span', { class: 'pv-en', lang: 'en' }, ...line) : null,
    ru ? h('span', { class: line ? 'pv-ru' : 'pv-only' }, ru) : null);
}

/** Что откроется, обычными словами: название крупно и строки под ним. */
function headEl({ title, lines }) {
  const text = (tag, v) => (typeof v === 'string' ? h(tag, {}, ...mixed(v)) : h(tag, { lang: 'en' }, v.en));
  return h('div', { class: 'today-head', id: 'today-head' }, text('h2', title), ...lines.map((l) => text('p', l)));
}

// «около 1 минуты», «около 2 минут», «около 21 минуты»: после «около» родительный падеж
const minutesWord = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'минуты' : 'минут'}`;

/** Подписи под главной кнопкой: сколько минут (из плана или из его пояснения), остаток пояснения и «почему». */
export function underButton({ main, note }) {
  const m = /^Около (\d+) мин\.\s*/.exec(note || '');
  const minutes = main?.minutes ?? (m ? Number(m[1]) : null);
  const rest = m ? note.slice(m[0].length) : note;
  const time = minutes ? `Около ${minutesWord(minutes)}` : '';
  return {
    time,
    note: rest,
    why: [main?.why ?? []].flat().filter(Boolean).slice(0, 3),
  };
}

// Место под предложение при самом первом открытии: оно появляется следом за кнопкой и не должно её сдвигать.
const ROOM = 150;
const RESERVE = `display:flex;flex-direction:column;justify-content:flex-end;min-height:${ROOM}px`;
/** Не помещается — уходит перевод, потом строка с инструкцией: кнопка остаётся на месте. Со второго запуска — целиком. */
function fit(el) {
  for (const part of ['.pv-ru', '.pv-task']) if (el.offsetHeight > ROOM) el.querySelector(part)?.remove();
}

/** Блок главного шага: перерыв, предложение, кнопка, пояснение и второстепенные шаги (plan — из plan.homePlan). */
export function renderToday(host, plan, preview, reserve = false) {
  const { main, items, back } = plan;
  const box = h('section', { class: 'today', 'aria-label': 'Что делать сейчас', id: 'today-box' });
  const away = back?.days;
  if (away) box.append(h('p', { class: 'back-line', id: 'today-back' }, `Вы не занимались ${away} ${plural(away, 'день', 'дня', 'дней')}. Всё, что вы выучили, на месте.`));
  if (plan.coachDone) box.append(h('p', { class: 'back-line', id: 'today-done' }, 'Занятие на сегодня закончено.'));
  if (main) {
    const { head, go } = main.view;
    let what = head ? headEl(head) : preview && previewEl(preview, main.href);
    const slot = reserve && !head;
    if (slot) {
      what ??= h('div', { class: 'preview', 'aria-hidden': 'true' });
      what.setAttribute('style', RESERVE);
    }
    if (what) box.append(what);
    box.append(h('a', { class: 'btn primary', id: 'today-go', href: main.href, 'data-action': main.id }, go));
  }
  const under = underButton(plan);
  // сначала сколько времени, потом каждая причина своей строкой
  const facts = [under.time && h('li', { class: 'today-time', id: under.note ? 'today-time' : 'today-note' }, under.time),
    under.note && h('li', { class: 'today-note', id: 'today-note' }, under.note),
    ...under.why.map((line) => h('li', { class: 'today-why' }, line))].filter(Boolean);
  if (facts.length) box.append(h('ul', { class: 'today-facts' }, ...facts));
  if (items.length) {
    box.append(h('ul', { class: 'plan', id: 'plan', 'aria-label': 'Другие занятия на сегодня' }, ...items.map((a) => h('li', {},
      row({ href: a.href, 'data-plan': a.id }, null, h('b', a.id === 'story' ? { lang: 'en' } : {}, a.title), a.sub ? h('small', {}, ...mixed(a.sub)) : null)))));
  }
  host.replaceChildren(box);
  if (reserve) { const el = box.querySelector('.preview'); if (el) fit(el); }
}

/** Последняя тихая строка: контрольная или тест слов. */
export function renderOffer(host, offer) {
  host.replaceChildren(...(offer ? [h('p', { class: 'today-cp', id: 'today-cp' }, offer.id === 'checkpoint'
    ? h('a', { id: 'today-checkpoint', href: '#/checkpoint' }, offer.kind === 'continue' ? 'Продолжить контрольную' : 'Пора контрольную: 15–20 минут')
    : h('a', { id: 'placement-offer', href: '#/placement' }, 'Знаете часть слов? Тест на 5–7 минут уберёт их из новых колод.'))] : []));
}

/** Чёрточки по числу уроков; пройденные — зелёные. */
const dashes = (done, total) => h('span', { class: 'dash', 'aria-hidden': 'true', style: `width:${Math.min(250, total * 20)}px` },
  ...Array.from({ length: total }, (_, i) => h('i', { class: i < done ? 'done' : '' })));
/** Большой раздел из карточек: сплошная линия, зелёная часть — выученное. */
const solid = (share) => h('span', { class: 'dash line', 'aria-hidden': 'true' }, h('i', { style: `width:${share * 100}%` }));

function setSection(el, { text, bar }) {
  el.querySelector('.status').textContent = text;
  if (el.dataset.lessons) return; // чёрточки уроков уже стоят
  el.querySelector('.dash')?.remove();
  el.querySelector('.txt').append(solid(bar?.learned ?? 0));
}

/** «Курс»: три направления. Уроки считаются сразу; карточные разделы дозаполняет fillProgram. */
export function renderProgram(host, modules, progress) {
  const resume = read()?.id;
  const rowOf = (r) => {
    if (r.type === 'link') {
      const el = row({ href: r.href, 'data-track-row': r.id, ...(r.tool ? { 'data-tool': r.tool } : {}) }, null,
        h('b', {}, r.title), h('small', { class: 'status' }, r.sub));
      return el;
    }
    const m = modules.find((x) => x.id === r.id);
    const href = typeof r.href === 'function' ? r.href() : `#/m/${m.id}`;
    const el = row({ href, 'data-module': m.id }, null, h('b', {}, r.title ?? m.title), h('small', { class: 'status', 'data-badge': m.id }, '…'));
    if (m.lessons.length) {
      el.dataset.lessons = m.lessons.length;
      setSection(el, lessonSection(progress, m, resume));
      el.querySelector('.txt').append(dashes(P.moduleStats(progress, m.lessons.map((l) => l.id)).done, m.lessons.length));
    }
    return el;
  };
  // сериал — отдельной строкой над направлениями
  const story = storyStatus();
  const serial = row({ href: story.href, id: 'course-story', 'data-track-row': 'story' }, null,
    h('b', { class: 'en', lang: 'en' }, story.title), h('small', {}, ...mixed(story.text)));
  host.replaceChildren(h('div', { class: 'list story-entry' }, serial), ...TRACKS.map((t) => h('section', { class: 'track', id: `track-${t.id}`, 'aria-labelledby': `track-${t.id}-title` },
    h('h2', { id: `track-${t.id}-title` }, t.title), h('div', { class: 'list' }, ...t.rows.map(rowOf)))));
}

export function fillProgram(host, sections) {
  for (const [id, s] of Object.entries(sections)) {
    const el = host.querySelector(`[data-module="${id}"], [data-track-row="${id}"]`);
    if (el) setSection(el, s);
  }
}
