// Вход в сериал из «Курса» (и из других экранов, если понадобится): подпись по прогрессу.
import * as S from './story.js';
import EPISODES from './data/story/index.js';

export function storyStatus() {
  let store = S.fresh();
  try { store = S.load(localStorage.getItem(S.KEY)); } catch { /* localStorage недоступен */ }
  let text = `Сериал на английском, ${S.TOTAL} серий`;
  if (S.started(store)) {
    const n = S.nextEpisode(store), ep = EPISODES.find((e) => e.n === n);
    text = n === null ? 'Прочитано' : `Серия ${n}: ${ep ? ep.title : 'продолжение пишется'}`;
  }
  return { title: 'История', text, href: '#/story' };
}

/** Следующая непрочитанная серия для плана занятий: { href, title, sub } или null. Тексты серий не грузит. */
export function nextEpisode() {
  let store = S.fresh();
  try { store = S.load(localStorage.getItem(S.KEY)); } catch { /* localStorage недоступен */ }
  const n = S.nextEpisode(store), ep = EPISODES.find((e) => e.n === n);
  return ep ? { href: `#/s/${n}`, title: 'История', sub: `Серия ${n}: ${ep.title}` } : null;
}
