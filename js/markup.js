// Правка в собственном предложении ученика: лишнее зачёркнуто ручкой, нужное вписано на своё место зелёным.
// diffWords — чистая (её проверяет test/markup.js); markupEl рисует.
import { variants } from './answer-check.js';
import { h } from './dom.js';
import { mark } from './pen.js';

// регистр, апострофы и знаки препинания различием не считаются
const keyOf = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const END = /[.?!…]+$/;
/** Слова строки; конечный знак предложения снят: он ставится один раз, после последнего слова правки. */
const tokens = (s) => {
  const out = String(s ?? '').trim().split(/\s+/).filter((w) => keyOf(w));
  if (out.length) out[out.length - 1] = out[out.length - 1].replace(END, '');
  return out;
};
/** «don’t» и «do not» — одно и то же. */
const alike = (a, b) => {
  if (!a.length || !b.length) return false;
  const vb = new Set(variants(b.join(' ')).map((v) => v.join(' ')));
  return variants(a.join(' ')).some((v) => vb.has(v.join(' ')));
};

/** По словам: [{ t, kind: 'same' | 'cut' | 'add' }] в порядке чтения; same и cut — из mine, add — из right. */
export function diffWords(mine, right) {
  const a = tokens(mine), b = tokens(right);
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    L[i][j] = keyOf(a[i]) === keyOf(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  }
  const out = [];
  let cut = [], add = [];
  const flush = () => {
    if (alike(cut, add)) out.push(...cut.map((t) => ({ t, kind: 'same' })));
    else out.push(...cut.map((t) => ({ t, kind: 'cut' })), ...add.map((t) => ({ t, kind: 'add' })));
    cut = []; add = [];
  };
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && keyOf(a[i]) === keyOf(b[j])) { flush(); out.push({ t: a[i], kind: 'same' }); i++; j++; }
    else if (i < a.length && (j >= b.length || L[i + 1][j] >= L[i][j + 1])) cut.push(a[i++]);
    else add.push(b[j++]);
  }
  flush();
  const end = (String(right ?? '').trim().match(END) ?? String(mine ?? '').trim().match(END))?.[0];
  const last = out.findLast((x) => x.kind !== 'cut');
  if (end && last) last.t += end;
  return out;
}

/** Меняется больше половины слов: правка не читается, показываем две строки. */
export function rewritten(mine, right) {
  const d = diffWords(mine, right), n = (k) => d.filter((x) => x.kind === k).length;
  const cut = n('cut'), add = n('add'), same = n('same');
  return Math.max(cut / (cut + same || 1), add / (add + same || 1)) > .5;
}

/**
 * Элемент с правкой. Штрихи проводятся сами, когда элемент вставят в документ (в том же такте).
 * Для озвучки экрана он скрыт: верный ответ там называет вердикт.
 */
export function markupEl(mine, right) {
  let el;
  const strikes = [], unders = [];
  if (rewritten(mine, right)) {
    const old = h('span', {}, mine), good = h('span', {}, right);
    strikes.push(old);
    unders.push(good);
    el = h('div', { class: 'markup two', lang: 'en', 'aria-hidden': 'true' }, h('p', { class: 'mk-old' }, old), h('p', {}, good));
  } else {
    el = h('p', { class: 'markup', lang: 'en', 'aria-hidden': 'true' });
    const runs = [];
    for (const w of diffWords(mine, right)) {
      const last = runs[runs.length - 1];
      if (last?.kind === w.kind) last.t += ` ${w.t}`; else runs.push({ ...w });
    }
    for (const [i, r] of runs.entries()) {
      const span = h('span', { class: `mk-${r.kind}` }, r.t);
      if (r.kind === 'cut') strikes.push(span);
      el.append(...(i ? [' ', span] : [span]));
    }
  }
  queueMicrotask(() => {
    if (!el.isConnected) return;
    for (const s of strikes) mark(s, 'strike');
    for (const u of unders) mark(u, 'under', { delay: 350 });
  });
  return el;
}
