// Шаг upgrade: ученик переписывает предложение, проверка по must, затем образцы, чек-лист и «Совпало по смыслу / Нет».
// Ошибка — непройденный must или «Нет». Замечания js/writecheck.js показываются как справка и на результат не влияют.
import { h } from './dom.js';
import { checkMust, shownIssues } from './upgrade.js';
import { answerInfo } from './answer-info.js';
import { analyze, LEVELS } from './writecheck.js';
import { signal, underlined, nextButton, reveal, typingField, formId } from './answer-ui.js';
import { markupEl } from './markup.js';

/**
 * Нарисовать шаг в конец host. onAnswer(ok, info) вызывается один раз: сразу, если нет нужной конструкции,
 * или по кнопке самопроверки. onNext() — «Дальше».
 */
export function renderUpgrade(host, step, { onAnswer, onNext, wrongNote = null, last = false }) {
  const area = h('textarea', {
    id: 'upgrade-text', class: 'text-input upgrade-input', lang: 'en', rows: '3', autocapitalize: 'sentences', autocorrect: 'off',
    spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Ваше предложение',
  });
  const id = formId();
  const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check', form: id }, 'Проверить');
  const dock = h('div', { class: 'dock' }, check);
  let locked = false;
  const form = h('form', { class: 'typeform typed-step', id, novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (locked) return;
    if (!area.value.trim()) { area.focus(); return; }
    locked = true;
    area.disabled = true;
    host.classList.remove('typing');
    show(area.value);
  } }, h('p', { class: 'task' }, step.task), h('p', { class: 'tf-text', lang: 'en' }, step.text), area);
  area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  typingField(host, area);

  const listOf = (items, cls, lang) => h('ul', { class: cls, ...(lang ? { lang } : {}) }, ...items.map((t) => h('li', {}, t)));

  function show(value) {
    const res = checkMust(step, value);
    const info = answerInfo(value.trim(), step.models[0]);
    const fb = h('div', { class: `feedback ${res.ok ? '' : 'wrong'}`, id: 'feedback', role: 'status', 'aria-live': 'polite' });
    const nextBtn = nextButton({ last, onclick: onNext });
    const modelsEl = h('div', {}), checklist = [h('h3', { class: 'sec' }, 'Что проверить'), listOf(step.checklist, 'up-checklist')];
    const models = (list, title) => modelsEl.replaceChildren(...(list.length ? [h('h3', { class: 'sec' }, title), listOf(list, 'up-models', 'en')] : []));
    /** Своё предложение на месте поля: принятое подчёркнуто, иначе правка по первому образцу (тогда в списке — остальные). */
    const settle = (ok) => {
      area.classList.add(ok ? 'right' : 'wrong');
      area.hidden = true;
      area.after(ok ? underlined(value.trim()) : markupEl(value.trim(), step.models[0]));
      if (ok) models(step.models, 'Образцы'); else models(step.models.slice(1), 'Ещё варианты');
    };

    if (!res.ok) {
      onAnswer(false, info);
      signal(false);
      settle(false);
      fb.append(h('p', { class: 'verdict sr-only' }, 'Неверно.'), h('p', { class: 'correct sr-only', lang: 'en' }, step.models[0]),
        h('p', { id: 'upgrade-hint' }, 'В ответе нет нужной конструкции. ', step.hint ?? step.task), modelsEl, ...checklist);
      if (wrongNote) fb.append(h('p', { class: 'sub wrong-note' }, wrongNote));
      dock.replaceChildren(nextBtn);
    } else {
      const issues = shownIssues(analyze(cleanForCheck(value), { kind: 'chat' }).issues);
      models(step.models, 'Образцы');
      fb.append(h('p', { class: 'verdict neutral' }, 'Нужная конструкция есть. Сравните со смыслом образцов.'),
        h('div', { class: 'up-issues', id: 'upgrade-issues' }, issues.length
          ? h('ul', {}, ...issues.map((i) => h('li', {}, h('b', {}, `${LEVELS[i.level]}: `), i.message)))
          : h('p', { class: 'sub' }, 'Проверка текста: замечаний нет.')),
        modelsEl, ...checklist);
      fb.dataset.pending = ''; // ответ ещё не окончательный: слова задания не переводятся (js/tap-words.js)
      const decide = (ok) => {
        delete fb.dataset.pending;
        onAnswer(ok, info);
        signal(ok);
        fb.classList.add(ok ? 'right' : 'wrong');
        const verdict = fb.querySelector('.verdict');
        verdict.classList.remove('neutral');
        verdict.classList.toggle('sr-only', true);
        verdict.textContent = ok ? 'Верно' : 'Неверно.';
        settle(ok);
        if (!ok && !issues.length) fb.querySelector('#upgrade-issues').remove(); // «замечаний нет» спорило бы с правкой
        if (!ok && wrongNote) fb.append(h('p', { class: 'sub wrong-note' }, wrongNote));
        dock.classList.remove('two');
        dock.replaceChildren(nextBtn);
        nextBtn.focus({ preventScroll: true });
      };
      dock.classList.add('two');
      dock.replaceChildren(
        h('button', { type: 'button', class: 'btn', id: 'btn-nomatch', onclick: () => decide(false) }, 'Нет'),
        h('button', { type: 'button', class: 'btn primary', id: 'btn-match', onclick: () => decide(true) }, 'Совпало по смыслу'));
    }
    form.after(fb);
    if (!res.ok) nextBtn.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  host.classList.add('enter');
  host.append(form, dock);
  area.focus({ preventScroll: true });
}

const cleanForCheck = (s) => String(s).replace(/\s+/g, ' ').trim();
