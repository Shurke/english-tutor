// Общий ход «новой колоды»: знакомство с карточками по одной, затем круги упражнений с повтором ошибок,
// в конце карточки попадают в повторения. Используется модулями «Слова» и «Идиомы» (они дают spec).
//
// spec: { title, backHref, ids, intro(id) → элемент, rounds: [[{ id, kind }, …], …], make(id, kind) → упражнение,
//         next: { href, label } | null, noun: 'слов'|'идиом' (для текстов), unit(n) → «20 слов» }
import { h, plural } from './dom.js';
import * as S from './srs.js';
import { getState, saveState, today } from './srs-store.js';
import { renderExercise } from './exercise-ui.js';
import { logActivity } from './activity-store.js';
import { recordAnswer } from './answer-log.js';
import { icon } from './icons.js';

const BACK_TO = { '#/': 'Сегодня', '#/course': 'Курс', '#/practice': 'Практика' };
export const bar = (exitHref, withMeter = false, back = BACK_TO[exitHref]) => h('header', { class: 'bar' },
  h('a', { class: 'back', href: exitHref, 'aria-label': withMeter ? 'Закрыть' : 'Назад' }, ...(withMeter ? [icon('close')] : [icon('back'), back])),
  withMeter ? h('div', { class: 'meter grow', 'aria-hidden': 'true' }, h('i', { id: 'w-meter' })) : null,
  withMeter ? h('span', { id: 'w-count', class: 'count' }) : null);

export function runDeck(host, spec) {
  const state = getState(), t = today();
  const fresh = spec.ids.filter((id) => !state.cards[id]);
  if (fresh.length && S.newLeft(state, t) <= 0) {
    host.replaceChildren(bar(spec.backHref), h('div', { class: 'card result' },
      h('h2', {}, 'Лимит на сегодня'),
      h('p', {}, `За день можно начать не больше ${S.NEW_PER_DAY} новых карточек (слова, идиомы, фразы и глаголы вместе): так они лучше запоминаются. Повторите то, что подошло по сроку, а новую колоду откройте завтра.`),
      h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: spec.backHref }, 'К спискам'))));
    return;
  }
  const steps = spec.ids.map((id) => ({ t: 'intro', id }));
  for (const round of spec.rounds) steps.push(...round.map((r) => ({ t: 'ex', ...r })));
  const missed = new Set();
  let i = 0, mistakes = 0;
  const body = h('div', { id: 'w-step' });

  function progress() {
    document.getElementById('w-meter').style.width = `${(i / steps.length) * 100}%`;
    document.getElementById('w-count').textContent = `${Math.min(i + 1, steps.length)} / ${steps.length}`;
  }
  const next = () => { i++; render(); };

  function render() {
    if (i >= steps.length) return finish();
    progress();
    window.scrollTo(0, 0);
    const s = steps[i];
    if (s.t === 'intro') {
      const last = steps[i + 1]?.t !== 'intro';
      body.replaceChildren(spec.intro(s.id),
        h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: next }, last ? 'К упражнениям' : 'Дальше')));
      if (i === 0) body.prepend(h('p', { class: 'phase' }, `Знакомство: ${spec.unit(spec.ids.length)}. Потом — упражнения.`));
      return;
    }
    const inner = h('div');
    body.replaceChildren(inner);
    if (s.retry) body.prepend(h('p', { class: 'phase' }, 'Повторяем то, где были ошибки'));
    const ex = spec.make(s.id, s.kind);
    renderExercise(inner, ex, {
      onAnswer: (ok, info = {}) => {
        // в модель ученика и журнал; сроки карточки колода не трогает: она вводит их в конце
        if (!s.retry) recordAnswer({ id: s.id, ex, ok, info, source: 'deck' });
        if (!ok && !info.synonym && !s.retry) {
          if (!missed.has(s.id)) mistakes++;
          missed.add(s.id);
          steps.push({ t: 'ex', id: s.id, kind: s.kind, retry: true });
        }
      },
      onNext: next,
    });
  }

  function finish() {
    let added = 0;
    for (const id of spec.ids) if (S.introduce(state, id, t)) added++;
    saveState();
    logActivity({ cards: spec.ids.length });
    document.getElementById('w-meter').style.width = '100%';
    host.replaceChildren(bar(spec.backHref), h('div', { class: 'card result' },
      h('h2', { id: 'deck-done' }, mistakes === 0 ? 'Без ошибок' : 'Колода пройдена'),
      h('p', {}, mistakes === 0 ? `Всё с первого раза (${spec.ids.length}).` : `Ошибки с первого раза: ${mistakes}. Эти карточки вернутся в повторении.`),
      h('p', {}, added ? `${spec.unit(added)} добавлено в повторения. Первое повторение — завтра.` : 'Эти карточки уже были в повторениях.'),
      h('div', { class: 'actions' },
        spec.next ? h('a', { class: 'btn primary', href: spec.next.href }, spec.next.label) : null,
        h('a', { class: spec.next ? 'btn' : 'btn primary', href: spec.backHref }, 'К спискам'),
        h('a', { class: 'btn ghost', href: '#/' }, 'На «Сегодня»'))));
    window.scrollTo(0, 0);
  }

  host.replaceChildren(bar(spec.backHref, true), h('h2', { class: 'lesson-title' }, spec.title), body);
  render();
}
