// Шаг upgrade: ученик переписывает предложение, проверка по must, затем образцы, чек-лист и «Совпало по смыслу / Нет».
// Ошибка — непройденный must или «Нет». Замечания js/writecheck.js показываются как справка и на результат не влияют.
import { h } from './dom.js';
import { checkMust, shownIssues } from './upgrade.js';
import { answerInfo } from './answer-info.js';
import { analyze, LEVELS } from './writecheck.js';
import { buzz } from './fx.js';

/**
 * Нарисовать шаг в конец host. onAnswer(ok, info) вызывается один раз: сразу, если нет нужной конструкции,
 * или по кнопке самопроверки. onNext() — «Дальше».
 */
export function renderUpgrade(host, step, { onAnswer, onNext, wrongNote = null, last = false }) {
  const area = h('textarea', {
    id: 'upgrade-text', class: 'text-input upgrade-input', lang: 'en', rows: '3', autocapitalize: 'sentences', autocorrect: 'off',
    spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Ваше предложение',
  });
  const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check' }, 'Проверить');
  let locked = false;
  const form = h('form', { class: 'typeform typed-step', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (locked) return;
    if (!area.value.trim()) { area.focus(); return; }
    locked = true;
    area.disabled = true;
    check.hidden = true;
    host.classList.remove('typing');
    show(area.value);
  } }, h('p', { class: 'task' }, step.task), h('p', { class: 'tf-text', lang: 'en' }, step.text), area, h('div', { class: 'typeactions' }, check));
  area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  area.addEventListener('focus', () => {
    host.classList.add('typing');
    setTimeout(() => form.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  });

  const listOf = (items, cls, lang) => h('ul', { class: cls, ...(lang ? { lang } : {}) }, ...items.map((t) => h('li', {}, t)));

  function show(value) {
    const res = checkMust(step, value);
    const info = answerInfo(value.trim(), step.models[0]);
    const fb = h('div', { class: `feedback ${res.ok ? '' : 'wrong'}`, id: 'feedback', role: 'status', 'aria-live': 'polite' });
    const nextBtn = h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: onNext }, last ? 'Готово' : 'Дальше');
    const dock = h('div', { class: 'dock' });
    const models = () => [h('h3', { class: 'sec' }, 'Образцы'), listOf(step.models, 'up-models', 'en')];
    const checklist = () => [h('h3', { class: 'sec' }, 'Что проверить'), listOf(step.checklist, 'up-checklist')];

    if (!res.ok) {
      area.classList.add('wrong');
      onAnswer(false, info);
      buzz([30, 40, 30]);
      fb.append(h('p', { class: 'verdict' }, 'Не совсем.'),
        h('p', { id: 'upgrade-hint' }, 'В ответе нет нужной конструкции. ', step.hint ?? step.task), ...models(), ...checklist());
      if (wrongNote) fb.append(h('p', { class: 'sub wrong-note' }, wrongNote));
      dock.append(nextBtn);
    } else {
      const issues = shownIssues(analyze(cleanForCheck(value), { kind: 'chat' }).issues);
      fb.append(h('p', { class: 'verdict neutral' }, 'Нужная конструкция есть. Сравните со смыслом образцов.'),
        h('div', { class: 'up-issues', id: 'upgrade-issues' }, issues.length
          ? h('ul', {}, ...issues.map((i) => h('li', {}, h('b', {}, `${LEVELS[i.level]}: `), i.message)))
          : h('p', { class: 'sub' }, 'Проверка текста: замечаний нет.')),
        ...models(), ...checklist());
      dock.classList.add('two');
      const decide = (ok) => {
        onAnswer(ok, info);
        buzz(ok ? 10 : [30, 40, 30]);
        fb.classList.add(ok ? 'right' : 'wrong');
        const verdict = fb.querySelector('.verdict');
        verdict.classList.remove('neutral');
        verdict.textContent = ok ? 'Засчитано.' : 'Не совсем.';
        area.classList.add(ok ? 'right' : 'wrong');
        if (!ok && wrongNote) fb.append(h('p', { class: 'sub wrong-note' }, wrongNote));
        dock.classList.remove('two');
        dock.replaceChildren(nextBtn);
        nextBtn.focus({ preventScroll: true });
      };
      dock.append(
        h('button', { type: 'button', class: 'btn', id: 'btn-nomatch', onclick: () => decide(false) }, 'Нет'),
        h('button', { type: 'button', class: 'btn primary', id: 'btn-match', onclick: () => decide(true) }, 'Совпало по смыслу'));
    }
    host.append(fb, dock);
    if (!res.ok) nextBtn.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  host.append(form);
  area.focus({ preventScroll: true });
}

const cleanForCheck = (s) => String(s).replace(/\s+/g, ' ').trim();
