// Перевод по нажатию: английские слова из словаря приложения в пояснениях и примерах помечаются и открывают ту же
// карточку, что и в «Прогрессе» (нажатие ловит js/search-entry.js по data-card). Чего в словаре нет — обычный текст.
// Грузится лениво, сразу после первой отрисовки экрана; карточка — следом, чтобы не задерживать пометку. Черта — только под первым появлением слова на экране.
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
import { cardId } from './search-entry.js';

// ---------- чего не помечаем ----------
// Служебные и модальные глаголы: в «Did you…?» или «has been» это грамматика, а не «делать» и «быть».
// Не помечаются, даже если у ученика есть такая карточка в «Моих фразах».
const SERVICE = new Set('be am is are was were been being have has had having do does did done doing can cannot could may might will would shall should must ought'.split(' '));
// Слова, у которых карточка из словаря почти всегда не то, что в тексте. [] — в словаре нет (своя карточка ученика годится).
const WRONG = {
  "let's": [], // «давайте», а не let «позволять»
  going: [], // чаще будущее «going to», а не «идти, ехать»
  get: [], gets: [], got: [], getting: [], gotten: [], // «get back», «get to», «got it»: не «получать»
  forward: [], // «look forward to», а карточка — «переслать письмо»
  regards: [], regarding: [], // подпись «Regards» и «насчёт», а карточка — «считать»
  fine: [], // «хорошо, ладно», а карточка — «штраф»
  firm: [], // чаще «фирма», а карточка — «твёрдый»
  light: [], // «in light of», а карточка — «зажигать»
  bit: [], // «a bit», а карточка — «кусать»
  minutes: [], // «минуты», а карточка — «протокол»
  mistake: [], mistakes: [], // существительное «ошибка», а карточка — глагол «ошибочно принимать»
  check: [], // «проверить», а карточка — «счёт в ресторане»
  // бытовые значения из сценариев, в деловом тексте — другие
  clear: [], // «ясный», а не «зачислиться на счёт»
  opening: [], // «открытие», а не «свободное окно в расписании»
  credit: [], // не «бонус на следующий заказ»
  spot: [], // не «подстраховать в зале»
  season: [], // «сезон», а не «приправить»
  blast: [], snag: [], // не «врубить на полную» и не «урвать билеты»
  // неверный перевод хуже, чем никакого
  due: [], // «due to» — «из-за», а карточка — «подлежащий оплате»
  finance: [], results: [], costs: [], meeting: [], // чаще существительные, а карточки — глаголы того же корня
  left: [], // бывает «осталось», а не «уходить»
  anyway: [], // бывает «всё равно», а не «ладно, вернёмся к делу»
  address: [], addresses: [], // чаще «адрес»; addressed и addressing — глагол, они открываются
  // здесь есть верная карточка: ведём на неё
  found: ['g:find'], // прошедшее от find, а не found «основывать»
  declined: ['w:decline'], // не только «отклонённый платёж»
};

// ---------- словарь: форма → id карточек ----------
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
  for (const [w, ids] of Object.entries(WRONG)) if (ids.length) map.set(w, ids); else map.delete(w);
  return map;
}
const dict = build(); // сразу при загрузке модуля, чтобы не задерживать первую разметку

/** Однословные «Мои фразы»: слово → id. */
function ownWords(cards = getCards()) {
  const map = new Map();
  for (const c of cards) { const s = one(c.en); if (s) map.set(s, [...(map.get(s) ?? []), c.id]); }
  return map;
}

/** Карточка слова в любой форме или null. Из одинаковых — та, что ученик уже учит, иначе неправильный глагол. */
export function lookup(word, own = ownWords(), cards = getState().cards) {
  const full = word.toLowerCase().replace(/’/g, "'");
  const w = full === "let's" ? full : full.replace(/'s?$/, '');
  if (SERVICE.has(w)) return null;
  const ids = dict.get(w) ?? own.get(w) ?? [];
  return ids.filter((id) => cards[id]).sort((a, b) => cards[b].last - cards[a].last)[0] ?? ids.find((id) => id.startsWith('g:')) ?? ids[0] ?? null;
}

// ---------- где помечаем ----------
// пояснения и примеры
const ALWAYS = ['.theory:not(:has(.task))', '.feedback', '.wordcard', '.wcard .wc-ex', '.wcard .note', '.wcard .wc-why', '.wcard .pair-ex',
  '.wcard .alt-text', '.wcard .chips', '.note-text', '.cp-ex', '#model pre', '.rd-model'].join();
// текст задания — только после окончательного ответа: до него перевод был бы подсказкой
const ANSWERED = ['.cloze', '.tf-text', '.wrong-sentence', '.reply-line', '.xcard:not(.wcard) > .stem[lang="en"]'].join();
// на экране с этим ответить уже нельзя; data-pending — разбор показан, а ученик ещё решает (js/upgrade-ui.js)
const DONE = '#feedback:not([data-pending]), .wordcard';
const SKIP = 'button, a, input, textarea, label, summary, [data-card], .markup, .filled, .gap, .sr-only, .verdict, .style-badge, .wc-meta, .wc-colhead, .wcard .stem';
const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
const screenOf = (el) => el.closest('.screen, #card');

/** Что разметить из-за появившегося el: только он сам и то, что внутри, — не вся страница. */
function collect(el, boxes) {
  if (el.closest('#search')) return;
  const screen = screenOf(el);
  const done = !!screen?.querySelector(DONE);
  const sel = done ? `${ALWAYS},${ANSWERED}` : ALWAYS;
  if (el.closest(sel)) boxes.add(el);
  for (const box of el.querySelectorAll(sel)) boxes.add(box);
  // только что ответили: открывается и задание выше
  if (done && (el.matches(DONE) || el.querySelector(DONE))) for (const box of screen.querySelectorAll(ANSWERED)) boxes.add(box);
}

/** Пометить слова. Сначала всё читаем (стили), потом всё пишем: иначе стили пересчитываются на каждом куске. */
function mark(boxes, screens) {
  if (!boxes.size) return;
  const nodes = new Map(); // кусок текста → карточка, в которой он стоит: саму себя она не подчёркивает
  for (const box of boxes) {
    // в окне карточка названа сама, на странице карточки — по адресу
    const self = box.closest('#card')?.dataset.id ?? (box.closest('.wcard') ? cardId(location.hash) : null);
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/[A-Za-z]/.test(n.data) && !n.parentElement.closest(SKIP)) nodes.set(n, self);
  }
  if (!nodes.size) return;
  const own = ownWords(), { cards } = getState();
  const plan = [];
  for (const [node, self] of nodes) {
    const text = node.data, out = [];
    let from = 0;
    for (const m of text.matchAll(WORD)) {
      const id = lookup(m[0], own, cards);
      if (!id || id === self) continue;
      const el = document.createElement('span');
      el.className = 'tw';
      el.dataset.card = id;
      el.textContent = m[0];
      out.push(text.slice(from, m.index), el);
      from = m.index + m[0].length;
    }
    if (!out.length) continue;
    out.push(text.slice(from));
    // во flex-строке куски текста разъехались бы: остаются одним элементом
    plan.push([node, out, /flex|grid/.test(getComputedStyle(node.parentElement).display)]);
  }
  for (const [node, out, flex] of plan) {
    screens.add(screenOf(node.parentElement));
    if (flex) {
      const line = document.createElement('span');
      line.append(...out);
      node.replaceWith(line);
    } else node.replaceWith(...out);
  }
}

/** Черта — под первым появлением каждого слова на экране; остальные нажимаются так же. */
function underline(screen) {
  const seen = new Set();
  for (const el of screen.querySelectorAll('.tw')) {
    const hidden = el.closest('[hidden]');
    const first = !(hidden && screen.contains(hidden) && hidden !== screen) && !seen.has(el.dataset.card);
    if (first) seen.add(el.dataset.card);
    el.classList.toggle('tw-first', first);
  }
}

function update(changed) {
  const boxes = new Set(), screens = new Set();
  for (const el of changed.add) collect(el, boxes);
  mark(boxes, screens);
  for (const s of screens) if (s) underline(s);
  for (const s of changed.redraw) if (!screens.has(s)) underline(s);
}

const observer = new MutationObserver((list) => {
  const add = new Set(), redraw = new Set();
  for (const m of list) {
    if (m.type === 'attributes') { add.add(m.target); continue; } // ученик решил: ответ стал окончательным
    for (const n of m.addedNodes) {
      const el = n.nodeType === 1 ? n : n.nodeType === 3 ? m.target : null;
      if (el?.isConnected) add.add(el);
    }
    // ушло помеченное слово — черта может перейти к следующему
    if ([...m.removedNodes].some((n) => n.nodeType === 1 && (n.matches('.tw') || n.querySelector('.tw')))) {
      const s = screenOf(m.target);
      if (s) redraw.add(s);
    }
  }
  update({ add, redraw });
  observer.takeRecords(); // свои правки второго прохода не вызывают
});
observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ['data-pending'] });
// фокус остаётся на «Дальше»: нажатие на слово не должно ломать Enter
document.addEventListener('mousedown', (e) => { if (e.target.closest?.('.tw')) e.preventDefault(); });
// то, что уже нарисовано, пока модуль грузился
update({ add: document.querySelectorAll('.screen, #card'), redraw: [] });
observer.takeRecords();
setTimeout(() => import('./card-ui.js').catch(() => {})); // чтобы нажатие открыло карточку сразу
