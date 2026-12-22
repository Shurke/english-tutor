// Первая отрисовка «Сегодня» без больших данных. Либо то, что было на экране в прошлый раз, если с тех пор в сохранённом
// ничего не изменилось и день тот же; либо, при самом первом открытии, первое занятие — оно одинаково для всех.
// Настоящий расчёт (js/home-data.js) идёт следом и поправляет экран, если тот разошёлся.

// без префикса english-tutor-: это не прогресс, в резервную копию не идёт
export const KEY = 'et-home-cache';
const PREFIX = 'english-tutor-';
/** Ключи, при которых ученик всё ещё новый: занятий не было. */
const UNTOUCHED = new Set(['english-tutor-onboarded', 'english-tutor-settings', 'english-tutor-a2hs']);

const day = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
const ours = (store) => Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k) => k.startsWith(PREFIX)).sort();

/** Отпечаток дня и всего сохранённого (FNV-1a). */
export function signature(store = localStorage) {
  let x = 0x811c9dc5, size = 0;
  for (const k of ours(store)) {
    const s = `${k}\n${store.getItem(k)}\n`;
    size += s.length;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193);
  }
  return `${day()}:${size}:${(x >>> 0).toString(36)}`;
}

/** Что показывает главный экран тому, кто ещё не занимался (сверяется с настоящим расчётом в test/speed-data.js). */
export const BLANK = {
  plan: {
    main: {
      id: 'coach', href: '#/today', module: 'coach', minutes: 7,
      why: ['Это первое занятие: по нему станет видно, что вам даётся труднее.', '6 новых слов — с них начнутся повторения.'],
      button: 'Начать занятие', view: { go: 'Начать занятие', head: null },
    },
    items: [], back: null, note: '',
  },
  preview: null,
  offer: { id: 'placement' },
  review: { text: 'Появится, когда вы выучите первые слова', count: '' },
  my: 'Фразы из ваших писем',
  sections: null,
};

/** { data, blank } или null — тогда ждём настоящий расчёт. */
export function first(store = localStorage) {
  try {
    const saved = JSON.parse(store.getItem(KEY) || 'null');
    if (saved?.data?.plan && saved.sig === signature(store)) return { data: saved.data, blank: false };
    return ours(store).every((k) => UNTOUCHED.has(k)) ? { data: BLANK, blank: true } : null;
  } catch { return null; }
}

export function remember(data, store = localStorage) {
  try { store.setItem(KEY, JSON.stringify({ sig: signature(store), data })); } catch { /* без памяти: в следующий раз посчитаем */ }
}
