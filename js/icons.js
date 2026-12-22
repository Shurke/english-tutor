import { tick } from './pen.js';

// Один набор иконок: тонкие линии, currentColor, сетка 24×24. Всегда декоративные: смысл несёт текст или aria-label.
const PATHS = {
  back: 'M14.5 6l-6 6 6 6',
  chevron: 'M9.5 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  order: 'M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3',
  letter: 'M3 6h18v12H3zM3 7l9 7 9-7',
  words: 'M4 6h16M4 12h16M4 18h10',
  idioms: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  chat: 'M4 5h16v11H11l-5 4v-4H4z',
  formal: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  talk: 'M3 4h12v9H9l-4 3v-3H3zM18 9h3v9h-2v3l-4-3h-4v-2',
  book: 'M5 4.5h11.5a2 2 0 012 2V20H7a2 2 0 01-2-2zM5 17.5a2 2 0 012-2h11.5M9 8.5h5.5',
  shuffle: 'M3 7h3c5 0 7 10 12 10h3M18 14l3 3-3 3M3 17h3c1.600 0 2.900-1 4-2.500M14 9.500C15.100 8 16.400 7 18 7h3M18 4l3 3-3 3',
  settings: 'M5 8h7M16 8h3M5 16h3M12 16h7M14 6v4M10 14v4',
  sound: 'M5 10v4h3.5L13 18V6L8.5 10zM16.5 9.5a3.5 3.5 0 010 5',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 2-6 2 1 3 2 3 4 2-2 2-5 1-9z',
  progress: 'M4 18c3-1 4-9 7-9s2.5 5 5 5 3-5 4-8',
  layers: 'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500',
  dictation: 'M4 11v2M8 7v10M12 4v16M16 8v8M20 10v4',
  reading: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 15.500h7M9 19h4',
  home: 'M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4z',
  search: 'M10.5 4a6.5 6.5 0 110 13 6.5 6.5 0 010-13zM15.5 15.5L20 20',
  target: 'M4 20l1.2-4.5L16 4.7l3.3 3.3L8.5 18.8zM13.5 7.2l3.3 3.3',
  repeat: 'M4 11a7 7 0 0112-4l3 3M20 4v6h-6M20 13a7 7 0 01-12 4l-3-3M4 20v-6h6',
  bookmark: 'M6 4h12v16l-6-4-6 4zM9.500 8.500h5',
};
export const ICON_NAMES = [...Object.keys(PATHS), 'check'];

export function icon(name) {
  if (name === 'check') { // галочка — не значок, а штрих ручкой
    const t = tick();
    t.setAttribute('data-name', name);
    return t;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'i');
  svg.setAttribute('data-name', name);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', PATHS[name] ?? PATHS.words);
  svg.append(path);
  return svg;
}

/** Значок модуля по его id; у нового модуля без своего значка — «список». */
export const moduleIcon = (id) => icon({ order: 'order', letters: 'letter', words: 'words', idioms: 'idioms', grammar: 'book', advanced: 'layers', general: 'talk', reading: 'reading' }[id] ?? 'words');
