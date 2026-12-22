// Интерфейс модуля «Письма»: шаг урока write, экран «Проверить мой текст» и экран «Настройки».
// Логика — в writecheck.js (правила), ai.js (разбор с ИИ), store.js (черновики и история); здесь только DOM и localStorage.
import { load, failText } from './reload.js';
import { recordText } from './answer-log.js';
import { analyze, segments, countByLevel, LEVELS } from './writecheck.js';
import * as A from './ai.js';
import { goalSettingsCard } from './activity-ui.js';
import * as S from './store.js';
import { FEATURES } from './features.js';
import { themeSettingsCard, settingsWith } from './theme.js';
import { icon } from './icons.js';
import { h } from './dom.js';
import { topicsSettingsCard } from './topics-ui.js';

const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
const plural = (n, one, few, many) => {
  const m = n % 100, d = n % 10;
  return m > 10 && m < 15 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many;
};

// ---------- общее хранение ----------
const getDrafts = () => S.loadDrafts(ls.get(S.DRAFTS_KEY));
const saveDraft = (key, text) => ls.set(S.DRAFTS_KEY, JSON.stringify(S.setDraft(getDrafts(), key, text)));
const getHistory = () => S.loadHistory(ls.get(S.HISTORY_KEY));
function recordCheck(text, analysis) {
  if (!text.trim()) return;
  const history = getHistory();
  if (history[0]?.text !== text.slice(0, S.TEXT_MAX)) recordText(analysis); // повторная проверка того же текста — не новые ошибки
  ls.set(S.HISTORY_KEY, JSON.stringify(S.addHistory(history, text, analysis)));
}
const getSettings = () => A.loadSettings(ls.get(A.SETTINGS_KEY));

// ---------- разбор: подсвеченный текст и список замечаний ----------
/** «В мои фразы»: форма добавления с заполненными полями; если такая фраза уже есть — сообщение вместо формы. */
function myButton(text, it) {
  const note = h('span', { class: 'my-note', role: 'status' });
  const btn = h('button', { type: 'button', class: 'btn', 'data-my': '', onclick: async () => {
    let M, UI;
    try { [M, UI] = await load(() => Promise.all([import('./myphrases.js'), import('./myphrases-ui.js')])); } catch { note.textContent = failText('Не удалось открыть «Мои фразы»'); return; }
    const f = M.fromIssue(text, it);
    if (f.en && M.hasDuplicate(M.getCards(), f.en)) { note.textContent = 'Уже в ваших фразах'; return; }
    UI.openAddForm(f);
  } }, 'В мои фразы');
  return h('p', { class: 'my-inline' }, btn, ' ', note);
}

/** Блок с результатом проверки по правилам: сводка, текст с подсветкой, карточки замечаний. */
export function analysisView(text, analysis) {
  const { issues } = analysis;
  const c = countByLevel(issues);
  const box = h('div', { class: 'analysis', id: 'analysis' });
  box.append(h('p', { class: 'a-sum', id: 'analysis-sum' }, issues.length
    ? `Найдено: ${[
      c.error && `${c.error} ${plural(c.error, 'ошибка', 'ошибки', 'ошибок')}`,
      c.style && `${c.style} ${plural(c.style, 'замечание по стилю', 'замечания по стилю', 'замечаний по стилю')}`,
      c.tip && `${c.tip} ${plural(c.tip, 'совет', 'совета', 'советов')}`,
    ].filter(Boolean).join(', ')}.`
    : 'По правилам замечаний нет. Это не значит, что текст идеален — сверьтесь ещё и с чек-листом.'));
  const cards = issues.map((it, i) => h('article', { class: `issue lvl-${it.level}`, id: `issue-${i}`, tabindex: '-1' },
    h('p', { class: 'issue-head' }, h('span', { class: `lvl lvl-${it.level}` }, LEVELS[it.level]), h('b', {}, it.title)),
    h('p', { class: 'issue-found', lang: 'en' }, `«${it.found.length > 80 ? `${it.found.slice(0, 77)}…` : it.found}»`,
      it.fix ? h('span', { class: 'issue-fix' }, ` → ${it.fix}`) : null),
    h('p', { class: 'issue-msg' }, it.message),
    it.level === 'tip' ? null : myButton(text, it)));
  const focusCard = (i) => {
    cards.forEach((el, k) => el.classList.toggle('focus', k === i));
    cards[i]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const hl = h('div', { class: 'hl-text', lang: 'en', id: 'hl-text' });
  for (const seg of segments(text, issues)) {
    hl.append(seg.issue
      ? h('mark', { class: `hl hl-${seg.issue.level}`, 'data-i': seg.index, tabindex: '0', role: 'button', 'aria-label': `${LEVELS[seg.issue.level]}: ${seg.issue.title}`, onclick: () => focusCard(seg.index) }, seg.text)
      : document.createTextNode(seg.text));
  }
  box.append(hl);
  if (issues.length) box.append(h('div', { class: 'issues' }, ...cards));
  return box;
}

// ---------- шаг урока write ----------
export function renderWriteStep(host, { lesson, step, onNext }) {
  const key = `lesson:${lesson.id}`;
  const area = h('textarea', {
    id: 'write-text', class: 'text-input', lang: 'en', rows: '9', autocapitalize: 'sentences', spellcheck: 'true',
    placeholder: step.kind === 'chat' ? 'Hi …' : 'Hi …,\n\n…\n\nBest regards,\n…', 'aria-label': 'Ваш текст',
  });
  area.value = getDrafts()[key] || '';
  const count = h('p', { class: 'sub small', id: 'write-count' });
  const out = h('div', { id: 'write-out' });
  const check = h('button', { type: 'button', class: 'btn primary', id: 'btn-check', onclick: run }, 'Проверить');
  const dockEl = h('div', { class: 'dock' }, check);
  const sync = () => {
    const n = (area.value.match(/\S+/g) || []).length;
    count.textContent = `Слов: ${n} · черновик сохраняется`;
    check.disabled = area.value.trim().length < 3;
  };
  area.addEventListener('input', () => { saveDraft(key, area.value); sync(); });

  function run() {
    const text = area.value;
    const analysis = analyze(text, { kind: step.kind });
    recordCheck(text, analysis);
    out.replaceChildren(
      h('h3', { class: 'sec' }, '1. Автоматическая проверка'), analysisView(text, analysis),
      h('h3', { class: 'sec' }, '2. Самопроверка'),
      h('div', { class: 'card checklist', id: 'checklist' },
        h('p', { class: 'sub' }, 'Перечитайте текст и отметьте, что у вас получилось:'),
        ...step.checklist.map((t) => h('label', { class: 'check' }, h('input', { type: 'checkbox' }), h('span', {}, t)))),
      h('h3', { class: 'sec' }, '3. Образец для сравнения'),
      h('div', { class: 'card model', id: 'model' },
        h('pre', { lang: 'en' }, step.model),
        h('p', { class: 'sub small' }, 'Это один из хороших вариантов, а не единственный. Сравните структуру и тон, а не слова.')),
      h('button', { type: 'button', class: 'btn', id: 'btn-recheck', onclick: run }, 'Исправить и проверить снова'));
    dockEl.replaceChildren(h('button', { type: 'button', class: 'btn primary', id: 'btn-next', onclick: onNext }, 'Дальше'));
    out.querySelector('#analysis').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  host.append(
    h('div', { class: 'theory' }, h('p', { class: 'task' }, 'Напишите сами'), h('p', {}, step.ru),
      step.kind === 'chat' ? h('p', { class: 'sub small' }, 'Это сообщение в чат: коротко и без формальностей.') : null),
    area, count, out, dockEl);
  sync();
}

// ---------- экран «Проверить мой текст» ----------
export function renderCheck(root) {
  const area = h('textarea', {
    id: 'check-text', class: 'text-input', lang: 'en', rows: '10', autocapitalize: 'sentences', spellcheck: 'true',
    placeholder: 'Вставьте сюда письмо или сообщение на английском', 'aria-label': 'Ваш текст',
  });
  area.value = getDrafts().check || '';
  const audience = h('input', { id: 'check-audience', class: 'text-input one', type: 'text', maxlength: '120', placeholder: 'например: руководителю, формально', 'aria-label': 'Кому вы пишете' });
  const result = h('div', { id: 'check-result' });
  const aiBox = h('div', { id: 'check-ai' });
  const freq = h('section', { id: 'check-freq', class: 'sec-box' });
  const hist = h('section', { id: 'check-history', class: 'sec-box' });
  const btnCheck = h('button', { type: 'button', class: 'btn primary', id: 'btn-analyze', onclick: () => analyzeNow() }, 'Проверить');
  const btnAI = h('button', { type: 'button', class: 'btn', id: 'btn-ai', onclick: runAI }, 'Разобрать с ИИ');
  const sync = () => { btnCheck.disabled = btnAI.disabled = area.value.trim().length < 3; };
  area.addEventListener('input', () => { saveDraft('check', area.value); sync(); });

  function analyzeNow() {
    const text = area.value;
    const analysis = analyze(text);
    recordCheck(text, analysis);
    result.replaceChildren(analysisView(text, analysis));
    drawFreq(); drawHistory();
    return analysis;
  }

  async function runAI() {
    const settings = getSettings();
    if (!settings.apiKey) { settingsReason = 'ai'; location.hash = '#/settings'; return; }
    analyzeNow();
    btnAI.disabled = true; btnAI.textContent = 'ИИ разбирает текст…';
    aiBox.replaceChildren(h('p', { class: 'sub', role: 'status' }, 'Разбираю текст, обычно это несколько секунд…'));
    try {
      const r = await A.reviewText(area.value, settings, { audience: audience.value });
      aiBox.replaceChildren(aiView(r));
    } catch (e) {
      aiBox.replaceChildren(h('div', { class: 'card ai-error', role: 'alert', id: 'ai-error' }, h('b', {}, 'Не удалось получить разбор'),
        h('p', {}, e instanceof A.AIError ? e.message : 'Что-то пошло не так. Попробуйте ещё раз.'),
        e instanceof A.AIError && ['no-key', 'bad-key', 'auth', 'model', 'billing'].includes(e.code)
          ? h('a', { class: 'btn', href: '#/settings' }, 'Открыть настройки') : null));
    } finally {
      btnAI.textContent = 'Разобрать с ИИ'; sync();
    }
    aiBox.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function drawFreq() {
    const list = S.frequentMistakes(getHistory());
    freq.replaceChildren(h('h3', { class: 'sec' }, 'Ваши частые ошибки'),
      list.length
        ? h('ul', { class: 'freq' }, ...list.map((f) => h('li', {}, h('span', { class: `lvl lvl-${f.level}` }, LEVELS[f.level]), h('b', {}, f.title),
          h('small', {}, `в ${f.checks} из последних проверок, всего ${f.total}`))))
        : h('p', { class: 'sub' }, 'Появятся, когда одно и то же правило сработает минимум в двух ваших проверках. Хранятся последние 20 текстов.'));
  }
  function drawHistory() {
    const list = getHistory();
    hist.replaceChildren(h('h3', { class: 'sec' }, 'Недавние проверки'),
      list.length
        ? h('div', { class: 'list' }, ...list.slice(0, 8).map((e) => h('button', { type: 'button', class: 'row hist', onclick: () => { area.value = e.text; saveDraft('check', e.text); sync(); area.scrollIntoView({ block: 'center' }); } },
          h('span', { class: 'txt' }, h('b', { lang: 'en' }, e.text.replace(/\s+/g, ' ').slice(0, 48) + (e.text.length > 48 ? '…' : '')),
            h('small', {}, `${new Date(e.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} · замечаний: ${Object.values(e.counts).reduce((a, b) => a + b, 0)}`)))))
        : h('p', { class: 'sub' }, 'Здесь появятся проверенные тексты — их можно открыть и исправить снова.'));
  }

  root.replaceChildren(
    h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/course', 'aria-label': 'Назад' }, icon('back'), 'Курс')),
    h('h2', {}, 'Проверить мой текст'),
    h('p', { class: 'sub' }, 'Вставьте письмо или сообщение. Проверка работает без интернета.'),
    ...(FEATURES.aiReview ? [h('label', { class: 'lbl', for: 'check-audience' }, 'Кому вы пишете (для разбора с ИИ, по желанию)'), audience] : []),
    h('label', { class: 'lbl', for: 'check-text' }, 'Ваш текст'), area,
    h('div', { class: 'actions' }, btnCheck, FEATURES.aiReview ? btnAI : null),
    ...(FEATURES.aiReview ? [h('p', { class: 'note' }, '«Разобрать с ИИ» отправляет текст в Anthropic и требует вашего ключа — он вводится в ',
      h('a', { href: '#/settings', class: 'lnk' }, 'настройках'), '.')] : []),
    result, FEATURES.aiReview ? aiBox : '', freq, hist);
  sync(); drawFreq(); drawHistory();
}

function aiView(r) {
  const box = h('div', { class: 'ai', id: 'ai-result' }, h('h3', { class: 'sec' }, 'Разбор ИИ'));
  if (r.tone.comment || r.tone.rating) {
    box.append(h('div', { class: 'card ai-tone', id: 'ai-tone' }, h('p', { class: 'issue-head' }, h('b', {}, 'Тон и уместность'), r.tone.rating ? h('span', { class: 'lvl lvl-tip' }, r.tone.rating) : null),
      h('p', {}, r.tone.comment)));
  }
  const diff = h('p', { class: 'diff', id: 'ai-diff', lang: 'en' });
  r.diff.forEach((d, i) => {
    if (i) diff.append(' ');
    diff.append(d.type === 'same' ? document.createTextNode(d.text) : h('span', { class: d.type === 'del' ? 'diff-del' : 'diff-add' }, d.text));
  });
  const same = r.edits.length === 0 && r.diff.every((d) => d.type === 'same');
  box.append(h('h4', { class: 'sub-sec' }, 'Что изменилось'),
    same ? h('p', { class: 'sub' }, 'Правок нет: ИИ оставил текст как есть.') : h('div', { class: 'card' }, diff));
  if (r.edits.length) {
    box.append(h('h4', { class: 'sub-sec' }, 'Правки и почему'), h('div', { class: 'issues', id: 'ai-edits' }, ...r.edits.map((e) => h('article', { class: 'issue lvl-error' },
      h('p', { class: 'issue-head' }, e.category ? h('span', { class: 'lvl lvl-style' }, e.category) : null),
      h('p', { class: 'issue-found', lang: 'en' }, h('span', { class: 'diff-del' }, e.from), ' → ', h('span', { class: 'diff-add' }, e.to)),
      e.why ? h('p', { class: 'issue-msg' }, e.why) : null))));
  }
  box.append(h('h4', { class: 'sub-sec' }, 'Исправленный текст'),
    h('div', { class: 'card model' }, h('pre', { lang: 'en', id: 'ai-corrected' }, r.corrected)),
    h('button', { type: 'button', class: 'btn', id: 'btn-copy', onclick: async (ev) => {
      try { await navigator.clipboard.writeText(r.corrected); ev.target.textContent = 'Скопировано'; } catch { ev.target.textContent = 'Не удалось скопировать — выделите текст вручную'; }
    } }, 'Скопировать исправленный текст'));
  if (r.tips.length) box.append(h('h4', { class: 'sub-sec' }, 'Советы на будущее'), h('ul', { class: 'tips', id: 'ai-tips' }, ...r.tips.map((t) => h('li', {}, t))));
  box.append(h('p', { class: 'note' }, 'ИИ тоже может ошибаться: сверяйтесь со здравым смыслом и правилами из уроков.'));
  return box;
}

// ---------- экран «Настройки» ----------
let settingsReason = null; // 'ai' — пришли с кнопки ИИ без ключа

export function renderSettings(root) {
  const s = getSettings();
  const reason = settingsReason; settingsReason = null;
  const keyInput = h('input', {
    id: 'key-input', class: 'text-input one', type: 'password', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false',
    placeholder: s.apiKey ? `Сохранён: ${A.maskKey(s.apiKey)}` : 'sk-ant-…', 'aria-label': 'Ключ Anthropic API',
  });
  const model = h('select', { id: 'model-select', class: 'text-input one', 'aria-label': 'Модель' },
    ...A.MODELS.map((m) => h('option', { value: m.id, selected: m.id === s.model }, m.label)));
  const status = h('p', { class: 'sub', id: 'settings-status', role: 'status' });
  const save = () => {
    const typed = keyInput.value.trim();
    if (typed && !/^[\x21-\x7E]+$/.test(typed)) { status.textContent = 'В ключе лишние символы (пробелы или русские буквы). Скопируйте его заново.'; return; }
    const next = { apiKey: typed || s.apiKey, model: model.value };
    ls.set(A.SETTINGS_KEY, settingsWith(ls.get(A.SETTINGS_KEY), next));
    keyInput.value = ''; keyInput.placeholder = next.apiKey ? `Сохранён: ${A.maskKey(next.apiKey)}` : 'sk-ant-…';
    status.textContent = next.apiKey ? 'Сохранено. Теперь на экране «Проверить мой текст» работает разбор с ИИ.' : 'Модель сохранена. Ключа пока нет.';
  };
  root.replaceChildren(
    h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/', 'aria-label': 'Назад' }, icon('back'), 'Сегодня')),
    h('h2', {}, 'Настройки'),
    reason === 'ai' ? h('div', { class: 'card notice', id: 'settings-reason', role: 'status' }, h('b', {}, 'Разбору с ИИ нужен ключ.'),
      h('p', {}, 'Введите свой ключ Anthropic API ниже и сохраните — потом вернитесь к проверке текста.')) : '',
    themeSettingsCard(),
    goalSettingsCard(),
    topicsSettingsCard(),
    !FEATURES.aiReview ? '' : h('div', { class: 'card' },
      h('h3', { class: 'sec first' }, 'Разбор текста с ИИ'),
      h('p', {}, 'По желанию можно подключить ИИ: он исправит текст, объяснит правки по-русски и оценит тон. Для этого нужен ваш собственный ключ Anthropic API (создаётся в консоли Anthropic).'),
      h('ul', { class: 'facts' },
        h('li', {}, 'Ключ хранится только на этом устройстве и отправляется только в Anthropic.'),
        h('li', {}, 'Текст уходит в Anthropic только по нажатию «Разобрать с ИИ».'),
        h('li', {}, 'Запрос платный (по тарифу вашего аккаунта). Не вводите ключ на чужом устройстве.'),
        h('li', {}, 'Без ключа всё остальное работает как прежде, а проверка по правилам не требует интернета.')),
      h('label', { class: 'lbl', for: 'key-input' }, 'Ключ API'), keyInput,
      h('label', { class: 'lbl', for: 'model-select' }, 'Модель'), model,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'btn-save', onclick: save }, 'Сохранить'),
        h('button', { type: 'button', class: 'btn', id: 'btn-forget', onclick: () => {
          ls.set(A.SETTINGS_KEY, settingsWith(ls.get(A.SETTINGS_KEY), { apiKey: '', model: model.value }));
          keyInput.value = ''; keyInput.placeholder = 'sk-ant-…'; status.textContent = 'Ключ удалён с этого устройства.';
        } }, 'Удалить ключ')),
      status),
    h('div', { class: 'card', id: 'data-group' },
      h('h3', { class: 'sec first' }, 'Ваши данные'),
      h('p', {}, 'Всё хранится только на этом устройстве, поэтому время от времени сохраняйте копию.'),
      h('div', { class: 'data-block' },
        h('button', { type: 'button', class: 'btn ghost', id: 'btn-clear', onclick: () => {
          ls.set(S.HISTORY_KEY, '[]'); ls.set(S.DRAFTS_KEY, '{}'); document.querySelector('#clear-status').textContent = 'История и черновики очищены.';
        } }, 'Очистить историю проверок и черновики'),
        h('p', { class: 'sub', id: 'clear-status', role: 'status' }))));
}
