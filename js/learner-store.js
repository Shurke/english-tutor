// Модель ученика и журнал ответов в localStorage. Если хранилище недоступно, работаем в памяти.
// Журнал: [день, id, ok 0/1, t (дней с прошлого раза), S до ответа, уровень, секунды, откуда].
import * as L from './learner.js';

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* без сохранения */ } };

export const getLearner = () => L.load(read(L.KEY));
export const saveLearner = (learner) => write(L.KEY, JSON.stringify(learner));
export function readLog() {
  try { const a = JSON.parse(read(L.LOG_KEY)); return Array.isArray(a) ? a : []; } catch { return []; }
}
export const appendLog = (rows) => write(L.LOG_KEY, JSON.stringify([...readLog(), ...rows].slice(-L.LOG_MAX)));

/** Секунд на задание: медиана по последним ста ответам с измеренным временем. */
export function medianSec(log) {
  const a = log.slice(-100).map((r) => r[6]).filter((x) => x > 0).sort((x, y) => x - y);
  return a.length ? a[Math.floor(a.length / 2)] : 0;
}
