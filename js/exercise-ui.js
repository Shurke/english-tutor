// Одно упражнение по слову (выбор или ввод с клавиатуры): общий код для «новой колоды» и «повторения на сегодня».
// Упражнение строит js/words.js (или другой источник карточек), здесь только показ, проверка и разбор ответа.
import { h } from './dom.js';
import { findInExample, isTypedCorrect } from './words.js';
import { canSpeak, speak } from './speak.js';

export function speakButton(text, label = 'Произнести') {
  if (!canSpeak()) return null;
  return h('button', { type: 'button', class: 'speak', 'aria-label': label, onclick: () => speak(text) }, '🔊');
}

/** Пример с выделенным словом: безопасно, без innerHTML. */
export function exampleEl(item, cls = 'wc-ex') {
  const f = findInExample(item.ex, item.w);
  return h('p', { class: cls, lang: 'en' }, ...(f ? [f.before, h('mark', {}, f.hit), f.after] : [item.ex]));
}

/** Карточка слова: слово, перевод, пример, перевод примера. Показывается после ответа. */
function wordCard(item) {
  return h('div', { class: 'wordcard' },
    h('p', { class: 'wc-line' }, h('b', { lang: 'en' }, item.w), ' — ', item.ru, speakButton(item.w, 'Произнести слово')),
    exampleEl(item), h('p', { class: 'wc-exru' }, item.exRu));
}

/**
 * Показать упражнение в host. onAnswer(ok, info) вызывается сразу после ответа (здесь сохраняют прогресс),
 * onNext() — когда ученик нажал «Дальше». ok=false и при верном вводе с подсказкой: подсказка — это не «вспомнил».
 */
export function renderExercise(host, ex, { onAnswer, onNext, last = false }) {
  host.replaceChildren();
  const card = h('div', { class: 'xcard enter' });
  host.append(card);
  card.append(h('p', { class: 'task' }, ex.prompt));
  if (ex.stem) {
    card.append(h('div', { class: 'stem', lang: ex.stemLang }, h('span', { class: 'stem-text' }, ex.stem), ex.speak ? speakButton(ex.speak, 'Произнести слово') : null));
  }
  if (ex.sentence) {
    card.append(h('p', { class: 'cloze', lang: 'en' }, ex.sentence.before, h('span', { class: 'gap', 'aria-label': 'пропуск' }, '\u2003\u2003\u2003'), ex.sentence.after));
  }

  const done = (ok, info = {}) => {
    onAnswer(ok, info);
    const fb = h('div', { class: `feedback ${ok ? 'right' : 'wrong'}`, id: 'feedback', role: 'status', 'aria-live': 'polite' },
      h('p', { class: 'verdict' }, ok ? 'Верно!' : info.hinted ? 'Верно, но с подсказкой.' : 'Не совсем.'));
    if (!ok && !info.hinted) fb.append(h('p', { class: 'correct', lang: 'en' }, `Правильно: ${ex.type === 'type' ? ex.answer : ex.item.w}`));
    if (info.hinted) fb.append(h('p', { class: 'sub' }, 'Это слово вернётся в повторение уже завтра.'));
    fb.append(wordCard(ex.item));
    const nextBtn = h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: onNext }, last ? 'Готово' : 'Дальше');
    card.append(fb);
    host.append(h('div', { class: 'dock' }, nextBtn));
    nextBtn.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  if (ex.type === 'choice') {
    const opts = h('div', { class: 'opts', role: 'group', 'aria-label': 'Варианты ответа' });
    ex.options.forEach((text, i) => {
      opts.append(h('button', {
        type: 'button', class: 'opt', 'data-i': i, lang: ex.optLang,
        onclick: () => {
          for (const b of opts.children) {
            b.disabled = true;
            const bi = Number(b.dataset.i);
            if (bi === ex.answer) b.classList.add('right'); else if (bi === i) b.classList.add('wrong');
          }
          done(i === ex.answer);
        },
      }, text));
    });
    card.append(opts);
    return;
  }

  // ввод с клавиатуры
  let hinted = false;
  const input = h('input', {
    type: 'text', id: 'typed', class: 'typed', lang: 'en', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off',
    spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Ваш ответ по-английски', placeholder: 'слово по-английски',
  });
  const hintEl = h('p', { class: 'hint', id: 'hint', hidden: true, lang: 'ru' });
  const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check' }, 'Проверить');
  const hintBtn = h('button', { type: 'button', class: 'btn ghost', id: 'btn-hint', onclick: () => {
    hinted = true; hintEl.textContent = ex.hint; hintEl.hidden = false; hintBtn.hidden = true; input.focus();
  } }, 'Подсказка');
  const form = h('form', { class: 'typeform', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    const right = isTypedCorrect(ex, input.value);
    input.disabled = true; check.hidden = true; hintBtn.hidden = true;
    input.classList.add(right ? 'right' : 'wrong');
    done(right && !hinted, { hinted: right && hinted });
  } }, input, hintEl, h('div', { class: 'typeactions' }, check, hintBtn));
  card.append(form);
  input.focus({ preventScroll: true });
}
