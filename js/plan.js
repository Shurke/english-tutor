// «План на сегодня» для главного экрана: собирает данные из повторений, уроков и колод (грузится лениво вместе с данными слов).
import { MODULES } from './lessons.js';
import * as P from './progress.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as W from './words.js';
import * as I from './idioms.js';
import { planToday } from './activity.js';
import { quickSize } from './quick-settings.js';
import './lesson-cards.js'; // источник карточек «x:» — ошибки уроков

export function homePlan(progress) {
  const state = getState(), t = today();
  let lesson = null;
  for (const m of MODULES) {
    if (m.soon) continue;
    const l = m.lessons.find((x) => !P.isDone(progress, x.id));
    if (l) { lesson = { href: `#/l/${l.id}`, title: `${m.title}: ${l.title}` }; break; }
  }
  let deck = null;
  const wd = W.allDecks().find((d) => { const p = W.deckProgress(state, d); return p.introduced < p.total; }); // часть слов могла уже попасть из быстрого занятия
  if (wd) deck = { href: `#/w/${wd.id}`, label: `Слова, колода ${wd.n}` };
  else {
    const idk = I.decks().find((d) => { const p = I.deckProgress(state, d); return p.introduced < p.total; });
    if (idk) deck = { href: `#/i/${idk.id}`, label: `Идиомы: ${idk.title}` };
  }
  const quick = { id: 'quick', href: '#/quick', count: quickSize() };
  return [quick, ...planToday({ due: S.dueCount(state, t), lesson, deck, newLeft: S.newLeft(state, t) })];
}
