// Нажатие клавиши видно в том же кадре: .press с pointerdown до отпускания или начала прокрутки.
// iOS Safari ставит :active с задержкой, поэтому одного CSS мало.
const KEYS = '.opt, .tok, .btn, .seg-btn, .arr-item, .banner-btn';
let down = null;
const release = () => { down?.classList.remove('press'); down = null; };
document.addEventListener('pointerdown', (e) => {
  release();
  const key = e.button === 0 && e.target.closest?.(KEYS);
  if (key && !key.disabled && !key.classList.contains('ghost')) { down = key; key.classList.add('press'); }
}, { passive: true });
for (const type of ['pointerup', 'pointercancel', 'dragstart']) document.addEventListener(type, release, { passive: true });

// Выбранный вариант остаётся вдавленным, пока ручка отмечает ответ. Обработчик экрана уже отключил варианты.
document.addEventListener('click', (e) => {
  const opt = e.target.closest?.('.opt');
  if (opt?.disabled) opt.classList.add('chosen');
});
