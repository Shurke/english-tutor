// Экран «Прогресс» (#/progress): что ученик уже может. Все прежние цифры по разделам — #/progress/sections.
// Карточка слова или выражения — #/progress/<id>.
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import { modulesOf } from './tracks.js';
import * as P from './progress.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import * as A from './activity.js';
import { getActivity } from './activity-store.js';
import { calendarEl } from './activity-ui.js';
import * as W from './words.js';
import * as I from './idioms.js';
import * as V from './irregular.js';
import * as G from './phrases.js';
import * as DP from './depth.js';
import * as RD from './reading.js';
import * as E from './everyday.js'; // источник «e:»
import './myphrases.js'; // источник «u:»
import { depthCard } from './depth-ui.js';
import { phraseCard } from './phrases-ui.js';
import { verbCard } from './irregular-ui.js';
import { wordCard } from './words-ui.js';
import { placementEl } from './placement-ui.js';
import { pathEl } from './path-ui.js';
import { idiomCard } from './idioms-ui.js';
import { speakButton } from './exercise-ui.js';
import { homePlan } from './plan.js';
import { mark } from './pen.js';
import { dayWords } from './turnaround-ui.js';
import * as T from './turnarounds.js';
import { getLearner } from './learner-store.js';
import * as PL from './placement.js';
import * as CP from './checkpoint.js';
import { HISTORY_KEY, loadHistory, frequentMistakes } from './store.js';
import { LEVELS } from './writecheck.js';
import { listStats, sumStats, lessonStats, load7, weakCards, topicLapses, wallCards, wallCount, density } from './progress-stats.js';
import { wallEl } from './word-wall.js';
import './lesson-cards.js'; // источник «x:» — ошибки уроков
import { kindById } from './mistakes.js'; // здесь же источник «b:» — банк предложений

// Сведения тренера: модуля может не быть, тогда его разделов на экране нет.
const coach = await import('./insights.js').catch(() => null);

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const days = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const back = (href, label) => h('header', { class: 'bar' }, h('a', { class: 'back', href }, icon('back'), label));
const section = (id, title, ...kids) => h('section', { class: 'pg', id }, h('h3', {}, title), ...kids);
const block = (id, title, ...kids) => h('section', { class: 'pg', id }, h('h2', {}, title), ...kids);
/** Направление: заголовок и вложенные разделы (их заголовки — h4). */
const track = (id, title, ...kids) => h('div', { class: 'pg-track', id: `pg-track-${id}` }, h('h3', { class: 'pg-track-title' }, title), ...kids);
const sub = (el) => { const t = el.querySelector(':scope > h3'); if (t) { const n = h('h4', {}, t.textContent); t.replaceWith(n); } return el; };

/** Строка списка: название, цифры и полоса «выучено / в изучении / не начато». */
function statRow(title, s) {
  const part = (cls, n) => { const i = h('i', { class: cls }); i.style.width = `${s.total ? (n / s.total) * 100 : 0}%`; return i; };
  return h('li', { class: 'pg-row' },
    h('span', { class: 'pg-name' }, title),
    h('span', { class: 'pg-num pg-full' }, `выучено ${s.learned} · в изучении ${s.learning} · не начато ${s.fresh}`),
    h('span', { class: 'pg-bar', 'aria-hidden': 'true' }, part('learned', s.learned), part('learning', s.learning)));
}

const legend = () => h('p', { class: 'pg-legend' },
  h('span', {}, h('i', { class: 'learned' }), 'выучено'), h('span', {}, h('i', { class: 'learning' }), 'в изучении'), h('span', {}, h('i'), 'не начато'));

// ---------- главный экран ----------
function wordsBlock(cards) {
  if (!cards.length) return [];
  const { solid, total } = wallCount(cards);
  const noun = (n) => plural(n, 'слово или выражение', 'слова и выражения', 'слов и выражений');
  return [h('section', { class: 'pg', id: 'pg-wall' },
    h('p', { class: 'pg-lead', id: 'pg-lead' }, solid ? `${solid} ${noun(solid)} вы запомнили надолго` : `Вы учите ${total} ${noun(total)}`),
    h('p', { class: 'sub pg-note' }, 'Чем жирнее слово, тем крепче вы его помните. Нажмите на слово, чтобы открыть карточку.'),
    ...wallEl(cards))];
}

const TURNS = 5;
function turnsBlock() {
  const all = T.list(1000, getLearner());
  const box = block('pg-turns', 'Раньше с ошибкой, теперь верно');
  if (!all.length) {
    box.append(h('p', { class: 'sub' }, 'Когда вы верно ответите там, где раньше ошиблись, это появится здесь.'));
    return { el: box, draw: () => {} };
  }
  const list = h('ul', { class: 'pg-list' });
  const draw = (items) => {
    const marks = items.map((x) => {
      const wrong = h('span', { class: 'pg-said', lang: 'en' }, x.wrong), right = h('span', { class: 'pg-said', lang: 'en' }, x.right);
      list.append(h('li', { class: 'pg-turn' },
        h('p', {}, h('span', { class: 'sr-only' }, 'С ошибкой: '), wrong),
        h('p', {}, h('span', { class: 'sr-only' }, 'Верно: '), right),
        h('p', { class: 'pg-when' }, `Ошибка ${dayWords(x.wrongDay)}, верный ответ ${dayWords(x.rightDay)}`)));
      return [wrong, right];
    });
    for (const [wrong, right] of marks) { mark(wrong, 'strike', { animate: false }); mark(right, 'under', { animate: false }); }
  };
  box.append(list);
  if (all.length > TURNS) {
    const more = h('button', { type: 'button', class: 'btn', id: 'turns-more', onclick: () => { more.remove(); draw(all.slice(TURNS)); } }, `Показать все ${all.length}`);
    box.append(more);
  }
  return { el: box, draw: () => draw(all.slice(0, TURNS)) };
}

function habitBlock() {
  const a = getActivity(), t = today();
  // с недели первого занятия, не меньше четырёх и не больше шестнадцати
  const first = Math.min(t, ...Object.keys(a.days).map(Number));
  const weeks = Math.min(16, Math.max(4, (t - A.weekdayOf(t) - (first - A.weekdayOf(first))) / 7 + 1));
  const n = A.activeDaysIn(a, t, 112), { current } = A.streak(a, t);
  const cal = calendarEl(a, t, weeks);
  for (const cell of cal.querySelectorAll('.cal-cell')) {
    const k = density(a.days[cell.dataset.day], a.goal);
    cell.classList.remove('l1', 'l2', 'l3');
    if (k) cell.classList.add(`d${k}`);
  }
  return block('pg-activity', 'Занятия', cal,
    h('p', { class: 'pg-count', id: 'pg-days' }, `${days(n)} с занятиями${weeks === 16 ? ' за 16 недель' : ''}`),
    h('p', { class: 'sub small' }, 'Зелёные дни: дневная цель выполнена.'),
    current >= 3 ? h('p', { class: 'sub small', id: 'pg-streak' }, `Сейчас ${days(current)} подряд.`) : null);
}

const WEAK = 5;
function weakBlock(state, info) {
  const rows = info?.enough && info.work.length
    ? info.work.map((w) => h('li', {}, h('a', { class: 'row', href: w.href, 'data-work': w.id },
      h('span', { class: 'txt' }, w.text), icon('chevron'))))
    : weakCards(state).filter((w) => w.lapses >= 2).map((w) => { // одна ошибка ещё ничего не значит
      const l = S.sourceOf(w.id).label(w.id);
      const [kind, key] = w.id.split(':');
      const href = kind === 'x' ? `#/l/${key}` : kind === 'b' ? `#/l/${kindById(key).lessons[0]}` : kind === 'r' ? `#/r/${key}` : `#/progress/${encodeURIComponent(w.id)}`; // упражнение — ведём в урок
      return h('li', {}, h('a', { class: 'row', href, 'data-weak': w.id },
        h('span', { class: 'txt' }, h('b', { lang: 'en' }, l.text), h('small', {}, l.sub)),
        h('span', { class: 'end' }, `${w.lapses} ${plural(w.lapses, 'ошибка', 'ошибки', 'ошибок')}`), icon('chevron')));
    });
  if (!rows.length) return null;
  const list = h('ul', { class: 'pg-list' }, ...rows.slice(0, WEAK));
  const more = rows.length > WEAK ? h('button', { type: 'button', class: 'btn', id: 'weak-more', onclick: () => { list.append(...rows.slice(WEAK)); more.remove(); } }, `Показать все ${rows.length}`) : null;
  return block('pg-weak', 'Что пока не получается', ...[list, more].filter(Boolean));
}

const percent = (x) => `${Math.round(x * 100)}%`;
function forecastBlock(state, t, memory) {
  const data = load7(state, t);
  if (!data.some((d) => d.count) && !memory) return null;
  const max = Math.max(1, ...data.map((d) => d.count));
  const names = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  return block('pg-load', 'Повторения на 7 дней',
    h('ol', { class: 'pg-chart' }, ...data.map((d, i) => {
      const col = h('i', { 'aria-hidden': 'true' });
      col.style.height = `${(d.count / max) * 80}px`;
      return h('li', {}, h('b', {}, String(d.count)), col, h('small', {}, i === 0 ? 'сегодня' : names[A.weekdayOf(d.day)]));
    })),
    h('p', { class: 'sub small' }, 'Сколько слов и заданий придёт на повторение. В «сегодня» входит и накопившееся раньше.'),
    memory ? h('p', { class: 'sub small', id: 'pg-memory' },
      `За 30 дней вы верно вспомнили ${percent(memory.recalled)} на повторениях (всего ответов: ${memory.reviews}), по расчёту ожидалось ${percent(memory.expected)}.`) : null);
}

/** Ничего ещё не начато: ни уроков, ни занятий, ни своих слов, ни теста. */
const nothingYet = (progress, cards) => !cards.length
  && !Object.keys(progress.lessons).length
  && !Object.keys(getActivity().days).length
  && !PL.readHistory().length && !CP.readHistory().length;

function renderMain(host) {
  const state = getState(), t = today(), progress = P.load(read(P.KEY));
  const cards = wallCards(state);
  const title = h('h1', {}, 'Прогресс');
  if (nothingYet(progress, cards)) {
    const { main } = homePlan(progress);
    host.replaceChildren(h('div', { class: 'pr', id: 'pg-empty' }, title,
      h('p', { class: 'pg-lead' }, 'Здесь будут слова, которые вы учите, дни занятий и то, что раньше не получалось, а теперь получается.'),
      main ? h('a', { class: 'btn primary', id: 'pg-start', href: main.href }, main.button) : null));
    return;
  }
  let info = null;
  try { info = coach?.insights({ srs: state, learner: getLearner(), today: t }) ?? null; } catch (e) { console.warn('insights', e); }
  const turns = turnsBlock();
  const improved = info?.enough && info.improved.length
    ? block('pg-improved', 'Что стало лучше', h('ul', { class: 'pg-list' }, ...info.improved.map((x) => h('li', { class: 'pg-better' }, x.text))))
    : null;
  host.replaceChildren(h('div', { class: 'pr' }, ...[title,
    ...wordsBlock(cards),
    improved,
    turns.el,
    habitBlock(),
    weakBlock(state, info),
    forecastBlock(state, t, info?.enough ? info.memory : null),
    pathEl(),
    h('a', { class: 'row pg-all', id: 'pg-sections', href: '#/progress/sections' },
      h('span', { class: 'txt' }, h('b', {}, 'По разделам'), h('small', {}, 'Уроки, списки слов, идиомы и темы')), icon('chevron')),
  ].filter(Boolean)));
  turns.draw(); // перу нужны уже расставленные строки
}

// ---------- по разделам ----------
function mistakesEl() {
  const mistakes = frequentMistakes(loadHistory(read(HISTORY_KEY)));
  return section('pg-mistakes', 'Частые ошибки в ваших текстах',
    mistakes.length
      ? h('ul', { class: 'pg-list' }, ...mistakes.map((m) => h('li', { class: 'pg-mistake' },
        h('b', {}, m.title), h('small', {}, `${LEVELS[m.level]} · проверок: ${m.checks}, всего: ${m.total}`))))
      : h('p', { class: 'sub' }, 'Появятся, когда одна и та же ошибка встретится в двух проверках.'),
    h('a', { class: 'btn', href: '#/check' }, 'Проверить мой текст'));
}

function topicsEl(state) {
  const rows = topicLapses(state, Object.keys(W.TOPICS).map((t) => ({ title: W.TOPICS[t], ids: W.byTopic(t).map((x) => x.id) })));
  return section('pg-topics', 'Ошибки по темам слов',
    rows.length
      ? h('ul', { class: 'pg-list' }, ...rows.map((r) => h('li', { class: 'pg-topic' }, h('span', {}, r.title),
        h('span', { class: 'pg-num' }, `${r.lapses} ${plural(r.lapses, 'ошибка', 'ошибки', 'ошибок')}`))))
      : h('p', { class: 'sub' }, 'Появятся после ошибок в повторении слов.'));
}

/** Свои и повседневные фразы и упражнения без отдельной карточки: то, что знает источник повторений. */
function renderOwn(host, id) {
  const label = /^[ue]:/.test(id) ? S.sourceOf(id)?.label(id) : null;
  if (!label) return false;
  const it = S.sourceOf(id).getItem(id), everyday = id.startsWith('e:') ? E.getItem(id) : null;
  host.replaceChildren(back('#/progress', 'Прогресс'), h('h2', { class: 'sr' }, label.text),
    h('div', { class: 'xcard wcard' },
      h('div', { class: 'stem' }, h('span', { class: 'stem-text phrase-text', lang: 'en' }, label.text), speakButton(label.text, 'Произнести')),
      h('p', { class: 'wc-ru' }, label.sub),
      it.ex ? h('p', { class: 'wc-ex', lang: 'en' }, it.ex) : null,
      everyday?.exRu ? h('p', { class: 'wc-exru' }, everyday.exRu) : null));
  return true;
}

function renderCard(host, id) {
  const word = W.getWord(id), idiom = word ? null : I.getIdiom(id), verb = word || idiom ? null : V.getVerb(id);
  const phrase = G.getPhrase(id), depth = DP.getItem(id);
  if (depth) { host.replaceChildren(back('#/progress', 'Прогресс'), h('h2', { class: 'sr' }, DP.describeText(depth)), depthCard(depth)); return true; }
  if (!word && !idiom && !verb && !phrase) return renderOwn(host, id);
  const card = word ? wordCard(word, W.listById(word.list).pos) : idiom ? idiomCard(idiom) : phrase ? phraseCard(phrase) : verbCard(verb);
  host.replaceChildren(back('#/progress', 'Прогресс'), h('h2', { class: 'sr' }, word?.w ?? idiom?.en ?? phrase?.en ?? verb.base), card);
  return true;
}

function renderSections(host) {
  const state = getState();
  const progress = P.load(read(P.KEY));
  const words = W.LISTS.map((l) => ({ title: l.title, s: listStats(state, l.items.map((x) => W.wid(x.w))) }));
  const depth = DP.KINDS.map((k) => ({ title: k.title, s: listStats(state, DP.idsOf(k)) }));
  const themes = I.decks().map((d) => ({ title: d.title, s: listStats(state, d.ids) }));
  const all = sumStats(themes.map((x) => x.s));
  const lessons = (id, mods) => section(`pg-lessons-${id}`, 'Уроки', h('ul', { class: 'pg-list' }, ...mods.map((m) => {
    const num = m.id === 'reading' ? `прочитано ${RD.readCount(RD.readProgress())} из ${RD.total()}`
      : (({ done, total }) => `пройдено ${done} из ${total}`)(lessonStats(progress, [m])[0]);
    return h('li', { class: 'pg-row' }, h('span', { class: 'pg-name' }, m.title), h('span', { class: 'pg-num' }, num));
  })));
  const { current, best } = A.streak(getActivity(), today());
  host.replaceChildren(back('#/progress', 'Прогресс'), h('h1', {}, 'По разделам'),
    best ? h('p', { class: 'sub', id: 'pg-best' }, `Дней подряд сейчас: ${current}, больше всего было: ${best}.`) : '',
    track('base', 'База',
      sub(lessons('base', modulesOf('base').filter((m) => m.lessons.length))),
      sub(section('pg-words', 'Слова', placementEl(), legend(), h('ul', { class: 'pg-list' }, ...words.map((x) => statRow(x.title, x.s))))),
      sub(section('pg-depth', 'Сочетания и формы слов', h('ul', { class: 'pg-list' }, ...depth.map((x) => statRow(x.title, x.s))))),
      sub(section('pg-verbs', 'Неправильные глаголы', h('ul', { class: 'pg-list' }, statRow('Все глаголы', listStats(state, V.decks().flatMap((d) => d.ids)))))),
      sub(section('pg-phrases', 'Разговорные фразы', h('ul', { class: 'pg-list' }, statRow('Все ситуации', listStats(state, G.decks().flatMap((d) => d.ids)))))),
      sub(topicsEl(state))),
    track('work', 'Профессия',
      sub(lessons('work', modulesOf('work').filter((m) => m.lessons.length))),
      sub(section('pg-idioms', 'Идиомы', h('ul', { class: 'pg-list' }, statRow('Все темы', all)),
        h('details', { class: 'pg-themes' }, h('summary', {}, icon('chevron'), 'По темам'),
          h('ul', { class: 'pg-list' }, ...themes.map((x) => statRow(x.title, x.s)))))),
      sub(mistakesEl())),
    track('adv', 'Продвинутый уровень',
      sub(lessons('adv', modulesOf('adv').filter((m) => m.lessons.length || m.id === 'reading')))));
}

export function renderProgress(host, id) {
  if (id === 'sections') return renderSections(host);
  if (id) {
    let key = '';
    try { key = decodeURIComponent(id); } catch { /* битый адрес — показываем общий экран */ }
    if (renderCard(host, key)) return;
  }
  renderMain(host);
}
