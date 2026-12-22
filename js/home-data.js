// Всё, что стоит на корневых экранах и требует данных слов, идиом и тренера. Грузится после первой отрисовки.
import { load } from './reload.js';
import { homePlan, allDone } from './plan.js';
import * as My from './myphrases.js';
import * as V from './irregular.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import { cardSection } from './section-status.js';

const NO_CARDS = 'Появится, когда вы выучите первые слова';

/** { plan, preview, offer, review, my, sections } — только строки и числа: годится и для отрисовки, и для запоминания. */
export async function homeData(progress) {
  My.syncNow();
  const { main, items, back = null, note = '', coachDone = false, offer = null, sections } = homePlan(progress);
  const preview = (main && (main.preview ?? (await load(() => import('./home-preview.js'))).previewFor(main))) || null;
  const due = S.dueCount(getState(), today());
  const verbs = V.totalVerbs(), forms = ['глагол', 'глагола', 'глаголов'];
  return {
    plan: { main: main ?? null, items, back, note, ...(coachDone ? { coachDone } : {}) },
    preview,
    offer,
    review: {
      text: due ? 'Слова и фразы, которые пора вспомнить' : Object.keys(getState().cards).length ? allDone(getState(), today()) : NO_CARDS,
      count: due || '',
    },
    my: My.getCards().length ? My.countText(My.counts(My.getCards(), getState(), today())) : 'Фразы из ваших писем',
    sections: { ...sections, verbs: cardSection(S.stats(getState(), today(), 'g:'), verbs, forms) },
  };
}
