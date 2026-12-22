// Перевод по нажатию: английские слова из словаря приложения в пояснениях и примерах помечаются и открывают ту же
// карточку, что и в «Прогрессе» (нажатие ловит js/search-entry.js по data-card). Чего в словаре нет — обычный текст.
// Грузится лениво, вместе с карточкой и её данными.
import { LISTS, wid, isRealForm } from './words.js';
import { formsOf } from './word-forms.js';
import * as V from './irregular.js';
import IDIOMS from './data/idioms.js';
import PHRASES from './data/phrases.js';
import { iid } from './idioms.js';
import { phid } from './phrases.js';
import { BLOCKS } from './everyday.js';
import { getCards } from './myphrases.js';
import { getState } from './srs-store.js';
import './card-ui.js';

// ---------- словарь: форма → id карточек ----------
let dict = null;
const one = (en) => { const s = String(en).toLowerCase().replace(/’/g, "'").replace(/^(to|a|an|the) /, '').trim(); return /^[a-z]+([-'][a-z]+)*$/.test(s) ? s : null; };
function build() {
  const map = new Map();
  const put = (form, id) => { const ids = map.get(form); if (!ids) map.set(form, [id]); else if (!ids.includes(id)) ids.push(id); };
  const single = (en, id) => { const s = one(en); if (s) put(s, id); };
  // сначала само слово, потом формы: «meeting» — это слово из списка, а не форма «meet»
  for (const l of LISTS) for (const it of l.items) single(it.w, wid(it.w));
  const verbs = V.decks().flatMap((d) => d.ids).map((id) => V.getVerb(id));
  for (const v of verbs) single(v.base, v.id);
  for (const x of IDIOMS) single(x.en, iid(x.id));
  for (const x of PHRASES) single(x.en, phid(x.id));
  for (const b of BLOCKS) for (const s of b.scenarios) for (const v of s.vocab) single(v.en, v.key);
  const base = new Set(map.keys());
  const form = (f, id) => { const s = f.toLowerCase(); if (!base.has(s)) put(s, id); };
  for (const l of LISTS) for (const it of l.items) for (const f of formsOf(it.w)) if (isRealForm(it.w, f)) form(f, wid(it.w));
  for (const v of verbs) for (const f of [...V.variants(v.past), ...V.variants(v.pp), ...formsOf(v.base).filter((f) => !f.endsWith('ed'))]) form(f, v.id);
  return map;
}

/** Карточка слова в любой форме или null. Из одинаковых — та, что ученик уже учит, иначе неправильный глагол. */
export function lookup(word, mine = getCards()) {
  dict ??= build();
  const w = word.toLowerCase().replace(/’/g, "'").replace(/'s?$/, '');
  const ids = dict.get(w) ?? mine.filter((c) => one(c.en) === w).map((c) => c.id);
  const { cards } = getState();
  return ids.filter((id) => cards[id]).sort((a, b) => cards[b].last - cards[a].last)[0] ?? ids.find((id) => id.startsWith('g:')) ?? ids[0] ?? null;
}

// ---------- где помечаем ----------
// пояснения и примеры
const ALWAYS = ['.theory:not(:has(.task))', '.feedback', '.wordcard', '.wcard .wc-ex', '.wcard .note', '.wcard .wc-why', '.wcard .pair-ex',
  '.wcard .alt-text', '.wcard .chips', '.note-text', '.cp-ex', '#model pre', '.rd-model'].join();
// текст задания — только после ответа: до него перевод был бы подсказкой
const ANSWERED = ['.cloze', '.tf-text', '.wrong-sentence', '.reply-line', '.xcard:not(.wcard) > .stem[lang="en"]'].join();
const SKIP = 'button, a, input, textarea, label, summary, [data-card], .markup, .filled, .gap, .sr-only, .verdict, .style-badge, .wc-meta, .wc-colhead, .wcard .stem';
const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

function wrap(node, mine, self) {
  const text = node.data, out = [];
  let from = 0;
  for (const m of text.matchAll(WORD)) {
    const id = lookup(m[0], mine);
    if (!id || id === self) continue;
    const el = document.createElement('span');
    el.className = 'tw';
    el.dataset.card = id;
    el.textContent = m[0];
    out.push(text.slice(from, m.index), el);
    from = m.index + m[0].length;
  }
  if (!out.length) return;
  out.push(text.slice(from));
  // во flex-строке куски текста разъехались бы: остаются одним элементом
  if (/flex|grid/.test(getComputedStyle(node.parentElement).display)) {
    const line = document.createElement('span');
    line.append(...out);
    node.replaceWith(line);
  } else node.replaceWith(...out);
}

/** Разметить всё разрешённое внутри root. Повторный проход ничего не меняет. */
export function scan(root = document.body) {
  const boxes = [...root.querySelectorAll(ALWAYS)];
  for (const screen of root.querySelectorAll('.screen')) {
    if (screen.querySelector('#feedback, .wordcard')) boxes.push(...screen.querySelectorAll(ANSWERED));
  }
  if (!boxes.length) return;
  const mine = getCards();
  for (const box of boxes) {
    if (box.closest('[hidden]')) continue;
    const self = box.closest('#card')?.dataset.id;
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/[A-Za-z]/.test(n.data) && !n.parentElement.closest(SKIP)) nodes.push(n);
    for (const n of nodes) wrap(n, mine, self);
  }
}

new MutationObserver((list) => { if (list.some((m) => !m.target.closest?.('#search'))) scan(); })
  .observe(document.body, { childList: true, subtree: true });
// фокус остаётся на «Дальше»: нажатие на слово не должно ломать Enter
document.addEventListener('mousedown', (e) => { if (e.target.closest?.('.tw')) e.preventDefault(); });
scan();
