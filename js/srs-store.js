// Общее состояние повторений для интерфейса: загрузка из localStorage, сохранение, «сегодня».
import * as S from './srs.js';

let state = S.fresh();
try { state = S.load(localStorage.getItem(S.KEY)); } catch { /* localStorage недоступен — работаем без сохранения */ }

export const getState = () => state;
export const saveState = () => { try { localStorage.setItem(S.KEY, JSON.stringify(state)); } catch { /* ignore */ } };
export const today = () => S.dayOf(new Date());
