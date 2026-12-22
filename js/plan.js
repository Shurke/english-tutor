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
import { orderForSpheres } from './topics.js';
import { quickSize } from './quick-settings.js';
import { isBlank } from './quick.js'; // здесь же подключаются «x:» — ошибки уроков
import * as R from './lesson-resume.js';
import * as G from './phrases.js';
import './everyday.js'; // источник карточек «e:» входит в счёт «к повторению»
import * as RD from './reading.js'; // источник «r:» (вопросы по текстам) и статус раздела «Чтение»
import './depth.js'; // источник «d:»: глубина слов входит в счёт «к повторению»
import './myphrases.js'; // источник карточек «u:»: свои фразы входят в счёт «к повторению»
import { cardSection, lessonSection } from './section-status.js';
import { readHistory } from './placement.js';
import * as CP from './checkpoint.js';
import * as CS from './coach-session.js';
import { nextEpisode, storyStatus } from './story-entry.js';
import * as ST from './story.js';
import { getActivity } from './activity-store.js';

const words = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
const phrases = (n) => `${n} ${plural(n, 'выражение', 'выражения', 'выражений')}`;
const POS = { verbs: 'глаголы', nouns: 'существительные', adjectives: 'прилагательные' };

/** Подписи действия: button — главная кнопка, title и sub — второстепенная строка (у урока sub есть и на кнопке). */
export function actionText(a) {
  if (a.id === 'coach') return { button: a.started ? 'Продолжить занятие' : 'Начать занятие', title: 'Занятие на сегодня', sub: '' };
  if (a.id === 'coach-more') {
    const t = a.started ? 'Продолжить занятие' : CS.moreLabel(a.count);
    return { button: t, title: t, sub: '' };
  }
  if (a.id === 'story') return { button: a.title, title: a.title, sub: a.sub };
  if (a.id === 'review') {
    const t = `Повторить ${a.count} ${plural(a.count, 'карточку', 'карточки', 'карточек')}`;
    return { button: t, title: t, sub: '' };
  }
  if (a.id === 'quick') return { button: 'Быстрое занятие', title: 'Быстрое занятие', sub: `До ${a.count} ${plural(a.count, 'карточки', 'карточек', 'карточек')} вперемешку` };
  if (a.id === 'reading') {
    const t = `${a.started ? 'Продолжить чтение' : 'Читать'}: ${a.name}`;
    return { button: t, title: t, sub: `Текст ${a.n} из ${a.total} · ${a.level}` };
  }
  if (a.id === 'checkpoint') {
    const t = a.resume ? 'Продолжить контрольную' : 'Контрольная';
    return { button: t, title: t, sub: a.resume ? '' : 'Пора проверить себя: 15–20 минут' };
  }
  if (a.id === 'lesson') {
    const t = `${a.started ? 'Продолжить' : 'Начать'}: ${a.section}`;
    return { button: t, title: t, sub: `Урок ${a.n} из ${a.total} · ${a.name}` };
  }
  if (a.kind === 'idioms') {
    const t = `Новые выражения: ${a.name} (${a.size})`;
    return { button: t, title: t, sub: '' };
  }
  const t = `Новые слова: ${POS[a.list]}, колода ${a.n} (${words(a.size)})`;
  return a.first ? { button: `Изучить первые ${words(a.size)}`, title: `Изучить первые ${words(a.size)}`, sub: '' } : { button: t, title: t, sub: '' };
}

// summary урока из одной английской фразы без слова «Например» читается как задание без того, что с ним делать
const example = (s) => (s && !/[а-яё]/i.test(s) ? `Например: ${s}` : s);

/**
 * Как главный шаг выглядит на «Сегодня»: go — подпись кнопки, head — что откроется ({ title, lines }) вместо предложения задания.
 * line и title строкой — по-русски, { en } — английский текст.
 */
export function todayView(a) {
  const head = (title, ...lines) => ({ title, lines: lines.filter(Boolean) });
  if (a.id === 'lesson') {
    return { go: a.resume ? 'Продолжить урок' : 'Начать урок', head: head(a.name, `Урок ${a.n} из ${a.total} · ${a.section}`, example(a.summary)) };
  }
  if (a.id === 'deck') {
    const title = a.kind === 'idioms' ? `Новые выражения: ${a.name}` : `Новые слова: ${POS[a.list]}, колода ${a.n}`;
    return { go: a.first ? a.button : 'Начать знакомство', head: head(title, a.sample?.length && { en: a.sample.join(', ') }) };
  }
  if (a.id === 'reading') return { go: a.started ? 'Продолжить чтение' : 'Читать', head: head({ en: a.name }, `Текст ${a.n} из ${a.total} · ${a.level}`) };
  if (a.id === 'checkpoint') return { go: a.resume ? 'Продолжить' : 'Начать', head: head('Контрольная', '15–20 минут') };
  if (a.id === 'quick') return { go: 'Начать', head: head('Быстрое занятие', a.sub) };
  if (a.id === 'coach-more' && !a.started) {
    return { go: 'Начать', head: head('Дополнительное занятие', `${a.count} ${plural(a.count, 'задание', 'задания', 'заданий')}`) };
  }
  return { go: a.button, head: null };
}

/**
 * Один рекомендуемый шаг (главная кнопка) и не больше двух второстепенных под ней.
 * Пока занятие дня не закончено, главный шаг — оно (coach), под ним начатый урок или начатая контрольная и история.
 * Закончено (coach.done) — главный шаг по порядку:
 *   1. продолжить начатую контрольную;
 *   2. продолжить начатый урок (открыт на середине или в его разделе уже есть пройденные);
 *   3. начать следующий урок основной программы (порядок слов, письма, грамматика, продвинутая грамматика);
 *   4. следующий текст из «Чтения»;
 *   5. урок «Общего английского»;
 *   6. контрольная, когда подошёл срок;
 *   если ничего из этого нет — «Ещё N заданий», оно же первое из второстепенных (собрать нечего — его нет).
 * Без занятия (coach = null: тренировать нечего) перед уроками идут повторение и новые слова, а в конце — быстрое занятие.
 * ctx: { due, lesson | null, deck | null, newLeft, quick (сколько карточек) | 0, reading | null, checkpoint: 'due' | 'continue' | null,
 *        coach: { done, started, minutes, count, parts, why, preview } | null, story: { href, title, sub } | null }
 */
export function buildPlan({ due = 0, lesson = null, deck = null, newLeft = 0, quick = 0, reading = null, checkpoint = null, coach = null, story = null }) {
  const list = [];
  const general = lesson?.module === 'general';
  const cp = (resume) => ({ id: 'checkpoint', href: '#/checkpoint', module: 'progress', ...(resume ? { resume } : {}) });
  if (due > 0 && !coach) list.push({ id: 'review', href: '#/review', count: Math.min(due, S.SESSION_MAX) });
  if (checkpoint === 'continue') list.push(cp(true));
  if (lesson?.started) list.push({ id: 'lesson', ...lesson });
  if (deck && newLeft > 0 && !coach) list.push({ id: 'deck', ...deck });
  if (lesson && !lesson.started && !general) list.push({ id: 'lesson', ...lesson });
  if (reading) list.push({ id: 'reading', ...reading });
  if (lesson && !lesson.started && general) list.push({ id: 'lesson', ...lesson });
  if (checkpoint === 'due') list.push(cp());
  const q = quick && !coach ? { id: 'quick', href: '#/quick', count: quick } : null;
  const tale = story ? { id: 'story', module: 'story', ...story } : null;
  let main, items;
  if (coach && !coach.done) {
    const { done, ...rest } = coach;
    main = { id: 'coach', href: '#/today', module: 'coach', ...rest };
    items = [list.find((a) => (a.id === 'checkpoint' && a.resume) || (a.id === 'lesson' && a.started)), tale];
  } else if (coach) {
    const more = coach.started || coach.count
      ? { id: 'coach-more', href: coach.started ? '#/today' : '#/today/more', module: 'coach', started: coach.started, count: coach.count, preview: coach.preview } : null;
    main = list[0] ?? more;
    items = [main === more ? null : more, tale];
  } else {
    const [first = q, ...rest] = list;
    main = first;
    items = [...(q && main !== q ? [rest[0], q] : rest).filter(Boolean).slice(0, 2), tale]; // без занятия сериал — сверх двух шагов
  }
  const texted = (a) => ({ ...a, ...actionText(a) });
  const first = main && texted(main);
  return {
    main: first && { ...first, view: todayView(first) },
    items: items.filter(Boolean).slice(0, coach ? 2 : 3).map(texted),
    ...(coach?.done ? { coachDone: true } : {}),
  };
}

/**
 * Следующий урок: открытый на середине; иначе следующий в разделе, где уже есть пройденные (из нескольких — где занимались
 * последним); иначе первый непройденный по порядку программы. В первых двух случаях урок считается начатым.
 */
function nextLesson(progress) {
  const undone = (m) => m.lessons.find((l) => !P.isDone(progress, l.id));
  const saved = R.read();
  let l = saved && lessonById(saved.id), started = !!l && !P.isDone(progress, l.id) && !!R.restore(l, saved);
  const resume = started; // открыт на середине
  if (!started) {
    const lastAt = (m) => Math.max(-1, ...m.lessons.map((x) => progress.lessons[x.id]?.at ?? -1));
    const [current] = MODULES.filter((m) => undone(m) && lastAt(m) >= 0).sort((a, b) => lastAt(b) - lastAt(a));
    const m = current ?? MODULES.find(undone);
    if (!m) return null;
    l = { ...undone(m), module: m.id };
    started = !!current;
  }
  const m = MODULES.find((x) => x.id === l.module);
  return { href: `#/l/${l.id}`, module: m.id, section: m.title, name: l.title, summary: l.summary, resume, n: m.lessons.findIndex((x) => x.id === l.id) + 1, total: m.lessons.length, started };
}

/** Следующий непрочитанный текст «Чтения»; null, если всё прочитано. */
function nextReading() {
  const p = RD.readProgress(), t = RD.allTexts().find((x) => !RD.isRead(p, x.id));
  if (!t) return null;
  const level = RD.LEVELS.find((l) => l.id === t.level)?.title ?? '';
  return { href: `#/r/${t.id}`, module: 'reading', name: t.title, n: RD.allTexts().indexOf(t) + 1, total: RD.total(), level, started: !!p.drafts[t.id] };
}

function nextDeck(state) {
  const open = (p) => p.introduced < p.total; // часть слов могла уже попасть из быстрого занятия
  const w = W.allDecks().find((d) => open(W.deckProgress(state, d)));
  if (w) {
    const first = w.id === 'verbs-1' && !Object.keys(state.cards).some((id) => id.startsWith('w:'));
    const ids = W.newIds(state, w), sample = orderForSpheres(ids.map(W.getWord)).slice(0, 3).map((x) => x.w);
    return { href: `#/w/${w.id}`, module: 'words', kind: 'words', list: w.listId, n: w.n, size: ids.length, first, sample };
  }
  const i = I.decks().find((d) => open(I.deckProgress(state, d)));
  return i ? { href: `#/i/${i.id}`, module: 'idioms', kind: 'idioms', name: i.title, size: i.ids.length, sample: i.ids.slice(0, 3).map((id) => I.getIdiom(id).en) } : null;
}

/** Занятие дня для главного экрана: собранное сохраняется и открывается на #/today тем же самым. */
function coachLine(progress, state, t) {
  if (CS.doneToday(t)) {
    const s = CS.read(t), started = !!s && !s.done && s.i > 0;
    return { done: true, started, count: started ? 0 : CS.nextCount(progress), preview: started ? CS.previewFor(s, state.cards) : null };
  }
  const s = CS.ensure(progress);
  if (!s.items.length) return null;
  const left = s.items.length - s.i;
  return {
    done: false, started: s.i > 0, count: left, parts: s.parts, why: s.why,
    minutes: Math.max(1, Math.round((s.minutes * left) / s.items.length)),
    preview: CS.previewFor(s, state.cards),
  };
}

/** Перерыв от 5 дней: сколько дней прошло с последнего занятия. */
function awayDays(t) {
  const days = Object.keys(getActivity().days).map(Number).filter((d) => d <= t);
  const away = days.length ? t - Math.max(...days) : 0;
  return away >= 5 ? { days: away } : null;
}

function note(state, t, main) {
  const st = S.stats(state, t);
  if (main?.id === 'coach') return ''; // минуты и «почему» приходят с самим занятием
  if (main?.id === 'review') {
    const time = `Около ${Math.max(1, Math.round(main.count / 4))} мин.`;
    return st.dueToday > main.count ? `${time} Всего к повторению: ${st.dueToday}.` : time;
  }
  if (st.dueToday) return '';
  if (!st.total) return main?.first ? 'Завтра эти слова вернутся на повторение.' : '';
  return allDone(state, t);
}

/** Когда вернутся карточки: «Следующие повторения — завтра: 2.» или пусто, если ничего не запланировано. */
export function nextRepeat(state, t) {
  const day = S.nextDueDay(state, t);
  if (day === null) return '';
  const k = day - t, n = S.forecast(state, t, k + 1)[k];
  return `Следующие повторения — ${k === 1 ? 'завтра' : `через ${k} ${plural(k, 'день', 'дня', 'дней')}`}: ${n}.`;
}

export const allDone = (state, t) => ['Всё повторено.', nextRepeat(state, t)].filter(Boolean).join(' ');

/** Строка сериала на «Сегодня»: если есть что читать и серия начата или уже было хотя бы одно занятие. */
function storyLine(progress) {
  if (!nextEpisode()) return null;
  let started = false;
  try { started = ST.started(ST.load(localStorage.getItem(ST.KEY))); } catch { /* localStorage недоступен */ }
  const studied = Object.keys(progress.lessons).length > 0 || Object.keys(getActivity().days ?? {}).length > 0;
  if (!started && !studied) return null;
  const { title, text, href } = storyStatus();
  return { id: 'story', href, title, sub: text };
}

export function homePlan(progress) {
  const state = getState(), t = today();
  const lesson = nextLesson(progress), deck = nextDeck(state);
  const done = new Set(Object.keys(progress.lessons).filter(lessonById));
  const cp = CP.homeLine({ hist: CP.readHistory(), run: CP.readRun(CP.SIZE), today: t, lessonsDone: done.size });
  const plan = buildPlan({
    due: S.dueCount(state, t), lesson, deck, newLeft: S.newLeft(state, t),
    quick: isBlank(state, done) ? 0 : quickSize(), reading: nextReading(), checkpoint: cp,
    coach: coachLine(progress, state, t), story: storyLine(progress),
  });
  const general = MODULES.find((m) => m.id === 'general');
  const placement = !readHistory().length && !S.stats(state, t, 'w:').total; // тест не проходили и «Слова» не начаты
  const shown = [plan.main, ...plan.items].some((a) => a?.id === 'checkpoint');
  return {
    ...plan,
    back: awayDays(t),
    note: note(state, t, plan.main),
    // одна строка-предложение под кнопками «Сегодня», по приоритету: контрольная (если её нет среди шагов), затем тест слов
    offer: !shown && cp ? { id: 'checkpoint', kind: cp } : placement ? { id: 'placement' } : null,
    sections: {
      words: cardSection(S.stats(state, t, 'w:'), W.totalWords(), ['слово', 'слова', 'слов']),
      idioms: cardSection(S.stats(state, t, 'i:'), I.totalIdioms(), ['выражение', 'выражения', 'выражений']),
      reading: RD.sectionOf(RD.readProgress()),
      general: lessonSection(progress, general, R.read()?.id, { seen: S.stats(state, t, 'p:').total, total: G.totalPhrases(), unit: ['фраза', 'фразы', 'фраз'] }),
    },
  };
}
