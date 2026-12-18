// Состояние активности для интерфейса: загрузка и сохранение в localStorage и запись занятий.
import * as A from './activity.js';
import { dayOf } from './srs.js';
import { confetti, buzz, toast } from './fx.js';

let state = A.fresh();
try { state = A.load(localStorage.getItem(A.KEY)); } catch { /* localStorage недоступен — работаем без сохранения */ }

export const getActivity = () => state;
export const saveActivity = () => { try { localStorage.setItem(A.KEY, JSON.stringify(state)); } catch { /* ignore */ } };
export const todayDay = () => dayOf(new Date());

/** Записать занятие и сохранить. Если выполнена дневная цель — салют и сообщение. */
export function logActivity(amount) {
  const r = A.record(state, todayDay(), amount);
  saveActivity();
  if (r.reachedGoal) {
    toast(`Дневная цель выполнена: ${state.goal} карточек!`);
    confetti();
    buzz([20, 40, 20, 40, 60]);
  }
  return r;
}
