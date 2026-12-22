// Экран «Диктант» (#/dictation): слушаем предложение, набираем, сверяем пословно. Логика — js/dictation.js, озвучка — js/speak.js.
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import { canSpeak, hasEnglishVoice, speak } from './speak.js';
import { getState } from './srs-store.js';
import * as P from './progress.js';
import * as D from './dictation.js';
import { LISTS, wid } from './words.js';
import IDIOMS from './data/idioms.js';
import PHRASES from './data/phrases.js';
import { iid } from './idioms.js';
import { phid } from './phrases.js';
import { getCards } from './myphrases.js';
import { LESSONS } from './lessons.js';
import { logActivity } from './activity-store.js';
import { signal, feedbackEl, underlined, nextButton, reveal, typingField, formId } from './answer-ui.js';
import { markupEl } from './markup.js';
import { sessionBar } from './session-bar.js';
import { summary, nextStep } from './summary-ui.js';
import { localize } from './topics.js';

const KEY = 'english-tutor-dictation-level';
const SLOW = 0.6;
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const savedLevel = () => (D.LEVELS[read(KEY)] ? read(KEY) : 'short');

const bar = () => h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/practice', 'aria-label': 'Назад' }, icon('back'), 'Практика'));

/** Материал: примеры слов, идиом, фраз, своих карточек и уроков; seen — что ученик уже проходил. */
export function loadPool() {
  const state = getState();
  const done = P.load(read(P.KEY)).lessons;
  const seen = (id) => !!state.cards[id];
  const cards = [
    ...LISTS.flatMap((l) => l.items.map((it) => { const e = localize(it); return { key: wid(it.w), ex: e.ex, exRu: e.exRu, seen: seen(wid(it.w)) }; })),
    ...IDIOMS.map((it) => ({ key: iid(it.id), ex: it.ex, exRu: it.exRu, seen: seen(iid(it.id)) })),
    ...PHRASES.map((it) => ({ key: phid(it.id), ex: it.ex, exRu: it.exRu, seen: seen(phid(it.id)) })),
    ...getCards().map((c) => ({ key: c.id, ex: c.ex, exRu: '', seen: seen(c.id) })),
  ];
  return D.buildPool({ cards, lessons: LESSONS.map((l) => ({ id: l.id, steps: l.steps, seen: !!done[l.id] })) });
}

/** Подождать, пока система отдаст голоса (на iPhone они приходят не сразу). */
async function voiceReady() {
  for (let i = 0; i < 15; i++) { if (hasEnglishVoice()) return true; if (!canSpeak()) return false; await new Promise((r) => setTimeout(r, 100)); }
  return hasEnglishVoice();
}

export async function renderDictation(host) {
  const hash = location.hash;
  const ok = await voiceReady();
  if (location.hash !== hash) return;
  if (!ok) {
    host.replaceChildren(bar(), h('h2', {}, 'Диктант'), h('div', { class: 'card result empty', id: 'dict-novoice' },
      h('p', {}, 'На этом устройстве нет английского голоса, поэтому диктант недоступен.'),
      h('p', { class: 'sub' }, 'Голос добавляется в настройках iPhone: Универсальный доступ, Устный контент, Голоса.'),
      h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/practice' }, 'К практике'))));
    return;
  }
  start(host);
}

function start(host) {
  let level = savedLevel();
  const group = h('div', { class: 'dict-seg', role: 'radiogroup', 'aria-label': 'Длина предложений' });
  const note = h('p', { class: 'sub', id: 'dict-note' });
  const draw = () => {
    group.replaceChildren(...Object.entries(D.LEVELS).map(([id, l]) => h('button', {
      type: 'button', class: `seg-btn${id === level ? ' on' : ''}`, role: 'radio', 'aria-checked': id === level ? 'true' : 'false', 'data-level': id,
      onclick: () => { level = id; try { localStorage.setItem(KEY, id); } catch { /* без сохранения */ } draw(); },
    }, l.label, h('small', {}, `${l.min}–${l.max} слов`))));
  };
  draw();
  host.replaceChildren(bar(), h('h2', {}, 'Диктант'),
    h('p', {}, `Прослушайте предложение и наберите его. В сессии ${D.SESSION} предложений.`),
    group, note,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn primary', id: 'dict-start', onclick: () => {
      const items = D.pick(loadPool(), { level, count: D.SESSION, rng: Math.random });
      if (items.length < 3) { note.textContent = 'Подходящих предложений пока мало: пройдите несколько уроков или колод слов.'; return; }
      run(host, items);
    } }, 'Начать')));
}

function run(host, items) {
  const results = [];
  const startedAt = Date.now();
  let i = 0;
  const body = h('div', { id: 'd-step' });
  const progress = sessionBar('#/practice', 'd-count', 'Предложение');
  host.replaceChildren(progress.header, h('h2', { class: 'sr-only' }, 'Диктант'), body);

  function render() {
    if (i >= items.length) return finish();
    progress.set(i, items.length);
    window.scrollTo(0, 0);
    const it = items[i];
    const input = h('textarea', { id: 'dict-input', class: 'text-input dict-input', lang: 'en', rows: '3', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off',
      spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Что вы услышали' });
    const again = h('button', { type: 'button', class: 'btn', id: 'dict-again', onclick: () => { speak(it.text); input.focus({ preventScroll: true }); } }, icon('sound'), 'Ещё раз');
    const slow = h('button', { type: 'button', class: 'btn', id: 'dict-slow', onclick: () => { speak(it.text, SLOW); input.focus({ preventScroll: true }); } }, 'Медленнее');
    const id = formId();
    const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check', form: id }, 'Проверить');
    const form = h('form', { class: 'typeform dict-form', id, novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      if (!input.value.trim()) { input.focus(); return; }
      body.classList.remove('typing');
      body.replaceChildren(answered(it, input.value));
    } }, h('p', { class: 'task' }, 'Наберите то, что услышите'), h('div', { class: 'dict-play' }, again, slow), input);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    typingField(body, input);
    body.classList.add('enter');
    body.replaceChildren(form, h('div', { class: 'dock' }, check));
    speak(it.text);
    input.focus({ preventScroll: true });
  }

  function answered(it, typed) {
    const r = D.compare(typed, it.text);
    results.push(r);
    logActivity({ cards: 1 });
    signal(r.perfect);
    progress.mark(r.perfect);
    const fb = feedbackEl({ ok: r.perfect, right: r.perfect ? null : it.text, note: r.perfect ? null : `Точность: ${D.percent(r.score)}` });
    fb.querySelector('.verdict').id = 'dict-verdict';
    const line = r.perfect ? underlined(it.text) : markupEl(typed, it.text);
    line.id = 'dict-text';
    line.removeAttribute('aria-hidden');
    fb.prepend(line);
    if (it.ru) fb.append(h('p', { class: 'sub', id: 'dict-ru' }, it.ru));
    fb.append(h('button', { type: 'button', class: 'btn ghost', id: 'dict-again', onclick: () => speak(it.text) }, icon('sound'), 'Послушать'));
    const next = nextButton({ last: i === items.length - 1, onclick: () => { i++; render(); } });
    const wrap = h('div', {}, fb, h('div', { class: 'dock' }, next));
    queueMicrotask(() => reveal(fb, next));
    return wrap;
  }

  function finish() {
    const s = D.summarize(results);
    const errors = s.top.length
      ? h('section', { class: 'sum-sec', id: 'dict-errors' }, h('h3', {}, 'Самые частые ошибки'),
        h('ul', { class: 'sum-back' }, ...s.top.map((x) => h('li', { 'data-type': x.type }, h('p', { class: 'dict-err' }, h('span', {}, x.label),
          h('span', { class: 'end' }, `${x.n} ${plural(x.n, 'раз', 'раза', 'раз')}`))))))
      : h('p', { class: 'sum-note', id: 'dict-clean' }, 'Ошибок в словах не было.');
    summary({
      host, since: startedAt, sub: 'Диктант', title: s.perfect === s.count ? `Без ошибок: ${s.count} из ${s.count}` : `${s.perfect} из ${s.count} без ошибок`, ids: { title: 'dict-done' },
      notes: [h('p', { class: 'sum-note', id: 'dict-score' }, `Средняя точность: ${D.percent(s.avg)}`)],
      extra: [errors], next: nextStep(), close: '#/practice',
      links: [{ label: 'Ещё диктант', id: 'dict-restart', onclick: () => start(host) }, { label: 'К практике', href: '#/practice' }],
    });
  }
  render();
}
