// Сферы для примеров к словам: «Мои сферы» в «Настройках». Чистая логика без DOM (проверяет test/topics.js).
// Примеры сфер лежат в js/data/ex/<сфера>-<verbs|nouns|adjectives>.js и грузятся лениво, только для выбранных сфер.
// Нет файла или слова в файле — показываем общий пример слова (ex/exRu из js/data/*.js).
import { settingsWith } from './theme.js';

const KEY = 'english-tutor-settings';
const LISTS = ['verbs', 'nouns', 'adjectives'];

/** Сферы (topics — темы слов, поле topic, близкие к сфере). Остальные сферы — в плане, см. COURSE.md. Пока нет файлов tech-* и life-*, для них показываются общие примеры. */
export const SPHERES = [
  { id: 'hr', title: 'Рекрутмент и HR', topics: ['people'] },
  { id: 'tech', title: 'Разработка и IT', topics: ['tech', 'projects'] },
  { id: 'life', title: 'Повседневный английский', topics: [] }, // бытовые ситуации, путешествия, общение не о задачах: порядок слов не меняет
];
export const sphereById = (id) => SPHERES.find((s) => s.id === id);

const parse = (raw) => { try { const o = JSON.parse(raw); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** Выбранные сферы (в порядке SPHERES, без неизвестных). */
export const spheresOf = (raw) => { const a = parse(raw).spheres; return SPHERES.filter((s) => Array.isArray(a) && a.includes(s.id)).map((s) => s.id); };
/** «Сначала слова моих сфер»: по умолчанию включено, когда выбрана хотя бы одна сфера. */
export const firstOf = (raw) => { const o = parse(raw); return spheresOf(raw).length > 0 && o.spheresFirst !== false; };
export const selectedSpheres = () => spheresOf(read());
export const sphereFirst = () => firstOf(read());

export function saveSpheres(ids) {
  try { localStorage.setItem(KEY, settingsWith(read(), { spheres: SPHERES.filter((s) => ids.includes(s.id)).map((s) => s.id) })); } catch { /* без сохранения */ }
}
export function saveSphereFirst(on) {
  try { localStorage.setItem(KEY, settingsWith(read(), { spheresFirst: !!on })); } catch { /* без сохранения */ }
}

// ---------- загрузка файлов ----------
const cache = new Map(); // id сферы → Map(слово → [пример, перевод]); нет в кэше = не загружена

async function loadSphere(id) {
  if (cache.has(id)) return;
  const m = new Map();
  await Promise.all(LISTS.map(async (list) => {
    try {
      const data = (await import(`./data/ex/${id}-${list}.js`)).default;
      for (const [w, pair] of Object.entries(data ?? {})) m.set(w, pair);
    } catch { /* файла нет — для этих слов будет общий пример */ }
  }));
  cache.set(id, m);
}

/** Загрузить примеры выбранных сфер (по умолчанию — из настроек). Вызывать перед показом слов и после смены настройки. */
export async function loadSpheres(ids = selectedSpheres()) { await Promise.all(ids.map(loadSphere)); }

// ---------- выбор примера ----------
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; };

/** Пример слова из выбранных сфер: { ex, exRu, sphere } или null. При нескольких сферах — стабильно по хэшу слова. */
export function sphereExample(w, ids = selectedSpheres()) {
  const have = ids.filter((id) => cache.get(id)?.has(w));
  if (!have.length) return null;
  const id = have[hash(w) % have.length];
  const [ex, exRu] = cache.get(id).get(w);
  return { ex, exRu, sphere: id };
}

/** Слово с примером нужной сферы (или без изменений, если примера нет). */
export function localize(item) {
  if (!item) return item;
  const s = sphereExample(item.w);
  return s ? { ...item, ex: s.ex, exRu: s.exRu } : item;
}

// ---------- порядок слов в новой колоде ----------
/** Темы слов, близкие к выбранным сферам. */
export const topicsOfSpheres = (ids) => new Set(ids.flatMap((id) => sphereById(id)?.topics ?? []));

/** Сначала слова, чей topic близок к выбранным сферам; порядок внутри групп сохраняется. Выключено — порядок как есть. */
export function orderForSpheres(items, ids = selectedSpheres(), on = sphereFirst()) {
  if (!on || !ids.length) return items;
  const near = topicsOfSpheres(ids);
  return [...items.filter((x) => near.has(x.topic)), ...items.filter((x) => !near.has(x.topic))];
}
