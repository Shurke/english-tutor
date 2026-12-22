// Экран урока: шаги, входная проверка и итог. Грузится, когда урок открывают (или заранее, в простое).
import { newSession, currentStep, currentIndex, submit, advance } from './check.js';
import { renderStepExercise } from './step-ui.js';
import { summary, nextStep, turnedToday } from './summary-ui.js';
import { sessionMemory } from './session-memory.js';
import { sessionTrack } from './session-bar.js';
import { xid } from './lesson-cards.js';
import * as S from './srs.js';
import { today, getState } from './srs-store.js';
import { recordAnswer, isWeak, isUnsure } from './answer-log.js';
import * as P from './progress.js';
import * as Resume from './lesson-resume.js';
import { renderWriteStep } from './letters-ui.js';
import { hasPre } from './precheck.js';
import { renderPrecheck } from './precheck-ui.js';
import { logActivity } from './activity-store.js';
import { buzz } from './fx.js';
import { markEnglish } from './theory.js';
import { h } from './dom.js';

const $ = (sel) => document.querySelector(sel);
let progress, save, show; // из js/app.js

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

export function startLesson(lesson, app) {
  ({ progress, save, show } = app);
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
    // total 0 — все ответы неуверенные: счёта нет, строки «0 из 0» тоже
    title: n === 0 && total ? 'Урок пройден без ошибок' : undefined, total, right: total - n,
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
