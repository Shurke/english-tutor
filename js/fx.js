// Лёгкие эффекты: конфетти на своём canvas, вибрация, всплывающее сообщение. Всё отключается при prefers-reduced-motion.
export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Короткая вибрация, где поддерживается (на iPhone Safari её нет — тихо ничего не делаем). */
export function buzz(pattern = 12) {
  if (reduced()) return false;
  try { return !!navigator.vibrate?.(pattern); } catch { return false; }
}

const themeColors = () => ['--accent', '--good', '--star'].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim());

/** Салют из конфетти поверх экрана на ~1,8 с. Возвращает false, если анимации отключены. */
export function confetti({ count = 90, duration = 1800 } = {}) {
  if (reduced() || typeof document === 'undefined') return false;
  const cv = document.createElement('canvas');
  cv.className = 'confetti';
  cv.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  document.body.append(cv);
  const ctx = cv.getContext('2d');
  if (!ctx) { cv.remove(); return false; }
  ctx.scale(dpr, dpr);
  const colors = themeColors();
  const bits = Array.from({ length: count }, () => ({
    x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35,
    vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 3,
    w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, r: Math.random() * 6.28, vr: (Math.random() - .5) * .4,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  (function frame(now) {
    const t = now - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, Math.min(1, (duration - t) / 500));
    for (const b of bits) {
      b.vy += .28; b.vx *= .992; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
    if (t < duration) requestAnimationFrame(frame); else cv.remove();
  })(t0);
  return true;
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
