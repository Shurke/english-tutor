// Перенос плиток в «Составьте предложение» пальцем и мышью (подключается из step-ui.js, когда задание уже на экране).
// Нажатие остаётся за step-ui: здесь только жест после сдвига или удержания. Пока плитку несут, DOM не меняется —
// всё показано через transform по размерам, прочитанным один раз при взятии; порядок слов меняется при отпускании.

const SLOP = 6;       // px: меньше — это нажатие
const HOLD = 150;     // мс: удержание пальцем берёт плитку
const DROP = 150;     // мс: плитка встаёт на место

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * answer и bank — поле ответа и банк, toks — кнопки слов по номеру в step.words, picked() — номера слов в ответе,
 * locked() — ответ уже дан, move(wi, at) — поставить слово wi на место at в ответе (null — вернуть в банк).
 * Возвращает cancel(): вернуть плитку, если её несут (перед нажатием с клавиатуры и проверкой).
 */
export function attachDrag({ answer, bank, toks, endMark, picked, locked, move }) {
  let g = null;          // текущий жест
  let swallow = null;    // кнопка, чей click после переноса не считается нажатием
  let ownTap = 0;        // до какого времени гасить click после нажатия, выполненного здесь
  const root = document.documentElement; // пока палец на плитке, текст на странице не выделяется (класс tile-held)

  const listeners = [
    ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel], ['keydown', onKey, true],
    ['scroll', onScroll], ['hashchange', drop], ['visibilitychange', drop], ['click', onOtherClick, true],
  ];

  for (const box of [answer, bank]) {
    box.addEventListener('pointerdown', onDown);
    // iOS и Android: взятая плитка не прокручивает страницу; до взятия вертикальный сдвиг — обычная прокрутка
    box.addEventListener('touchmove', (e) => { if (g?.lifted && e.cancelable) e.preventDefault(); }, { passive: false });
    box.addEventListener('contextmenu', (e) => e.preventDefault());
    // click после переноса — не нажатие по слову; второй палец во время переноса слова не трогает.
    // e.detail = 0 — клавиатура и VoiceOver: всегда настоящее нажатие
    box.addEventListener('click', (e) => {
      const tok = e.detail && e.target.closest?.('.tok');
      // после своего нажатия гасится любое слово: под пальцем уже мог оказаться сосед
      if (!tok || !(carried() || tok === swallow || performance.now() < ownTap)) return;
      e.stopPropagation();
      swallow = null;
      ownTap = 0;
    }, true);
    box.addEventListener('lostpointercapture', (e) => { if (g?.lifted && e.pointerId === g.id && e.target === g.el) drop(); });
  }
  const carried = () => !!(g?.lifted && g.moved);
  function onOtherClick(e) { // «Проверить» вторым пальцем
    if (e.detail && carried() && e.target.closest?.('#btn-check')) { e.stopPropagation(); e.preventDefault(); }
  }

  function onDown(e) {
    if (g) { if (!e.isPrimary) return; drop(); } // прежний жест потерял свой pointerup
    swallow = null;
    ownTap = 0;
    const el = e.target.closest?.('button.tok');
    if (!el || el.disabled || locked() || !e.isPrimary || e.button !== 0) return;
    // где палец на плитке — по тому, где она видна сейчас: пока она летит, это не её место в раскладке
    const seen = el.getBoundingClientRect();
    // нажатая клавиша опущена на 1px (:active) — это не место плитки
    const sunk = el.getAnimations().length ? 0 : new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
    const dx0 = e.clientX - (seen.left + seen.width / 2), dy0 = e.clientY - (seen.top + seen.height / 2 - sunk);
    g = { id: e.pointerId, el, dx0, dy0, wi: +el.dataset.w, mouse: e.pointerType === 'mouse', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, lifted: false, moved: false };
    for (const [type, fn, capture] of listeners) window.addEventListener(type, fn, capture);
    root.classList.add('tile-held');
    if (!g.mouse) g.timer = setTimeout(() => lift(), HOLD);
  }

  function onMove(e) {
    if (e.pointerId !== g.id) return;
    g.x = e.clientX; g.y = e.clientY;
    const dx = g.x - g.x0, dy = g.y - g.y0, far = Math.hypot(dx, dy) > SLOP;
    if (g.mouse && !(e.buttons & 1)) return drop();
    if (!g.lifted) {
      if (!far) return;
      if (!g.mouse && Math.abs(dy) >= Math.abs(dx)) return finish(); // это прокрутка
      lift();
      if (!g) return;
    }
    if (far) g.moved = true;
    if (g.moved) follow();
  }

  function lift() {
    if (!g || g.lifted) return;
    clearTimeout(g.timer);
    const { el, wi } = g;
    if (!el.isConnected || locked()) return finish();
    // всё, что ещё летит после нажатия или прошлого переноса, сразу на место: размеры читаются по раскладке
    for (const n of [...toks, endMark]) n.getAnimations().forEach((a) => a.cancel());
    el.classList.remove('press');
    g.lifted = true;
    g.from = picked().indexOf(wi); // -1 — из банка
    el.style.transition = 'none';
    el.style.transform = 'none'; // :active мыши не искажает место плитки

    // размеры читаются один раз
    const sx = window.scrollX, sy = window.scrollY;
    const box = (node) => { const r = node.getBoundingClientRect(); return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height }; };
    const probe = el.cloneNode(true); // ширина и высота этой плитки в поле ответа (там поля уже, чем в банке)
    probe.removeAttribute('data-w');
    probe.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0';
    answer.append(probe);
    const inAnswer = box(probe);
    const css = getComputedStyle(answer);
    g.colGap = parseFloat(css.columnGap) || 0;
    g.rowGap = parseFloat(css.rowGap) || 0;
    g.area = box(answer);
    g.bankTop = box(bank).y;
    g.self = box(el);
    g.w = inAnswer.w; g.h = inAnswer.h;
    g.others = picked().filter((k) => k !== wi).map((k) => ({ el: toks[k], ...box(toks[k]) }));
    g.end = endMark.isConnected ? { el: endMark, ...box(endMark) } : null;
    g.width = document.documentElement.clientWidth;
    probe.remove(); // после всех чтений: раскладка считается один раз
    g.plain = layout(null);
    g.grabX = g.self.w / 2 + g.dx0;
    g.grabY = g.self.h / 2 + g.dy0;
    // на сколько поле ответа вырастет с этой плиткой: банк под ним отодвигается
    let rows = 0;
    for (let k = 0; k <= g.others.length; k++) rows = Math.max(rows, layout(k).rows);
    g.grow = Math.max(0, rows * g.h + (rows - 1) * g.rowGap - g.area.h);
    g.at = g.from < 0 ? null : g.from;
    g.shift = 0;

    g.gap = document.createElement('span');
    g.gap.className = 'drag-gap';
    g.gap.setAttribute('aria-hidden', 'true');
    g.gap.style.width = `${g.w}px`;
    g.gap.style.height = `${g.h}px`;
    answer.append(g.gap);
    if (g.from < 0) el.parentElement.classList.add('drag-home');
    answer.classList.add('dragging');
    bank.classList.add('dragging');
    el.classList.add('lifted');
    showGap();
    carry(); // взяли удержанием, а плитка успела уехать из-под пальца — она возвращается под него
    try { el.setPointerCapture(g.id); } catch { /* указатель уже отпущен */ }
  }

  /** Как flex-wrap расставит слова ответа, если несомое стоит на месте at (null — его там нет). */
  function layout(at) {
    const items = g.others.map((o) => o.w);
    if (at != null) items.splice(at, 0, g.w);
    if (g.end && (items.length || at != null)) items.push(g.end.w);
    const spots = [];
    let x = 0, row = 0;
    for (const w of items) {
      if (x > 0 && x + w > g.area.w + .5) { row++; x = 0; }
      spots.push({ x, y: row * (g.h + g.rowGap), w, row });
      x += w + g.colGap;
    }
    return { spots, rows: spots.length ? row + 1 : 0 };
  }

  /** Место в предложении под центром плитки: по раскладке без неё, поэтому соседи не «дрожат». */
  function indexAt(cx, cy) {
    const row = Math.max(0, Math.floor((cy - g.area.y + g.rowGap / 2) / (g.h + g.rowGap)));
    let k = 0;
    for (const s of g.plain.spots.slice(0, g.others.length)) {
      if (s.row < row || (s.row === row && g.area.x + s.x + s.w / 2 < cx)) k++;
    }
    return k;
  }

  /** Плитка под указателем той же точкой, за которую взята. */
  function carry() {
    const left = Math.min(Math.max(g.x + window.scrollX - g.grabX, 2), g.width - g.self.w - 2), top = g.y + window.scrollY - g.grabY;
    // плитка из банка едет вместе с банком, когда тот отодвинут
    g.el.style.transform = `translate(${left - g.self.x}px, ${top - g.self.y - (g.from < 0 ? g.shift : 0)}px)`;
    return { left, top };
  }

  function follow() {
    const { left, top } = carry();
    const cx = left + g.self.w / 2, cy = top + g.self.h / 2;
    const at = cy < g.bankTop + g.shift - 8 ? indexAt(cx, cy) : null;
    if (at !== g.at) { g.at = at; showGap(); carry(); } // банк мог отодвинуться — плитка остаётся под указателем
  }

  function showGap() {
    const { spots } = layout(g.at);
    let i = 0;
    for (const o of [...g.others, ...(g.end ? [g.end] : [])]) {
      if (i === g.at) i++;
      const s = spots[i++];
      if (s) o.el.style.transform = `translate(${g.area.x + s.x - o.x}px, ${g.area.y + s.y - o.y}px)`;
    }
    g.shift = g.at == null ? 0 : g.grow;
    bank.style.transform = g.shift ? `translateY(${g.shift}px)` : '';
    g.gap.style.opacity = g.at == null ? '0' : '1';
    if (g.at != null) g.gap.style.transform = `translate(${spots[g.at].x}px, ${spots[g.at].y}px)`;
  }

  function onUp(e) {
    if (e.pointerId !== g.id) return;
    if (g.lifted && !g.moved && !g.mouse) return longTap();
    if (!g.lifted || !g.moved) return drop(); // нажатие: click придёт как раньше
    swallow = g.el;
    end(g.at);
  }
  /** Долго держали и отпустили на месте: это нажатие, но iOS после долгого касания click не присылает. */
  function longTap() {
    const { el } = g;
    drop();
    el.click(); // detail 0: сам себя не гасит
    ownTap = performance.now() + 700; // click браузера, если всё же придёт, — не второе нажатие
  }
  function onCancel(e) { if (e.pointerId === g.id) drop(); }
  function onKey(e) {
    if (e.key !== 'Escape' || !g.lifted) return;
    e.preventDefault();
    e.stopPropagation();
    drop();
  }
  function onScroll() { if (g.lifted && g.moved) follow(); }

  /** Бросить жест: плитка возвращается туда, откуда взята. */
  function drop() {
    if (!g) return;
    if (carried()) swallow = g.el; // палец или кнопка мыши ещё нажаты: их отпускание — не нажатие
    if (g.lifted) end(undefined);
    else finish();
  }

  function finish() {
    clearTimeout(g.timer);
    for (const [type, fn, capture] of listeners) window.removeEventListener(type, fn, capture);
    root.classList.remove('tile-held');
    g = null;
  }

  /** at: место в ответе, null — в банк, undefined — ничего не менять. */
  function end(at) {
    const { el, wi, from, gap, id } = g;
    const changed = at !== undefined && !(at === null ? from < 0 : at === from);
    const nodes = [...toks, endMark].filter((n) => n.isConnected);
    const animate = answer.isConnected && !still();
    const before = animate ? nodes.map((n) => n.getBoundingClientRect()) : null;
    const focused = document.activeElement === el;
    finish();

    answer.classList.remove('dragging');
    bank.classList.remove('dragging');
    el.classList.remove('lifted', 'press');
    el.parentElement?.classList.remove('drag-home');
    gap.remove();
    for (const n of [...nodes, bank]) { n.style.transition = 'none'; n.style.transform = ''; }
    try { el.releasePointerCapture(id); } catch { /* уже отпущен */ }
    if (changed) move(wi, at);
    if (focused && el.isConnected) el.focus({ preventScroll: true });

    if (animate) {
      nodes.forEach((n, i) => {
        if (!n.isConnected) return;
        const to = n.getBoundingClientRect(), dx = before[i].left - to.left, dy = before[i].top - to.top;
        if (Math.abs(dx) < .5 && Math.abs(dy) < .5) return;
        const top = n === el ? { position: 'relative', zIndex: 6 } : {};
        n.animate([{ transform: `translate(${dx}px, ${dy}px)`, ...top }, { transform: 'none', ...top }], { duration: DROP, easing: 'ease-out' });
      });
    } else void answer.offsetWidth; // стили без transition применены до того, как он вернётся
    for (const n of [...nodes, bank]) n.style.transition = '';
  }

  return { cancel: drop };
}
