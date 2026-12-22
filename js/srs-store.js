// Общее состояние повторений для интерфейса: загрузка из localStorage, сохранение, «сегодня».
import * as S from './srs.js';
import { calibrate } from './memory.js';
import { readLog } from './learner-store.js';
import { migratePlacement } from './placement-migrate.js';

const BEFORE_KEY = `${S.KEY}-before-coach`; // прежняя строка до первой записи в новом формате
let state = S.fresh(), old = null;
try {
  migratePlacement(localStorage); // до первого чтения карточек
  const raw = localStorage.getItem(S.KEY);
  state = S.load(raw);
  if (raw && !raw.includes('"s":')) old = raw;
} catch { /* localStorage недоступен — работаем без сохранения */ }
S.setCalibration(calibrate(readLog()));

export const getState = () => state;
function keepOld() {
  if (old === null) return;
  try { if (!localStorage.getItem(BEFORE_KEY)) localStorage.setItem(BEFORE_KEY, old); } catch { /* нет места: работе не мешаем */ }
  old = null;
}
export const saveState = () => {
  keepOld();
  try { localStorage.setItem(S.KEY, JSON.stringify(state)); } catch { /* ignore */ }
};
export const today = () => S.dayOf(new Date());
