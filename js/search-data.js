// Что ищет поиск: слова, идиомы, фразы, уроки и разделы, тексты, серии и настройки. Грузится только поиском.
// Набирается порциями: builder() — список маленьких шагов, каждый добавляет свою часть в индекс.
import { MODULES } from './lessons.js';
import { LISTS, decks as wordDecks, wid } from './words.js';
import * as I from './idioms.js';
import IDIOMS from './data/idioms.js';
import * as G from './phrases.js';
import PHRASES from './data/phrases.js';
import * as V from './irregular.js';
import { BLOCKS } from './everyday.js';
import TEXTS from './data/reading.js';
import EPISODES from './data/story/index.js';
import * as S from './story.js';
import { getCards } from './myphrases.js';
import { Index } from './search.js';
import { getState } from './srs-store.js';

const card = (id) => `#/progress/${encodeURIComponent(id)}`;

/** Страницы и разделы: [адрес, название, пояснение, ещё слова для поиска]. */
const PAGES = [
  ['#/quick', 'Быстрое занятие', 'Задания из всех разделов вперемешку', 'quick practice'],
  ['#/review', 'Повторение', 'Карточки, которые пора повторить', 'review'],
  ['#/dictation', 'Диктант', 'Слушаете предложение и записываете его', 'dictation listening аудирование'],
  ['#/my', 'Мои фразы', 'Свои карточки', 'my phrases словарь'],
  ['#/check', 'Проверить мой текст', 'Ошибки и стиль в вашем письме', 'check writing письмо'],
  ['#/progress', 'Прогресс', 'Что вы уже умеете', 'progress статистика'],
  ['#/progress/sections', 'По разделам', 'Прогресс по каждому разделу', 'progress статистика'],
  ['#/checkpoint', 'Контрольная и путь к C1', 'Раз в 28 дней: 15–20 минут', 'test checkpoint тест'],
  ['#/placement', 'Тест слов', 'Убрать знакомые слова из новых колод', 'placement test vocabulary'],
  ['#/irregular', 'Неправильные глаголы', 'Три формы, карточки с повторением', 'irregular verbs'],
  ['#/phrases', 'Разговорные фразы', 'Карточки по ситуациям', 'phrases small talk'],
  ['#/everyday', 'Сценарии с диалогами', 'Быт, еда, поездки, здоровье, общение', 'dialogs scenarios'],
  ['#/reading', 'Чтение', 'Деловые тексты B2+ и C1', 'reading texts'],
  ['#/story', 'Not Lost Yet', 'Сериал на английском', 'story серии история'],
  ['#/spheres', 'Мои сферы', 'Из каких сфер примеры к словам', 'spheres профессия'],
  ['#/depth', 'Сочетания и формы слов', 'Карточки с повторением', 'collocations word forms'],
];
/** Настройки: [заголовок группы на экране «Настройки», пояснение, ещё слова]. */
export const SETTINGS = [
  ['Тема', 'Светлая, тёмная или как в системе', 'theme dark light оформление темная'],
  ['Сколько заданий в день', 'Дневная цель', 'daily goal цель норма'],
  ['Быстрое занятие', 'Число заданий и режим «На время»', 'quick timed таймер на время'],
  ['Примеры к словам', 'Мои сферы', 'spheres examples профессия'],
  ['Звук', 'Звуки ответов', 'sound audio звуки'],
  ['Ваши данные', 'Сохранить копию и восстановить', 'backup restore export резервная копия сброс'],
];

export function builder() {
  const index = new Index(), steps = [];
  const same = (index.same = new Map()); // слово → все его записи
  const add = (e) => {
    if (e.kind === 'word') { const k = e.title.toLowerCase(); same.set(k, [...(same.get(k) ?? []), e]); }
    return index.add(e);
  };
  /** Список по частям: ни один шаг не должен занимать поток надолго. */
  const chunk = (list, fn, size = 150) => { for (let i = 0; i < list.length; i += size) steps.push(() => list.slice(i, i + size).forEach(fn)); };

  steps.push(() => {
    for (const [href, title, sub, more] of PAGES) add({ kind: 'lesson', title, sub, more, href });
    for (const [title, sub, more] of SETTINGS) add({ kind: 'setting', title, sub, more: `${more} настройки settings`, href: '#/settings', sec: title });
  });
  for (const m of MODULES) {
    steps.push(() => {
      add({ kind: 'lesson', title: m.title, sub: m.summary, href: `#/m/${m.id}` });
      for (const l of m.lessons) add({ kind: 'lesson', title: l.title, sub: l.summary, more: m.title, href: `#/l/${l.id}` });
    });
  }
  for (const list of LISTS) {
    steps.push(() => { for (const d of wordDecks(list.id)) add({ kind: 'lesson', title: `${list.title}, колода ${d.n}`, sub: '', href: `#/w/${d.id}`, deck: true }); });
    // перевод берём общий (пример из сферы для поиска не нужен)
    chunk(list.items, (it) => add({ kind: 'word', title: it.w, sub: it.ru, en: true, href: card(wid(it.w)), id: wid(it.w) }));
  }
  steps.push(() => {
    for (const d of V.decks()) add({ kind: 'lesson', title: `Неправильные глаголы ${d.group.title.split(':')[0]}, колода ${d.n}`, sub: '', href: `#/g/${d.id}`, deck: true });
  });
  chunk(V.decks().flatMap((d) => d.ids), (id) => {
    const v = V.getVerb(id);
    add({ kind: 'word', title: v.base, sub: v.ru, more: V.formsLine(v).replace(/\//g, ' '), note: V.formsLine(v), en: true, href: card(id), id, verb: true });
  });
  steps.push(() => { for (const d of I.decks()) add({ kind: 'lesson', title: d.title, sub: 'Идиомы', href: `#/i/${d.id}` }); });
  chunk(IDIOMS, (x) => add({ kind: 'idiom', title: x.en, sub: x.ru, en: true, href: card(I.iid(x.id)) }));
  steps.push(() => { for (const d of G.decks()) add({ kind: 'lesson', title: d.title, sub: 'Разговорные фразы', href: `#/p/${d.id}` }); });
  chunk(PHRASES, (x) => add({ kind: 'phrase', title: x.en, sub: x.ru, en: true, href: card(G.phid(x.id)) }));
  for (const b of BLOCKS) {
    steps.push(() => {
      add({ kind: 'lesson', title: b.title, sub: b.summary, href: `#/everyday/${b.id}` });
      for (const s of b.scenarios) add({ kind: 'lesson', title: s.title, sub: s.summary, more: b.title, href: `#/everyday/${b.id}/${s.id}` });
    });
    chunk(b.scenarios.flatMap((s) => s.vocab.map((v) => [s, v])), ([s, v]) =>
      add({ kind: /\s/.test(v.en) ? 'phrase' : 'word', title: v.en, sub: v.ru, en: true, href: card(v.key), id: v.key }));
  }
  chunk(TEXTS, (t) => add({
    kind: 'text', title: t.title, sub: `${t.genre}, ${t.level === 'c1' ? 'C1' : 'B2+'}`,
    more: t.gloss.map((g) => `${g.en} ${g.ru}`).join(' '), href: `#/r/${t.id}`,
  }), 8);
  steps.push(() => {
    for (const e of EPISODES) add({ kind: 'story', title: e.title, sub: `Серия ${e.n}`, more: 'Not Lost Yet', hidden: e.teaser, n: e.n, en: true, href: `#/s/${e.n}` });
  });
  return { index, steps };
}

/** То, что меняется между открытиями: открытые серии и свои фразы. */
export function fresh(index) {
  let store = S.fresh();
  try { store = S.load(localStorage.getItem(S.KEY)); } catch { /* localStorage недоступен */ }
  for (const e of index.entries) if (e.kind === 'story') e.open = !!store.eps[e.n];
  // из одинаковых слов показываем то, что ученик уже учит (самое свежее), иначе неправильный глагол
  const { cards } = getState();
  for (const list of index.same.values()) {
    if (list.length < 2) continue;
    const learnt = list.filter((e) => cards[e.id]).sort((a, b) => cards[b.id].last - cards[a.id].last);
    const show = learnt[0] ?? list.find((e) => e.verb) ?? list[0];
    for (const e of list) e.show = show;
  }
  const mine = new Index();
  for (const c of getCards()) mine.add({ kind: 'phrase', title: c.en, sub: c.ru, en: true, href: card(c.id) });
  return mine;
}

