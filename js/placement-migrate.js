// Прежний тест слов («знаю / не знаю») отмечал слова знакомыми без перевода. Один раз убираем такие карточки,
// если их ни разу не проверяли: слова вернутся в новые колоды. Убранное лежит в OLD_KEY, его можно вернуть.
// «Один раз»: замеры без v — ещё не разобранные; после разбора им ставится v: 1 (новые пишутся с v: 2).
// Работает со строками хранилища до их разбора: всё остальное остаётся байт в байт. Копия из старого файла проходит то же.
import { KEY as SRS_KEY, LEARNED_BOX } from './srs.js';

const HISTORY_KEY = 'english-tutor-placement';
export const OLD_KEY = 'english-tutor-placement-old';

/** Возвращает, сколько карточек убрано. */
export function migratePlacement(storage) {
  try {
    const hist = JSON.parse(storage.getItem(HISTORY_KEY) ?? 'null');
    if (!Array.isArray(hist) || !hist.some((e) => e && e.v === undefined)) return 0;
    const data = JSON.parse(storage.getItem(SRS_KEY) ?? 'null');
    const gone = Object.entries(data?.cards ?? {})
      .filter(([id, c]) => id.startsWith('w:') && c && (c.seen ?? 0) === 0 && c.box === LEARNED_BOX);
    if (gone.length) {
      const kept = JSON.parse(storage.getItem(OLD_KEY) ?? '{}');
      storage.setItem(OLD_KEY, JSON.stringify({ ...kept, ...Object.fromEntries(gone) })); // сначала сохранить, потом убирать
      for (const [id] of gone) delete data.cards[id];
      storage.setItem(SRS_KEY, JSON.stringify(data));
    }
    storage.setItem(HISTORY_KEY, JSON.stringify(hist.map((e) => (e && e.v === undefined ? { ...e, v: 1 } : e))));
    return gone.length;
  } catch { return 0; /* хранилище недоступно или испорчено: ничего не трогаем */ }
}
