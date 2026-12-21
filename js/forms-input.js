// Упражнение «напишите две формы»: два поля и проверка. Вызывается из exercise-ui.js.
import { h } from './dom.js';
import { isFormCorrect } from './irregular.js';

export function formsForm(ex, done) {
  const inputs = ex.fields.map((f, i) => h('input', {
    type: 'text', class: 'typed', id: `form-${i}`, lang: 'en', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off',
    spellcheck: 'false', enterkeyhint: i === ex.fields.length - 1 ? 'done' : 'next',
  }));
  const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check' }, 'Проверить');
  return h('form', { class: 'typeform forms', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const empty = inputs.find((x) => !x.value.trim());
    if (empty) { empty.focus(); return; } // Enter в первом поле переводит во второе
    const right = ex.fields.map((f, i) => isFormCorrect(f.accept, inputs[i].value));
    inputs.forEach((x, i) => { x.disabled = true; x.classList.add(right[i] ? 'right' : 'wrong'); });
    check.hidden = true;
    done(right.every(Boolean), inputs.map((x) => x.value.trim()).join(', '));
  } }, ...ex.fields.map((f, i) => h('label', { class: 'form-field' }, h('span', { lang: 'en' }, f.label), inputs[i])),
  h('div', { class: 'typeactions' }, check));
}
