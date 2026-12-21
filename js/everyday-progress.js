// Прогресс «Повседневного английского»: какие сценарии пройдены. Без данных уроков и без DOM — этот файл подключается на любом экране.
// Слова и фразы сценария считаются пройденными по карточкам повторения (js/everyday.js), здесь хранятся диалог и практика.
// localStorage: english-tutor-everyday = { scenarios: { <id сценария>: { dialog?: день, practice?: звёзды 1–3, done?: день } } }
import { starsFor } from './check.js';

export const KEY = 'english-tutor-everyday';
export const fresh = () => ({ scenarios: {} });

/** Разобрать сохранённую строку; мусор и неверные поля отбрасываются. */
export function load(raw) {
  const p = fresh();
  let d = null;
  try { d = JSON.parse(raw || 'null'); } catch { d = null; }
  const src = d && typeof d === 'object' && d.scenarios && typeof d.scenarios === 'object' ? d.scenarios : {};
  const day = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
  for (const [id, v] of Object.entries(src)) {
    if (!/^[a-z0-9-]{1,40}$/.test(id) || !v || typeof v !== 'object') continue;
    const e = {};
    if (day(v.dialog)) e.dialog = day(v.dialog);
    const stars = Math.round(Number(v.practice));
    if (stars >= 1 && stars <= 3) e.practice = stars;
    if (day(v.done)) e.done = day(v.done);
    if (Object.keys(e).length) p.scenarios[id] = e;
  }
  return p;
}

const entry = (p, id) => (p.scenarios[id] ??= {});
export const markDialog = (p, id, today) => { entry(p, id).dialog ||= today; };
/** Практика пройдена: звёзды — лучший результат. Возвращает звёзды этой попытки. */
export function markPractice(p, id, mistakes) {
  const stars = starsFor(mistakes), e = entry(p, id);
  e.practice = Math.max(stars, e.practice ?? 0);
  return stars;
}
export const markDone = (p, id, today) => { entry(p, id).done ||= today; };
export const isDone = (p, id) => !!p.scenarios[id]?.done;
export const doneCount = (p) => Object.values(p.scenarios).filter((e) => e.done).length;
