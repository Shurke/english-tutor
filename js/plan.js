// «План на сегодня» для главного экрана: собирает данные из повторений, уроков и колод (грузится лениво вместе с данными слов).
import { MODULES } from './lessons.js';
import * as P from './progress.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as W from './words.js';
import * as I from './idioms.js';
import { planToday } from './activity.js';

export function homePlan(progress) {
  const state = getState(), t = today();
  let lesson = null;
  for (const m of MODULES) {
    if (m.soon) continue;
    const l = m.lessons.find((x) => !P.isDone(progress, x.id));
    if (l) { lesson = { href: `#/l/${l.id}`, title: `${m.title}: ${l.title}` }; break; }
  }
  let deck = null;
  const wd = W.allDecks().find((d) => W.deckProgress(state, d).introduced === 0);
  if (wd) deck = { href: `#/w/${wd.id}`, label: `Слова, колода ${wd.n}` };
  else {
    const idk = I.decks().find((d) => I.deckProgress(state, d).introduced === 0);
    if (idk) deck = { href: `#/i/${idk.id}`, label: `Идиомы: ${idk.title}` };
  }
  return planToday({ due: S.dueCount(state, t), lesson, deck, newLeft: S.newLeft(state, t) });
}
