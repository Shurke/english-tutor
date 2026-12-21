// Зелёная ручка: единственный «почерк» приложения. Штрих рисуется слева направо и означает одно из трёх:
// подчёркнуто — верно, зачёркнуто — лишнее или неверное, галочка — сделано.
const NS = 'http://www.w3.org/2000/svg';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const seedOf = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rngOf = (s) => {
  let a = seedOf(s);
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Контур штриха длиной w: чуть неровная линия, нажим сильнее в начале, к концу перо отрывается. y — середина, t — толщина. */
export function strokePath(w, { seed = 'x', y = 6, t = 3 } = {}) {
  const r = rngOf(seed), n = Math.max(3, Math.round(w / 42)), top = [], bot = [];
  const tilt = (r() - .6) * Math.min(3, w / 60);
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = k * w, cy = y + tilt * (k - .5) + (r() - .5) * 1.1;
    const half = (t / 2) * (i === 0 ? .55 : i === n ? .22 : .82 + r() * .3 - k * .22);
    top.push([x, cy - half]);
    bot.unshift([x, cy + half]);
  }
  const curve = (p) => p.slice(1).map((b, i) => {
    const a = p[i], mx = (a[0] + b[0]) / 2;
    return `C${mx.toFixed(1)} ${a[1].toFixed(2)} ${mx.toFixed(1)} ${b[1].toFixed(2)} ${b[0].toFixed(1)} ${b[1].toFixed(2)}`;
  }).join('');
  return `M${top[0].map((v) => v.toFixed(2)).join(' ')}${curve(top)}L${bot[0].map((v) => v.toFixed(2)).join(' ')}${curve(bot)}Z`;
}

const svgOf = (w, h, d, cls) => {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  s.setAttribute('width', w);
  s.setAttribute('height', h);
  s.setAttribute('class', `pen ${cls}`);
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', d);
  s.append(p);
  return s;
};
const draw = (svg, ms, delay) => {
  if (still()) return;
  svg.animate([{ clipPath: 'inset(-6px 100% -6px -4px)' }, { clipPath: 'inset(-6px -4px -6px -4px)' }],
    { duration: ms, delay, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'backwards' });
};

/** Строки текста внутри el: прямоугольники, склеенные по строкам. */
function lines(el) {
  const r = document.createRange();
  r.selectNodeContents(el);
  // у перенесённого строчного элемента точка отсчёта — начало первой строки, а не общий прямоугольник
  const box = el.getClientRects()[0] ?? el.getBoundingClientRect(), out = [];
  for (const q of r.getClientRects()) {
    if (q.width < 1) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last.bottom - q.bottom) < q.height / 2) { last.right = Math.max(last.right, q.right); last.left = Math.min(last.left, q.left); }
    else out.push({ left: q.left, right: q.right, top: q.top, bottom: q.bottom });
  }
  return out.map((q) => ({ x: q.left - box.left, y: q.top - box.top, w: q.right - q.left, h: q.bottom - q.top }));
}

function stroke(el, kind, delay, animate) {
  el.querySelectorAll(':scope > .pen').forEach((x) => x.remove());
  let at = delay;
  for (const [i, l] of lines(el).entries()) {
    const over = kind === 'strike' ? 3 : 1, w = l.w + over * 2;
    const s = svgOf(w, 14, strokePath(w, { seed: el.textContent + i + kind, y: 7, t: kind === 'strike' ? 2.4 : 3.2 }), kind);
    s.style.left = `${l.x - over}px`;
    s.style.top = `${l.y + (kind === 'strike' ? l.h * .56 : l.h * .93) - 7}px`;
    el.append(s);
    const ms = Math.min(420, 140 + w * .7);
    if (animate) draw(s, ms, at);
    at += ms * .8;
  }
  return at;
}

// Перенос строк меняется вместе с шириной и после загрузки шрифта: тогда штрих перерисовывается без анимации.
const marked = new Map(); // элемент → { kind, width }
let watcher = null;
const widthOf = (el) => el.parentElement?.getBoundingClientRect().width ?? 0;
function redraw(force) {
  for (const [el, m] of marked) {
    if (!el.isConnected) { marked.delete(el); continue; }
    const width = widthOf(el);
    if (width && (force || Math.abs(width - m.width) > .5)) { m.width = width; stroke(el, m.kind, 0, false); }
  }
}

/** Провести ручкой по тексту el. kind: 'under' | 'strike'. Возвращает длительность в мс. */
export function mark(el, kind = 'under', { delay = 0, animate = true } = {}) {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const at = stroke(el, kind, delay, animate);
  marked.set(el, { kind, width: widthOf(el) });
  if (typeof ResizeObserver === 'function' && el.parentElement) {
    watcher ??= new ResizeObserver(() => redraw(false));
    watcher.observe(el.parentElement);
  }
  document.fonts?.ready.then(() => redraw(true));
  return at;
}

/** Галочка от руки. */
export function tick({ size = 24, animate = false, delay = 0 } = {}) {
  const s = svgOf(24, 24, 'M3.6 13.1c.5-.7 1.5-.9 2.2-.2 1.3 1.3 2.3 2.7 3.2 4.3C11.6 11.7 15.2 7.2 20 3.7c.6-.4 1.3.3.9.9-4.3 4.7-7.7 9.9-10.2 15.5-.5 1.1-1.9 1.2-2.5.1-1.2-2.1-2.7-4.1-4.5-5.8-.4-.4-.4-.9-.1-1.3z', 'tick');
  s.setAttribute('width', size);
  s.setAttribute('height', size);
  if (animate) draw(s, 260, delay);
  return s;
}
