// Карточка «Резервная копия» в «Настройках»: сохранить копию прогресса в файл и восстановить из файла. Логика — js/backup.js.
import { h } from './dom.js';
import * as B from './backup.js';

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const phraseCount = () => { try { const a = JSON.parse(get('english-tutor-my')); return Array.isArray(a) ? a.length : 0; } catch { return 0; } };

/** Отдать файл: «Поделиться» (на iPhone — «Сохранить в Файлы»), иначе обычное скачивание. false — ученик закрыл окно. */
async function deliver(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e?.name === 'AbortError') return false; /* иначе пробуем скачать */ }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

export function backupSettingsCard() {
  const last = h('p', { class: 'sub', id: 'backup-last' });
  const status = h('p', { class: 'sub', id: 'backup-status', role: 'status' });
  const remind = h('p', { class: 'my-note', id: 'backup-remind' });
  const confirmBox = h('div', { class: 'my-confirm', id: 'backup-confirm', hidden: true, role: 'alertdialog', 'aria-label': 'Подтверждение восстановления' });
  const draw = () => {
    const at = B.lastBackup(get(B.META_KEY));
    last.textContent = B.lastText(at);
    const need = B.needsReminder(at, new Date(), phraseCount());
    remind.hidden = !need;
    remind.textContent = need ? 'Копии давно не было. Сохраните её, чтобы фразы и прогресс не пропали, если Safari очистит данные.' : '';
  };
  const file = h('input', { type: 'file', id: 'backup-file', accept: '.json,application/json', hidden: true });

  const save = async () => {
    status.textContent = '';
    const now = new Date();
    const prev = get(B.META_KEY);
    try { localStorage.setItem(B.META_KEY, JSON.stringify({ at: now.toISOString() })); } catch { /* без сохранения даты */ }
    const backup = B.build(B.collect(localStorage), now);
    const f = new File([JSON.stringify(backup)], B.fileName(now), { type: 'application/json' });
    let done = false;
    try { done = await deliver(f); } catch { done = false; }
    if (!done) { try { prev === null ? localStorage.removeItem(B.META_KEY) : localStorage.setItem(B.META_KEY, prev); } catch { /* ignore */ } }
    status.textContent = done ? `Копия сохранена: ${f.name}` : 'Копия не сохранена.';
    draw();
  };

  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    confirmBox.hidden = true;
    if (!f) return;
    let text = '';
    try { text = await f.text(); } catch { status.textContent = 'Не удалось прочитать файл.'; return; }
    const v = B.validate(text);
    if (!v.ok) { status.textContent = v.error; return; }
    status.textContent = '';
    confirmBox.replaceChildren(
      h('p', {}, `Заменить текущий прогресс копией от ${B.dateLabel(v.backup.date)}?`),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'backup-yes', onclick: () => {
          try { B.apply(localStorage, B.plan(v.backup, B.collect(localStorage))); } catch { status.textContent = 'Не удалось восстановить: нет доступа к хранилищу.'; confirmBox.hidden = true; return; }
          location.hash = '#/';
          location.reload();
        } }, 'Заменить'),
        h('button', { type: 'button', class: 'btn', onclick: () => { confirmBox.hidden = true; } }, 'Не заменять')));
    confirmBox.hidden = false;
    confirmBox.querySelector('button').focus();
  });

  draw();
  return h('div', { class: 'card', id: 'backup-card' },
    h('h3', { class: 'sec first' }, 'Резервная копия'),
    h('p', {}, 'Весь прогресс и «Мои фразы» хранятся только на этом устройстве. Копию можно сохранить в «Файлы» и восстановить из неё.'),
    last, remind,
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary', id: 'backup-save', onclick: save }, 'Сохранить копию'),
      h('button', { type: 'button', class: 'btn', id: 'backup-restore', onclick: () => file.click() }, 'Восстановить из копии')),
    file, confirmBox, status);
}
