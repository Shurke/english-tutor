// Допустимые ответы как граф слов: шаблоны «[a|b c|]» (пустой вариант — можно пропустить, вложенность разрешена) без раскрытия
// всех сочетаний. Узлы и рёбра-слова; сверка — обход графа, ближайший ответ — пословное расстояние по тому же графу. Без DOM.

/** Приклеенная к буквам скобка («report[s|]») раскрывается в варианты целого слова. */
function unglue(src) {
  const re = /([^\s[\]|]*)\[([^[\]]*)\]([^\s[\]|]*)/;
  let s = src;
  for (let n = 0; n < 50; n++) {
    let hit = null;
    const all = new RegExp(re.source, 'g');
    for (let m; (m = all.exec(s));) if (/[\p{L}\p{N}]/u.test(m[1] + m[3])) { hit = m; break; }
    if (!hit) return s;
    s = `${s.slice(0, hit.index)}[${hit[2].split('|').map((a) => hit[1] + a + hit[3]).join('|')}]${s.slice(hit.index + hit[0].length)}`;
  }
  return s;
}

/** Шаблон → последовательность: строки-слова и { alts: [последовательности] }. Бросает на незакрытой скобке. */
export function parseTemplate(src) {
  const tokens = unglue(String(src)).match(/[[\]|]|[^\s[\]|]+/g) ?? [];
  let i = 0;
  const seq = (inside) => {
    const out = [];
    while (i < tokens.length) {
      const t = tokens[i];
      if (inside && (t === '|' || t === ']')) return out;
      i++;
      if (t === '[') {
        const alts = [seq(true)];
        while (tokens[i] === '|') { i++; alts.push(seq(true)); }
        if (tokens[i] !== ']') throw new Error(`незакрытая скобка в шаблоне: ${src}`);
        i++;
        out.push({ alts });
      } else if (t === ']') throw new Error(`лишняя скобка в шаблоне: ${src}`);
      else out.push(t);
    }
    if (inside) throw new Error(`незакрытая скобка в шаблоне: ${src}`);
    return out;
  };
  return seq(false);
}

const WILD = /^(sb|sth)(['’‘`´ʼ]s)?$/i;
const WILD_MAX = 3;

/**
 * Построить граф. variantsOf(слово) → [[канонические слова], …].
 * → { edges: [[{ to, w, s }]], end, order } — w: слово, null (пропуск) или '*' (любое слово); s — как написано в шаблоне.
 */
export function compile(template, variantsOf) {
  const edges = [[]];
  const node = () => edges.push([]) - 1;
  const link = (from, to, w, s = '') => edges[from].push({ to, w, s });
  const build = (items, start) => {
    let at = start;
    for (const item of items) {
      const end = node();
      if (typeof item !== 'string') {
        for (const alt of item.alts) link(build(alt, at), end, null);
      } else if (WILD.test(item.replace(/[.,!?;:]+$/, ''))) { // sb / sth: от нуля до трёх любых слов
        let cur = at;
        link(at, end, null, item);
        for (let k = 0; k < WILD_MAX; k++) { const nx = node(); link(cur, nx, '*'); link(nx, end, null); cur = nx; }
      } else {
        for (const words of variantsOf(item)) {
          let cur = at;
          if (!words.length) { link(at, end, null, item); continue; }
          words.forEach((w, k) => {
            const to = k === words.length - 1 ? end : node();
            link(cur, to, w, k === 0 ? item : '');
            cur = to;
          });
        }
      }
      at = end;
    }
    return at;
  };
  const end = build(parseTemplate(template), 0);
  const seen = new Set(), order = [];
  const visit = (n) => { if (seen.has(n)) return; seen.add(n); for (const e of edges[n]) visit(e.to); order.push(n); };
  visit(0);
  return { edges, end, order: order.reverse() };
}

/** Проходят ли слова через граф целиком. */
export function accepts(g, words) {
  const at = new Map([[0, new Set([0])]]);
  for (const n of g.order) {
    for (const i of at.get(n) ?? []) {
      for (const e of g.edges[n]) {
        const j = e.w === null ? i : i < words.length && (e.w === '*' || e.w === words[i]) ? i + 1 : -1;
        if (j < 0) continue;
        if (!at.has(e.to)) at.set(e.to, new Set());
        at.get(e.to).add(j);
      }
    }
  }
  return !!at.get(g.end)?.has(words.length);
}

/**
 * Ближайший путь графа к словам ученика. → { cost, ops: [{ op: 'eq'|'sub'|'ins'|'del', u, a, s }] }
 * ins — слово есть только у ученика, del — только в ответе.
 */
export function align(g, words) {
  const n = words.length;
  const best = g.edges.map(() => new Array(n + 1).fill(null));
  best[0][0] = { cost: 0, prev: null, op: null };
  const relax = (node, i, cost, prev, op) => { const b = best[node][i]; if (!b || cost < b.cost) best[node][i] = { cost, prev, op }; };
  for (const node of g.order) {
    for (let i = 0; i <= n; i++) {
      const here = best[node][i];
      if (!here) continue;
      if (i < n) relax(node, i + 1, here.cost + 1, here, { op: 'ins', u: words[i] });
      for (const e of g.edges[node]) {
        if (e.w === null) { relax(e.to, i, here.cost, here, e.s ? { op: 'skip', s: e.s } : null); continue; }
        if (i < n) {
          const eq = e.w === '*' || e.w === words[i];
          relax(e.to, i + 1, here.cost + (eq ? 0 : 1), here, { op: eq ? 'eq' : 'sub', u: words[i], a: e.w === '*' ? words[i] : e.w, s: e.s });
        }
        if (e.w !== '*') relax(e.to, i, here.cost + 1, here, { op: 'del', a: e.w, s: e.s });
      }
    }
  }
  const last = best[g.end][n];
  const ops = [];
  for (let c = last; c; c = c.prev) if (c.op) ops.push(c.op);
  return { cost: last.cost, ops: ops.reverse() };
}
