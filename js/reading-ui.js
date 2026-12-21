// Экраны «Чтение»: список текстов (#/reading) и один текст (#/r/<id>): чтение с переводом по нажатию, вопросы, резюме.
// Логика, данные и карточки ошибок — js/reading.js. Слова — в «Мои фразы» через openAddForm из js/myphrases-ui.js.
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import { canSpeak, speak } from './speak.js';
import { renderStepExercise } from './step-ui.js';
import { getState, saveState, today } from './srs-store.js';
import { logActivity } from './activity-store.js';
import { openAddForm } from './myphrases-ui.js';
import { analyze } from './writecheck.js';
import { analysisView } from './letters-ui.js';
import * as R from './reading.js';
import * as S from './srs.js';

const back = (href, label) => h('header', { class: 'bar' }, h('a', { class: 'back', href, 'aria-label': 'Назад' }, icon('back'), label));
const words = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
let progress = R.readProgress();
const save = () => R.saveProgress(progress);

// ---------- список ----------
export function renderReading(host) {
  progress = R.readProgress();
  host.replaceChildren(back('#/course', 'Курс'), h('h2', {}, 'Чтение'),
    h('p', { class: 'sub', id: 'rd-lead' }, 'Деловые тексты: письма, отчёты, записки. После каждого — вопросы и резюме своими словами.'));
  for (const level of R.LEVELS) {
    const s = R.levelStats(progress, level.id);
    host.append(h('h3', { class: 'sec rd-level', 'data-level': level.id }, level.title, h('span', { class: 'sub small' }, `прочитано ${s.read} из ${s.total}`)),
      h('div', { class: 'list', 'data-list': level.id }, ...R.textsOf(level.id).map((t) => {
        const d = progress.done[t.id];
        return h('a', { class: 'row', href: `#/r/${t.id}`, 'data-text': t.id },
          h('span', { class: 'txt' }, h('b', {}, t.title), h('small', {}, `${t.genre} · ${words(R.wordCount(t))}`)),
          d ? h('span', { class: 'end rd-done' }, R.doneLabel(d)) : null, h('span', { class: 'go' }, icon('chevron')));
      })));
  }
}

// ---------- текст ----------
export function renderText(host, id) {
  const text = R.textById(id);
  if (!text) { location.hash = '#/reading'; return; }
  progress = R.readProgress();
  showText(host, text);
}

function showText(host, text) {
  const parts = R.tokenize(text.paras, text.gloss);
  const article = h('article', { class: 'rd-text', lang: 'en', id: 'rd-text' });
  const pop = h('div', { class: 'rd-pop', id: 'rd-pop', hidden: true, role: 'status', 'aria-live': 'polite' });
  let current = null;

  /** Показать перевод и кнопку «В мои фразы» для слова или выражения. */
  const open = (el, en, ru, paraIndex, start) => {
    current?.classList.remove('sel');
    current = el; el?.classList.add('sel');
    const ex = R.sentenceAt(text.paras[paraIndex], start);
    pop.replaceChildren(
      h('p', { class: 'rd-pop-line' }, h('b', { lang: 'en', id: 'rd-pop-en' }, en), ' — ', ru ? h('span', { id: 'rd-pop-ru' }, ru) : h('span', { id: 'rd-pop-ru', class: 'sub' }, 'перевода нет, впишите сами')),
      h('div', { class: 'rd-pop-actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'rd-add', onclick: () => openAddForm({ en, ru: ru ?? '', ex }) }, 'В мои фразы'),
        h('button', { type: 'button', class: 'btn', id: 'rd-pop-close', onclick: close }, 'Закрыть')));
    pop.hidden = false;
  };
  const close = () => { pop.hidden = true; current?.classList.remove('sel'); current = null; };

  text.paras.forEach((para, pi) => {
    const p = h('div', { class: `rd-p${R.isHead(para) ? ' rd-head' : ''}`, 'data-p': pi });
    for (const part of parts[pi]) {
      if (part.type === 'text') p.append(part.text);
      else if (part.type === 'gloss') {
        const g = part.gloss;
        p.append(h('button', { type: 'button', class: 'rd-w gl', 'data-gloss': g.en, onclick: (e) => open(e.currentTarget, g.en, g.ru, pi, part.start) }, part.text));
      } else p.append(h('button', { type: 'button', class: 'rd-w', onclick: (e) => open(e.currentTarget, part.text, '', pi, part.start) }, part.text));
    }
    const wrap = h('div', { class: 'rd-row' }, p);
    if (canSpeak() && !R.isHead(para)) wrap.append(h('button', { type: 'button', class: 'speak rd-speak', 'aria-label': 'Прослушать абзац', onclick: () => speak(para.replace(/\n+/g, '. ')) }, icon('sound')));
    article.append(wrap);
  });

  const glossList = h('details', { class: 'rd-gloss', id: 'rd-gloss' }, h('summary', {}, `Выражения из текста (${text.gloss.length})`),
    h('ul', {}, ...text.gloss.map((g) => h('li', {}, h('b', { lang: 'en' }, g.en), ' — ', g.ru))));
  const d = progress.done[text.id];
  host.replaceChildren(back('#/reading', 'Чтение'), h('h2', {}, text.title),
    h('p', { class: 'sub' }, `${text.genre} · ${R.LEVELS.find((l) => l.id === text.level).title} · ${words(R.wordCount(text))}${d ? ` · ${R.doneLabel(d)}` : ''}`),
    h('p', { class: 'sub small', id: 'rd-help' }, 'Нажмите на слово, чтобы увидеть перевод или добавить его в «Мои фразы». Подчёркнуты выражения с переводом.'),
    article, glossList, pop,
    h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id: 'rd-questions', onclick: () => showQuestions(host, text) }, 'К вопросам')));
}

// ---------- вопросы ----------
function showQuestions(host, text) {
  const qs = text.questions;
  let i = 0, right = 0;
  const body = h('div', { id: 'rd-step' });
  const meter = h('i', { id: 'rd-meter' }), count = h('span', { class: 'count', id: 'rd-count' });
  const textCopy = h('details', { class: 'rd-gloss', id: 'rd-again' }, h('summary', {}, 'Показать текст'),
    h('div', { class: 'rd-plain', lang: 'en' }, ...text.paras.map((p) => h('p', {}, p))));
  host.replaceChildren(
    h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/reading', 'aria-label': 'Закрыть' }, icon('close')), h('div', { class: 'meter grow', 'aria-hidden': 'true' }, meter), count),
    h('h2', { class: 'lesson-title' }, text.title), textCopy, body);

  function render() {
    if (i >= qs.length) return result();
    meter.style.width = `${(i / qs.length) * 100}%`;
    count.textContent = `${i + 1} / ${qs.length}`;
    window.scrollTo(0, 0);
    const q = qs[i];
    const inner = h('div');
    body.replaceChildren(inner);
    const step = { goal: 'choose', text: q.q, options: q.options, answer: q.answer, explain: q.explain };
    renderStepExercise(inner, step, {
      last: i === qs.length - 1, wrongNote: 'Этот вопрос вернётся в повторении.',
      onAnswer: (ok) => {
        logActivity({ cards: 1 });
        if (ok) right++;
        else { S.grade(getState(), R.rid(text.id, i), false, today()); saveState(); }
      },
      onNext: () => { i++; render(); },
    });
  }

  function result() {
    progress = R.markRead(R.readProgress(), text.id, right, qs.length, today());
    save();
    host.replaceChildren(back('#/reading', 'Чтение'), h('div', { class: 'card result' },
      h('h2', { id: 'rd-score' }, `Верно: ${right} из ${qs.length}`),
      right < qs.length ? h('p', { class: 'sub', id: 'rd-wrong' }, 'Вопросы с ошибками вернутся в повторении.') : h('p', { class: 'sub' }, 'Все ответы верные.'),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'rd-to-summary', onclick: () => showSummary(host, text) }, 'Написать резюме'),
        h('button', { type: 'button', class: 'btn', onclick: () => showText(host, text) }, 'Прочитать ещё раз'),
        h('a', { class: 'btn', href: '#/reading' }, 'К списку текстов'))));
    window.scrollTo(0, 0);
  }
  render();
}

// ---------- резюме ----------
const MIN_WORDS = 8;
function showSummary(host, text) {
  progress = R.readProgress();
  const area = h('textarea', { id: 'rd-sum-text', class: 'text-input', lang: 'en', rows: '6', autocapitalize: 'sentences', spellcheck: 'true', placeholder: 'In two or three sentences: …', 'aria-label': 'Ваше резюме' });
  area.value = progress.drafts[text.id] ?? '';
  const count = h('p', { class: 'sub small', id: 'rd-sum-count' });
  const out = h('div', { id: 'rd-sum-out' });
  const check = h('button', { type: 'button', class: 'btn primary', id: 'rd-sum-check', onclick: run }, 'Проверить');
  const sync = () => {
    const n = (area.value.match(/\S+/g) ?? []).length;
    count.textContent = n < MIN_WORDS ? `Слов: ${n}. Нужно хотя бы ${MIN_WORDS}.` : `Слов: ${n}`;
    check.disabled = n < MIN_WORDS;
  };
  area.addEventListener('input', () => { progress = R.setDraft(R.readProgress(), text.id, area.value); save(); sync(); });

  function run() {
    const value = area.value.trim();
    const marked = h('p', { class: 'sub', id: 'rd-points-count' });
    const boxes = text.points.map((t) => h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: tally }), h('span', {}, t)));
    function tally() { marked.textContent = `Отмечено: ${boxes.filter((b) => b.querySelector('input').checked).length} из ${boxes.length}`; }
    tally();
    out.replaceChildren(
      h('h3', { class: 'sec' }, 'Проверка текста'), analysisView(value, analyze(value, { kind: 'chat' })),
      h('h3', { class: 'sec' }, 'Что должно быть в резюме'),
      h('div', { class: 'checklist', id: 'rd-points' }, h('p', { class: 'sub' }, 'Отметьте, что вы упомянули:'), ...boxes, marked),
      h('h3', { class: 'sec' }, 'Образцы'),
      h('div', { id: 'rd-models' }, ...text.summary.map((s) => h('blockquote', { class: 'rd-model', lang: 'en' }, s))),
      h('p', { class: 'sub small' }, 'Это варианты, а не единственно верный ответ: сравните, какие мысли в них есть и каких нет в вашем резюме.'),
      h('button', { type: 'button', class: 'btn', id: 'rd-sum-again', onclick: run }, 'Исправить и проверить снова'),
      h('div', { class: 'dock' }, h('button', { type: 'button', class: 'btn primary', id: 'rd-finish', onclick: finish }, 'Готово')));
    out.querySelector('#rd-points')?.scrollIntoView({ block: 'nearest' });
  }
  function finish() {
    progress = R.markSummary(R.readProgress(), text.id);
    save();
    location.hash = '#/reading';
  }

  host.replaceChildren(back('#/reading', 'Чтение'), h('h2', {}, 'Резюме'),
    h('p', {}, `Перескажите текст «${text.title}» в 2–3 предложениях своими словами.`),
    area, count, h('div', { class: 'actions' }, check),
    h('details', { class: 'rd-gloss' }, h('summary', {}, 'Показать текст'), h('div', { class: 'rd-plain', lang: 'en' }, ...text.paras.map((p) => h('p', {}, p)))),
    out);
  sync();
}
