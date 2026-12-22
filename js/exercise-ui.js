// Одно упражнение по слову (выбор или ввод с клавиатуры): общий код для «новой колоды» и «повторения на сегодня».
// Упражнение строит js/words.js (или другой источник карточек), здесь только показ, проверка и разбор ответа.
import { h, mixed, isMixed } from './dom.js';
import { findInExample } from './words.js';
import { canSpeak, speak } from './speak.js';
import { signal, feedbackEl, inkOptions, filled, nextButton, reveal as show, typingField, formId } from './answer-ui.js';
import { icon } from './icons.js';
import { formsForm } from './forms-input.js';
import { renderStepExercise } from './step-ui.js';
import { checkWord, letterHint } from './synonyms.js';
import { record } from './disputes.js';
import { answerInfo } from './answer-info.js';

export function speakButton(text, label = 'Произнести') {
  if (!canSpeak()) return null;
  return h('button', { type: 'button', class: 'speak', 'aria-label': label, onclick: () => speak(text) }, icon('sound'));
}

/** Пример с выделенным словом/выражением: parts = { before, hit, after }. Безопасно, без innerHTML. */
export function exampleEl(item, cls = 'wc-ex', parts = findInExample(item.ex, item.w)) {
  return h('p', { class: cls, lang: 'en' }, ...(parts ? [parts.before, h('mark', {}, parts.hit), parts.after] : [item.ex]));
}

/** Заметная пометка стиля: badge = { style: 'email'|'spoken'|'formal', text }. */
const STYLE_ICON = { email: 'letter', spoken: 'chat', formal: 'formal' };
export const badgeEl = (badge) => h('p', { class: `style-badge ${badge.style}` }, icon(STYLE_ICON[badge.style]), badge.text);

/** Карточка после ответа: слово или выражение, значение, (стиль,) пример, замена для письма, подвох. */
function revealCard(r, big = false) {
  const word = h('b', { lang: 'en' }, r.title), sound = speakButton(r.speak ?? r.title, 'Произнести');
  // big — «Вспомните перевод»: слово и перевод и есть ответ, они крупнее и в две строки
  const card = h('div', { class: `wordcard${big ? ' answer-card' : ''}` },
    ...(big ? [h('p', { class: 'wc-line' }, word, sound), r.ru ? h('p', { class: 'wc-tr' }, r.ru) : null]
      : [h('p', { class: 'wc-line' }, word, ...(r.ru ? [' — ', r.ru] : []), sound)]).filter(Boolean));
  if (r.badge) card.append(badgeEl(r.badge));
  if (r.why) card.append(h('p', { class: 'wc-why' }, r.why));
  if (r.ex) card.append(exampleEl(r, 'wc-ex', r.parts ?? null));
  if (r.exRu) card.append(h('p', { class: 'wc-exru' }, r.exRu));
  if (r.alt) card.append(h('p', { class: 'wc-alt' }, 'В письме лучше: ', h('span', { lang: 'en' }, r.alt)));
  if (r.also?.length) card.append(h('p', { class: 'wc-alt wc-also' }, 'Ещё говорят: ', h('span', { lang: 'en' }, r.also.join(', '))));
  if (r.note) card.append(h('p', { class: 'note' }, r.note));
  return card;
}

/**
 * Показать упражнение в host. onAnswer(ok, info) — когда результат окончательный (здесь сохраняют прогресс): сразу после ответа,
 * а после неверного ввода — по «Дальше» или «Мой ответ тоже верный». onNext() — по «Дальше».
 * ok=false и при верном вводе с подсказкой: подсказка — это не «вспомнил».
 * info: given, expected (js/answer-info.js; при «Помню / Не помню» given нет), hinted, synonym, typo: { got, want }, disputed, near, kind — при synonym, typo, disputed и near карточка остаётся на месте (hold).
 */
export function renderExercise(host, ex, { onAnswer, onNext, last = false }) {
  host.replaceChildren();
  if (ex.type === 'step') return renderStepExercise(host, { ...ex.step, cardId: ex.id }, { onAnswer: (ok, info = {}) => onAnswer(ok, info), onNext, last }); // упражнение урока
  const card = h('div', { class: 'xcard enter' });
  host.classList.remove('typing');
  host.append(card);
  card.append(h('p', { class: 'task' }, ex.prompt));
  if (ex.stem) {
    card.append(h('div', { class: 'stem', lang: ex.stemLang }, h('span', { class: 'stem-text' }, ex.stem), ex.speak ? speakButton(ex.speak, 'Произнести слово') : null));
  }
  if (ex.stemSub) card.append(h('p', { class: 'stem-sub' }, ex.stemSub));
  if (ex.sentence) {
    card.append(h('p', { class: 'cloze', lang: 'en' }, ex.sentence.before, h('span', { class: 'gap', 'aria-label': 'пропуск' }, '\u2003\u2003\u2003'), ex.sentence.after));
  }
  const sentenceRu = ex.sentence ? ex.sentenceRu : null; // перевод под пропуском: без него подходят и другие слова
  if (sentenceRu) card.append(h('p', { class: 'stem-sub' }, sentenceRu));
  let revealed = sentenceRu ? { ...ex.reveal, exRu: null } : ex.reveal; // перевод второй раз не повторяем
  // пример в разборе — то же предложение, что в задании: оно уже на экране с вписанным словом
  const s = ex.sentence;
  if (s?.hit && revealed.ex === `${s.before}${s.hit}${s.after}`) revealed = { ...revealed, ex: null, exRu: null };
  const dock = h('div', { class: 'dock' });
  let input = null; // поле ввода по слову
  let paint = () => {}; // штрихи по заданию: их задаёт каждый вид упражнения

  const done = (ok, extra = {}, answer = '') => {
    const info = { ...answerInfo(answer, ex.type === 'type' ? ex.answer : ex.type === 'forms' ? ex.fields.map((f) => f.accept[0]).join(', ') : ex.options[ex.answer]), ...extra };
    // неверный ввод: результат окончательный только по «Дальше» — ученик может настоять на своём
    let pending = !ok && (ex.type === 'type' || ex.type === 'forms') && !info.hinted && !info.synonym;
    if (!pending) onAnswer(ok, info);
    // подсказка и синоним — не ошибка в слове: оно набрано верно
    const spelled = ok || !!info.hinted || !!info.synonym;
    signal(spelled);
    const note = info.typo ? 'Почти: опечатка.' : ok ? null : info.synonym ? 'Верно, но после подсказки.' : info.hinted ? 'Верно, но с подсказкой.' : null;
    const fb = feedbackEl({ ok: spelled, note, right: spelled ? null : ex.correct ?? (ex.type === 'type' ? ex.answer : ex.options[ex.answer]) });
    if (!ok) fb.className = 'feedback wrong';
    if (info.hinted) fb.append(h('p', { class: 'sub' }, 'Это слово вернётся в повторение уже завтра.'));
    if (info.synonym) fb.append(h('p', { class: 'sub' }, 'Карточка пока не продвигается, слово вернётся завтра.'));
    if (info.typo) fb.append(h('p', { class: 'typo sr-only' }, h('span', { lang: 'en' }, `${info.typo.got} → ${info.typo.want}`)), h('p', { class: 'sub' }, 'Карточка пока не продвигается.'));
    fb.append(revealCard(revealed));
    const settle = () => { if (pending) { pending = false; onAnswer(false, info); } };
    const nextBtn = nextButton({ last, onclick: () => { settle(); onNext(); } });
    paint(spelled, info);
    if (pending) {
      const mine = h('button', { type: 'button', class: 'btn ghost', id: 'btn-mine', onclick: () => {
        pending = false;
        record({ id: ex.id, task: `${ex.prompt}: ${ex.stem ?? ''}`, answer });
        onAnswer(true, { ...info, disputed: true });
        signal(true);
        input?.classList.replace('wrong', 'right');
        paint(true, info);
        fb.className = 'feedback right';
        const verdict = fb.querySelector('.verdict');
        verdict.textContent = 'Засчитано.';
        verdict.classList.remove('sr-only');
        fb.querySelector('.correct')?.remove();
        mine.remove();
        nextBtn.focus({ preventScroll: true });
      } }, 'Мой ответ тоже верный');
      fb.append(mine);
    }
    card.append(fb);
    dock.classList.remove('two');
    dock.replaceChildren(nextBtn);
    host.append(dock);
    show(fb, nextBtn);
  };

  if (ex.type === 'recall') { // сначала вспомнить самому, потом сверить и оценить
    const grade = (ok) => { onAnswer(ok, answerInfo(null, ex.reveal.title)); signal(ok); onNext(); };
    dock.append(h('button', { type: 'button', class: 'btn primary', id: 'btn-show', onclick: () => {
      card.append(revealCard(ex.reveal, true));
      dock.classList.add('two');
      dock.replaceChildren(
        h('button', { type: 'button', class: 'btn', id: 'btn-forgot', onclick: () => grade(false) }, 'Не помню'),
        h('button', { type: 'button', class: 'btn primary', id: 'btn-knew', onclick: () => grade(true) }, 'Помню'));
    } }, 'Показать ответ'));
    host.append(dock);
    return;
  }

  if (ex.type === 'choice') {
    const opts = h('div', { class: 'opts', role: 'group', 'aria-label': 'Варианты ответа' });
    ex.options.forEach((text, i) => {
      opts.append(h('button', {
        type: 'button', class: 'opt', 'data-i': i, lang: isMixed(text) ? null : ex.optLang,
        onclick: () => {
          done(i === ex.answer, {}, text);
          inkOptions([...opts.children], i, ex.answer);
          if (ex.sentence?.hit) card.querySelector('.cloze .gap')?.replaceWith(filled(ex.sentence.hit, ex.sentence.hit, true));
        },
      }, h('span', { class: 'opt-t' }, ...(isMixed(text) ? mixed(text) : [text]))));
    });
    card.append(opts);
    return;
  }

  if (ex.type === 'forms') { // неправильные глаголы: два поля
    const id = formId();
    const form = formsForm(ex, id, (ok, given) => done(ok, {}, given));
    card.append(form);
    dock.append(h('button', { type: 'submit', class: 'btn primary', id: 'btn-check', form: id }, 'Проверить'));
    host.append(dock);
    for (const x of form.querySelectorAll('input')) typingField(host, x);
    paint = (spelled) => [...form.querySelectorAll('input')].forEach((x, i) => {
      const ok = spelled || x.classList.contains('right');
      x.hidden = true;
      x.parentElement.querySelector('.filled')?.remove();
      x.after(filled(x.value.trim(), ex.fields[i].accept[0], ok));
    });
    form.querySelector('input').focus({ preventScroll: true });
    return;
  }

  // ввод с клавиатуры
  let hinted = false, viaSynonym = false;
  input = h('input', {
    type: 'text', id: 'typed', class: 'typed', lang: 'en', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off',
    spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Ваш ответ по-английски', placeholder: 'слово по-английски',
  });
  const hintEl = h('p', { class: 'hint', id: 'hint', hidden: true, lang: 'ru' });
  const synNote = h('div', { class: 'syn-note', id: 'syn-note', role: 'status', hidden: true });
  const id = formId();
  const check = h('button', { type: 'submit', class: 'btn primary', id: 'btn-check', form: id }, 'Проверить');
  const hintBtn = h('button', { type: 'button', class: 'btn ghost', id: 'btn-hint', onclick: () => {
    hinted = true; hintEl.textContent = ex.hint; hintEl.hidden = false; hintBtn.hidden = true; input.focus();
  } }, 'Подсказка');
  const form = h('form', { class: 'typeform', id, novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    const res = checkWord(ex, input.value);
    const right = res.status === 'right' || res.status === 'typo';
    if (res.status === 'form') { // то же слово в другой форме: просим начальную, без штрафа
      synNote.replaceChildren(h('p', {}, 'Слово то самое, напишите его в начальной форме.'));
      synNote.hidden = false;
      input.value = '';
      input.focus();
      return;
    }
    if (res.status === 'synonym') { // подходит по смыслу, но тренируем другое слово: не ошибка, подсказка и повторный ввод
      viaSynonym = true;
      hintBtn.hidden = true; // буквы уже показаны
      const hint = letterHint(ex.answer);
      synNote.replaceChildren(h('p', {}, 'Верно по смыслу, но здесь нужно другое слово.'),
        h('p', { class: 'letters' }, h('span', { 'aria-hidden': 'true', lang: 'en' }, hint.text), h('span', { class: 'sr-only' }, hint.label)));
      synNote.hidden = false;
      input.value = '';
      input.focus();
      return;
    }
    input.disabled = true; hintBtn.hidden = true; synNote.hidden = true; hintEl.hidden = true;
    input.classList.add(right ? 'right' : 'wrong');
    host.classList.remove('typing');
    const typed = input.value.trim();
    // слово вписывается в предложение, если оно есть, иначе на место поля
    const gap = card.querySelector('.cloze .gap');
    paint = (spelled, info) => {
      const word = filled(typed, ex.answer, spelled && !info.typo);
      input.hidden = true;
      const old = card.querySelector('.filled');
      if (old) old.replaceWith(word);
      else if (gap) gap.replaceWith(word);
      else input.after(h('p', { class: 'answered-line' }, word));
    };
    done(right && !hinted && !viaSynonym, { hinted: right && hinted, synonym: right && viaSynonym && !hinted, ...(res.typo && !hinted && !viaSynonym ? { typo: res.typo } : {}) }, input.value);
  } }, input, synNote, hintEl, hintBtn);
  card.append(form);
  dock.append(check);
  host.append(dock);
  typingField(host, input);
  input.focus({ preventScroll: true });
}
