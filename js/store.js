// Локальное хранение для «Писем»: черновики и история проверок. Чистые функции над строками localStorage —
// сам localStorage трогает только интерфейс (js/letters-ui.js). Настройки и ключ ИИ — в js/ai.js.
import { RULE_INFO } from './writecheck.js';

export const HISTORY_KEY = 'english-tutor-history';
export const DRAFTS_KEY = 'english-tutor-drafts';
export const HISTORY_MAX = 20;
export const TEXT_MAX = 6000;

const parse = (raw) => { try { return JSON.parse(raw); } catch { return null; } };

export function loadDrafts(raw) {
  const o = parse(raw);
  const out = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (typeof v === 'string' && v) out[k] = v.slice(0, TEXT_MAX);
  return out;
}
export function setDraft(drafts, key, text) {
  const next = { ...drafts };
  if (text) next[key] = String(text).slice(0, TEXT_MAX); else delete next[key];
  return next;
}

/** История: последние HISTORY_MAX проверок, новые первыми. Запись: { at, kind, text, counts: { ruleId: n } }. */
export function loadHistory(raw) {
  const a = parse(raw);
  if (!Array.isArray(a)) return [];
  return a
    .filter((e) => e && typeof e.text === 'string' && e.counts && typeof e.counts === 'object')
    .map((e) => ({ at: Number(e.at) || 0, kind: e.kind === 'letter' ? 'letter' : 'chat', text: e.text.slice(0, TEXT_MAX), counts: e.counts }))
    .slice(0, HISTORY_MAX);
}

/** Добавить проверку; повторная проверка того же текста подряд заменяет прошлую запись, а не дублирует её. */
export function addHistory(history, text, analysis, at = Date.now()) {
  const counts = {};
  for (const i of analysis.issues) counts[i.rule] = (counts[i.rule] || 0) + 1;
  const entry = { at, kind: analysis.kind, text: String(text).slice(0, TEXT_MAX), counts };
  const rest = history[0] && history[0].text === entry.text ? history.slice(1) : history;
  return [entry, ...rest].slice(0, HISTORY_MAX);
}

/**
 * Частые ошибки: правила (кроме советов), сработавшие минимум в двух проверках из истории.
 * [{ id, title, level, checks, total }], чаще всего встречающиеся — первыми.
 */
export function frequentMistakes(history, { minChecks = 2, limit = 6 } = {}) {
  const acc = {};
  for (const e of history) {
    for (const [id, n] of Object.entries(e.counts)) {
      const info = RULE_INFO[id];
      if (!info || info.level === 'tip' || !(n > 0)) continue;
      const a = (acc[id] ||= { id, title: info.title, level: info.level, checks: 0, total: 0 });
      a.checks++;
      a.total += n;
    }
  }
  return Object.values(acc)
    .filter((a) => a.checks >= minChecks)
    .sort((a, b) => b.checks - a.checks || b.total - a.total || a.id.localeCompare(b.id))
    .slice(0, limit);
}
