// Интерфейс входного теста словаря (#/placement) и строка «Словарь» для экрана «Прогресс». Логика — js/placement.js.
import { h, plural } from './dom.js';
import { getState, saveState, today } from './srs-store.js';
import * as PL from './placement.js';
import { getWord } from './words.js';
import { bar } from './deck-ui.js';
import { sessionBar } from './session-bar.js';

const nWords = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
const BACK = '#/m/words';

function intro(host, hist) {
  const t = today(), wait = PL.daysUntilRepeat(hist, t), { last } = PL.summary(hist);
  host.replaceChildren(bar(BACK, 'Слова'), h('h2', {}, 'Тест на знание слов'),
    h('p', { class: 'sub' }, `${PL.LEVELS.length * 3 * PL.PER_CELL} слов, 5–10 минут.`),
    h('p', { class: 'pl-text' }, 'Выберите перевод каждого слова. Слово засчитывается, если вы верно перевели его в обе стороны: сначала на русский, потом на английский.'),
    h('p', { class: 'pl-text' }, 'Такие слова не попадут в новые колоды, но изредка будут проверяться.'));
  if (last) host.append(h('p', { class: 'pl-text', id: 'pl-last' }, last.v === 2
    ? `Прошлый замер, ${PL.formatDay(last.day)}: B2 ${last.b2}%, C1 ${last.c1}%.`
    : `Прошлый замер, ${PL.formatDay(last.day)}, был по старым правилам. Пройдите тест заново.`));
  if (wait > 0) {
    host.append(h('p', { class: 'pl-text', id: 'pl-wait' }, `Повторить тест можно через ${wait} ${plural(wait, 'день', 'дня', 'дней')}, ${PL.formatDay(t + wait)}.`),
      h('div', { class: 'actions' }, h('a', { class: 'btn', href: BACK }, 'К словам')));
    return;
  }
  host.append(h('div', { class: 'actions' },
    h('button', { type: 'button', class: 'btn primary', id: 'pl-start', onclick: () => run(host, hist) }, 'Начать тест')));
}

function run(host, hist) {
  const t = today();
  const items = PL.buildTest({ seed: t, exclude: PL.usedIds(hist) });
  const r = PL.newRun(items);
  const body = h('div', { id: 'pl-body' });
  const track = sessionBar(BACK, 'w-count');
  host.replaceChildren(track.header, body);

  function render() {
    if (PL.isDone(r)) return finish(host, hist, items, r);
    track.set(r.i, r.queue.length); // счёт по кругам: сколько слов будет во втором, заранее неизвестно
    window.scrollTo(0, 0);
    const item = PL.current(r), back = r.round === 2, ch = PL.choiceOf(r);
    const reply = (ok) => { PL.answer(r, ok, ch.words); render(); };
    const opts = h('div', { class: 'opts', role: 'group', 'aria-label': back ? 'Английские слова' : 'Варианты перевода' },
      ...ch.options.map((o, i) => h('button', { type: 'button', class: 'opt', 'data-i': i, lang: back ? 'en' : 'ru', onclick: () => reply(i === ch.answer) }, o)));
    body.replaceChildren(
      h('p', { class: 'pl-ask', id: 'pl-round' }, back ? 'Часть 2 из 2. Выберите английское слово' : 'Часть 1 из 2. Выберите перевод'),
      h('div', { class: 'stem pl-stem' }, h('span', { class: 'stem-text', id: 'pl-word', lang: back ? 'ru' : 'en' }, back ? getWord(item.id).ru : item.w)),
      opts,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn ghost', id: 'pl-no', onclick: () => reply(false) }, 'Не знаю')));
  }
  render();
}

/** Конец теста: оценка, пометка слов, запись замера. Всё сохраняется один раз, до показа итога. */
function finish(host, hist, items, r) {
  const t = today(), state = getState();
  const result = PL.score(items, r.answers);
  const marked = PL.markKnown(state, result.known, t);
  PL.writeHistory(PL.addRecord(hist, PL.recordOf(t, result, items)));
  saveState();
  const fresh = PL.readHistory(), { d } = PL.summary(fresh);

  host.replaceChildren(bar(BACK, 'Слова'), h('h2', {}, 'Результат'),
    h('p', { class: 'pl-big', id: 'pl-result' }, `Знакомо примерно ${result.levels.B2.pct}% слов B2 и ${result.levels.C1.pct}% слов C1.`));
  if (d) host.append(h('p', { class: 'sub', id: 'pl-change' }, `С прошлого замера: B2 ${PL.signed(d.b2)}, C1 ${PL.signed(d.c1)}.`));
  host.append(h('p', { class: 'pl-text', id: 'pl-marked' }, marked
    ? `Знакомыми отмечено ${nWords(marked)}. В новые колоды они не попадут, а при повторении будут изредка проверяться.`
    : 'Новых знакомых слов нет.'),
    h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: BACK }, 'К словам')));
}

export function renderPlacement(host) { intro(host, PL.readHistory()); }

/** Блок «Словарь» для экрана «Прогресс»: последний замер, изменение и кнопка повтора (или дата, когда можно). */
export function placementEl() {
  const hist = PL.readHistory(), { last, d } = PL.summary(hist), t = today(), wait = PL.daysUntilRepeat(hist, t);
  const box = h('div', { class: 'pl-sum', id: 'pg-placement' });
  if (!last) {
    box.append(h('p', { class: 'pl-line' }, 'Словарь: тест ещё не проходили.'),
      h('a', { class: 'btn', href: '#/placement', id: 'pg-placement-go' }, 'Пройти тест на знание слов'));
    return box;
  }
  box.append(h('p', { class: 'pl-line', id: 'pg-vocab' }, h('b', {}, `Словарь: B2 ${last.b2}%, C1 ${last.c1}%`)),
    h('p', { class: 'sub small', id: 'pg-vocab-note' }, `${PL.formatDay(last.day)}${last.v === 2 ? '' : ', по старым правилам'}${d ? `; с прошлого замера: B2 ${PL.signed(d.b2)}, C1 ${PL.signed(d.c1)}` : ''}`));
  box.append(wait > 0
    ? h('p', { class: 'sub small', id: 'pg-placement-wait' }, `Повторить тест можно ${PL.formatDay(t + wait)}.`)
    : h('a', { class: 'btn', href: '#/placement', id: 'pg-placement-go' }, 'Повторить тест'));
  return box;
}
