// Резервная копия прогресса: сборка и проверка файла, план восстановления. Чистые функции без DOM (проверяет test/myphrases.js).
// Копия — JSON { app: 'english-tutor', version, date, data: { 'english-tutor-…': '<строка localStorage>' } }.
// Ключ API (поле apiKey в english-tutor-settings) в файл не попадает: копию кладут в «Файлы» и пересылают, ключ — секрет.
export const APP = 'english-tutor';
export const VERSION = 1;
export const PREFIX = 'english-tutor-';
export const META_KEY = 'english-tutor-backup'; // { at: ISO-время последней копии }
export const SETTINGS_KEY = 'english-tutor-settings';
export const REMIND_DAYS = 14;
export const MAX_BYTES = 20e6;
const DAY_MS = 86400000;

/** Все ключи english-tutor-* из хранилища (интерфейс Storage: length, key(i), getItem(k)) → { ключ: строка }. */
export function collect(storage) {
  const out = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (typeof k === 'string' && k.startsWith(PREFIX)) { const v = storage.getItem(k); if (typeof v === 'string') out[k] = v; }
  }
  return out;
}

/** Настройки без ключа API (остальное — тема, модель, цель дня — сохраняется). */
export function stripSecrets(raw) {
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || Array.isArray(o)) return raw;
    const { apiKey, ...rest } = o; // eslint-disable-line no-unused-vars
    return JSON.stringify(rest);
  } catch { return raw; }
}

export function build(entries, now = new Date()) {
  const data = {};
  for (const [k, v] of Object.entries(entries)) if (k.startsWith(PREFIX)) data[k] = k === SETTINGS_KEY ? stripSecrets(v) : v;
  return { app: APP, version: VERSION, date: now.toISOString(), data };
}

const pad = (n) => String(n).padStart(2, '0');
/** YYYY-MM-DD по местному времени. */
export const dayStamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fileName = (now = new Date()) => `${APP}-${dayStamp(now)}.json`;
/** Дата для людей: 05.03.2026. */
export const dateLabel = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; };

/** Проверить содержимое файла (строка или объект). { ok: true, backup } или { ok: false, error } — по-русски, для ученика. */
export function validate(input) {
  let o = input;
  if (typeof input === 'string') {
    if (input.length > MAX_BYTES) return { ok: false, error: 'Файл слишком большой для копии прогресса.' };
    try { o = JSON.parse(input); } catch { return { ok: false, error: 'Это не файл копии: не удалось прочитать содержимое.' }; }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.app !== APP) return { ok: false, error: 'Это не копия этого приложения. Текущий прогресс не тронут.' };
  if (!Number.isInteger(o.version) || o.version < 1) return { ok: false, error: 'В файле нет номера версии копии. Текущий прогресс не тронут.' };
  if (o.version > VERSION) return { ok: false, error: 'Копия сделана в более новой версии приложения. Обновите приложение и повторите.' };
  if (!o.data || typeof o.data !== 'object' || Array.isArray(o.data)) return { ok: false, error: 'В файле нет данных прогресса. Текущий прогресс не тронут.' };
  const date = new Date(o.date);
  if (Number.isNaN(date.getTime())) return { ok: false, error: 'В файле нет даты копии. Текущий прогресс не тронут.' };
  for (const [k, v] of Object.entries(o.data)) {
    if (!k.startsWith(PREFIX) || typeof v !== 'string') return { ok: false, error: 'В файле лишние данные, это не копия прогресса. Текущий прогресс не тронут.' };
  }
  return { ok: true, backup: { app: o.app, version: o.version, date: o.date, data: { ...o.data } } };
}

/**
 * Что сделать с хранилищем при восстановлении: { set: {ключ: строка}, remove: [ключи] }.
 * Всё, чего нет в копии, удаляется (прогресс заменяется целиком); ключ API текущего устройства сохраняется.
 */
export function plan(backup, current) {
  const set = { ...backup.data };
  if (current[SETTINGS_KEY] !== undefined) {
    try {
      const cur = JSON.parse(current[SETTINGS_KEY]), key = cur?.apiKey;
      if (typeof key === 'string' && key) {
        let o = {};
        try { const b = JSON.parse(set[SETTINGS_KEY]); if (b && typeof b === 'object' && !Array.isArray(b)) o = b; } catch { /* нет настроек в копии */ }
        set[SETTINGS_KEY] = JSON.stringify({ ...o, apiKey: key });
      }
    } catch { /* настройки на устройстве повреждены — не переносим */ }
  }
  return { set, remove: Object.keys(current).filter((k) => !(k in set)) };
}

export function apply(storage, p) {
  for (const k of p.remove) storage.removeItem(k);
  for (const [k, v] of Object.entries(p.set)) storage.setItem(k, v);
}

// ---------- напоминание ----------
export const lastBackup = (raw) => {
  try { const at = JSON.parse(raw)?.at; return typeof at === 'string' && !Number.isNaN(new Date(at).getTime()) ? at : null; } catch { return null; }
};
/** «Последняя копия: …» или «Копий ещё не было». */
export const lastText = (at) => (at ? `Последняя копия: ${dateLabel(at)}` : 'Копий ещё не было');
/** Напомнить, если в «Моих фразах» есть карточки, а копии нет дольше REMIND_DAYS дней (или не было никогда). */
export function needsReminder(at, now, phrases) {
  if (!(phrases > 0)) return false;
  if (!at) return true;
  return now.getTime() - new Date(at).getTime() > REMIND_DAYS * DAY_MS;
}
