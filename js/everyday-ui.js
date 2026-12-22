// Экраны «Повседневного английского»: блоки (#/everyday), сценарии блока (#/everyday/<блок>), сценарий (#/everyday/<блок>/<сценарий>)
// и его четыре части: слова, диалог, фразы, практика (…/<сценарий>/words|dialog|phrases|practice).
// Данные и карточки — js/everyday.js, озвучка — js/everyday-audio.js, ход колоды — js/deck-ui.js.
import { h, plural } from './dom.js';
import * as S from './srs.js';
import { getState, saveState, today } from './srs-store.js';
import * as E from './everyday.js';
import * as EP from './everyday-progress.js';
import * as LP from './progress.js';
import { lessonById } from './lessons.js';
import { decks as phraseDecks, deckProgress } from './phrases.js';
import { newSession, currentStep, currentIndex, submit, advance } from './check.js';
import { renderStepExercise } from './step-ui.js';
import { recordAnswer, isWeak, isUnsure } from './answer-log.js';
import { runDeck, bar } from './deck-ui.js';
import { summary, nextStep, turnedToday } from './summary-ui.js';
import { sessionMemory } from './session-memory.js';
import { sessionBar } from './session-bar.js';
import { exampleEl, speakButton } from './exercise-ui.js';
import { hasDialogAudio, playDialog, stopAudio, RATES } from './everyday-audio.js';
import { canSpeak, watchVoice } from './speak.js';
import { shuffle } from './words.js';
import { logActivity } from './activity-store.js';
import { icon } from './icons.js';

const ROOT = '#/everyday';
const nWords = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
const nPhrases = (n) => `${n} ${plural(n, 'фраза', 'фразы', 'фраз')}`;
const nScenarios = (n) => `${n} ${plural(n, 'сценарий', 'сценария', 'сценариев')}`;
const nSteps = (n) => `${n} ${plural(n, 'задание', 'задания', 'заданий')}`;
const href = (...p) => [ROOT, ...p].join('/');

const loadProg = () => { try { return EP.load(localStorage.getItem(EP.KEY)); } catch { return EP.fresh(); } };
const saveProg = (p) => { try { localStorage.setItem(EP.KEY, JSON.stringify(p)); } catch { /* localStorage недоступен */ } };
const loadLessons = () => { try { return LP.load(localStorage.getItem(LP.KEY)); } catch { return LP.fresh(); } };

/** Если все четыре части сценария пройдены, запомнить это (счётчик на экране «Общего английского» читает сохранённое). */
function settle(prog, sc) {
  if (E.partsCount(E.partsDone(prog, getState(), sc)) === E.PARTS.length && !EP.isDone(prog, sc.id)) { EP.markDone(prog, sc.id, today()); saveProg(prog); }
}

const rowIco = (done, n) => h('span', { class: 'ico', 'aria-hidden': 'true' }, done ? icon('check') : String(n));
const section = (title, ...kids) => h('section', { class: 'sec-box' }, h('h3', { class: 'sec' }, title), ...kids);

/** Точка входа: разбирает адрес и рисует нужный экран. */
export function renderEveryday(host, hash) {
  stopAudio();
  const [bid, scid, part] = hash.split('/').slice(2);
  const b = E.blockById(bid), sc = E.scenarioById(scid);
  if (!b) return renderBlocks(host);
  if (!sc || sc.block !== b.id) return renderBlock(host, b);
  const view = { words: renderWords, dialog: renderDialog, phrases: renderPhrases, practice: renderPractice }[part];
  return (view ?? renderScenario)(host, b, sc);
}

// ---------- блоки ----------
function renderBlocks(host) {
  const prog = loadProg(), state = getState();
  host.replaceChildren(bar('#/m/general', 'Повседневный английский'), h('h2', {}, 'Сценарии'),
    h('p', { class: 'sub' }, 'Быт, поездки и общение: сценарии с диалогами, словами и практикой.'));
  const box = h('div', { class: 'list', 'data-list': 'blocks' });
  E.BLOCKS.forEach((b, i) => {
    const { done, total } = E.blockProgress(prog, state, b);
    box.append(h('a', { class: `row${total && done === total ? ' done' : ''}`, href: href(b.id), 'data-block': b.id },
      rowIco(total && done === total, i + 1),
      h('span', { class: 'txt' }, h('b', {}, b.title), h('small', {}, b.summary)),
      h('span', { class: 'end' }, total ? `${done} из ${total}` : 'скоро')));
  });
  host.append(box);
}

// ---------- сценарии блока ----------
function renderBlock(host, b) {
  const prog = loadProg(), state = getState(), lessonsProg = loadLessons();
  host.replaceChildren(bar(ROOT, 'Сценарии'), h('h2', {}, b.title), h('p', { class: 'sub' }, b.summary));
  if (b.scenarios.length) {
    const box = h('div', { class: 'list', 'data-list': 'scenarios' });
    b.scenarios.forEach((sc, i) => {
      const n = E.partsCount(E.partsDone(prog, state, sc)), all = n === E.PARTS.length;
      box.append(h('a', { class: `row${all ? ' done' : ''}`, href: href(b.id, sc.id), 'data-scenario': sc.id },
        rowIco(all, i + 1),
        h('span', { class: 'txt' }, h('b', {}, sc.title), h('small', {}, sc.summary)),
        h('span', { class: 'end' }, all ? null : n ? `${n} из ${E.PARTS.length}` : null)));
    });
    host.append(box);
  } else {
    host.append(h('p', { class: 'soon-note', id: 'soon' }, 'Сценарии этого блока скоро появятся.'));
  }
  const lessons = b.extra.lessons.map(lessonById).filter(Boolean);
  if (lessons.length) {
    host.append(section('Дополнительные уроки', h('div', { class: 'list', 'data-list': 'extra-lessons' }, ...lessons.map((l) => {
      const done = LP.isDone(lessonsProg, l.id);
      return h('a', { class: `row${done ? ' done' : ''}`, href: `#/l/${l.id}`, 'data-lesson': l.id },
        rowIco(done, '·'), h('span', { class: 'txt' }, h('b', {}, l.title), h('small', {}, l.summary)),
        h('span', { class: 'end' }, done ? 'пройден' : `${l.steps.length} шагов`));
    }))));
  }
  const decks = phraseDecks().filter((d) => b.extra.situations.includes(d.id));
  if (decks.length) {
    host.append(section('Фразы', h('div', { class: 'list', 'data-list': 'extra-phrases' }, ...decks.map((d) => {
      const p = deckProgress(state, d);
      return h('a', { class: `row${p.introduced === p.total ? ' done' : ''}`, href: `#/p/${d.id}`, 'data-deck': d.id },
        rowIco(p.introduced === p.total, '·'), h('span', { class: 'txt' }, h('b', {}, d.title), h('small', {}, nPhrases(d.ids.length))),
        h('span', { class: 'end' }, p.introduced ? `выучено ${p.learned} из ${p.total}` : null));
    }))));
  }
}

// ---------- сценарий ----------
const PART_SUB = {
  words: (sc) => nWords(sc.vocab.length),
  dialog: () => 'Послушать и ответить на вопросы',
  phrases: (sc) => nPhrases(sc.functional.length),
  practice: (sc) => nSteps(sc.steps.length),
};

function renderScenario(host, b, sc) {
  const prog = loadProg(), state = getState();
  const done = E.partsDone(prog, state, sc), all = E.partsCount(done) === E.PARTS.length;
  settle(prog, sc);
  host.replaceChildren(bar(href(b.id), b.title), h('h2', {}, sc.title), h('p', { class: 'sub' }, sc.summary));
  const nextPart = E.PARTS.find((p) => !done[p.id]);
  host.append(h('p', { class: 'note-line', id: 'scenario-note' }, all
    ? 'Все части пройдены. Слова и фразы вернутся в повторении.'
    : 'Четыре части, около 15 минут. Можно остановиться и вернуться.'));
  const box = h('div', { class: 'list', 'data-list': 'parts' });
  E.PARTS.forEach((p, i) => {
    box.append(h('a', { class: `row${done[p.id] ? ' done' : ''}${p === nextPart ? ' next' : ''}`, href: href(b.id, sc.id, p.id), 'data-part': p.id },
      rowIco(done[p.id], i + 1),
      h('span', { class: 'txt' }, h('b', {}, p.title), h('small', {}, PART_SUB[p.id](sc))),
      h('span', { class: 'end' }, p.id === 'practice' && prog.scenarios[sc.id]?.practice === 3 ? 'без ошибок' : null)));
  });
  host.append(box);
}

/** Ссылка на следующую часть сценария (или к списку частей после последней). */
const nextOf = (b, sc, part) => {
  const i = E.PARTS.findIndex((p) => p.id === part), nxt = E.PARTS[i + 1];
  return nxt ? { href: href(b.id, sc.id, nxt.id), label: `Дальше: ${nxt.title.toLowerCase()}` } : null;
};

// ---------- слова ----------
export function vocabCard(it) {
  return h('div', { class: 'xcard wcard enter' },
    h('div', { class: 'stem' }, h('span', { class: 'stem-text', lang: 'en' }, it.en), speakButton(it.en, 'Произнести')),
    h('p', { class: 'wc-ru' }, it.ru),
    h('div', { class: 'wc-exbox' }, exampleEl(it, 'wc-ex', E.findEn(it.ex, it.en)), speakButton(it.ex, 'Прослушать пример'), h('p', { class: 'wc-exru' }, it.exRu)));
}
export function phraseCard(it) {
  const card = h('div', { class: 'xcard wcard enter' },
    h('div', { class: 'stem' }, h('span', { class: 'stem-text phrase-text', lang: 'en' }, it.en), speakButton(it.en, 'Произнести')),
    h('p', { class: 'wc-ru' }, it.ru));
  if (it.note) card.append(h('p', { class: 'note' }, it.note));
  return card;
}

function renderWords(host, b, sc) {
  const ids = sc.vocab.map((v) => v.key), kinds = ['en-ru', 'cloze', 'ru-en'];
  runDeck(host, {
    title: `${sc.title}: слова`, backHref: href(b.id, sc.id), ids, intro: (id) => vocabCard(E.getItem(id)),
    rounds: [shuffle(ids).map((id, i) => ({ id, kind: kinds[i % kinds.length] }))],
    make: (id, kind) => E.makeExercise(id, kind),
    next: nextOf(b, sc, 'words'), unit: nWords,
  });
}

function renderPhrases(host, b, sc) {
  const ids = sc.functional.map((f) => f.key);
  runDeck(host, {
    title: `${sc.title}: фразы`, backHref: href(b.id, sc.id), ids, intro: (id) => phraseCard(E.getItem(id)),
    rounds: [shuffle(ids).map((id) => ({ id, kind: 'ru-en' })), shuffle(ids).map((id) => ({ id, kind: 'typed' }))],
    make: (id, kind) => (kind === 'typed' ? E.typedExercise(id) : E.makeExercise(id, kind)),
    next: nextOf(b, sc, 'phrases'), unit: nPhrases,
  });
}

// ---------- диалог ----------
/** Кнопки «Слушать» и «Медленно»; во время игры нажатая кнопка работает как «Стоп». onLine(i) — какая реплика звучит сейчас. */
function audioControls(lines, onLine) {
  let stop = null, active = null;
  const buttons = {};
  const label = { normal: 'Слушать', slow: 'Медленно' };
  const reset = () => { stop = null; active = null; for (const [k, btn] of Object.entries(buttons)) { btn.textContent = label[k]; btn.setAttribute('aria-pressed', 'false'); } onLine(-1); };
  const start = (kind) => {
    const was = active;
    stop?.();
    if (was === kind) return;
    active = kind;
    buttons[kind].textContent = 'Стоп';
    buttons[kind].setAttribute('aria-pressed', 'true');
    stop = playDialog(lines, RATES[kind], { onLine, onEnd: () => { if (active === kind) reset(); } });
  };
  for (const kind of ['normal', 'slow']) {
    buttons[kind] = h('button', { type: 'button', class: 'btn', id: kind === 'normal' ? 'dlg-play' : 'dlg-slow', 'aria-pressed': 'false', onclick: () => start(kind) }, label[kind]);
  }
  return h('div', { class: 'dlg-audio' }, buttons.normal, buttons.slow);
}

function renderDialog(host, b, sc) {
  const d = sc.dialog;
  const body = h('div', { id: 'dlg-body' });
  host.replaceChildren(bar(href(b.id, sc.id), 'Сценарий'), h('h2', {}, 'Диалог'), h('p', { class: 'sub', id: 'dlg-setting' }, d.setting), body);
  const dockLink = (to, label, id) => h('div', { class: 'dock' }, h('a', { class: 'btn primary', href: to, id }, label));
  const dockBtn = (label, onclick, id) => h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id, onclick }, label));

  function listen() {
    stopAudio();
    const controls = audioControls(d.lines, () => {});
    const without = h('div', {}); // без голоса: пояснение и текст под кнопками, выше ничего не сдвигается
    body.replaceChildren(h('p', { class: 'dlg-hint' }, 'Послушайте диалог без текста, потом ответьте на вопросы. Можно слушать сколько нужно.'),
      controls, without, dockBtn('К вопросам', () => questions(), 'btn-questions'));
    window.scrollTo(0, 0);
    watchVoice(controls, (ok) => {
      for (const b of controls.children) b.disabled = !ok;
      without.replaceChildren(...(ok === false ? [h('p', { class: 'dlg-hint', id: 'dlg-novoice' },
        'На этом устройстве нет английской озвучки, поэтому диалог можно прочитать. Потом ответьте на вопросы.'), plainText()] : []));
    });
  }

  /** Текст диалога без перевода и без звука. */
  function plainText() {
    return h('ol', { class: 'dlg', id: 'dlg-text', 'aria-label': 'Текст диалога' },
      ...d.lines.map(([who, en], i) => h('li', { class: `dlg-line who-${who.toLowerCase()}`, 'data-line': i }, h('div', { class: 'dlg-main' }, h('span', { class: 'dlg-text', lang: 'en' }, en)))));
  }

  function questions(i = 0) {
    stopAudio();
    window.scrollTo(0, 0);
    if (i >= d.questions.length) return finishQuestions();
    const inner = h('div', { class: 'enter' });
    body.replaceChildren(h('p', { class: 'phase', id: 'dlg-q-count' }, `Вопрос ${i + 1} из ${d.questions.length}`),
      hasDialogAudio() ? audioControls(d.lines, () => {}) : null, inner);
    renderStepExercise(inner, d.questions[i], { onAnswer: () => {}, onNext: () => questions(i + 1), last: i === d.questions.length - 1 });
  }

  function finishQuestions() {
    const prog = loadProg();
    EP.markDialog(prog, sc.id, today());
    saveProg(prog);
    settle(prog, sc);
    logActivity({ lessons: 1 });
    text();
  }

  function text() {
    const nxt = nextOf(b, sc, 'dialog'), audio = hasDialogAudio();
    const list = h('ol', { class: 'dlg', id: 'dlg-text', 'aria-label': 'Текст диалога' });
    const rows = d.lines.map(([who, en, ru], i) => {
      const tr = h('p', { class: 'dlg-ru', hidden: true }, ru);
      const line = h('button', { type: 'button', class: 'dlg-text', 'aria-expanded': 'false', onclick: () => {
        tr.hidden = !tr.hidden;
        line.setAttribute('aria-expanded', String(!tr.hidden));
      } }, h('span', { lang: 'en' }, en));
      const speakOne = audio ? h('button', { type: 'button', class: 'speak', 'aria-label': 'Прослушать реплику', onclick: () => playDialog([[who, en]], RATES.normal) }, icon('sound')) : null;
      return h('li', { class: `dlg-line who-${who.toLowerCase()}`, 'data-line': i }, h('div', { class: 'dlg-main' }, line, speakOne), tr);
    });
    list.append(...rows);
    const mark = (i) => rows.forEach((r, k) => r.classList.toggle('playing', k === i));
    body.replaceChildren(
      h('p', { class: 'dlg-hint' }, 'Нажмите на реплику, чтобы увидеть перевод.'),
      audio ? audioControls(d.lines, mark) : null, list,
      dockLink(nxt.href, nxt.label, 'btn-next-part'));
    window.scrollTo(0, 0);
  }

  if (canSpeak()) return listen();
  // без озвучки диалог сначала читается, потом идут вопросы
  body.replaceChildren(h('p', { class: 'dlg-hint' }, 'На этом устройстве нет английской озвучки, поэтому диалог можно прочитать. Потом ответьте на вопросы.'),
    plainText(), dockBtn('К вопросам', () => questions(), 'btn-questions'));
}

// ---------- практика ----------
function renderPractice(host, b, sc) {
  const lesson = { id: sc.id, steps: sc.steps };
  const session = newSession(lesson);
  const body = h('div', { id: 'w-step' });
  const track = sessionBar(href(b.id, sc.id), 'w-count');
  let phase = 'main';
  host.replaceChildren(track.header, h('h2', { class: 'sr-only' }, `${sc.title}: практика`), body);

  /** Ошибка в упражнении становится карточкой повторения «e:<сценарий>:s<номер шага>». */
  const remember = (k, ok, info) => {
    const id = E.sid(sc.id, k);
    recordAnswer({ id, step: sc.steps[k], lessonId: sc.id, ok, info, source: 'everyday', apply: (state, o) => {
      if (!o.ok) S.grade(state, id, false, today());
      else if (o.weak && state.cards[id]) S.hold(state, id, today());
    } });
  };
  const memory = sessionMemory();
  const next = () => { advance(session); render(); };

  function render() {
    if (session.finished) return finish();
    const step = currentStep(session);
    if (phase !== session.phase) { phase = session.phase; track.reset(); }
    track.set(session.i, session.queue.length);
    window.scrollTo(0, 0);
    body.replaceChildren();
    if (session.phase !== 'main') body.append(h('p', { class: 'phase' }, 'Ещё раз упражнения, где были ошибки'));
    if (step.goal === 'read') {
      body.append(h('div', { class: 'theory', html: step.text }), h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: next }, 'Дальше')));
      return;
    }
    const inner = h('div', { class: 'enter' });
    body.append(inner);
    renderStepExercise(inner, step, {
      onNext: next,
      wrongNote: session.phase === 'main' ? 'Это упражнение повторится в конце.' : null,
      onAnswer: (ok, info = {}) => {
        track.mark(ok || isWeak(info));
        memory.note(E.sid(sc.id, currentIndex(session)), ok, info, { step });
        if (session.phase === 'main') remember(currentIndex(session), ok, info);
        submit(session, ok || isWeak(info), isUnsure(ok, info));
      },
    });
  }

  function finish() {
    const prog = loadProg();
    const n = session.mistakes;
    EP.markPractice(prog, sc.id, n);
    saveProg(prog);
    settle(prog, sc);
    logActivity({ lessons: 1 });
    const total = sc.steps.filter((s) => s.goal !== 'read' && s.goal !== 'write').length - session.unsure;
    summary({
      host, since: memory.startedAt, own: memory.own(), sub: `Практика: ${sc.title}`, total, right: total - n, ids: { title: 'practice-done' },
      fixed: memory.fixed(), back: memory.back(getState(), today(), session.failed.map((k) => E.sid(sc.id, k))),
      turned: turnedToday(memory.seen(), memory.fixedIds()),
      next: nextStep(), close: href(b.id, sc.id),
      links: [{ label: 'К сценарию', href: href(b.id, sc.id) }, { label: `К блоку «${b.title}»`, href: href(b.id) }],
    });
  }
  render();
}
