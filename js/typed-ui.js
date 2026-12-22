// Шаги с вводом ответа с клавиатуры: transform, cloze, wordform, translate (и перевод карточек фраз и идиом).
// Проверка — js/answer-check.js. Вызывается из step-ui.js; данные шагов описаны в начале js/lessons.js.
import { h } from './dom.js';
import { TYPED_TASK, givenWord } from './task-text.js';
import { checkAnswer, answersOf } from './answer-check.js';
import { reasonInfo } from './answer-attempt.js';
import { correctText, opening } from './check.js';
import { answerInfo } from './answer-info.js';
import { signal, feedbackEl, filled, underlined, nextButton, reveal, typingField, formId } from './answer-ui.js';
import { markupEl, rewritten } from './markup.js';
import { record, taskOf } from './disputes.js';

const inputProps = (extra) => ({
  type: 'text', class: 'typed', lang: 'en', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false',
  enterkeyhint: 'done', ...extra,
});

/** transform: начало, поле и конец — одно предложение в одну строку с переносом. Знак в конце не отрывается от поля. */
export function transformLines(step, input) {
  const punctOnly = !!step.after && !/[\p{L}\p{N}]/u.test(step.after);
  const side = (t) => h('span', { class: 'tf-side', lang: 'en' }, t);
  return [h('p', { class: 'tf-line' },
    step.before ? side(step.before) : null, step.before ? ' ' : null,
    punctOnly ? h('span', { class: 'tf-row' }, input, h('span', { class: 'tf-end', lang: 'en' }, step.after)) : input,
    step.after && !punctOnly ? ' ' : null, step.after && !punctOnly ? side(step.after) : null)];
}

/** Инструкция шага; данное слово стоит прямо в ней и читается подряд. */
export function taskLine(step) {
  const [a, b] = TYPED_TASK[step.goal].split('{w}');
  return h('p', { class: 'task' }, ...(b === undefined ? [a] : [a, h('b', { lang: 'en' }, givenWord(step)), b]));
}

const bare = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Нарисовать шаг с вводом в конец host. onAnswer(ok, info) — когда результат окончательный: после неверного ответа он зависит
 * от кнопки «Мой ответ тоже верный», поэтому вызывается при её нажатии или при «Дальше» (ушёл с экрана — не вызывается).
 * giveUp — кнопка «Не знаю»: сразу верный ответ и пояснение, без оценки; info: given '', noKind, gaveUp.
 * info: given, expected (js/answer-info.js; для шагов с пропуском — только вписанная часть), kind — вид ошибки (js/answer-diag.js), unsure и noKind — js/answer-attempt.js, near — до ответа был near, disputed — ученик настоял на своём ответе.
 */
export function renderTyped(host, step, { onAnswer, onNext, wrongNote = null, last = false, giveUp = false }) {
  const goal = step.goal;
  if (goal === 'translate') import('./words.js').catch(() => {}); // словарь: настоящее слово не считается опечаткой
  const input = h('input', inputProps({
    id: 'typed', 'aria-label': goal === 'cloze' || goal === 'wordform' ? 'Пропущенное слово' : 'Ваш ответ по-английски',
    ...(goal === 'cloze' || goal === 'wordform' ? { class: 'typed gap-input', size: 10 } : {}),
  }));
  const id = formId();
  const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check', form: id }, 'Проверить');
  const skip = giveUp ? h('button', { type: 'button', class: 'btn ghost', id: 'btn-skip', onclick: () => reveal0() }, 'Не знаю') : null;
  const dock = h('div', { class: skip ? 'dock two' : 'dock' }, skip, check);
  const body = [step.task ? h('p', { class: 'task' }, step.task) : taskLine(step)];

  if (goal === 'transform') {
    body.push(h('p', { class: 'tf-text', lang: 'en' }, step.text),
      step.ask ? h('p', { class: 'tf-hint' }, step.ask) : null,
      ...transformLines(step, input));
  } else if (goal === 'cloze' || goal === 'wordform') {
    const [a, b] = step.text.split('___');
    // фразу из повторения называет значение — оно над пропуском
    body.push(step.meaning ? h('p', { class: 'tf-ru' }, step.meaning) : null,
      h('p', { class: 'tf-text cloze-line', lang: 'en' }, a, input, b),
      step.hint ? h('p', { class: 'tf-hint' }, step.hint) : null,
      step.sentenceRu ? h('p', { class: 'tf-hint' }, step.sentenceRu) : null);
  } else {
    body.push(h('p', { class: 'tf-ru' }, step.ru), input);
  }

  let locked = false, viaNear = false, hinted = false;
  // подсказка к переводу: первые буквы слов; ответ с ней засчитывается как у слов — карточка не продвигается
  const hintEl = step.letters ? h('p', { class: 'hint', id: 'hint', hidden: true, lang: 'en' }, step.letters) : null;
  const hintBtn = step.letters ? h('button', { type: 'button', class: 'btn ghost', id: 'btn-hint', onclick: () => {
    hinted = true; hintEl.hidden = false; hintBtn.hidden = true; input.focus();
  } }, 'Подсказка') : null;
  const altNote = h('p', { class: 'tf-hint alt-note', id: 'alt-note', role: 'status', hidden: true });
  const form = h('form', { class: 'typeform typed-step', id, novalidate: true, onsubmit: (e) => {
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
    altNote.hidden = true;
    if (hintBtn) hintBtn.hidden = hintEl.hidden = true;
    host.classList.remove('typing');
    show(input.value, res);
  } }, ...body, altNote, hintEl, hintBtn);
  typingField(host, input);

  /** Ответ на месте поля: в предложении с пропуском — слово, иначе своя строка с правкой. */
  function line(res, disputed = false) {
    const mine = opening(step, res.core || input.value.trim()), best = res.best && opening(step, res.best);
    const typed = input.value.trim();
    const fixed = res.typo ? typed.replace(new RegExp(res.typo.got, 'i'), res.typo.want) : null;
    if (goal === 'cloze' || goal === 'wordform') return filled(typed, fixed ?? res.best, !fixed && (res.ok || disputed));
    if (fixed) return markupEl(typed, fixed);
    if (res.ok || disputed || !res.best) return underlined(goal === 'transform' ? mine : typed);
    // внутри предложения две строки не поставить: там зачёркнутое и нужное стоят рядом
    if (goal === 'transform' && rewritten(mine, best)) return filled(mine, best, false);
    return markupEl(mine, best);
  }

  /** «Не знаю»: верный ответ на месте поля и пояснение; ни «Неверно», ни зачёркивания. */
  function reveal0() {
    if (locked) return;
    locked = true;
    input.disabled = true;
    input.hidden = true;
    altNote.hidden = true;
    if (hintBtn) hintBtn.hidden = hintEl.hidden = true;
    host.classList.remove('typing');
    const expected = answersOf(step)[0];
    input.after(goal === 'translate' ? underlined(step.shown ?? expected) : filled(opening(step, expected), '', true));
    const fb = feedbackEl({ ok: false, right: correctText(step) });
    fb.classList.replace('wrong', 'unsure');
    fb.querySelector('.verdict').textContent = 'Без ответа.';
    const note = step.note ?? step.explain;
    if (note) fb.append(h('p', { class: 'note-text' }, note));
    const nextBtn = nextButton({ last, onclick: onNext });
    dock.classList.remove('two');
    dock.replaceChildren(nextBtn);
    onAnswer(false, { given: '', expected, noKind: true, gaveUp: true });
    form.after(fb);
    reveal(fb, nextBtn);
  }

  function show(value, res) {
    const reason = reasonInfo(step, value, res);
    const unsure = !!reason.unsure; // такого варианта нет в ответах, но ошибка не доказана: без красного и без «Неверно»
    if (!unsure) input.classList.add(res.ok ? 'right' : 'wrong');
    let shown = unsure ? h('p', { class: 'markup', lang: 'en' }, opening(step, res.core || value.trim())) : line(res);
    input.hidden = true;
    input.after(shown);
    const fb = unsure ? feedbackEl({ ok: false, note: 'Такого варианта нет в ответах. Сравните с образцом.' })
      : feedbackEl({ ok: res.ok, right: res.ok ? null : correctText(step), note: step.typo && res.typo ? 'Почти: опечатка.' : null });
    if (unsure) fb.classList.replace('wrong', 'unsure');
    let decided = res.ok;
    const solved = res.ok && !hinted; // с подсказкой — верно, но не в зачёт
    const weakTypo = step.typo ? res.typo : null; // слово в предложении: опечатка — результат слабый (у translate — обычный верный)
    // засчитанный по шаблону ответ показывать нечем: берём образец
    const expected = res.best && !/[[\]|]/.test(res.best) ? res.best : answersOf(step)[0];
    const info = { ...answerInfo(res.core || value.trim(), expected), ...(viaNear && res.ok ? { near: true } : {}), ...(weakTypo ? { typo: weakTypo } : {}), ...(res.also ? { also: true } : {}), ...(hinted ? { hinted: true } : {}), ...reason };
    dock.classList.remove('two');
    const nextBtn = nextButton({ last, onclick: () => { if (!decided) { decided = true; onAnswer(false, info); } onNext(); } });
    dock.replaceChildren(nextBtn);
    if (!unsure) signal(res.ok);

    if (res.ok) {
      onAnswer(solved, info);
      if (!solved) fb.append(h('p', { class: 'sub' }, 'Верно, но с подсказкой. Эта фраза вернётся в повторение уже завтра.'));
      if (res.also) fb.append(h('p', { class: 'why also' }, res.also.say), h('p', { class: 'sample' }, 'Образец: ', h('span', { lang: 'en' }, opening(step, expected))));
      if (res.typo) fb.append(h('p', { class: 'typo sr-only' }, h('span', { lang: 'en' }, `${res.typo.got} → ${res.typo.want}`)));
    } else {
      if (unsure) fb.append(h('p', { class: 'sample' }, 'Образец: ', h('span', { lang: 'en' }, opening(step, expected))));
      const why = res.trap?.say ?? res.diag?.say; // сначала причина
      if (why) fb.append(h('p', { class: 'why' }, why));
      const also = unsure ? null : res.diag?.also?.say; // вторая ошибка в том же ответе
      if (also) fb.append(h('p', { class: 'why' }, also));
      if (res.keyMissing && res.trap) fb.append(h('p', { class: 'why' }, 'Нужно использовать слово ', h('b', { lang: 'en' }, step.key), ' без изменений.'));
      // словарная запись фразы («touch base (with sb)») говорит больше, чем одно вписанное предложение
      if (step.shown && /[(/]|\bsb\b|\bsth\b/.test(step.shown)) fb.append(h('p', { class: 'full', lang: 'en' }, step.shown));
      const more = answersOf(step).filter((a) => (unsure ? bare(a) !== bare(expected) : a !== res.best) && !fb.querySelector('.full')?.textContent.includes(a)).slice(0, 2);
      // показан не основной вариант — основной называем первым: заметка написана про него
      if ((goal === 'translate' || res.best !== answersOf(step)[0]) && more.length && !unsure) fb.append(h('p', { class: 'sub' }, 'Ещё можно: ', h('span', { lang: 'en' }, more.join(' / '))));
    }
    const note = step.note ?? step.explain;
    if (note) fb.append(h('p', { class: 'note-text' }, note));
    if (!res.ok) {
      // вариантов бывает больше, чем в данных, — решает ученик
      const mine = h('button', { type: 'button', class: 'btn ghost', id: 'btn-mine', onclick: () => {
        decided = true;
        record({ id: step.cardId, task: taskOf(step), answer: value });
        onAnswer(true, { ...info, disputed: true });
        signal(true);
        fb.className = 'feedback right';
        dock.classList.remove('two');
        const verdict = fb.querySelector('.verdict');
        verdict.textContent = 'Засчитано.';
        verdict.classList.remove('sr-only');
        input.classList.replace('wrong', 'right');
        const own = line(res, true);
        shown.replaceWith(own);
        shown = own;
        mine.remove();
        for (const el of fb.querySelectorAll('.wrong-note, .why, .correct, .sample')) el.remove();
        nextBtn.focus({ preventScroll: true });
      } }, 'Мой ответ тоже верный');
      if (unsure) { // обе кнопки в нижней панели: видны без прокрутки
        dock.classList.add('two');
        dock.replaceChildren(mine, nextBtn);
      } else fb.append(mine);
    }
    if (!res.ok && wrongNote) fb.append(h('p', { class: 'sub wrong-note' }, wrongNote));
    form.after(fb);
    reveal(fb, nextBtn);
  }

  host.classList.add('enter');
  host.append(form, dock);
  input.focus({ preventScroll: true });
}
