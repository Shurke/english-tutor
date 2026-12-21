// Один набор иконок: тонкие линии, currentColor, сетка 24×24. Всегда декоративные: смысл несёт текст или aria-label.
const PATHS = {
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M4 12.5l5 5L20 6.5',
  order: 'M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3',
  letter: 'M3 6h18v12H3zM3 7l9 7 9-7',
  words: 'M4 6h16M4 12h16M4 18h10',
  idioms: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  chat: 'M4 5h16v11H11l-5 4v-4H4z',
  formal: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  talk: 'M3 4h12v9H9l-4 3v-3H3zM18 9h3v9h-2v3l-4-3h-4v-2',
  book: 'M12 6.5C10 5 7 4.5 4 5.5v13c3-1 6-.5 8 1 2-1.500 5-2 8-1v-13c-3-1-6-.5-8 1zM12 6.5v13',
  shuffle: 'M3 7h3c5 0 7 10 12 10h3M18 14l3 3-3 3M3 17h3c1.600 0 2.900-1 4-2.500M14 9.500C15.100 8 16.400 7 18 7h3M18 4l3 3-3 3',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  sound: 'M4 10v4h4l5 4V6l-5 4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 2-6 2 1 3 2 3 4 2-2 2-5 1-9z',
  progress: 'M5 20v-6M12 20V5M19 20v-10M3 20h18',
  layers: 'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500',
  dictation: 'M4 11v2M8 7v10M12 4v16M16 8v8M20 10v4',
  reading: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 15.500h7M9 19h4',
  bus: 'M5 17V6a2 2 0 012-2h10a2 2 0 012 2v11zM5 11h14M8 17v3M16 17v3M8 14h.01M16 14h.01',
  home: 'M3 11l9-8 9 8M5 9.500V21h5v-6h4v6h5V9.500',
  target: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8zM12 12h.01',
  repeat: 'M4 11a7 7 0 0112-4l3 3M20 4v6h-6M20 13a7 7 0 01-12 4l-3-3M4 20v-6h6',
  bookmark: 'M6 4h12v16l-6-4-6 4zM9.500 8.500h5',
};
export const ICON_NAMES = Object.keys(PATHS);

export function icon(name) {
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
