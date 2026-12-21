// Лёгкие эффекты: вибрация (отключается при prefers-reduced-motion) и всплывающее сообщение.
export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Короткая вибрация, где поддерживается (на iPhone Safari её нет — тихо ничего не делаем). */
export function buzz(pattern = 12) {
  if (reduced()) return false;
  try { return !!navigator.vibrate?.(pattern); } catch { return false; }
}

/** Всплывающее сообщение внизу экрана (читается скринридером). */
export function toast(text, ms = 3200) {
  if (typeof document === 'undefined') return;
  let host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts'; host.className = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite');
    document.body.append(host);
  }
  const el = document.createElement('p');
  el.className = 'toast'; el.textContent = text;
  host.append(el);
  setTimeout(() => el.remove(), ms);
}
