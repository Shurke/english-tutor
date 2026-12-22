// Установка и обновления: плашка «Доступно обновление» и подсказка «Добавьте на экран Домой» (iPhone, Safari).
export const A2HS_KEY = 'english-tutor-a2hs';

/** Показывать ли подсказку про экран «Домой»: iPhone/iPad в обычном Safari, не установлено, ещё не закрывали. */
export function shouldShowA2hs({ ua = '', standalone = false, dismissed = false, maxTouchPoints = 0 } = {}) {
  if (standalone || dismissed) return false;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  const safari = /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
  return ios && safari;
}

function banner(id, text, actions) {
  const el = document.createElement('div');
  el.className = 'banner'; el.id = id; el.setAttribute('role', 'region'); el.setAttribute('aria-label', text);
  const p = document.createElement('p'); p.textContent = text;
  el.append(p, ...actions);
  document.body.append(el);
  return el;
}
const btn = (label, cls, onclick) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.textContent = label; b.addEventListener('click', onclick);
  return b;
};

export function showUpdateBanner() {
  if (document.getElementById('update-banner')) return;
  const el = banner('update-banner', 'Доступно обновление', []);
  // кнопки переносятся под текст только вдвоём (css/polish.css): одна не остаётся на другой строке
  const actions = document.createElement('div');
  actions.className = 'banner-actions';
  actions.append(btn('Позже', 'banner-btn', () => el.remove()), btn('Обновить', 'banner-btn primary', () => location.reload()));
  el.append(actions);
}

/** Подсказка живёт внутри главного экрана (не поверх уроков): карточка под шапкой, закрывается кнопкой. */
export function showA2hsHint() {
  const home = document.getElementById('home'), anchor = document.getElementById('goal-slot');
  if (!home || !anchor || document.getElementById('a2hs-hint')) return;
  const el = document.createElement('section');
  el.className = 'card hint'; el.id = 'a2hs-hint'; el.setAttribute('aria-label', 'Установка на экран «Домой»');
  const p = document.createElement('p');
  p.append('Добавьте на экран «Домой»: нажмите «Поделиться» в Safari и выберите ', Object.assign(document.createElement('b'), { textContent: '«На экран “Домой”»' }), '. Приложение откроется без адресной строки и будет работать офлайн.');
  el.append(p, btn('Понятно', 'banner-btn', () => {
    try { localStorage.setItem(A2HS_KEY, '1'); } catch { /* ignore */ }
    el.remove();
  }));
  anchor.before(el);
}

/** Подключить сервис-воркер, следить за обновлениями и (один раз) подсказать про установку. */
export function initPwa() {
  try {
    const dismissed = !!localStorage.getItem(A2HS_KEY);
    const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    if (shouldShowA2hs({ ua: navigator.userAgent, standalone, dismissed, maxTouchPoints: navigator.maxTouchPoints })) showA2hsHint();
  } catch { /* ignore */ }
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  // Новая версия воркера забирает управление (skipWaiting + clients.claim). Если страница уже была под управлением
  // старой версии, она работает на старых файлах, поэтому предлагаем перезагрузить. Страница первого визита сначала
  // без воркера: первая смена — это он её забрал, а не обновление; все следующие — уже обновления.
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (controlled) showUpdateBanner(); controlled = true; });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg?.update().catch(() => {}); });
  }).catch(() => {});
}
