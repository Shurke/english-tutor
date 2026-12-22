// Блок «Путь к C1» на экране «Прогресс»: результаты контрольных по навыкам, словарь, цель и срок. Данных заданий здесь нет.
import { h, plural } from './dom.js';
import { today } from './srs-store.js';
import * as C from './checkpoint.js';
import * as PL from './placement.js';

export const CAMBRIDGE = 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/advanced/preparation/';
const SHOWN = 4; // сколько последних контрольных в таблице

const shortDay = (day) => new Date(day * 86400000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');

function goalLine(hist) {
  const g = C.goalState(hist);
  const goal = `Цель: ${C.GOAL}% и выше по всем навыкам в двух контрольных подряд.`;
  if (!hist.length) return `${goal} Пока контрольных не было: осталось две.`;
  if (g.reached) return `${goal} Достигнута.`;
  const weak = g.weak.map((id) => C.SKILLS.find((s) => s.id === id).title.toLowerCase());
  const n = g.left;
  return `${goal} Осталось: ${n === 1 ? 'одна контрольная' : 'две контрольные'} подряд.${weak.length ? ` Сейчас ниже цели: ${weak.join(', ')}.` : ''}`;
}

export function pathEl() {
  const hist = C.readHistory(), t = today(), run = C.readRun(C.SIZE);
  const shown = hist.slice(-SHOWN);
  const box = h('section', { class: 'pg', id: 'pg-path' }, h('h3', {}, 'Путь к C1'));
  if (shown.length) {
    box.append(h('table', { class: 'path-table', id: 'path-table' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Навык'), ...shown.map((r) => h('th', { scope: 'col' }, shortDay(r.day))))),
      h('tbody', {}, ...C.SKILLS.map((s) => h('tr', { 'data-skill': s.id }, h('th', { scope: 'row' }, s.title),
        ...shown.map((r) => h('td', { class: r[s.id] >= C.GOAL ? 'ok' : '' }, `${r[s.id]}%`)))))));
    const due = C.daysUntil(hist, t) === 0 || (run && !run.done); // тогда главное действие — контрольная
    box.append(h('a', { class: `btn ${due ? 'ghost' : 'primary'} path-review`, href: '#/checkpoint/review', id: 'path-review' }, 'Разобрать контрольную'));
  } else {
    box.append(h('p', { class: 'sub', id: 'path-empty' }, 'Контрольных ещё не было. Раз в 28 дней: 15–20 минут, четыре навыка.'));
  }
  const pl = PL.summary(PL.readHistory()).last;
  box.append(h('p', { class: 'pl-line', id: 'path-vocab' }, pl ? `Словарь по входному тесту: B2 ${pl.b2}%, C1 ${pl.c1}%${pl.v === 2 ? '' : ' (по старым правилам)'}.` : 'Словарь: входной тест не проходили.'),
    h('p', { class: 'pl-line', id: 'path-goal' }, goalLine(hist)));
  const wait = C.daysUntil(hist, t);
  if (run && !run.done) box.append(h('a', { class: 'btn primary', href: '#/checkpoint', id: 'path-go' }, 'Продолжить контрольную'));
  else if (wait > 0) box.append(h('p', { class: 'sub small', id: 'path-wait' }, `Следующая контрольная ${PL.formatDay(t + wait)}, через ${wait} ${plural(wait, 'день', 'дня', 'дней')}.`));
  else box.append(h('a', { class: 'btn primary', href: '#/checkpoint', id: 'path-go' }, 'Пройти контрольную'));
  box.append(h('p', { class: 'sub small', id: 'path-cambridge' }, 'Раз в 2–3 месяца пройдите бесплатный демо-тест C1 Advanced на сайте ',
    h('a', { href: CAMBRIDGE, target: '_blank', rel: 'noopener' }, 'Cambridge English'), ': там есть образцы заданий экзамена.'));
  return box;
}
