// Экран «Мои фразы» (#/my): список своих карточек, поиск, добавление, правка, удаление с подтверждением.
// Логика и хранение — js/myphrases.js. Карточки из проверки текста приходят через openAddForm (кнопка «В мои фразы»).
import { h } from './dom.js';
import { icon } from './icons.js';
import { getState, today } from './srs-store.js';
import * as M from './myphrases.js';

let pending = null; // заполненные поля формы от кнопки «В мои фразы»

/** Открыть экран с формой добавления; fields — { en, ru, ex, wrong } (любое может быть пустым). */
export function openAddForm(fields = {}) {
  pending = { form: { en: '', ru: '', ex: '', wrong: '', ...fields } };
  if (location.hash === '#/my') window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = '#/my';
}

const bar = (href, label) => h('header', { class: 'bar' }, h('a', { class: 'back', href, 'aria-label': 'Назад' }, icon('back'), label));

export function renderMy(host) {
  M.syncNow();
  const start = pending; pending = null;
  if (start?.form) return renderForm(host, { fields: start.form });
  renderList(host);
}

function renderList(host, query = '') {
  const all = M.getCards();
  const c = M.counts(all, getState(), today());
  host.replaceChildren(bar('#/practice', 'Практика'), h('h2', {}, 'Мои фразы'));
  if (!all.length) {
    host.append(h('div', { class: 'my-empty', id: 'my-empty' },
      h('p', {}, 'Сюда кладут фразы из своих писем: то, что хочется запомнить или в чём вы ошиблись.'),
      h('button', { type: 'button', class: 'btn primary', id: 'my-add', onclick: () => renderForm(host, {}) }, 'Добавить фразу')));
    return;
  }
  host.append(h('p', { class: 'sub', id: 'my-count' }, M.countText(c)));
  const actions = h('div', { class: 'my-actions' },
    h('button', { type: 'button', class: 'btn primary', id: 'my-add', onclick: () => renderForm(host, {}) }, 'Добавить фразу'),
    c.due > 0 ? h('a', { class: 'btn', href: '#/review', id: 'my-review' }, `Повторить сегодня (${c.due})`) : null);
  const list = h('div', { class: 'list', id: 'my-list', 'data-list': 'phrases' });
  const draw = (q) => {
    const found = M.search(all, q);
    list.replaceChildren(...(found.length ? found.map((p) => h('button', { type: 'button', class: 'row my-row', 'data-id': p.id, onclick: () => renderForm(host, { card: p }) },
      h('span', { class: 'txt' }, h('b', { lang: 'en' }, p.en), h('small', {}, p.ru)),
      h('span', { class: 'go' }, icon('chevron')))) : [h('p', { class: 'sub', id: 'my-none' }, 'Ничего не найдено.')]));
  };
  const input = h('input', { type: 'search', id: 'my-search', class: 'text-input one', placeholder: 'Поиск по фразам', 'aria-label': 'Поиск по фразам', value: query, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    oninput: () => draw(input.value) });
  host.append(actions, input, list);
  draw(query);
}

function renderForm(host, { card = null, fields = null }) {
  const init = card ?? fields ?? {};
  const showWrong = !!init.wrong;
  const field = (id, label, value, opts = {}) => {
    const el = h(opts.area ? 'textarea' : 'input', { id, class: `text-input${opts.area ? '' : ' one'}`, lang: opts.lang, rows: opts.area ? '2' : null, type: opts.area ? null : 'text',
      autocomplete: 'off', autocapitalize: opts.lang === 'en' ? 'sentences' : 'off', spellcheck: opts.lang === 'en' ? 'true' : 'false', maxlength: M.LIMITS[opts.key] });
    el.value = value ?? '';
    return { el, wrap: [h('label', { class: 'lbl', for: id }, label), el] };
  };
  const en = field('my-en', 'Фраза по-английски', init.en, { lang: 'en', key: 'en' });
  const ru = field('my-ru', 'Перевод или пояснение', init.ru, { area: true, key: 'ru' });
  const ex = field('my-ex', 'Пример (по желанию)', init.ex, { area: true, lang: 'en', key: 'ex' });
  const wrong = showWrong ? field('my-wrong', 'Как вы написали неправильно', init.wrong, { lang: 'en', key: 'wrong' }) : null;
  const msg = h('p', { class: 'my-msg', id: 'my-msg', role: 'status' });
  const back = () => renderList(host);
  const save = () => {
    const f = { en: en.el.value, ru: ru.el.value, ex: ex.el.value, wrong: wrong ? wrong.el.value : (init.wrong ?? '') };
    const r = card ? M.update(card.id, f) : M.add(f);
    if (!r.ok) {
      msg.textContent = r.error;
      msg.classList.add('bad');
      ({ en: en.el, ru: ru.el }[r.field] ?? en.el).focus();
      return;
    }
    back();
  };
  const confirmBox = h('div', { class: 'my-confirm', id: 'my-confirm', hidden: true, role: 'alertdialog', 'aria-label': 'Подтверждение удаления' },
    h('p', {}, 'Удалить эту фразу? Её прогресс повторений тоже удалится.'),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary', id: 'my-delete-yes', onclick: () => { M.remove(card.id); back(); } }, 'Удалить'),
      h('button', { type: 'button', class: 'btn', onclick: () => { confirmBox.hidden = true; delBtn.hidden = false; } }, 'Не удалять')));
  const delBtn = card ? h('button', { type: 'button', class: 'btn ghost my-del', id: 'my-delete', onclick: () => { confirmBox.hidden = false; delBtn.hidden = true; confirmBox.querySelector('button').focus(); } }, 'Удалить') : null;
  host.replaceChildren(
    h('header', { class: 'bar' }, h('button', { type: 'button', class: 'back my-backbtn', id: 'my-cancel', onclick: back }, icon('back'), 'Мои фразы')),
    h('h2', {}, card ? 'Правка фразы' : 'Новая фраза'),
    h('form', { class: 'my-form', id: 'my-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); save(); } },
      ...(wrong ? [...wrong.wrap] : []), ...en.wrap, ...ru.wrap, ...ex.wrap, msg,
      h('div', { class: 'actions' },
        h('button', { type: 'submit', class: 'btn primary', id: 'my-save' }, 'Сохранить'),
        h('button', { type: 'button', class: 'btn', onclick: back }, 'Отмена'),
        delBtn),
      confirmBox));
  (init.en ? ru.el : en.el).focus({ preventScroll: true });
}
