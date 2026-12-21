// Интерфейс входного теста словаря (#/placement) и строка «Словарь» для экрана «Прогресс». Логика — js/placement.js.
import { h, plural } from './dom.js';
import { getState, saveState, today } from './srs-store.js';
import * as PL from './placement.js';
import { bar } from './deck-ui.js';
import { sessionBar } from './session-bar.js';

const nWords = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
const BACK = '#/m/words';

function intro(host, hist) {
  const t = today(), wait = PL.daysUntilRepeat(hist, t), { last } = PL.summary(hist);
  const total = PL.LEVELS.length * 3 * PL.PER_CELL + PL.PSEUDO_COUNT;
  host.replaceChildren(bar(BACK, 'Слова'), h('h2', {}, 'Тест на знание слов'),
    h('p', { class: 'sub' }, `${total} слов, 5–7 минут. Среди них есть выдуманные: они только похожи на английские.`),
    h('p', { class: 'pl-text' }, 'Нажимайте «Знаю», если уверены в значении слова. Иногда я попрошу выбрать перевод. Слова, которые вы знаете, не попадут в новые колоды, а при повторении будут изредка проверяться.'));
  if (last) host.append(h('p', { class: 'pl-text', id: 'pl-last' }, `Прошлый замер, ${PL.formatDay(last.day)}: B2 ${last.b2} %, C1 ${last.c1} %${last.reliable ? '' : ' (ненадёжный)'}.`));
  if (wait > 0) {
    host.append(h('p', { class: 'pl-text', id: 'pl-wait' }, `Повторить тест можно через ${wait} ${plural(wait, 'день', 'дня', 'дней')}, ${PL.formatDay(t + wait)}.`),
      h('a', { class: 'btn', href: BACK }, 'К словам'));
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
    track.set(r.i, items.length); // оценка до конца теста не показывается: пройденные чёрточки одного цвета
    window.scrollTo(0, 0);
    const item = PL.current(r);
    if (r.check) return renderCheck(item);
    const answer = (know) => { PL.answerKnow(r, know); render(); };
    body.replaceChildren(
      h('div', { class: 'stem pl-stem' }, h('span', { class: 'stem-text', id: 'pl-word', lang: 'en' }, item.w)),
      h('p', { class: 'pl-ask' }, 'Вы знаете это слово?'),
      h('div', { class: 'dock two' },
        h('button', { type: 'button', class: 'btn', id: 'pl-no', onclick: () => answer(false) }, 'Не знаю'),
        h('button', { type: 'button', class: 'btn primary', id: 'pl-yes', onclick: () => answer(true) }, 'Знаю')));
  }

  function renderCheck(item) {
    const ch = PL.makeChoice(item);
    const opts = h('div', { class: 'opts', role: 'group', 'aria-label': 'Варианты перевода' },
      ...ch.options.map((o, i) => h('button', { type: 'button', class: 'opt', 'data-i': i, onclick: () => { PL.answerCheck(r, i === ch.answer); render(); } }, o)));
    body.replaceChildren(
      h('p', { class: 'pl-ask' }, 'Выберите перевод'),
      h('div', { class: 'stem pl-stem' }, h('span', { class: 'stem-text', id: 'pl-word', lang: 'en' }, item.w)),
      opts);
  }
  render();
}

/** Конец теста: оценка, пометка слов, запись замера. Всё сохраняется один раз, до показа итога. */
function finish(host, hist, items, r) {
  const t = today(), state = getState();
  const result = PL.score(items, r.answers);
  const marked = PL.markKnown(state, result.known, t);
  const offers = PL.transferPlan(state, result, items);
  PL.writeHistory(PL.addRecord(hist, PL.recordOf(t, result, items)));
  saveState();
  const fresh = PL.readHistory(), { d } = PL.summary(fresh);

  host.replaceChildren(bar('#/course'), h('h2', {}, 'Результат'));
  if (!result.reliable) {
    host.append(h('p', { class: 'pl-text', id: 'pl-unreliable' }, 'Результат ненадёжный: вы отметили много несуществующих слов. Знакомыми ничего не отмечено. Пройдите тест ещё раз, отмечая только слова, в значении которых уверены.'));
  } else {
    host.append(h('p', { class: 'pl-big', id: 'pl-result' }, `Знакомо примерно ${result.levels.B2.pct} % слов B2 и ${result.levels.C1.pct} % слов C1.`));
    if (d) host.append(h('p', { class: 'sub', id: 'pl-change' }, `С прошлого замера: B2 ${PL.signed(d.b2)}, C1 ${PL.signed(d.c1)}.`));
    host.append(h('p', { class: 'pl-text', id: 'pl-marked' }, marked
      ? `Знакомыми отмечено ${nWords(marked)}. В новые колоды они не попадут, а при повторении будут изредка проверяться.`
      : 'Новых знакомых слов не отмечено: подтверждённые уже есть в повторении.'));
  }
  const offerBox = h('div', { id: 'pl-offers' });
  for (const o of offers) offerBox.append(offer(o, state));
  host.append(offerBox, h('div', { class: 'actions' },
    h('a', { class: 'btn primary', href: BACK }, 'К словам')));
}

/** Перенос по оценке: кнопка, потом подтверждение с числом слов. Отмены после подтверждения нет. */
function offer(o, state) {
  const box = h('div', { class: 'pl-offer', 'data-level': o.lvl });
  const ask = () => box.replaceChildren(
    h('p', { class: 'pl-text' }, `Вы знаете около ${o.pct} % слов ${o.lvl}. Можно отметить знакомыми ещё ${nWords(o.ids.length)} этого уровня, которых не было в тесте: глаголы, существительные и прилагательные. Они не попадут в новые колоды.`),
    h('button', { type: 'button', class: 'btn', id: `pl-offer-${o.lvl}`, onclick: confirmIt }, `Отметить ${nWords(o.ids.length)} знакомыми`));
  const confirmIt = () => box.replaceChildren(
    h('p', { class: 'pl-text' }, `Отметить ${nWords(o.ids.length)} уровня ${o.lvl} знакомыми? Вернуть их в новые колоды нельзя.`),
    h('div', { class: 'dock two' },
      h('button', { type: 'button', class: 'btn', id: `pl-cancel-${o.lvl}`, onclick: ask }, 'Не отмечать'),
      h('button', { type: 'button', class: 'btn primary', id: `pl-confirm-${o.lvl}`, onclick: () => {
        const n = PL.markKnown(state, o.ids, today());
        saveState();
        box.replaceChildren(h('p', { class: 'pl-text', id: `pl-done-${o.lvl}` }, `Отмечено знакомыми: ${nWords(n)} уровня ${o.lvl}.`));
      } }, `Да, отметить ${nWords(o.ids.length)}`)));
  ask();
  return box;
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
  box.append(h('p', { class: 'pl-line', id: 'pg-vocab' }, h('b', {}, `Словарь: B2 ${last.b2} %, C1 ${last.c1} %`)),
    h('p', { class: 'sub small', id: 'pg-vocab-note' }, `${PL.formatDay(last.day)}${last.reliable ? '' : ', ненадёжный результат'}${d ? `; с прошлого замера: B2 ${PL.signed(d.b2)}, C1 ${PL.signed(d.c1)}` : ''}`));
  box.append(wait > 0
    ? h('p', { class: 'sub small', id: 'pg-placement-wait' }, `Повторить тест можно ${PL.formatDay(t + wait)}.`)
    : h('a', { class: 'btn', href: '#/placement', id: 'pg-placement-go' }, 'Повторить тест'));
  return box;
}
