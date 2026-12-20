// Интерфейс и навигация: главный экран (модули), экран модуля (уроки), экран урока и итог.
// Данные уроков — js/lessons.js, проверка ответов и ход урока — js/check.js, прогресс — js/progress.js.
import { MODULES, moduleById, lessonById } from './lessons.js';
import { checkOrder, checkChoice, correctText, capFirst, newSession, currentStep, submit, advance } from './check.js';
import * as P from './progress.js';
import { renderWriteStep, renderCheck, renderSettings } from './letters-ui.js';
import { renderActivity, planEl } from './activity-ui.js';
import { logActivity } from './activity-store.js';
import { confetti, buzz } from './fx.js';
import { initPwa } from './pwa.js';
import { icon, moduleIcon } from './icons.js';
// Данные слов и идиом (сотни карточек) нужны только на их экранах и в блоке «На сегодня»: грузим по требованию, после первой отрисовки.
const wordsUi = () => import('./words-ui.js');
const idiomsUi = () => import('./idioms-ui.js');
const reviewUi = () => import('./review-ui.js');
const progressUi = () => import('./progress-ui.js');
const verbsUi = () => import('./irregular-ui.js');

const $ = (sel) => document.querySelector(sel);

/** Создать элемент: h('button', { class: 'tok', onclick }, 'текст', ...). Текст вставляется как текст, не как HTML. */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; // только для собственных данных уроков
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids) if (kid != null) el.append(kid);
  return el;
}

// ---------- прогресс ----------
let progress = P.fresh();
try { progress = P.load(localStorage.getItem(P.KEY)); } catch { /* localStorage недоступен — работаем без сохранения */ }
const save = () => { try { localStorage.setItem(P.KEY, JSON.stringify(progress)); } catch { /* ignore */ } };

const starsEl = (n) => {
  const el = h('span', { class: 'mini-stars', 'aria-label': `Звёзд: ${n} из 3` });
  for (let i = 0; i < 3; i++) el.append(h('span', { class: i < n ? '' : 'off', 'aria-hidden': 'true' }, '★'));
  return el;
};
const plural = (n, one, few, many) => {
  const m = n % 100, d = n % 10;
  return m > 10 && m < 15 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many;
};

// ---------- экраны ----------
const SCREENS = ['home', 'module', 'lesson', 'result', 'wscreen', 'check', 'settings'];
function show(name) {
  for (const s of SCREENS) $('#' + s).hidden = s !== name;
  window.scrollTo(0, 0);
  focusHeading(name);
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
function renderHome() {
  const token = ++homeToken;
  const home = $('#home');
  delete home.dataset.ready;
  renderActivity($('#streak-slot'), $('#goal-slot'));
  const box = $('#modules');
  box.replaceChildren();
  for (const m of MODULES) {
    if (m.soon) {
      box.append(h('div', { class: 'row soon', 'data-module': m.id },
        h('span', { class: 'ico' }, moduleIcon(m.id)),
        h('span', { class: 'txt' }, h('b', {}, m.title), h('small', {}, m.summary)),
        h('span', { class: 'badge' }, 'скоро')));
      continue;
    }
    const st = P.moduleStats(progress, m.lessons.map((l) => l.id));
    box.append(h('a', { class: 'row', href: `#/m/${m.id}`, 'data-module': m.id },
      h('span', { class: 'ico' }, moduleIcon(m.id)),
      h('span', { class: 'txt' }, h('b', {}, m.title), h('small', {}, m.summary)),
      h('span', { class: 'end', 'data-badge': m.id }, m.id === 'words' || m.id === 'idioms' ? '…' : `${st.done} / ${st.total}`)));
  }
  $('#today').replaceChildren(h('div', { class: 'card today skeleton', 'aria-hidden': 'true' }));
  show('home');
  fillHome(token);
}

/** Вторая фаза главного экрана: подгружаем данные слов и идиом, рисуем «На сегодня», план и подписи модулей. */
async function fillHome(token) {
  try {
    const [R, W, I, plan] = await Promise.all([reviewUi(), wordsUi(), idiomsUi(), import('./plan.js')]);
    if (token !== homeToken) return;
    const set = (id, text) => { const e = document.querySelector(`[data-badge="${id}"]`); if (e) e.textContent = text; };
    set('words', W.wordsBadge()); set('idioms', I.idiomsBadge());
    R.renderToday($('#today'), plan.homePlan(progress), planEl);
  } catch { $('#today').replaceChildren(); }
  if (token === homeToken) $('#home').dataset.ready = '1';
}

function renderModule(m) {
  $('#module-title').textContent = m.title;
  $('#module-sub').textContent = m.summary;
  const st = P.moduleStats(progress, m.lessons.map((l) => l.id));
  $('#module-meter').style.width = `${(st.done / st.total) * 100}%`;
  $('#module-stats').textContent = `Пройдено ${st.done} из ${st.total} ${plural(st.total, 'урока', 'уроков', 'уроков')} · звёзды ${st.stars} из ${st.maxStars}`;
  const box = $('#lessons');
  box.replaceChildren();
  for (const [n, l] of m.lessons.entries()) {
    const done = P.isDone(progress, l.id);
    box.append(h('a', { class: `row${done ? ' done' : ''}`, href: `#/l/${l.id}`, 'data-lesson': l.id },
      h('span', { class: 'ico', 'aria-hidden': 'true' }, done ? icon('check') : String(n + 1)),
      h('span', { class: 'txt' }, h('b', {}, l.title), h('small', {}, l.summary)),
      h('span', { class: 'end' }, done ? starsEl(P.starsOf(progress, l.id)) : `${l.steps.length} шагов`)));
  }
  if (m.id === 'grammar') box.prepend(h('a', { class: 'row', href: '#/irregular', id: 'verbs-link' },
    h('span', { class: 'ico', 'aria-hidden': 'true' }, icon('words')),
    h('span', { class: 'txt' }, h('b', {}, 'Неправильные глаголы'), h('small', {}, 'Карточки с повторением: три формы'))));
  show('module');
}

// ---------- урок ----------
let session = null;

function startLesson(lesson) {
  session = newSession(lesson);
  $('#lesson-title').textContent = lesson.title;
  $('#lesson-exit').setAttribute('href', `#/m/${lesson.module}`);
  show('lesson');
  renderStep();
}

function dock(label, onclick, props = {}) {
  return h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', onclick, ...props }, label));
}

function next() {
  advance(session);
  if (session.finished) finishSession();
  else renderStep();
}

function feedback(step, ok) {
  buzz(ok ? 10 : [30, 40, 30]);
  const box = h('div', { class: `feedback ${ok ? 'right' : 'wrong'}`, id: 'feedback', role: 'status', 'aria-live': 'polite' },
    h('p', { class: 'verdict' }, ok ? 'Верно!' : 'Не совсем.'));
  if (!ok) box.append(h('p', { class: 'correct' }, `Правильно: ${correctText(step)}`));
  box.append(h('p', {}, step.explain));
  if (!ok && session.phase === 'main') box.append(h('p', { class: 'sub' }, 'Это упражнение повторим в конце урока.'));
  return box;
}

function renderStep() {
  const s = session, step = currentStep(s), host = $('#step');
  $('#lesson-meter').style.width = `${(s.i / s.queue.length) * 100}%`;
  $('#lesson-count').textContent = `${s.i + 1} / ${s.queue.length}`;
  $('#lesson-phase').hidden = s.phase === 'main';
  host.replaceChildren();
  host.classList.remove('enter'); void host.offsetWidth; host.classList.add('enter'); // мягкое появление шага
  window.scrollTo(0, 0);

  if (step.goal === 'read') {
    const theory = h('div', { class: 'theory', html: step.text });
    for (const el of theory.querySelectorAll('.ex li, i')) el.setAttribute('lang', 'en'); // примеры в теории — английский текст
    host.append(theory, dock('Дальше', next, { id: 'btn-next' }));
  } else if (step.goal === 'choose' || step.goal === 'fix') {
    renderChoice(host, step);
  } else if (step.goal === 'order') {
    renderOrder(host, step);
  } else if (step.goal === 'write') {
    renderWriteStep(host, { lesson: s.lesson, step, onNext: next });
  }
}

function answered(host, step, ok) {
  submit(session, ok);
  host.append(feedback(step, ok), dock('Дальше', next, { id: 'btn-next' }));
  $('#btn-next').focus({ preventScroll: true });
  $('#feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function renderChoice(host, step) {
  if (step.goal === 'fix') {
    host.append(h('p', { class: 'task' }, 'Найдите ошибку и выберите исправленное предложение'),
      h('p', { class: 'wrong-sentence', lang: 'en' }, step.bad));
  } else {
    host.append(h('p', { class: 'task' }, step.text));
  }
  const opts = h('div', { class: 'opts' });
  step.options.forEach((text, i) => {
    opts.append(h('button', {
      type: 'button', class: 'opt', 'data-i': i, lang: 'en',
      onclick: () => {
        const ok = checkChoice(step, i);
        for (const b of opts.children) {
          b.disabled = true;
          const bi = Number(b.dataset.i);
          if (bi === step.answer) b.classList.add('right');
          else if (bi === i) b.classList.add('wrong');
        }
        answered(host, step, ok);
      },
    }, text));
  });
  host.append(opts);
}

function renderOrder(host, step) {
  const picked = []; // индексы слов из step.words в порядке ученика
  let locked = false;
  const answer = h('div', { class: 'answer', id: 'answer', lang: 'en', 'aria-label': 'Ваше предложение' });
  const bank = h('div', { class: 'bank', id: 'bank', lang: 'en', 'aria-label': 'Слова' });
  const check = h('button', { type: 'button', class: 'btn primary', id: 'btn-check', disabled: true, onclick: onCheck }, 'Проверить');
  const dockEl = h('div', { class: 'dock' }, check);

  function draw() {
    // Первое слово собранного предложения показываем с заглавной, в конце — знак препинания
    answer.replaceChildren(...picked.map((wi, pos) => h('button', {
      type: 'button', class: 'tok', 'data-w': wi, disabled: locked,
      onclick: () => { picked.splice(picked.indexOf(wi), 1); draw(); },
    }, pos === 0 ? capFirst(step.words[wi]) : step.words[wi])));
    if (picked.length) answer.append(h('span', { class: 'end-mark', 'aria-hidden': 'true' }, step.end));
    bank.replaceChildren(...step.words.map((w, wi) => (picked.includes(wi)
      ? h('span', { class: 'tok ghost', 'aria-hidden': 'true' }, w)
      : h('button', { type: 'button', class: 'tok', 'data-w': wi, disabled: locked, onclick: () => { picked.push(wi); draw(); } }, w))));
    check.disabled = picked.length !== step.words.length;
  }
  function onCheck() {
    locked = true;
    const ok = checkOrder(step, picked.map((wi) => step.words[wi]));
    answer.classList.add(ok ? 'right' : 'wrong');
    draw();
    dockEl.remove();
    answered(host, step, ok);
  }

  host.append(
    h('p', { class: 'task' }, 'Составьте предложение', h('span', { class: 'ru' }, step.ru)),
    answer, bank, dockEl);
  draw();
}

function finishSession() {
  const lesson = session.lesson, m = moduleById(lesson.module);
  const stars = P.finishLesson(progress, lesson.id, session.mistakes);
  save();
  logActivity({ lessons: 1 });
  const n = session.mistakes;
  const box = $('#result-stars');
  box.replaceChildren(...[0, 1, 2].map((i) => h('span', { class: i < stars ? '' : 'off', 'aria-hidden': 'true' }, '★')));
  box.setAttribute('aria-label', `Звёзд: ${stars} из 3`);
  $('#result-title').textContent = n === 0 ? 'Без ошибок!' : 'Урок пройден';
  $('#result-text').textContent = n === 0
    ? `«${lesson.title}»: всё с первого раза.`
    : `«${lesson.title}»: ${n} ${plural(n, 'ошибка', 'ошибки', 'ошибок')} с первого раза. Можно пройти ещё раз и получить больше звёзд.`;
  const i = m.lessons.findIndex((l) => l.id === lesson.id);
  const nxt = m.lessons[i + 1];
  const nextBtn = $('#result-next');
  nextBtn.hidden = !nxt;
  if (nxt) { nextBtn.setAttribute('href', `#/l/${nxt.id}`); nextBtn.textContent = `Дальше: ${nxt.title}`; }
  $('#result-again').setAttribute('href', `#/l/${lesson.id}`);
  $('#result-list').setAttribute('href', `#/m/${m.id}`);
  $('#lesson-meter').style.width = '100%';
  show('result');
  if (n === 0) { confetti(); buzz([15, 30, 15]); }
}

// ---------- маршруты ----------
/** Экраны слов и идиом: показать заглушку сразу, данные подгрузить, потом нарисовать (если ученик за это время не ушёл). */
async function lazyScreen(load, draw) {
  const hash = location.hash, host = $('#wscreen');
  host.replaceChildren(h('p', { class: 'sub', role: 'status' }, 'Загрузка…'));
  show('wscreen');
  const mod = await load();
  if (location.hash !== hash) return;
  draw(mod, host, hash.split('/')[2]);
  focusHeading('wscreen');
}

function route() {
  const [, kind, id] = location.hash.split('/');
  if (kind === 'progress') return lazyScreen(progressUi, (m, host, id) => m.renderProgress(host, id));
  if (kind === 'review') return lazyScreen(reviewUi, (m, host) => m.startReview(host));
  if (kind === 'w') return lazyScreen(wordsUi, (m, host, deck) => m.startDeck(host, deck));
  if (kind === 'irregular') return lazyScreen(verbsUi, (m, host) => m.renderIrregular(host));
  if (kind === 'g') return lazyScreen(verbsUi, (m, host, deck) => m.startVerbDeck(host, deck));
  if (kind === 'i') return lazyScreen(idiomsUi, (m, host, deck) => m.startIdiomDeck(host, deck));
  if (kind === 'm' && id === 'idioms') return lazyScreen(idiomsUi, (m, host) => m.renderIdiomsModule(host));
  if (kind === 'm' && id === 'words') return lazyScreen(wordsUi, (m, host) => m.renderWordsModule(host));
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
    return show('settings');
  }
  renderHome();
}
for (const el of document.querySelectorAll('[data-icon]')) el.replaceChildren(icon(el.dataset.icon));
window.addEventListener('hashchange', route);
// «Пройти заново»: адрес тот же, hashchange не сработает — запускаем вручную
$('#result').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
});
$('#wscreen').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
});
route();
initPwa();
