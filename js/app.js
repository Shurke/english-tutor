// Интерфейс и навигация: главный экран (модули), экран модуля (уроки), экран урока и итог.
// Данные уроков — js/lessons.js, проверка ответов и ход урока — js/check.js, прогресс — js/progress.js.
import './press.js';
import { playNav } from './motion.js';
import './viewport.js';
import { MODULES, moduleById, lessonById } from './lessons.js';
import * as P from './progress.js';
import * as EP from './everyday-progress.js';
import { renderActivity } from './activity-ui.js';
import { renderToday, renderOffer, renderProgram, fillProgram } from './home-ui.js';
import { cardSection } from './section-status.js';
import { isFirstRun, markOnboarded, wasOnboarded } from './tracks.js';
import * as C from './home-cache.js';
import { getActivity } from './activity-store.js';
import { initPwa } from './pwa.js';
import { icon } from './icons.js';
import { h } from './dom.js';
import './search-entry.js';
import { load, reloadOnce, failText } from './reload.js';
// Данные слов и идиом (сотни карточек) нужны только на их экранах и в блоке «На сегодня»: грузим по требованию, после первой отрисовки.
const wordsUi = () => import('./words-ui.js');
const idiomsUi = () => import('./idioms-ui.js');
const depthUi = () => import('./depth-ui.js');
const reviewUi = () => import('./review-ui.js');
const progressUi = () => import('./progress-ui.js');
const verbsUi = () => import('./irregular-ui.js');
const quickUi = () => import('./quick-ui.js');
const phrasesUi = () => import('./phrases-ui.js');
const placementUi = () => import('./placement-ui.js');
const myUi = () => import('./myphrases-ui.js');
const dictUi = () => import('./dictation-ui.js');
const checkpointUi = () => import('./checkpoint-ui.js');
const cpReviewUi = () => import('./checkpoint-review-ui.js');
const topicsUi = () => import('./topics-ui.js');
const firstUi = () => import('./first-ui.js');
const readingUi = () => import('./reading-ui.js');
const everydayUi = () => import('./everyday-ui.js');
const storyUi = () => import('./story-ui.js');
const coachUi = () => import('./coach-ui.js');
const lessonUi = () => import('./lesson-ui.js');
const settingsUi = () => import('./settings-ui.js');
const turnaroundUi = () => import('./turnaround-ui.js');
const searchUi = () => import('./search-ui.js');
const tapWords = () => import('./tap-words.js'); // перевод по нажатию; с ним и карточка слова
const homeDataUi = () => import('./home-data.js');
// Примеры выбранных сфер: их ждут экраны с данными, но не первая отрисовка.
let spheresReady = null;
// Не вышло — в следующий раз пробуем снова; перезагружать ли, решает тот, кто ждал (прогрев — никогда).
const spheres = () => (spheresReady ??= import('./topics.js').then((m) => m.loadSpheres()).catch((e) => { spheresReady = null; throw e; }));
/** Следующий кадр уже на экране: всё, что не нужно для первой отрисовки, грузим после него. */
const afterPaint = () => new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); setTimeout(done, 100); });

// Заранее: по касанию ссылки грузится её экран, остальные — по одному в простое, когда первый уже готов.
const SCREEN_UI = {
  progress: progressUi, checkpoint: checkpointUi, placement: placementUi, today: coachUi, quick: quickUi, review: reviewUi, w: wordsUi,
  irregular: verbsUi, g: verbsUi, dictation: dictUi, everyday: everydayUi, reading: readingUi, r: readingUi, story: storyUi, s: storyUi,
  my: myUi, phrases: phrasesUi, p: phrasesUi, depth: depthUi, i: idiomsUi, spheres: topicsUi, l: lessonUi, check: settingsUi, settings: settingsUi,
};
const MODULE_UI = { reading: readingUi, idioms: idiomsUi, words: wordsUi };
function warm(hash) {
  const [, kind, id] = hash.split('/');
  const load = kind === 'm' ? MODULE_UI[id] : kind === 'spheres' && id === 'first' ? firstUi : SCREEN_UI[kind];
  load?.().catch(() => {}); // не вышло — экран скажет об этом сам, когда его откроют
}
const idle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200)); // в Safari простоя нет
let warmed = false;
function warmRest() {
  if (warmed) return;
  warmed = true;
  const queue = [tapWords, ...new Set(Object.values(SCREEN_UI))];
  queue.push(turnaroundUi, () => searchUi().then((m) => spheres().then(m.prepare))); // индекс поиска — последним, в простое
  const next = () => { const load = queue.shift(); if (load) load().catch(() => {}).then(() => idle(next)); };
  setTimeout(() => idle(next), 1000); // сразу после первой отрисовки не мешаем: ученик ещё читает экран
}
document.addEventListener('pointerdown', (e) => {
  const a = e.target.closest?.('a[href^="#/"]');
  if (a) warm(a.getAttribute('href'));
}, { passive: true });

const $ = (sel) => document.querySelector(sel);


// ---------- прогресс ----------
let progress = P.fresh();
try { progress = P.load(localStorage.getItem(P.KEY)); } catch { /* localStorage недоступен — работаем без сохранения */ }
const save = () => { try { localStorage.setItem(P.KEY, JSON.stringify(progress)); } catch { /* ignore */ } };

const plural = (n, one, few, many) => {
  const m = n % 100, d = n % 10;
  return m > 10 && m < 15 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many;
};

// ---------- экраны ----------
const SCREENS = ['home', 'course', 'practice', 'module', 'lesson', 'result', 'wscreen', 'check', 'settings'];
function show(name, y = 0) {
  playNav();
  for (const s of SCREENS) $('#' + s).hidden = s !== name;
  window.scrollTo(0, y);
  focusHeading(name);
}

// Корневые вкладки помнят прокрутку: при возврате ученик видит то же место.
const kept = {};
let onTab = null; // вкладка, которая сейчас на экране
history.scrollRestoration = 'manual';
function keepScroll() {
  if (onTab) kept[onTab] = window.scrollY;
  onTab = null;
}

/** Порядок фокуса и VoiceOver: на новом экране фокус переходит к заголовку, если его никто не занял (поле ввода, кнопка). */
function focusHeading(name) {
  const a = document.activeElement;
  if (a && a !== document.body && !a.closest('[hidden]')) return;
  const hd = $('#' + name).querySelector('h1, h2');
  if (!hd) return;
  hd.setAttribute('tabindex', '-1');
  hd.focus({ preventScroll: true });
}

let homeToken = 0;
const ROOTS = ['home', 'course', 'practice'];
/** Нижнее меню видно только на корневых экранах; на остальных (урок, сценарий, карточки, тест) его нет, там есть «назад». */
function setNav(tab) {
  $('#tabs').hidden = !tab;
  document.body.classList.toggle('has-tabs', !!tab);
  for (const a of document.querySelectorAll('#tabs a')) {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

let painted = ''; // что сейчас нарисовано из расчёта: то же самое второй раз не рисуем
// Самое первое открытие: «Сегодня» стоит сразу и целиком, но без предложения (за ним нужны все большие данные).
// Пока блок тот же, предложение в него не вставляется: оно сдвинуло бы кнопку. Дальше — как у всех.
let bare = false;
let atBoot = true; // рисуется самый первый экран приложения

function paint(data) {
  painted = JSON.stringify(data);
  renderToday($('#today'), data.plan, data.preview);
  $('#review-summary').textContent = data.review.text;
  $('#review-count').textContent = data.review.count;
  $('#my-summary').textContent = data.my;
  if (data.sections) fillProgram($('#modules'), data.sections);
}

/**
 * Пока вместо «На сегодня» заглушка, то, что стоит ниже, не видно: иначе оно прыгает, когда приходит настоящий блок.
 * Прозрачность, а не hidden: место занято, а появление без сдвига.
 */
function below(visible) {
  for (const id of ['a2hs-hint', 'goal-slot', 'turnaround', 'today-foot']) { const el = document.getElementById(id); if (el) el.style.opacity = visible ? '' : '0'; }
}

/** Экраны «Сегодня», «Курс» и «Практика» рисуются одним проходом, показывается выбранный. */
function renderRoot(tab = 'home') {
  const token = ++homeToken;
  for (const id of ROOTS) delete $('#' + id).dataset.ready;
  $('#today-date').textContent = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  renderProgram($('#modules'), MODULES, progress);
  if (!$('#today').firstChild) {
    let start = C.first();
    if (start?.blank && !atBoot) start = null; // пришли изнутри приложения: данные уже догружаются, блок будет с предложением
    // запомненное другой версией приложения могло не подойти по форме: тогда как без него
    let shown = false;
    if (start) { try { bare = start.blank; paint(start.data); shown = true; } catch (e) { console.error(e); bare = false; painted = ''; } }
    if (!shown) { $('#today').replaceChildren(h('div', { class: 'card today skeleton', 'aria-hidden': 'true', style: 'margin-top:30px' })); below(false); }
  } else if (painted) fillProgram($('#modules'), JSON.parse(painted).sections ?? {});
  setNav(tab);
  show(tab, kept[tab]);
  onTab = tab;
  renderActivity($('#goal-slot'), tab === 'home');
  fillHome(token, tab);
}

/** Вторая фаза главного экрана: подгружаем данные слов и идиом, считаем «На сегодня», план и подписи модулей. */
async function fillHome(token, tab) {
  try {
    if (painted) await afterPaint();
    const [{ homeData }] = await load(() => Promise.all([homeDataUi(), spheres()]), () => token === homeToken);
    if (token !== homeToken) return;
    const data = await homeData(progress);
    if (token !== homeToken) return;
    bare &&= data.plan.main?.why?.[0] === C.BLANK.plan.main.why[0];
    const view = bare ? { ...data, preview: null } : data;
    if (JSON.stringify(view) !== painted) paint(view);
    below(true);
    C.remember(data);
    // «раньше с ошибкой» стоит выше последней строки: сначала он, потом строка, чтобы ничего не сдвигалось
    try { await (await turnaroundUi()).renderTurnaround($('#turnaround')); } catch (e) { console.error(e); }
    if (token !== homeToken) return;
    renderOffer($('#today-foot'), data.offer);
  } catch (e) { console.error(e); if (token === homeToken) { $('#today').replaceChildren(...failed()); painted = ''; below(true); } }
  if (token === homeToken && onTab === tab && kept[tab]) window.scrollTo(0, kept[tab]);
  if (token === homeToken) for (const id of ROOTS) $('#' + id).dataset.ready = '1';
  warmRest();
}

function renderModule(m) {
  $('#module-title').textContent = m.title;
  $('#module-sub').textContent = m.summary;
  const st = P.moduleStats(progress, m.lessons.map((l) => l.id));
  $('#module-meter').style.width = `${(st.done / st.total) * 100}%`;
  $('#module-stats').textContent = `Пройдено ${st.done} из ${st.total} ${plural(st.total, 'урока', 'уроков', 'уроков')}`;
  const box = $('#lessons');
  box.replaceChildren();
  for (const [n, l] of m.lessons.entries()) {
    const done = P.isDone(progress, l.id);
    box.append(h('a', { class: `row${done ? ' done' : ''}`, href: `#/l/${l.id}`, 'data-lesson': l.id },
      h('span', { class: 'ico', 'aria-hidden': 'true' }, done ? icon('check') : String(n + 1)),
      h('span', { class: 'txt' }, h('b', {}, l.title), h('small', {}, l.summary)),
      h('span', { class: 'end' }, !done ? `${l.steps.length} шагов` : P.starsOf(progress, l.id) === 3 ? 'без ошибок' : null)));
  }
  if (m.id === 'grammar') box.prepend(h('a', { class: 'row', href: '#/irregular', id: 'verbs-link' },
    h('span', { class: 'ico', 'aria-hidden': 'true' }, icon('words')),
    h('span', { class: 'txt' }, h('b', {}, 'Неправильные глаголы'), h('small', {}, 'Карточки с повторением: три формы'))));
  if (m.id === 'general') box.prepend(h('a', { class: 'row', href: '#/phrases', id: 'phrases-link' },
    h('span', { class: 'ico', 'aria-hidden': 'true' }, icon('chat')),
    h('span', { class: 'txt' }, h('b', {}, 'Разговорные фразы'), h('small', {}, 'Карточки с повторением по ситуациям'))));
  if (m.id === 'general') {
    let done = 0;
    try { done = EP.doneCount(EP.load(localStorage.getItem(EP.KEY))); } catch { /* localStorage недоступен */ }
    box.prepend(h('a', { class: 'row', href: '#/everyday', id: 'everyday-link' },
      h('span', { class: 'ico', 'aria-hidden': 'true' }, icon('talk')),
      h('span', { class: 'txt' }, h('b', {}, 'Сценарии с диалогами'),
        h('small', {}, done ? `Пройдено сценариев: ${done}` : 'Быт, еда, поездки, здоровье, общение'))));
  }
  show('module');
}

// ---------- маршруты ----------
// Прежний экран остаётся на месте, пока новый не готов. Признак загрузки появляется, только если ждать дольше BUSY_MS.
const BUSY_MS = 150;
let seq = 0; // номер перехода: опоздавшая загрузка ничего не рисует
let busyTimer = 0;
function pending(on) {
  clearTimeout(busyTimer);
  $('#busy').hidden = true;
  $('#main').toggleAttribute('aria-busy', on);
  if (on) busyTimer = setTimeout(() => { $('#busy').hidden = false; }, BUSY_MS);
}

/** Подгрузить модуль экрана и нарисовать, если ученик за это время не ушёл. paint сам показывает свой экран. */
async function lazy(importer, paint, tab = null) {
  const n = ++seq;
  pending(true);
  let mod = null;
  try { [mod] = await Promise.all([importer(), spheres()]); } catch (e) { console.error(e); }
  if (n !== seq) return;
  if (!mod && reloadOnce()) return; // прежний экран с чертой загрузки остаётся до перезагрузки
  setNav(tab);
  if (mod) await paint(mod, n);
  else {
    show('wscreen');
    $('#wscreen').replaceChildren(h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/' }, icon('back'), 'Назад')),
      ...failed());
  }
  if (n !== seq) return;
  pending(false);
  // перевод по нажатию — сразу после первой отрисовки экрана, не дожидаясь простоя
  if (mod) afterPaint().then(tapWords).catch(() => {}); // без него экран тот же, только слова не нажимаются
  warmRest();
}

/** Сообщение на месте того, что не открылось. */
function failed() {
  return [h('p', { class: 'sub', role: 'status' }, failText('Не удалось открыть экран')),
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn primary', id: 'btn-reload', onclick: () => location.reload() }, 'Попробовать ещё раз'))];
}

/** Экраны в #wscreen: слова, идиомы, чтение и остальные разделы. */
function lazyScreen(load, draw, tab = null) {
  const hash = location.hash;
  return lazy(load, async (mod, n) => {
    const host = $('#wscreen');
    host.replaceChildren();
    show('wscreen');
    const drawn = draw(mod, host, hash.split('/')[2]);
    // асинхронный рисунок (серия, диктант) ещё пуст: ждём, пока появится содержимое
    if (!host.firstChild) await drawn;
    // фокус — после кадра: сразу он заставил бы считать вёрстку длинного экрана в той же задаче
    if (n === seq) requestAnimationFrame(() => setTimeout(() => { if (n === seq) focusHeading('wscreen'); }));
  }, tab);
}

function route() {
  const [, kind, id] = location.hash.split('/');
  keepScroll();
  if (kind === 'course' || kind === 'practice') { seq++; pending(false); return renderRoot(kind); }
  if (kind === 'progress' && !id) {
    return lazyScreen(progressUi, async (m, host) => {
      const n = seq;
      await m.renderProgress(host);
      if (n !== seq) return;
      window.scrollTo(0, kept.progress || 0);
      onTab = 'progress';
    }, 'progress');
  }
  if (kind === 'spheres') {
    return id === 'first' ? lazyScreen(firstUi, (m, host) => m.renderFirst(host)) : lazyScreen(topicsUi, (m, host) => m.renderSpheres(host));
  }
  if (kind === 'progress') return lazyScreen(progressUi, (m, host, id) => m.renderProgress(host, id));
  if (kind === 'checkpoint' && (id === 'review' || id === 'work')) return lazyScreen(cpReviewUi, (m, host) => m.renderCheckpointReview(host));
  if (kind === 'checkpoint') return lazyScreen(checkpointUi, (m, host) => m.renderCheckpoint(host));
  if (kind === 'placement') return lazyScreen(placementUi, (m, host) => m.renderPlacement(host));
  if (kind === 'today') return lazyScreen(coachUi, (m, host, mode) => m.renderCoach(host, mode));
  if (kind === 'quick') return lazyScreen(quickUi, (m, host) => m.startQuick(host));
  if (kind === 'review') return lazyScreen(reviewUi, (m, host) => m.startReview(host));
  if (kind === 'w') return lazyScreen(wordsUi, (m, host, deck) => m.startDeck(host, deck));
  if (kind === 'irregular') return lazyScreen(verbsUi, (m, host) => m.renderIrregular(host));
  if (kind === 'g') return lazyScreen(verbsUi, (m, host, deck) => m.startVerbDeck(host, deck));
  if (kind === 'dictation') return lazyScreen(dictUi, (m, host) => m.renderDictation(host));
  if (kind === 'everyday') return lazyScreen(everydayUi, (m, host) => m.renderEveryday(host, location.hash));
  if (kind === 'reading') return lazyScreen(readingUi, (m, host) => m.renderReading(host));
  if (kind === 'r') return lazyScreen(readingUi, (m, host, id) => m.renderText(host, id));
  if (kind === 'm' && id === 'reading') return lazyScreen(readingUi, (m, host) => m.renderReading(host));
  if (kind === 'story') return lazyScreen(storyUi, (m, host) => m.renderStory(host));
  if (kind === 's') return lazyScreen(async () => { const m = await storyUi(); await m.preloadEpisode(id); return m; }, (m, host) => m.renderEpisode(host, id));
  if (kind === 'my') return lazyScreen(myUi, (m, host) => m.renderMy(host));
  if (kind === 'phrases') return lazyScreen(phrasesUi, (m, host) => m.renderPhrases(host));
  if (kind === 'p') return lazyScreen(phrasesUi, (m, host, deck) => m.startPhraseDeck(host, deck));
  if (kind === 'depth') return lazyScreen(depthUi, (m, host) => m.renderDepth(host));
  if (kind === 'i') return lazyScreen(idiomsUi, (m, host, deck) => m.startIdiomDeck(host, deck));
  if (kind === 'm' && id === 'idioms') return lazyScreen(idiomsUi, (m, host) => m.renderIdiomsModule(host));
  if (kind === 'm' && id === 'words') return lazyScreen(wordsUi, (m, host) => m.renderWordsModule(host));
  if (kind === 'l') {
    const l = lessonById(id);
    if (l) return lazy(lessonUi, (m) => m.startLesson(l, { progress, save, show }));
  }
  if (kind === 'check') return lazy(settingsUi, (m) => { m.renderCheck($('#check')); show('check'); });
  if (kind === 'settings') return lazy(settingsUi, (m) => { m.renderSettings($('#settings')); show('settings'); });
  seq++; // дальше экраны, которые рисуются сразу: незаконченная загрузка больше не нужна
  pending(false);
  setNav(null);
  if (kind === 'm') {
    const m = moduleById(id);
    if (m && !m.soon) return renderModule(m);
  }
  renderRoot('home');
}
for (const el of document.querySelectorAll('[data-icon]')) el.replaceChildren(icon(el.dataset.icon));
// повторное нажатие активной вкладки — наверх
$('#tabs').addEventListener('click', (e) => {
  const a = e.target.closest('a[aria-current="page"]');
  if (!a) return;
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
window.addEventListener('hashchange', route);
$('#wscreen').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
});
/** Первый запуск: ни прогресса, ни занятий — один раз показываем три вводных экрана. */
function start() {
  try {
    const cards = Object.keys(JSON.parse(localStorage.getItem('english-tutor-srs') || 'null')?.cards ?? {}).length;
    const activeDays = Object.keys(getActivity().days ?? {}).length;
    if (!location.hash.replace('#', '').replace('/', '') && isFirstRun({ lessons: Object.keys(progress.lessons).length, cards, activeDays, shown: wasOnboarded() })) {
      markOnboarded();
      history.replaceState(null, '', '#/spheres/first');
    }
  } catch { /* без экрана первого запуска */ }
  route();
}
initPwa(); // до start: подсказка про «Домой» должна быть на месте, когда решается, что пока не показывать
start();
atBoot = false;
afterPaint().then(() => import('./long-text.js')).then((m) => m.watchLongText($('#main'))).catch(() => {});
