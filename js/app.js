// Интерфейс и навигация: главный экран (модули), экран модуля (уроки), экран урока и итог.
// Данные уроков — js/lessons.js, проверка ответов и ход урока — js/check.js, прогресс — js/progress.js.
import { MODULES, moduleById, lessonById } from './lessons.js';
import { newSession, currentStep, currentIndex, submit, advance } from './check.js';
import { renderStepExercise } from './step-ui.js';
import { summary, nextStep, turnedToday } from './summary-ui.js';
import { sessionMemory } from './session-memory.js';
import { sessionTrack } from './session-bar.js';
import { soundSettingsCard } from './sound.js';
import { xid } from './lesson-cards.js';
import * as S from './srs.js';
import { getState, today } from './srs-store.js';
import { recordAnswer, isWeak, isUnsure } from './answer-log.js';
import { quickSettingsCard } from './quick-settings.js';
import * as P from './progress.js';
import * as EP from './everyday-progress.js';
import { renderWriteStep, renderCheck, renderSettings } from './letters-ui.js';
import { renderActivity } from './activity-ui.js';
import { renderToday, renderOffer, renderProgram, fillProgram } from './home-ui.js';
import { renderTurnaround } from './turnaround-ui.js';
import { cardSection } from './section-status.js';
import { watchLongText } from './long-text.js';
import * as Resume from './lesson-resume.js';
import { hasPre } from './precheck.js';
import { renderPrecheck } from './precheck-ui.js';
import { logActivity, getActivity } from './activity-store.js';
import { buzz } from './fx.js';
import { initPwa } from './pwa.js';
import { icon } from './icons.js';
import { backupSettingsCard } from './backup-ui.js';
import { disputesCard } from './disputes.js';
import { loadSpheres } from './topics.js';
import { tabOf } from './tabs.js';
import { h } from './dom.js';
import { markEnglish } from './theory.js';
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
const topicsUi = () => import('./topics-ui.js');
const firstUi = () => import('./first-ui.js');
const readingUi = () => import('./reading-ui.js');
const everydayUi = () => import('./everyday-ui.js');
const storyUi = () => import('./story-ui.js');
const coachUi = () => import('./coach-ui.js');

// Заранее: по касанию ссылки грузится её экран, остальные — по одному в простое, когда первый уже готов.
const SCREEN_UI = {
  progress: progressUi, checkpoint: checkpointUi, placement: placementUi, today: coachUi, quick: quickUi, review: reviewUi, w: wordsUi,
  irregular: verbsUi, g: verbsUi, dictation: dictUi, everyday: everydayUi, reading: readingUi, r: readingUi, story: storyUi, s: storyUi,
  my: myUi, phrases: phrasesUi, p: phrasesUi, depth: depthUi, i: idiomsUi, spheres: topicsUi,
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
  const queue = [...new Set(Object.values(SCREEN_UI))];
  const next = () => { const load = queue.shift(); if (load) load().catch(() => {}).then(() => idle(next)); };
  idle(next);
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

/** Экраны «Сегодня», «Курс» и «Практика» рисуются одним проходом, показывается выбранный. */
function renderRoot(tab = 'home') {
  const token = ++homeToken;
  for (const id of ROOTS) delete $('#' + id).dataset.ready;
  $('#today-date').textContent = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  renderProgram($('#modules'), MODULES, progress);
  if (!$('#today').firstChild) $('#today').replaceChildren(h('div', { class: 'card today skeleton', 'aria-hidden': 'true' }));
  setNav(tab);
  show(tab, kept[tab]);
  onTab = tab;
  renderActivity($('#goal-slot'), tab === 'home');
  renderTurnaround($('#turnaround'));
  fillHome(token, tab);
}

const NO_CARDS = 'Появится, когда вы выучите первые слова';

/** Вторая фаза главного экрана: подгружаем данные слов и идиом, рисуем «На сегодня», план и подписи модулей. */
async function fillHome(token, tab) {
  try {
    const { homePlan, allDone } = await import('./plan.js');
    const My = await import('./myphrases.js');
    if (token !== homeToken) return;
    My.syncNow();
    const due = S.dueCount(getState(), today());
    $('#review-summary').textContent = due ? 'Слова и фразы, которые пора вспомнить'
      : Object.keys(getState().cards).length ? allDone(getState(), today()) : NO_CARDS;
    $('#review-count').textContent = due || '';
    $('#my-summary').textContent = My.getCards().length ? My.countText(My.counts(My.getCards(), getState(), today())) : 'Фразы из ваших писем';
    const plan = homePlan(progress);
    const preview = plan.main && (plan.main.preview ?? (await import('./home-preview.js')).previewFor(plan.main));
    const V = await import('./irregular.js');
    if (token !== homeToken) return;
    renderToday($('#today'), plan, preview);
    renderOffer($('#today-foot'), plan.offer);
    const verbs = V.totalVerbs(), forms = ['глагол', 'глагола', 'глаголов'];
    fillProgram($('#modules'), { ...plan.sections, verbs: cardSection(S.stats(getState(), today(), 'g:'), verbs, forms) });
  } catch (e) { console.error(e); $('#today').replaceChildren(); }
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

// ---------- урок ----------
let session = null;
let memory = sessionMemory(); // ошибки и исправления этого занятия — для экрана итога
const track = sessionTrack('lesson-count');
$('#lesson .bar').append(track.el);

/** Ответ в уроке: ошибка становится карточкой повторения и возвращается через интервалы. */
function rememberAnswer(lesson, k, ok, info, source) {
  const id = xid(lesson.id, k);
  recordAnswer({ id, step: lesson.steps[k], lessonId: lesson.id, ok, info, source, apply: (state, o) => {
    if (!o.ok) S.grade(state, id, false, today());
    else if (o.weak && state.cards[id]) S.hold(state, id, today());
  } });
}

const PHASE_RETRY = 'Ещё раз упражнения, где были ошибки';

function startLesson(lesson) {
  const saved = Resume.restore(lesson, Resume.read()); // начатый урок продолжается с того же шага
  $('#lesson-title').textContent = lesson.title;
  $('#lesson-exit').setAttribute('href', `#/m/${lesson.module}`);
  // у уроков с входной проверкой пройденный и начатый урок идут сразу, остальные начинаются с предложения проверить себя
  if (!saved && hasPre(lesson) && !P.isDone(progress, lesson.id)) return startPrecheck(lesson);
  beginLesson(lesson, saved);
}

function beginLesson(lesson, saved = null) {
  session = saved ?? newSession(lesson);
  memory = sessionMemory();
  track.reset();
  $('#lesson-phase').textContent = PHASE_RETRY;
  show('lesson');
  renderStep();
}

/** Входная проверка: несколько упражнений урока без теории; всё верно — урок можно отметить пройденным. */
function startPrecheck(lesson) {
  const phase = $('#lesson-phase');
  show('lesson');
  phase.textContent = 'Входная проверка: без теории';
  track.reset();
  memory = sessionMemory();
  renderPrecheck($('#step'), {
    lesson,
    onAnswer: (k, ok, info) => { track.mark(ok || isWeak(info)); rememberAnswer(lesson, k, ok, info, 'pre'); },
    progress: (i, n, running) => {
      track.el.hidden = !running;
      if (running) track.set(i, n);
      phase.hidden = !running;
    },
    onStart: () => beginLesson(lesson),
    onKnown: () => finishKnown(lesson),
  });
}

function finishKnown(lesson) {
  P.markKnown(progress, lesson.id);
  save();
  showResult(lesson, { title: 'Урок отмечен пройденным', notes: ['Проверка без ошибок. Если захотите, пройдите урок с теорией ещё раз.'] });
}

function dock(label, onclick, props = {}) {
  return h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', onclick, ...props }, label));
}

function next() {
  advance(session);
  if (session.finished) finishSession();
  else { Resume.write(session); renderStep(); }
}

function renderStep() {
  const s = session, step = currentStep(s), host = $('#step');
  if (s.phase === 'retry' && s.i === 0) track.reset();
  track.el.hidden = false;
  track.set(s.i, s.queue.length);
  $('#lesson-phase').hidden = s.phase === 'main';
  host.replaceChildren();
  host.classList.remove('enter'); void host.offsetWidth; host.classList.add('enter'); // мягкое появление шага
  window.scrollTo(0, 0);

  if (step.goal === 'read') {
    const theory = h('div', { class: 'theory', html: step.text });
    markEnglish(theory);
    host.append(theory, dock('Дальше', next, { id: 'btn-next' }));
  } else if (step.goal === 'write') {
    renderWriteStep(host, { lesson: s.lesson, step, onNext: next });
  } else {
    renderStepExercise(host, { ...step, cardId: xid(s.lesson.id, currentIndex(s)) }, {
      onNext: next,
      wrongNote: s.phase === 'main' ? 'Это упражнение повторится в конце урока.' : null,
      onAnswer: (ok, info = {}) => {
        track.mark(ok || isWeak(info));
        memory.note(xid(s.lesson.id, currentIndex(s)), ok, info, { step });
        if (s.phase === 'main') rememberAnswer(s.lesson, currentIndex(s), ok, info, 'lesson'); // повтор в конце не считаем дважды
        submit(s, ok || isWeak(info), isUnsure(ok, info));
      },
    });
  }
}

function finishSession() {
  const lesson = session.lesson, n = session.mistakes;
  const total = lesson.steps.filter((s) => s.goal !== 'read' && s.goal !== 'write').length - session.unsure;
  Resume.clear(lesson.id);
  P.finishLesson(progress, lesson.id, n);
  save();
  logActivity({ lessons: 1 });
  showResult(lesson, {
    title: n === 0 ? 'Урок пройден без ошибок' : undefined, total, right: total - n,
    own: memory.own(), fixed: memory.fixed(), back: memory.back(getState(), today(), session.failed.map((k) => xid(lesson.id, k))),
  });
  if (n === 0) buzz([15, 30, 15]);
}

/** Итог урока; главная кнопка — следующий шаг с «Сегодня». */
function showResult(lesson, data) {
  const turned = turnedToday(memory.seen(), memory.fixedIds());
  summary({
    host: $('#result'), sub: `«${lesson.title}»`, turned, since: memory.startedAt, ...data, ids: { title: 'result-title' },
    next: nextStep().then((a) => a && { ...a, id: 'result-next' }),
    close: `#/m/${lesson.module}`,
    links: [{ label: 'К урокам', href: `#/m/${lesson.module}`, id: 'result-list' }, { label: 'Пройти заново', href: `#/l/${lesson.id}`, id: 'result-again' }],
  });
  show('result');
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

/** Экраны слов и идиом: подгрузить модуль и нарисовать (если ученик за это время не ушёл). */
async function lazyScreen(load, draw, tab = null) {
  const n = ++seq, hash = location.hash, host = $('#wscreen');
  pending(true);
  let mod = null;
  try { mod = await load(); } catch (e) { console.error(e); }
  if (n !== seq) return;
  setNav(tab);
  host.replaceChildren();
  show('wscreen');
  if (!mod) {
    host.append(h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/' }, icon('back'), 'Назад')),
      h('p', { class: 'sub', role: 'status' }, 'Не удалось открыть экран. Проверьте связь и попробуйте ещё раз.'));
  } else {
    const drawn = draw(mod, host, hash.split('/')[2]);
    // асинхронный рисунок (серия, диктант) ещё пуст: ждём, пока появится содержимое
    if (!host.firstChild) await drawn;
    if (n !== seq) return;
    focusHeading('wscreen');
  }
  pending(false);
  warmRest();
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
  if (kind === 's') return lazyScreen(storyUi, (m, host, id) => m.renderEpisode(host, id));
  if (kind === 'my') return lazyScreen(myUi, (m, host) => m.renderMy(host));
  if (kind === 'phrases') return lazyScreen(phrasesUi, (m, host) => m.renderPhrases(host));
  if (kind === 'p') return lazyScreen(phrasesUi, (m, host, deck) => m.startPhraseDeck(host, deck));
  if (kind === 'depth') return lazyScreen(depthUi, (m, host) => m.renderDepth(host));
  if (kind === 'i') return lazyScreen(idiomsUi, (m, host, deck) => m.startIdiomDeck(host, deck));
  if (kind === 'm' && id === 'idioms') return lazyScreen(idiomsUi, (m, host) => m.renderIdiomsModule(host));
  if (kind === 'm' && id === 'words') return lazyScreen(wordsUi, (m, host) => m.renderWordsModule(host));
  seq++; // дальше экраны, которые рисуются сразу: незаконченная загрузка больше не нужна
  pending(false);
  setNav(null);
  if (kind === 'm') {
    const m = moduleById(id);
    if (m && !m.soon) return renderModule(m);
  } else if (kind === 'l') {
    const l = lessonById(id);
    if (l) return startLesson(l);
  } else if (kind === 'check') {
    renderCheck($('#check'));
    return show('check');
  } else if (kind === 'settings') {
    renderSettings($('#settings'));
    // порядок групп: Тема, Сколько заданий в день, Быстрое занятие, Примеры к словам, Звуки ответов, Ваши данные
    $('#settings #goal-status').closest('.card').after(quickSettingsCard());
    const data = $('#data-group');
    data.before(soundSettingsCard());
    data.querySelector('p').after(backupSettingsCard());
    const disputes = disputesCard();
    if (disputes) data.append(disputes);
    return show('settings');
  }
  renderRoot('home');
}
for (const el of document.querySelectorAll('[data-icon]')) el.replaceChildren(icon(el.dataset.icon));
watchLongText($('#main'));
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
async function start() {
  try {
    const { isFirstRun, markOnboarded, wasOnboarded } = await import('./tracks.js');
    const act = Object.keys(getActivity().days ?? {}).length;
    if (!location.hash.replace('#', '').replace('/', '') && isFirstRun({ lessons: Object.keys(progress.lessons).length, cards: Object.keys(getState().cards).length, activeDays: act, shown: wasOnboarded() })) {
      markOnboarded();
      history.replaceState(null, '', '#/spheres/first');
    }
  } catch { /* без экрана первого запуска */ }
  route();
}
loadSpheres().then(start, start); // примеры выбранных сфер подгружаются до первого экрана
initPwa();
