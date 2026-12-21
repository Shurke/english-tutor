// Экран «Прогресс» (#/progress) и карточка слова из списка слабых мест (#/progress/<id>).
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
import { depthCard } from './depth-ui.js';
import { phraseCard } from './phrases-ui.js';
import { verbCard } from './irregular-ui.js';
import { wordCard } from './words-ui.js';
import { placementEl } from './placement-ui.js';
import { pathEl } from './path-ui.js';
import { idiomCard } from './idioms-ui.js';
import { HISTORY_KEY, loadHistory, frequentMistakes } from './store.js';
import { LEVELS } from './writecheck.js';
import { listStats, sumStats, lessonStats, load7, weakCards, topicLapses } from './progress-stats.js';
import './lesson-cards.js'; // источник «x:» — ошибки уроков

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const days = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const back = (href, label) => h('header', { class: 'bar' }, h('a', { class: 'back', href }, icon('back'), label));
const section = (id, title, ...kids) => h('section', { class: 'pg', id }, h('h3', {}, title), ...kids);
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

function habit() {
  const a = getActivity(), t = today();
  const st = A.streak(a, t);
  return section('pg-activity', 'Занятия',
    h('p', { class: 'pg-facts' }, h('span', {}, 'Серия: ', h('b', { id: 'pg-streak' }, days(st.current))), h('span', {}, 'лучшая: ', h('b', { id: 'pg-best' }, days(st.best)))),
    calendarEl(a, t, 16),
    h('p', { class: 'sub small' }, `Дней с занятиями за 16 недель: ${A.activeDaysIn(a, t, 112)}. Чем насыщеннее цвет дня, тем ближе к дневной цели.`));
}

function forecastEl(state, t) {
  const data = load7(state, t);
  const max = Math.max(1, ...data.map((d) => d.count));
  const names = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  return section('pg-load', 'Повторения на 7 дней',
    h('ol', { class: 'pg-chart' }, ...data.map((d, i) => {
      const col = h('i', { 'aria-hidden': 'true' });
      col.style.height = `${(d.count / max) * 80}px`;
      return h('li', {}, h('b', {}, String(d.count)), col, h('small', {}, i === 0 ? 'сегодня' : names[A.weekdayOf(d.day)]));
    })),
    h('p', { class: 'sub small' }, 'Сколько карточек подойдёт по сроку; в «сегодня» входят просроченные.'));
}

function weakEl(state) {
  const weak = weakCards(state);
  const mistakes = frequentMistakes(loadHistory(read(HISTORY_KEY)));
  return [
    section('pg-weak', 'Трудные карточки',
      weak.length
        ? h('ul', { class: 'pg-list' }, ...weak.map((w) => {
          const l = S.sourceOf(w.id).label(w.id);
          const href = w.id.startsWith('x:') ? `#/l/${w.id.split(':')[1]}` : w.id.startsWith('r:') ? `#/r/${w.id.split(':')[1]}` : `#/progress/${encodeURIComponent(w.id)}`; // упражнение — ведём в урок
          return h('li', {}, h('a', { class: 'row', href, 'data-weak': w.id },
            h('span', { class: 'txt' }, h('b', { lang: 'en' }, l.text), h('small', {}, l.sub)),
            h('span', { class: 'end' }, `${w.lapses} ${plural(w.lapses, 'ошибка', 'ошибки', 'ошибок')}`), icon('chevron')));
        }))
        : h('p', { class: 'sub' }, 'Здесь появятся карточки, в которых вы ошибались при повторении.')),
    section('pg-mistakes', 'Частые ошибки в ваших текстах',
      mistakes.length
        ? h('ul', { class: 'pg-list' }, ...mistakes.map((m) => h('li', { class: 'pg-mistake' },
          h('b', {}, m.title), h('small', {}, `${LEVELS[m.level]} · проверок: ${m.checks}, всего: ${m.total}`))))
        : h('p', { class: 'sub' }, 'Появятся, когда одна и та же ошибка встретится в двух проверках.'),
      h('a', { class: 'btn', href: '#/check' }, 'Проверить мой текст')),
  ];
}

function topicsEl(state) {
  const rows = topicLapses(state, Object.keys(W.TOPICS).map((t) => ({ title: W.TOPICS[t], ids: W.byTopic(t).map((x) => x.id) })));
  return section('pg-topics', 'Ошибки по темам слов',
    rows.length
      ? h('ul', { class: 'pg-list' }, ...rows.map((r) => h('li', { class: 'pg-topic' }, h('span', {}, r.title),
        h('span', { class: 'pg-num' }, `${r.lapses} ${plural(r.lapses, 'ошибка', 'ошибки', 'ошибок')}`))))
      : h('p', { class: 'sub' }, 'Появятся после ошибок в повторении слов.'));
}

function renderCard(host, id) {
  const word = W.getWord(id), idiom = word ? null : I.getIdiom(id), verb = word || idiom ? null : V.getVerb(id);
  const phrase = G.getPhrase(id), depth = DP.getItem(id);
  if (depth) { host.replaceChildren(back('#/progress', 'Прогресс'), h('h2', { class: 'sr' }, DP.describeText(depth)), depthCard(depth)); return true; }
  if (!word && !idiom && !verb && !phrase) return false;
  const card = word ? wordCard(word, W.listById(word.list).pos) : idiom ? idiomCard(idiom) : phrase ? phraseCard(phrase) : verbCard(verb);
  host.replaceChildren(back('#/progress', 'Прогресс'), h('h2', { class: 'sr' }, word?.w ?? idiom?.en ?? phrase?.en ?? verb.base), card);
  return true;
}

export function renderProgress(host, id) {
  if (id) {
    let key = '';
    try { key = decodeURIComponent(id); } catch { /* битый адрес — показываем общий экран */ }
    if (renderCard(host, key)) return;
  }
  const state = getState(), t = today();
  const progress = P.load(read(P.KEY));
  const words = W.LISTS.map((l) => ({ title: l.title, s: listStats(state, l.items.map((x) => W.wid(x.w))) }));
  const depth = DP.KINDS.map((k) => ({ title: `Глубина: ${k.title.toLowerCase()}`, s: listStats(state, DP.idsOf(k)) }));
  const themes = I.decks().map((d) => ({ title: d.title, s: listStats(state, d.ids) }));
  const all = sumStats(themes.map((x) => x.s));
  const lessons = (id, mods) => section(`pg-lessons-${id}`, 'Уроки', h('ul', { class: 'pg-list' }, ...mods.map((m) => {
    const num = m.id === 'reading' ? `прочитано ${RD.readCount(RD.readProgress())} из ${RD.total()}`
      : (({ done, total, stars, maxStars }) => `пройдено ${done} из ${total} · звёзды ${stars} из ${maxStars}`)(lessonStats(progress, [m])[0]);
    return h('li', { class: 'pg-row' }, h('span', { class: 'pg-name' }, m.title), h('span', { class: 'pg-num' }, num));
  })));
  const [weak, mistakes] = weakEl(state);
  host.replaceChildren(back('#/', 'Главная'), h('h2', {}, 'Прогресс'),
    habit(),
    forecastEl(state, t),
    track('base', 'База',
      sub(lessons('base', modulesOf('base').filter((m) => m.lessons.length))),
      sub(section('pg-words', 'Слова', placementEl(), legend(), h('ul', { class: 'pg-list' }, ...words.map((x) => statRow(x.title, x.s))))),
      sub(section('pg-depth', 'Глубина слов', h('ul', { class: 'pg-list' }, ...depth.map((x) => statRow(x.title, x.s))))),
      sub(section('pg-verbs', 'Неправильные глаголы', h('ul', { class: 'pg-list' }, statRow('Все глаголы', listStats(state, V.decks().flatMap((d) => d.ids)))))),
      sub(section('pg-phrases', 'Разговорные фразы', h('ul', { class: 'pg-list' }, statRow('Все ситуации', listStats(state, G.decks().flatMap((d) => d.ids)))))),
      sub(topicsEl(state))),
    track('work', 'Профессия',
      sub(lessons('work', modulesOf('work').filter((m) => m.lessons.length))),
      sub(section('pg-idioms', 'Идиомы', h('ul', { class: 'pg-list' }, statRow('Все темы', all)),
        h('details', { class: 'pg-themes' }, h('summary', {}, icon('chevron'), 'По темам'),
          h('ul', { class: 'pg-list' }, ...themes.map((x) => statRow(x.title, x.s)))))),
      sub(mistakes)),
    track('adv', 'Продвинутый уровень',
      sub(lessons('adv', modulesOf('adv').filter((m) => m.lessons.length || m.id === 'reading'))),
      sub(pathEl())),
    weak);
}
