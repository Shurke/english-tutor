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
import { recordAnswer, isUnsure } from './answer-log.js';
import { icon } from './icons.js';
import { sessionBar } from './session-bar.js';
import { summary, nextStep, turnedToday } from './summary-ui.js';
import { sessionMemory } from './session-memory.js';

const BACK_TO = { '#/': 'Сегодня', '#/course': 'Курс', '#/practice': 'Практика' };
/** Панель «назад» экранов со списками. */
export const bar = (exitHref, back = BACK_TO[exitHref]) => h('header', { class: 'bar' },
  h('a', { class: 'back', href: exitHref, 'aria-label': 'Назад' }, icon('back'), back));

export function runDeck(host, spec) {
  const state = getState(), t = today();
  const fresh = spec.ids.filter((id) => !state.cards[id]);
  if (fresh.length && S.newLeft(state, t) <= 0) {
    host.replaceChildren(bar(spec.backHref), h('div', { class: 'card result empty' },
      h('h2', {}, 'Лимит на сегодня'),
      h('p', {}, `За день можно начать не больше ${S.NEW_PER_DAY} новых карточек (слова, идиомы, фразы и глаголы вместе): так они лучше запоминаются. Повторите то, что подошло по сроку, а новую колоду откройте завтра.`),
      h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: spec.backHref }, 'К спискам'))));
    return;
  }
  const steps = spec.ids.map((id) => ({ t: 'intro', id }));
  for (const round of spec.rounds) steps.push(...round.map((r) => ({ t: 'ex', ...r })));
  const missed = new Set();
  let i = 0, mistakes = 0, slips = 0, doubt = 0; // mistakes — слов с ошибкой, slips — ответов с ошибкой, doubt — проверка не уверена
  const memory = sessionMemory();
  const total = spec.rounds.reduce((n, r) => n + r.length, 0);
  const body = h('div', { id: 'w-step' });

  const track = sessionBar(spec.backHref, 'w-count');
  const next = () => { i++; render(); };

  function render() {
    if (i >= steps.length) return finish();
    track.set(i, steps.length);
    window.scrollTo(0, 0);
    const s = steps[i];
    if (s.t === 'intro') {
      const last = steps[i + 1]?.t !== 'intro';
      body.classList.add('enter');
      body.replaceChildren(spec.intro(s.id),
        h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: next }, last ? 'К упражнениям' : 'Дальше')));
      if (i === 0) body.prepend(h('p', { class: 'phase' }, `${spec.title}. Знакомство: ${spec.unit(spec.ids.length)}, потом упражнения.`));
      return;
    }
    body.classList.remove('enter');
    const inner = h('div');
    body.replaceChildren(inner);
    if (s.retry) body.prepend(h('p', { class: 'phase' }, 'Ещё раз то, где были ошибки'));
    const ex = spec.make(s.id, s.kind);
    renderExercise(inner, ex, {
      onAnswer: (ok, info = {}) => {
        // в модель ученика и журнал; сроки карточки колода не трогает: она вводит их в конце
        if (!s.retry) recordAnswer({ id: s.id, ex, ok, info, source: 'deck' });
        track.mark(ok || !!info.synonym);
        memory.note(s.id, ok || !!info.synonym, info, { ex });
        if (!ok && !info.synonym && !s.retry) {
          if (isUnsure(ok, info)) doubt++; // повторить, но ошибкой не считать
          else {
            if (!missed.has(s.id)) mistakes++;
            slips++;
          }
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
    const back = memory.back(state, t);
    summary({
      host, since: memory.startedAt, own: memory.own(), sub: spec.title, total: total - doubt, right: total - doubt - slips, ids: { title: 'deck-done' },
      notes: [back.length ? null : added ? `${spec.unit(added)} добавлено в повторения. Первое повторение — завтра.` : 'Всё это уже было в повторениях.'],
      fixed: memory.fixed(), back, turned: turnedToday(memory.seen(), memory.fixedIds()),
      next: nextStep(), close: spec.backHref, links: [{ label: 'К спискам', href: spec.backHref }],
    });
  }

  host.replaceChildren(track.header, h('h2', { class: 'sr-only' }, spec.title), body);
  render();
}
