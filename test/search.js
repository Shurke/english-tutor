// Поиск по всему: сопоставление и то, что в индексе есть всё обещанное.
import { Index, search, nearPrefix, recentEntries, RECENT_MAX } from '../js/search.js';

export default async function ({ check }) {
  console.log('поиск (test/search.js)');
  const i = new Index();
  i.add({ kind: 'word', title: 'compromise', sub: 'компромисс', href: 'a' });
  i.add({ kind: 'word', title: 'promise', sub: 'обещать', href: 'b' });
  i.add({ kind: 'idiom', title: 'follow-up', sub: 'ещё раз напомнить', href: 'c' });
  i.add({ kind: 'story', title: 'An Umbrella', sub: 'Серия 1', hidden: 'зонт ещё никто не потерял', href: 'd' });
  const hrefs = (q) => search([i], q).flatMap((g) => g.items.map((e) => e.href)).join('');
  check(hrefs('compro') === 'a' && hrefs('promis') === 'ba' && hrefs('компром') === 'a', 'по началу слова и внутри, по-английски и по-русски; начало выше середины');
  check(hrefs('еще напомн') === 'c' && hrefs('ЕЩЁ') === 'c' && hrefs('followup') === 'c' && hrefs('follow up') === 'c', 'ё=е, регистр и дефис не мешают; слова запроса — все вместе');
  check(hrefs('compromize') === 'a' && hrefs('comprmise') === 'a' && hrefs('compormise') === 'a' && hrefs('компромис') === 'a', 'одна опечатка в длинном слове прощается');
  check(hrefs('cmop') === '' && hrefs('obeshat') === '' && hrefs('comprozzz') === '', 'в коротком слове опечатка не прощается, две — тоже');
  check(nearPrefix('negotiate', 'negoita') && !nearPrefix('negotiate', 'nagoita'), 'опечатка — ровно одна');
  check(hrefs('зонт') === '' && hrefs('umbrella') === 'd', 'неоткрытая серия находится только по названию');
  i.entries[3].open = true;
  check(hrefs('зонт') === 'd', 'открытая — и по анонсу');
  const many = new Index();
  for (let n = 0; n < 40; n++) many.add({ kind: n % 2 ? 'word' : 'phrase', title: `test ${n}`, sub: '', href: String(n) });
  const g = search([many], 'test');
  check(g.length === 2 && g.every((x) => x.items.length === 6), 'в группе не больше шести строк');
  const map = new Map([['#/everyday/food', { n: 1 }], ...Array.from({ length: 12 }, (_, n) => [`#/l/${n}`, { n }])]);
  const rec = recentEntries(map, ['#/everyday/food/x/words', '#/no', ...Array.from({ length: 12 }, (_, n) => `#/l/${n}`)]);
  check(rec.length === RECENT_MAX && rec[0] === map.get('#/everyday/food'), 'недавние: без неизвестных адресов, внутренний экран — по разделу, не больше восьми');

  // всё, что обещано искать, есть в настоящем индексе
  const { builder } = await import('../js/search-data.js');
  const { index, steps } = builder();
  for (const step of steps) step();
  const found = (q) => search([index], q).flatMap((x) => x.items.map((e) => e.href));
  for (const [q, href] of [['amend', 'w%3Aamend'], ['went', 'g%3Ago'], ['heads-up', 'i%3Aheads-up'], ['порядок s-v-o', '#/l/basics'],
    ['переезд офиса', '#/r/office-move'], ['umbrella green', '#/s/1'], ['темная', '#/settings'], ['aisle', 'e%3Afood-grocery%3Aaisle']]) {
    check(found(q).some((x) => x.includes(href)), `«${q}» находит ${href}`);
  }
  // одно слово в двух списках — одна строка
  const { fresh } = await import('../js/search-data.js');
  const { getState } = await import('../js/srs-store.js');
  const rows = () => search([index], 'undergo').flatMap((x) => x.items).filter((e) => e.title === 'undergo').map((e) => e.id);
  fresh(index);
  check(rows().join() === 'g:undergo', `«undergo» один раз, без прогресса — неправильный глагол (${rows()})`);
  getState().cards['w:undergo'] = { box: 2, due: 1, seen: 1, lapses: 0, last: 1 };
  fresh(index);
  check(rows().join() === 'w:undergo', 'есть прогресс по слову — открывается его карточка');
  delete getState().cards['w:undergo'];
  check(!index.entries.some((e) => e.kind === 'story' && e.more?.includes(e.hidden)) && !found('зонт потерял').some((x) => x.startsWith('#/s/')), 'анонсы серий не находятся, пока серия не открыта');
}
