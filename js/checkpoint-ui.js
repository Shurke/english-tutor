// Интерфейс контрольной (#/checkpoint): вход, прохождение без подсказок, итог с разбором. Логика — js/checkpoint.js, банк — js/data/checkpoint.js.
import { h, plural } from './dom.js';
import { today } from './srs-store.js';
import { bar } from './deck-ui.js';
import { sessionBar } from './session-bar.js';
import { summary } from './summary-ui.js';
import { mark } from './pen.js';
import { correctText, opening } from './check.js';
import { transformLines, taskLine } from './typed-ui.js';
import BANK from './data/checkpoint.js';
import * as C from './checkpoint.js';
import * as W from './checkpoint-work.js';
import { checkAnswer } from './answer-check.js';
import { ensureSeeded } from './answer-log.js';
import { saveLearner } from './learner-store.js';
import { formatDay } from './placement.js';

const BACK = '#/progress';
const inputProps = (extra) => ({
  type: 'text', class: 'typed', lang: 'en', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false',
  enterkeyhint: 'next', ...extra,
});
const days = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const paragraphs = (text) => text.split('\n\n').map((p) => h('p', { lang: 'en' }, p));

export function renderCheckpoint(host) {
  const hist = C.readHistory(), t = today();
  const kept = C.readKept(); // законченный ход переносится в сохранённые ответы
  let run = C.readRun(C.SIZE);
  if (run?.done) run = null; // перенести не удалось: ход остаётся, но уже сохранён в kept
  const last = kept.at(-1);
  if (!run && last?.day === t && !last.replay) return result(host, { ...last, done: true }, hist); // тот же день: итог можно открыть заново
  const wait = C.daysUntil(hist, t);
  if (run) return intro(host, hist, run);
  if (wait > 0) return waiting(host, hist, wait, t);
  intro(host, hist, null);
}

function waiting(host, hist, wait, t) {
  const last = hist.at(-1);
  host.replaceChildren(bar(BACK, 'Прогресс'), h('h2', {}, 'Контрольная'),
    h('p', { class: 'pl-text', id: 'cp-wait' }, `Следующая контрольная ${formatDay(t + wait)}, через ${days(wait)}. Раз в 28 дней: так видно, как меняется уровень.`),
    h('p', { class: 'sub', id: 'cp-last' }, `Прошлая, ${formatDay(last.day)}: ${C.SKILLS.map((s) => `${s.title.toLowerCase()} ${last[s.id]}%`).join(', ')}.`),
    h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/checkpoint/review', id: 'cp-open-review' }, 'Разобрать контрольную'),
      h('a', { class: 'btn ghost', href: BACK }, 'К прогрессу')));
}

function intro(host, hist, run) {
  const variant = run?.variant ?? C.nextVariant(hist);
  const items = C.itemsOf(BANK[variant]);
  host.replaceChildren(bar(BACK, 'Прогресс'), h('h2', {}, 'Контрольная'));
  if (run) {
    const n = C.answeredCount(run);
    host.append(h('p', { class: 'pl-text', id: 'cp-resume' }, `Вы остановились на задании ${Math.min(n + 1, items.length)} из ${items.length}. Ответы сохранены.`),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'cp-continue', onclick: () => play(host, run, items) }, 'Продолжить'),
        h('button', { type: 'button', class: 'btn ghost', id: 'cp-restart', onclick: () => { C.clearRun(); renderCheckpoint(host); } }, 'Начать заново')));
    return;
  }
  host.append(h('p', { class: 'sub' }, `Вариант ${variant}. ${items.length} заданий, 15–20 минут.`),
    h('p', { class: 'pl-text' }, 'Тридцать коротких заданий: сказать то же другими словами, вставить слово или нужную форму слова. Затем текст и пять вопросов к нему.'),
    h('p', { class: 'pl-text' }, 'Подсказок нет, верные ответы появятся только в конце. Задания из контрольной не попадают в повторение. Можно закрыть экран и вернуться: ответы сохраняются.'),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary', id: 'cp-start', onclick: () => {
        const r = C.newRun(variant, today(), items.length);
        C.writeRun(r);
        play(host, r, items);
      } }, 'Начать')));
}

// ---------- прохождение ----------
function play(host, run, items) {
  const body = h('div', { id: 'cp-body' });
  const track = sessionBar(BACK, 'w-count');
  host.replaceChildren(track.header, body);
  let cur = run;
  const save = (i, v) => { cur = C.setAnswer(cur, i, v); C.writeRun(cur); };

  function render() {
    const n = C.answeredCount(cur);
    track.set(n, items.length); // верно или нет, до конца контрольной не видно
    window.scrollTo(0, 0);
    const i = C.nextTyped(cur, items);
    if (i === -1) return reading();
    typed(i);
  }

  function typed(i) {
    const step = items[i].step, goal = step.goal;
    const gap = goal !== 'transform';
    const input = h('input', inputProps({ id: 'typed', 'aria-label': gap ? 'Пропущенное слово' : 'Ваш ответ по-английски', ...(gap ? { class: 'typed gap-input', size: 10 } : {}) }));
    const kids = [taskLine(step)];
    if (goal === 'transform') {
      kids.push(h('p', { class: 'tf-text', lang: 'en' }, step.text), step.ask ? h('p', { class: 'tf-hint' }, step.ask) : null,
        ...transformLines(step, input));
    } else {
      const [a, b] = step.text.split('___');
      kids.push(h('p', { class: 'tf-text cloze-line', lang: 'en' }, a, input, b),
        step.hint ? h('p', { class: 'tf-hint' }, step.hint) : null,
        step.sentenceRu ? h('p', { class: 'tf-hint' }, step.sentenceRu) : null);
    }
    let locked = false;
    const next = (value) => { if (locked) return; locked = true; save(i, value); render(); };
    const form = h('form', { class: 'typeform typed-step', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      if (!input.value.trim()) { input.focus(); return; }
      next(input.value.trim());
    } }, ...kids, h('div', { class: 'typeactions' },
      h('button', { type: 'submit', class: 'btn primary', id: 'cp-next' }, 'Дальше'),
      h('button', { type: 'button', class: 'btn ghost', id: 'cp-skip', onclick: () => next('') }, 'Не знаю')));
    body.replaceChildren(form);
    input.focus({ preventScroll: true });
  }

  function reading() {
    const v = BANK[cur.variant].reading;
    const qs = items.map((it, i) => ({ it, i })).filter((x) => x.it.q);
    const finish = h('button', { type: 'button', class: 'btn primary', id: 'cp-finish', disabled: true, onclick: () => result(host, cur, C.readHistory(), items) }, 'Закончить');
    const update = () => { finish.disabled = C.readingLeft(cur, items) > 0; };
    const sec = h('section', { class: 'cp-read' }, h('p', { class: 'task' }, 'Прочитайте текст и ответьте на вопросы'),
      h('div', { class: 'cp-text' }, ...paragraphs(v.text)),
      ...qs.map(({ it, i }, k) => {
        const opts = h('div', { class: 'opts', role: 'radiogroup', 'aria-labelledby': `cp-q${k}` });
        const buttons = it.q.options.map((o, j) => h('button', { type: 'button', class: `opt${cur.a[i] === j ? ' sel' : ''}`, role: 'radio', 'aria-checked': String(cur.a[i] === j), 'data-q': k, 'data-i': j, lang: 'en', onclick: () => {
          save(i, j);
          buttons.forEach((b, m) => { b.classList.toggle('sel', m === j); b.setAttribute('aria-checked', String(m === j)); });
          update();
          track.set(C.answeredCount(cur), items.length);
        } }, o));
        opts.append(...buttons);
        return h('fieldset', { class: 'cp-q' }, h('legend', { id: `cp-q${k}`, lang: 'en' }, `${k + 1}. ${it.q.text}`), opts);
      }));
    body.replaceChildren(sec, h('div', { class: 'actions' }, finish));
    update();
  }

  render();
}

// ---------- итог и разбор ----------
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

function result(host, run, hist, itemsIn) {
  const items = itemsIn ?? C.itemsOf(BANK[run.variant]);
  const sc = C.score(items, run.a);
  let history = hist;
  if (!run.done) { // всё сохраняется один раз, до показа итога
    history = C.addRecord(hist, C.recordOf(run.day, run.variant, sc));
    C.writeHistory(history);
    C.writeRun({ ...run, done: true });
    C.readKept(); // сразу в сохранённые ответы
  }
  const entry = C.readKept().find((e) => C.sameCheckpoint(e, run));
  if (entry) markModel(entry); // настоящие ошибки — в модель ученика, один раз
  const d = C.deltas(history), goal = C.goalState(history);
  summary({
    host, sub: `Контрольная, вариант ${run.variant}`, total: items.length, right: sc.items.filter((x) => x.ok).length, ids: { title: 'cp-result' },
    extra: [
      h('ul', { class: 'cp-skills', id: 'cp-skills' }, ...C.SKILLS.map((s) => h('li', { 'data-skill': s.id },
        h('span', { class: 'cp-name' }, s.title),
        h('b', { class: sc[s.id] >= C.GOAL ? 'cp-ok' : '' }, `${sc[s.id]}%`),
        h('small', {}, `${sc.counts[s.id].right} из ${sc.counts[s.id].total}${d ? `, с прошлой ${signed(d[s.id])}` : ''}`)))),
      h('p', { class: 'pl-text', id: 'cp-goal' }, goalText(goal)),
      h('p', { class: 'sub' }, `Следующая контрольная ${formatDay(C.nextDay(history))}.`),
      h('h3', { class: 'cp-h' }, 'Разбор'),
      ...C.SKILLS.map((s) => review(s, items, run, sc)),
    ],
    next: { label: 'К прогрессу', href: '#/progress', id: 'cp-close' }, close: BACK,
    links: [{ label: 'Разобрать контрольную', href: '#/checkpoint/review', id: 'cp-open-review' }],
  });
  requestAnimationFrame(() => { for (const el of host.querySelectorAll('[data-pen]')) mark(el, el.dataset.pen, { animate: false }); });
}

export function goalText(g) {
  if (g.reached) return `Цель достигнута: ${C.GOAL}% и выше по всем навыкам в двух контрольных подряд.`;
  const weak = g.weak.map((id) => C.SKILLS.find((s) => s.id === id).title.toLowerCase());
  const left = g.left === 1 ? 'Нужна ещё одна контрольная' : `Нужно две контрольные подряд`;
  return `${left} с ${C.GOAL}% и выше по всем навыкам.${weak.length ? ` Сейчас ниже: ${weak.join(', ')}.` : ''}`;
}

function review(skill, items, run, sc) {
  const rows = items.map((it, i) => ({ it, i })).filter((x) => x.it.skill === skill.id);
  return h('section', { class: 'cp-review' }, h('h4', {}, `${skill.title}: ${sc[skill.id]}%`),
    h('ol', { class: 'cp-list' }, ...rows.map(({ it, i }, k) => reviewItem(it, run.a[i], W.statusOf(it, run.a[i], run.mine?.includes(i)), k + 1))));
}

/** Строка разбора. status: 'ok', 'bad' или 'unsure' (такого варианта нет в ответах, но ошибка не доказана). */
export function reviewItem(it, v, status, num) {
  const ok = status === 'ok';
  const head = h('p', { class: 'cp-ex', lang: 'en' }, it.step ? (it.step.goal === 'transform' ? `${it.step.text} (${it.step.key.toUpperCase()})` : it.step.goal === 'wordform' ? `${it.step.text} (${it.step.base})` : it.step.text) : it.q.text);
  const mine = it.step ? v || null : v === null ? null : it.q.options[v];
  const right = it.step ? correctText(it.step) : it.q.options[it.q.answer];
  const more = it.step && it.step.answers.length > 1 ? h('p', { class: 'sub small' }, 'Допустимо: ', h('span', { lang: 'en' }, it.step.answers.map((a) => opening(it.step, a)).join(' / '))) : null;
  // свой ответ зачёркнут, верный подчёркнут той же ручкой, что и в занятиях
  const pen = (kind, label, text) => h('p', { class: kind === 'under' ? 'cp-right' : 'cp-mine' }, h('span', { class: 'sr-only' }, label),
    h('span', { lang: 'en', ...(kind ? { 'data-pen': kind } : {}) }, text));
  const trap = status === 'bad' && it.step && mine ? checkAnswer(it.step, mine).trap?.say : null;
  return h('li', { class: `cp-item ${status}`, 'data-ok': ok ? '1' : '0' },
    h('p', { class: 'cp-num' }, `${num}.`, h('span', { class: 'sr-only' }, ok ? ' Верно' : status === 'bad' ? ' Неверно' : ' Не доказано')), head,
    ok || mine === null ? null : pen(status === 'bad' ? 'strike' : '', 'Ваш ответ: ', mine),
    mine === null ? h('p', { class: 'sub small' }, 'без ответа') : null,
    status === 'unsure' ? h('p', { class: 'sub small' }, 'Такого варианта нет в ответах, но ошибка не доказана.') : null,
    pen('under', 'Верно: ', right), more,
    trap ? h('p', { class: 'why' }, trap) : null,
    h('p', { class: 'note-text' }, it.step ? it.step.note : it.q.note));
}

/** Ошибки законченной контрольной — в модель ученика по видам, один раз (метка в сохранённой записи). */
export function markModel(entry) {
  if (entry.marked || entry.replay) return;
  const learner = ensureSeeded();
  if (!W.markModel(entry, learner, C.itemsOf(BANK[entry.variant]))) return;
  if (C.saveEntry(entry)) saveLearner(learner); // без метки не пишем: иначе запишется дважды
}
