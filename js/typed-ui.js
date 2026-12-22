// Шаги с вводом ответа с клавиатуры: transform, cloze, wordform, translate (и перевод карточек фраз и идиом).
// Проверка — js/answer-check.js. Вызывается из step-ui.js; данные шагов описаны в начале js/lessons.js.
import { h } from './dom.js';
import { checkAnswer, answersOf } from './answer-check.js';
import { correctText } from './check.js';
import { answerInfo } from './answer-info.js';
import { buzz } from './fx.js';
import { record, taskOf } from './disputes.js';

const inputProps = (extra) => ({
  type: 'text', class: 'typed', lang: 'en', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false',
  enterkeyhint: 'done', ...extra,
});

/** Слова с подсветкой: ok — совпавшие, остальные выделены (в ответе ученика — лишние, в правильном — пропущенные). */
const diffLine = (words, cls) => h('span', { class: 'diff', lang: 'en' },
  ...words.flatMap((w, i) => [i ? ' ' : '', h('span', { class: w.ok ? 'dw' : `dw ${cls}` }, w.t)]));

/** Строки transform: начало, поле, конец. Конец из одних знаков препинания стоит сразу после поля в той же строке. */
export function transformLines(step, input) {
  const punctOnly = !!step.after && !/[\p{L}\p{N}]/u.test(step.after);
  return [
    step.before ? h('p', { class: 'tf-side', lang: 'en' }, step.before) : null,
    punctOnly ? h('div', { class: 'tf-row' }, input, h('span', { class: 'tf-end', lang: 'en' }, step.after)) : input,
    step.after && !punctOnly ? h('p', { class: 'tf-side', lang: 'en' }, step.after) : null,
  ];
}

const TASK = {
  transform: 'Перефразируйте предложение, используя слово без изменений',
  cloze: 'Вставьте одно слово',
  wordform: 'Образуйте нужную форму слова из заглавных букв',
  translate: 'Переведите на английский',
};

/**
 * Нарисовать шаг с вводом в конец host. onAnswer(ok, info) — когда результат окончательный: после неверного ответа он зависит
 * от кнопки «Мой ответ тоже верный», поэтому вызывается при её нажатии или при «Дальше» (ушёл с экрана — не вызывается).
 * info: given, expected (js/answer-info.js; для шагов с пропуском — только вписанная часть), kind — вид ошибки (js/answer-diag.js), near — до ответа был near, disputed — ученик настоял на своём ответе.
 */
export function renderTyped(host, step, { onAnswer, onNext, wrongNote = null, last = false }) {
  const goal = step.goal;
  if (goal === 'translate') import('./words.js').catch(() => {}); // словарь: настоящее слово не считается опечаткой
  const input = h('input', inputProps({
    id: 'typed', 'aria-label': goal === 'cloze' || goal === 'wordform' ? 'Пропущенное слово' : 'Ваш ответ по-английски',
    ...(goal === 'cloze' || goal === 'wordform' ? { class: 'typed gap-input', size: 10 } : {}),
  }));
  const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check' }, 'Проверить');
  const body = [h('p', { class: 'task' }, step.task ?? TASK[goal])];

  if (goal === 'transform') {
    body.push(h('p', { class: 'tf-text', lang: 'en' }, step.text),
      h('p', { class: 'tf-key' }, 'Слово: ', h('b', { lang: 'en' }, step.key.toUpperCase())),
      ...transformLines(step, input));
  } else if (goal === 'cloze' || goal === 'wordform') {
    const [a, b] = step.text.split('___');
    body.push(h('p', { class: 'tf-text cloze-line', lang: 'en' }, a, input, b),
      goal === 'wordform' ? h('p', { class: 'tf-key' }, 'Слово: ', h('b', { lang: 'en' }, step.base)) : null,
      step.hint ? h('p', { class: 'tf-hint' }, step.hint) : null,
      step.sentenceRu ? h('p', { class: 'tf-hint' }, step.sentenceRu) : null);
  } else {
    body.push(h('p', { class: 'tf-ru' }, step.ru), input);
  }

  let locked = false, viaNear = false;
  const altNote = h('p', { class: 'tf-hint alt-note', id: 'alt-note', role: 'status', hidden: true });
  const form = h('form', { class: 'typeform typed-step', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (locked) return;
    if (!input.value.trim()) { input.focus(); return; }
    const alt = step.alts?.find((a) => checkAnswer({ ...step, answers: a.answers }, input.value).ok);
    if (alt) { // ответ подходит к соседнему значению того же выражения: подсказка и повторный ввод
      altNote.textContent = `Тоже сочетание, но значит «${alt.ru}». Здесь: «${step.hint}». Попробуйте ещё раз.`;
      altNote.hidden = false;
      input.value = '';
      input.focus();
      return;
    }
    const res = checkAnswer(step, input.value);
    if (res.near) { // верный английский, но тренируем другое: не ошибка, пояснение и повторный ввод
      viaNear = true;
      altNote.textContent = res.near.say;
      altNote.hidden = false;
      input.value = '';
      input.focus();
      return;
    }
    locked = true;
    input.disabled = true;
    check.hidden = true;
    altNote.hidden = true;
    host.classList.remove('typing');
    show(input.value, res);
  } }, ...body, altNote, h('div', { class: 'typeactions' }, check));
  input.addEventListener('focus', () => {
    host.classList.add('typing'); // запас снизу: клавиатура iPhone не сжимает страницу, поле и кнопка должны остаться над ней
    setTimeout(() => form.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  });

  function show(value, res) {
    input.classList.add(res.ok ? 'right' : 'wrong');
    const fb = h('div', { class: `feedback ${res.ok ? 'right' : 'wrong'}`, id: 'feedback', role: 'status', 'aria-live': 'polite' });
    const verdict = h('p', { class: 'verdict' }, res.ok ? (step.typo && res.typo ? 'Почти: опечатка.' : 'Верно!') : 'Не совсем.');
    fb.append(verdict);
    let decided = res.ok;
    const weakTypo = step.typo ? res.typo : null; // слово в предложении: опечатка — результат слабый (у translate — обычный верный)
    // засчитанный по шаблону ответ показывать нечем: берём образец
    const expected = res.best && !/[[\]|]/.test(res.best) ? res.best : answersOf(step)[0];
    const info = { ...answerInfo(res.core || value.trim(), expected), ...(viaNear && res.ok ? { near: true } : {}), ...(weakTypo ? { typo: weakTypo } : {}), ...(res.diag ? { kind: res.diag.kind } : {}) };
    const dock = h('div', { class: 'dock' });
    const nextBtn = h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: () => { if (!decided) { decided = true; onAnswer(false, info); } onNext(); } }, last ? 'Готово' : 'Дальше');
    dock.append(nextBtn);

    if (res.ok) {
      onAnswer(true, info);
      buzz(10);
      if (res.typo) fb.append(h('p', { class: 'typo' }, 'Опечатка: ', h('span', { lang: 'en' }, `${res.typo.got} → ${res.typo.want}`)));
    } else {
      buzz([30, 40, 30]);
      const why = res.trap?.say ?? res.diag?.say; // сначала причина
      if (why) fb.append(h('p', { class: 'why' }, why));
      const also = res.diag?.also?.say; // вторая ошибка в том же ответе
      if (also) fb.append(h('p', { class: 'why' }, also));
      if (res.keyMissing && res.trap) fb.append(h('p', {}, 'Нужно использовать слово ', h('b', { lang: 'en' }, step.key), ' без изменений.'));
      if (res.diff) {
        fb.append(h('p', { class: 'yours' }, 'Ваш ответ: ', diffLine(res.diff.user, 'dw-bad')),
          h('p', { class: 'correct' }, 'Правильно: ', diffLine(res.diff.answer, 'dw-miss')));
      }
      const full = correctText(step);
      if (goal === 'transform' || goal === 'cloze' || goal === 'wordform' || (step.shown && step.shown !== res.best)) fb.append(h('p', { class: 'full', lang: 'en' }, full));
      const more = answersOf(step).filter((a) => a !== res.best).slice(0, 2);
      if (goal === 'translate' && more.length) fb.append(h('p', { class: 'sub' }, 'Ещё можно: ', h('span', { lang: 'en' }, more.join(' / '))));
    }
    const note = step.note ?? step.explain;
    if (note) fb.append(h('p', { class: 'note-text' }, note));
    if (!res.ok) {
      // вариантов бывает больше, чем в данных, — решает ученик
      const mine = h('button', { type: 'button', class: 'btn ghost', id: 'btn-mine', onclick: () => {
        decided = true;
        record({ id: step.cardId, task: taskOf(step), answer: value });
        onAnswer(true, { ...info, disputed: true });
        buzz(10);
        fb.className = 'feedback right';
        verdict.textContent = 'Засчитано.';
        input.classList.replace('wrong', 'right');
        mine.remove();
        for (const el of fb.querySelectorAll('.wrong-note')) el.remove();
        nextBtn.focus({ preventScroll: true });
      } }, goal === 'translate' ? 'Мой вариант тоже верный' : 'Мой ответ тоже верный');
      fb.append(mine);
    }
    if (!res.ok && wrongNote) fb.append(h('p', { class: 'sub wrong-note' }, wrongNote));
    host.append(fb, dock);
    nextBtn.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  host.append(form);
  input.focus({ preventScroll: true });
}
