// Блок «Сегодня» на главном экране: какой шаг следующий, как он называется и куда ведёт — всё из одного места.
// Грузится лениво вместе с данными слов и идиом.
import { MODULES, lessonById } from './lessons.js';
import * as P from './progress.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as W from './words.js';
import * as I from './idioms.js';
import './irregular.js'; // источник карточек «g:»
import { plural } from './dom.js';
import { quickSize } from './quick-settings.js';
import { isBlank } from './quick.js'; // здесь же подключаются «x:» — ошибки уроков
import * as R from './lesson-resume.js';

const words = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
const phrases = (n) => `${n} ${plural(n, 'выражение', 'выражения', 'выражений')}`;
const POS = { verbs: 'глаголы', nouns: 'существительные', adjectives: 'прилагательные' };

/** Подписи действия: button — главная кнопка, title и sub — строка в списке быстрых действий. */
export function actionText(a) {
  if (a.id === 'review') {
    const t = `Повторить ${a.count} ${plural(a.count, 'карточку', 'карточки', 'карточек')}`;
    return { button: t, title: t, sub: '' };
  }
  if (a.id === 'quick') return { button: 'Быстрое занятие', title: 'Быстрое занятие', sub: `До ${a.count} заданий вперемешку` };
  if (a.id === 'lesson') {
    const verb = a.started ? 'Продолжить урок' : 'Начать урок';
    return { button: `${verb} «${a.name}»`, title: verb, sub: `Урок ${a.n} из ${a.total}: ${a.name}` };
  }
  if (a.kind === 'idioms') {
    const t = `Новые выражения: ${a.name} (${a.size})`;
    return { button: t, title: t, sub: '' };
  }
  const t = `Новые слова: ${POS[a.list]}, колода ${a.n} (${words(a.size)})`;
  return a.first ? { button: `Изучить первые ${words(a.size)}`, title: `Изучить первые ${words(a.size)}`, sub: '' } : { button: t, title: t, sub: '' };
}

/**
 * Главное действие и быстрые действия под ним.
 * Порядок важности: повторить → продолжить начатый урок → новая колода → начать урок → быстрое занятие.
 * ctx: { due, lesson | null, deck | null, newLeft, quick (сколько заданий) | 0 }
 */
export function buildPlan({ due = 0, lesson = null, deck = null, newLeft = 0, quick = 0 }) {
  const list = [];
  if (due > 0) list.push({ id: 'review', href: '#/review', count: Math.min(due, S.SESSION_MAX) });
  if (lesson?.started) list.push({ id: 'lesson', ...lesson });
  if (deck && newLeft > 0) list.push({ id: 'deck', ...deck });
  if (lesson && !lesson.started) list.push({ id: 'lesson', ...lesson });
  const q = quick ? { id: 'quick', href: '#/quick', count: quick } : null;
  const [main = q, ...rest] = list;
  const items = (q && main !== q ? [q, ...rest] : rest).slice(0, 3);
  return { main: main && { ...main, ...actionText(main) }, items: items.map((a) => ({ ...a, ...actionText(a) })) };
}

/** Начатый урок, а если такого нет — первый непройденный по порядку программы. */
function nextLesson(progress) {
  const saved = R.read();
  let l = saved && lessonById(saved.id);
  const started = !!l && !P.isDone(progress, l.id) && !!R.restore(l, saved);
  if (!started) l = MODULES.flatMap((m) => m.lessons.map((x) => ({ ...x, module: m.id }))).find((x) => !P.isDone(progress, x.id));
  if (!l) return null;
  const m = MODULES.find((x) => x.id === l.module);
  return { href: `#/l/${l.id}`, module: m.id, name: l.title, n: m.lessons.findIndex((x) => x.id === l.id) + 1, total: m.lessons.length, started };
}

function nextDeck(state) {
  const open = (p) => p.introduced < p.total; // часть слов могла уже попасть из быстрого занятия
  const w = W.allDecks().find((d) => open(W.deckProgress(state, d)));
  if (w) {
    const first = w.id === 'verbs-1' && !Object.keys(state.cards).some((id) => id.startsWith('w:'));
    return { href: `#/w/${w.id}`, module: 'words', kind: 'words', list: w.listId, n: w.n, size: w.ids.length, first };
  }
  const i = I.decks().find((d) => open(I.deckProgress(state, d)));
  return i ? { href: `#/i/${i.id}`, module: 'idioms', kind: 'idioms', name: i.title, size: i.ids.length } : null;
}

function note(state, t, main) {
  const st = S.stats(state, t);
  if (main?.id === 'review') {
    const time = `Около ${Math.max(1, Math.round(main.count / 4))} мин.`;
    return st.dueToday > main.count ? `${time} Всего к повторению: ${st.dueToday}.` : time;
  }
  if (!st.total) return main?.first ? 'Завтра эти слова вернутся на повторение.' : '';
  const day = S.nextDueDay(state, t);
  if (day === null) return 'Всё повторено.';
  const k = day - t, n = S.forecast(state, t, k + 1)[k];
  return `Всё повторено. Следующие повторения — ${k === 1 ? 'завтра' : `через ${k} ${plural(k, 'день', 'дня', 'дней')}`}: ${n}.`;
}

const cardSection = (state, t, prefix, total, unit) => {
  const { total: seen, learned } = S.stats(state, t, prefix);
  const status = !seen ? 'Не начато' : learned >= total ? 'Завершено' : `Выучено ${learned} из ${unit(total)}`;
  return { status, learned: learned / total, seen: seen / total };
};

export function homePlan(progress) {
  const state = getState(), t = today();
  const lesson = nextLesson(progress), deck = nextDeck(state);
  const done = new Set(Object.keys(progress.lessons).filter(lessonById));
  const plan = buildPlan({
    due: S.dueCount(state, t), lesson, deck, newLeft: S.newLeft(state, t),
    quick: isBlank(state, done) ? 0 : quickSize(),
  });
  const { main } = plan;
  return {
    ...plan,
    note: note(state, t, main),
    // «Дальше» в программе: раздел главного действия, а при повторении — раздел следующего урока или колоды
    next: main?.module ?? lesson?.module ?? deck?.module ?? null,
    sections: {
      words: cardSection(state, t, 'w:', W.totalWords(), (n) => `${n} ${plural(n, 'слова', 'слов', 'слов')}`),
      idioms: cardSection(state, t, 'i:', I.totalIdioms(), (n) => `${n} ${plural(n, 'выражения', 'выражений', 'выражений')}`),
    },
  };
}
