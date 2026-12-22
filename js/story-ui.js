// Экраны сериала: список серий (#/story) и читалка (#/s/<n>) с переводом по касанию, письмами и прослушиванием.
// Разбор и правила — js/story.js, плеер — js/story-audio.js. Тексты ученика вставляются только как текст.
import { h, plural } from './dom.js';
import { icon } from './icons.js';
import * as S from './story.js';
import { createPlayer, pickStoryVoices, RATES } from './story-audio.js';
import EPISODES from './data/story/index.js';
import { WORDS, CONTRACTIONS, NAMES } from './data/story/lexicon.js';
import irregularVerbs from './data/irregular.js';
import { analyze } from './writecheck.js';
import * as SRS from './srs.js';
import { getState, saveState, today } from './srs-store.js';
import * as My from './myphrases.js';
import { LISTS, wid, getWord, findInExample } from './words.js';
import { getIdiom, iid, findSpan } from './idioms.js';
import IDIOMS from './data/idioms.js';
import { canSpeak, speak, hasEnglishVoice, watchVoice } from './speak.js';
import { logActivity } from './activity-store.js';

const LEX = { words: WORDS, contractions: CONTRACTIONS };
const IRREGULAR = S.irregularForms(irregularVerbs);
const APP_WORDS = new Map(LISTS.flatMap((l) => l.items.map((x) => [x.w.toLowerCase(), wid(x.w)])));
const PORTION = 12; // блоков серии в одной задаче при открытии
const EPISODE_GOAL_CARDS = 10; // сколько «карточек» дневной цели стоит прочитанная серия

const readStore = () => { try { return S.load(localStorage.getItem(S.KEY)); } catch { return S.fresh(); } };
let store = readStore();
const persist = () => { try { localStorage.setItem(S.KEY, JSON.stringify(store)); } catch { /* без сохранения */ } };

const cache = new Map();
async function loadEpisode(n) {
  const meta = EPISODES.find((e) => e.n === n);
  if (!meta) return null;
  if (!cache.has(n)) cache.set(n, S.parse((await meta.load()).default));
  return cache.get(n);
}

/** До перехода на экран: подгрузить и разобрать серию, чтобы читалка не открывалась пустой. */
export const preloadEpisode = (n) => loadEpisode(Number(n));

// Уход с экрана: замолчать, убрать обработчики и панели.
let cleanups = [];
function cleanup() { for (const f of cleanups.splice(0)) f(); }
window.addEventListener('hashchange', cleanup);
const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };

const back = (href, label) => h('a', { class: 'back', href, 'aria-label': 'Назад' }, icon('back'), label);
const words = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;

// ---------- список серий ----------
export function renderStory(host) {
  cleanup();
  store = readStore();
  const next = S.nextEpisode(store);
  const ready = next !== null && EPISODES.some((e) => e.n === next);
  const rows = EPISODES.map((e) => {
    const done = !!store.eps[e.n]?.done;
    const open = !!store.eps[e.n] || e.n === next; // названия и анонсы дальше открытого раскрыли бы сюжет
    return h('a', { class: `row st-ep${done ? ' done' : ''}`, href: `#/s/${e.n}`, 'data-ep': e.n },
      h('span', { class: 'ico' }, String(e.n)),
      h('span', { class: 'txt' }, open ? h('b', { class: 'en', lang: 'en' }, e.title) : h('b', {}, `Серия ${e.n}`), open ? h('small', {}, e.teaser) : null,
        h('small', { class: 'st-meta' }, `${e.minutes} мин${done ? ' · прочитана' : ''}`)),
      h('span', { class: 'go' }, icon(done ? 'check' : 'chevron')));
  });
  const letters = [];
  for (const e of EPISODES) for (const id of e.writes) {
    const t = store.texts[id]?.text;
    if (t) letters.push(h('article', { class: 'st-doc st-doc-letter st-own', 'data-letter': id },
      h('p', { class: 'st-doc-title' }, `Серия ${e.n}`), h('p', { class: 'st-own-text en', lang: 'en' }, t)));
  }
  host.replaceChildren(
    h('header', { class: 'bar' }, back('#/course', 'Курс')),
    h('h2', { class: 'en', lang: 'en' }, 'Not Lost Yet'),
    h('p', { class: 'sub' }, 'В бюро находок приходят заявления о вещах, которые ещё не потеряны.'),
    ...(ready ? [h('a', { class: 'btn primary st-start', id: 'st-start', href: `#/s/${next}` }, S.started(store) ? `Продолжить: серия ${next}` : 'Начать')] : []),
    h('div', { class: 'list', id: 'st-list' }, ...rows),
    ...(EPISODES.length < S.TOTAL ? [h('p', { class: 'sub', id: 'st-more' }, 'Продолжение пишется.')] : []),
    ...(letters.length ? [h('h3', {}, 'Ваши письма'), ...letters] : []));
}

// ---------- английский текст ----------
/**
 * Кусок английского текста со словами для касания и (если say) предложениями для прослушивания.
 * ctx: { gloss, role }. Слова — span.w[data-a] с данными в el.word.
 */
function english(rich, ctx, { say = true } = {}) {
  const { text, marks } = rich;
  const spans = S.glossSpans(text, ctx.gloss);
  const tokens = S.tokenize(text);
  const units = [...spans.map((s) => ({ a: s.a, b: s.b, gloss: s.g })),
    ...tokens.filter((t) => !spans.some((s) => t.a < s.b && t.b > s.a) && !S.isName(t.w, NAMES)).map((t) => ({ a: t.a, b: t.b }))];
  const sents = say ? S.sentences(text) : [];
  const cuts = [...new Set([0, text.length, ...marks.flatMap((m) => [m.a, m.b]), ...units.flatMap((u) => [u.a, u.b]), ...sents.flatMap((s) => [s.a, s.b])])].sort((a, b) => a - b);
  const frag = document.createDocumentFragment();
  let sentEl = null, sent = null, wordEl = null, unit = null;
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1];
    const s = sents.find((x) => a >= x.a && a < x.b) ?? null;
    if (s !== sent) {
      sent = s; unit = null;
      sentEl = s ? h('span', { class: 'st-s', 'data-role': ctx.role }) : null;
      if (s) { sentEl.say = text.slice(s.a, s.b).replace(/\n/g, ' '); frag.append(sentEl); }
    }
    const parent = sentEl ?? frag;
    let node = document.createTextNode(text.slice(a, b));
    for (const m of marks) if (a >= m.a && a < m.b) node = h(m.k === 'b' ? 'strong' : 'em', {}, node);
    const u = units.find((x) => a >= x.a && a < x.b) ?? null;
    if (!u) { unit = null; parent.append(node); continue; }
    if (u !== unit) {
      unit = u;
      wordEl = h('span', { class: 'w', 'data-gloss': u.gloss?.en });
      wordEl.word = { surface: text.slice(u.a, u.b), gloss: u.gloss ?? null, sentence: S.sentenceAt(text, u.a) };
      parent.append(wordEl);
    }
    wordEl.append(node);
  }
  return frag;
}
const en = (tag, props, rich, ctx, opts) => h(tag, { ...props, lang: 'en', class: `${props.class ?? ''} en`.trim() }, english(rich, ctx, opts));
const plain = (text) => ({ text: S.typographize(text), marks: [] });

// ---------- читалка ----------
export async function renderEpisode(host, id) {
  cleanup();
  store = readStore();
  const n = Number(id), hash = location.hash;
  const meta = EPISODES.find((e) => e.n === n);
  if (!meta) {
    host.replaceChildren(h('header', { class: 'bar' }, back('#/story', 'История')), h('p', { class: 'sub', id: 'st-missing' }, 'Продолжение пишется.'));
    return;
  }
  const ep = await loadEpisode(n);
  // письма из других серий, которые здесь показываются повторно: нужны их образцы
  const writes = new Map(S.writesOf(ep).map((w) => [w.id, w]));
  for (const ref of S.walk(ep.blocks).filter((b) => b.t === 'ref' && !writes.has(b.id))) {
    const other = EPISODES.find((e) => e.writes.includes(ref.id));
    const w = other && S.writesOf(await loadEpisode(other.n)).find((x) => x.id === ref.id);
    if (w) writes.set(w.id, w);
  }
  if (location.hash !== hash) return;

  const state = S.epState(store, n);
  persist();
  const body = h('div', { id: 'st-body', 'data-ep': n });
  const endBox = h('div', { id: 'st-end' });
  const listenBtn = h('button', { type: 'button', class: 'btn ghost st-listen', id: 'st-listen', hidden: true }, icon('sound'), 'Слушать');
  const pop = h('div', { id: 'st-pop', class: 'st-pop', role: 'dialog', 'aria-label': 'Перевод', hidden: true });
  const playerBar = h('div', { id: 'st-player', class: 'st-player', hidden: true });
  host.replaceChildren(
    h('header', { class: 'bar' }, back('#/story', 'История'), h('span', { class: 'grow' }), listenBtn),
    h('h2', { class: 'en st-title', lang: 'en' }, ep.title),
    h('p', { class: 'sub' }, `Серия ${n} · ${meta.minutes} мин`),
    body, endBox,
    h('div', { class: 'st-bottom' }, pop, playerBar));
  if (typeof ResizeObserver !== 'undefined') {
    const bottom = host.querySelector('.st-bottom');
    const room = new ResizeObserver(() => { endBox.style.paddingBottom = `${Math.max(240, bottom.offsetHeight + 32)}px`; });
    room.observe(bottom);
    cleanups.push(() => room.disconnect());
  }

  let selected = null;
  const closePop = () => { pop.hidden = true; selected?.classList.remove('sel'); selected = null; };
  let blocked = false;

  // ---- блоки ----
  function block(b, ctx) {
    if (b.t === 'p') return en('p', { class: 'st-p' }, b, ctx);
    if (b.t === 'break') return h('div', { class: 'st-break', role: 'separator' });
    if (b.t === 'line') return lineEl(b, ctx);
    if (b.t === 'gap') return h('div', { class: 'st-gap' });
    if (b.t === 'ref') return refEl(b, ctx);
    if (b.t === 'write') return writeEl(b, ctx);
    const inner = { ...ctx, inDoc: true, role: b.voice === 'rusk' ? 'rusk' : ctx.role };
    const doc = h('div', { class: `st-doc st-doc-${b.kind}` },
      b.title ? en('p', { class: 'st-doc-title' }, b.title, inner) : null,
      ...b.blocks.map((x) => block(x, inner)));
    if (b.kind === 'sign') for (const p of doc.querySelectorAll('.st-line, .st-own-text')) glueLastWords(p);
    return doc;
  }
  /** Неразрывный пробел перед последним словом: text-wrap: balance в длинном тексте срабатывает не везде. */
  function glueLastWords(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let word = false;
    for (const node of nodes.reverse()) {
      for (let i = node.data.length - 1; i >= 0; i--) {
        if (!/\s/.test(node.data[i])) word = true;
        else if (word) { if (node.data[i] === ' ') node.data = `${node.data.slice(0, i)}\u00a0${node.data.slice(i + 1)}`; return; }
      }
    }
  }
  /** «1. Name: значение» в бланке: номер и поле приглушены. */
  function lineEl(b, ctx) {
    const el = en('p', { class: 'st-line' }, b, ctx);
    const field = /^(\d+\. [^:?]+[:?]) /.exec(b.text);
    if (field) el.dataset.field = field[1];
    return el;
  }
  function refEl(b, ctx) {
    const { text, own } = S.letterFor(store, writes.get(b.id), b.id);
    // вне документа (сообщение по рации) письмо само набирается как документ
    const cls = ctx.inDoc ? null : 'st-doc st-doc-note';
    if (own) return h('div', { class: cls, 'data-ref': b.id }, h('p', { class: 'st-own-text en', lang: 'en' }, sayable(text, ctx)));
    return h('div', { class: cls, 'data-ref': b.id }, ...modelLines(text, ctx));
  }
  /** Письмо ученика: только текст, но его тоже можно послушать. */
  function sayable(text, ctx) {
    const frag = document.createDocumentFragment();
    let at = 0;
    for (const s of S.sentences(text)) {
      frag.append(text.slice(at, s.a));
      const el = h('span', { class: 'st-s', 'data-role': ctx.role }, text.slice(s.a, s.b));
      el.say = text.slice(s.a, s.b);
      frag.append(el);
      at = s.b;
    }
    frag.append(text.slice(at));
    return frag;
  }
  const modelLines = (text, ctx, opts) => text.split('\n').filter((l) => l.trim()).map((l) => en('p', { class: 'st-line' }, S.rich(l), ctx, opts));

  // ---- письмо ----
  function writeEl(w, ctx) {
    const sent = store.texts[w.id];
    const box = h('section', { class: 'st-write', 'data-write': w.id });
    if (sent) {
      const pick = S.pickOf(store.picks, w.id);
      const edit = () => {
        if (sent.text) store.drafts[w.id] = sent.text;
        delete store.texts[w.id];
        persist();
        redraw();
      };
      const model = () => h('details', { class: 'st-more st-model' }, h('summary', {}, 'Как написала Джоан'),
        h('div', { class: 'st-doc st-doc-letter' }, ...modelLines(S.modelOf(w, pick), ctx, { say: false })));
      if (w.later) {
        box.append(h('p', { class: 'st-sent' }, sent.text ? 'Отправлено' : 'Отправила Джоан'),
          h('div', { class: 'st-after' }, model(), h('button', { type: 'button', class: 'btn ghost st-edit', onclick: edit }, sent.text ? 'Изменить' : 'Написать своё')));
      } else if (sent.text) {
        box.append(h('div', { class: 'st-doc st-doc-letter st-own' }, h('p', { class: 'st-own-text en', lang: 'en' }, sayable(sent.text, ctx))),
          h('div', { class: 'st-after' }, model(), h('button', { type: 'button', class: 'btn ghost st-edit', onclick: edit }, 'Изменить')));
      } else {
        box.append(h('div', { class: 'st-doc st-doc-letter' }, ...modelLines(S.modelOf(w, pick), ctx)),
          h('button', { type: 'button', class: 'btn ghost st-edit', onclick: edit }, 'Написать своё'));
      }
      return box;
    }
    blocked = true;
    const area = h('textarea', { class: 'st-input en', id: `st-input-${w.id}`, rows: 4, lang: 'en', 'aria-label': 'Ваш текст по-английски', autocapitalize: 'sentences', spellcheck: 'false', maxlength: S.TEXT_MAX });
    area.value = store.drafts[w.id] ?? '';
    const grow = () => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight + 2}px`; };
    const msg = h('div', { class: 'st-msg', role: 'status' });
    // клавиатура iPhone занимает нижнюю половину: поднимаем поле к верху экрана, когда она выехала
    area.addEventListener('focus', () => setTimeout(() => {
      if (document.activeElement === area && area.getBoundingClientRect().bottom > window.innerHeight * 0.45) area.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 300));
    area.addEventListener('input', () => {
      if (area.value) store.drafts[w.id] = area.value; else delete store.drafts[w.id];
      persist();
      msg.replaceChildren();
      grow();
    });
    const resolve = (value) => {
      store.texts[w.id] = value;
      if (value.text) delete store.drafts[w.id];
      persist();
      redraw();
    };
    const send = () => {
      const text = area.value.trim();
      if (S.tokenize(text).length < S.MIN_WORDS) { msg.replaceChildren(h('p', {}, `Напишите хотя бы ${words(S.MIN_WORDS)}.`)); return area.focus(); }
      const errors = analyze(text).issues.filter((x) => x.level === 'error');
      if (!errors.length) return resolve({ text });
      msg.replaceChildren(
        h('ul', { class: 'st-issues' }, ...errors.slice(0, 5).map((x) => h('li', {},
          h('span', { class: 'en', lang: 'en' }, x.fix ? `${x.found} → ${x.fix}` : x.found), h('small', {}, x.message)))),
        h('div', { class: 'st-actions' },
          h('button', { type: 'button', class: 'btn', id: 'st-fix', onclick: () => { msg.replaceChildren(); area.focus(); area.setSelectionRange(errors[0].start, errors[0].end); } }, 'Исправить'),
          h('button', { type: 'button', class: 'btn', id: 'st-send-anyway', onclick: () => resolve({ text }) }, 'Отправить так')));
    };
    box.append(h('p', { class: 'st-task' }, w.task));
    if (w.picks.length) {
      box.append(h('div', { class: 'st-picks', role: 'radiogroup', 'aria-label': 'Вариант письма' }, ...w.picks.map((p) => h('label', { class: 'st-pick' },
        h('input', { type: 'radio', name: `pick-${w.id}`, value: p.id, checked: store.picks[w.id] === p.id, onchange: () => { store.picks[w.id] = p.id; persist(); } }),
        h('span', {}, p.ru)))));
    }
    box.append(area);
    if (w.words.length) {
      box.append(h('details', { class: 'st-more st-words' }, h('summary', {}, 'Пригодятся'),
        h('ul', {}, ...w.words.map((x) => h('li', {}, en('span', {}, { text: x, marks: [] }, ctx, { say: false }))))));
    }
    box.append(msg, h('div', { class: 'st-actions' },
      h('button', { type: 'button', class: 'btn primary', id: `st-send-${w.id}`, onclick: send }, 'Отправить'),
      h('button', { type: 'button', class: 'btn ghost', id: `st-skip-${w.id}`, onclick: () => resolve({ skip: true }) }, 'Пусть напишет Джоан')));
    requestAnimationFrame(grow); // в той же задаче это заставило бы считать вёрстку всей серии прямо сейчас
    return box;
  }

  // ---- отрисовка тела ----
  function* pieces() {
    blocked = false;
    const ctx = { gloss: ep.gloss, role: 'joan' };
    // ветки раскрываются на верхнем уровне и внутри документов; data-pos держится за блок рукописи
    for (const [i, b] of ep.blocks.entries()) {
      for (const [k, x] of S.resolveIfs([b], store.picks).entries()) {
        const el = block(x, ctx);
        el.dataset.pos = i * 100 + k;
        yield el;
        if (blocked) return;
      }
    }
  }
  const draw = () => body.replaceChildren(...pieces());
  /** Перерисовать после письма: всё выше не меняется, поэтому прокрутка остаётся на месте. */
  function redraw() {
    const y = window.scrollY;
    closePop();
    player?.stop();
    draw();
    drawEnd();
    window.scrollTo(0, y);
  }

  // ---- конец серии ----
  const sentencesOnPage = () => [...body.querySelectorAll('.st-s')].map((e) => e.say);
  /** Все слова и идиомы приложения, встретившиеся в серии. */
  function appIdsInEpisode() {
    const ids = new Set();
    for (const s of sentencesOnPage()) {
      for (const t of S.tokenize(S.straighten(s))) {
        const id = S.lemmas(t.w, IRREGULAR).map((l) => APP_WORDS.get(l)).find(Boolean);
        if (id) ids.add(id);
      }
      for (const x of IDIOMS) if (findSpan(S.straighten(s), x.en)) ids.add(iid(x.id));
    }
    return [...ids];
  }
  /** Отдать слова «личному тренеру»; его сбой не должен мешать чтению. */
  async function tellCoach(ids) {
    try { (await import('./coach-words.js')).noteSeen(ids); } catch { /* тренер недоступен */ }
  }
  function appWordsInEpisode() {
    const cards = getState().cards;
    const sents = sentencesOnPage();
    const found = [];
    for (const cardId of Object.keys(cards)) {
      const item = cardId.startsWith('w:') ? getWord(cardId) : cardId.startsWith('i:') ? getIdiom(cardId) : null;
      if (!item) continue;
      const hit = sents.find((s) => (item.w ? findInExample(s, item.w) : findSpan(S.straighten(s), item.en)));
      if (hit) found.push({ en: item.w ?? item.en, ru: item.ru, ex: hit });
    }
    return found;
  }
  const termList = (title, items, idAttr) => (items.length ? h('section', { class: 'st-terms', id: idAttr }, h('h3', {}, title),
    h('ul', {}, ...items.map((x) => h('li', {}, h('b', { class: 'en', lang: 'en' }, x.en), h('span', {}, ` — ${x.ru}`), h('small', { class: 'en', lang: 'en' }, x.ex))))) : null);

  function drawEnd() {
    if (blocked) return endBox.replaceChildren();
    const nextMeta = EPISODES.find((e) => e.n === n + 1);
    const tail = n >= S.TOTAL ? h('p', { class: 'st-fin', id: 'st-fin' }, 'Конец.')
      : nextMeta ? h('a', { class: 'btn primary', id: 'st-next', href: `#/s/${n + 1}`, onclick: () => { S.epState(store, n + 1).pos = 0; persist(); } }, `Серия ${n + 1}: ${nextMeta.title}`)
        : h('p', { class: 'st-fin', id: 'st-soon' }, 'Продолжение пишется.');
    const saved = Object.values(store.saved).filter((x) => x.ep === n);
    endBox.replaceChildren(...[termList('Слова из серии, которые вы учите', appWordsInEpisode(), 'st-learning'),
      termList('Сохранённые в этой серии', saved, 'st-saved'), tail].filter(Boolean));
    observer?.disconnect();
    observer?.observe(tail);
  }

  let observer = null;
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      if (blocked || !entries.some((e) => e.isIntersecting)) return;
      state.pos = 0;
      if (!state.done) {
        state.done = true;
        state.day = today();
        logActivity({ lessons: 1, cards: EPISODE_GOAL_CARDS });
        tellCoach(appIdsInEpisode());
      }
      persist();
    });
    cleanups.push(() => observer.disconnect());
  }

  // ---- перевод по касанию ----
  function lookup(word) {
    if (word.gloss) return { en: word.gloss.en, shown: word.surface, ru: word.gloss.ru };
    const r = S.translate(word.surface, LEX, IRREGULAR);
    if (!r) return { en: word.surface, shown: word.surface, ru: '' };
    const contraction = CONTRACTIONS[S.straighten(word.surface).toLowerCase()];
    return { en: contraction ? word.surface : r.lemma, shown: word.surface, ru: r.ru, full: r.lemma };
  }
  /** Карточка приложения с этим словом или выражением. */
  function cardId(text) {
    const q = S.straighten(text).toLowerCase();
    if (APP_WORDS.has(q)) return APP_WORDS.get(q);
    const keys = (s) => S.tokenize(S.straighten(s).replace(/\([^)]*\)/g, ' ')).map((t) => S.lemmas(t.w, IRREGULAR)).filter((l) => !['a', 'an', 'the', 'sb', 'sth'].includes(l[0]));
    const mine = keys(q);
    const idiom = IDIOMS.find((x) => {
      const theirs = keys(x.en);
      return theirs.length === mine.length && theirs.every((l, i) => mine[i].includes(l[0]));
    });
    return idiom ? iid(idiom.id) : null;
  }
  /** Сохранённое всё ещё на месте? Карточку могли удалить на другом экране. */
  const stillSaved = (rec) => (rec.kind === 'card' ? !!getState().cards[rec.id] : !!My.getCard(rec.id));
  const ctxSave = () => ({ cardId, cards: getState().cards, newLeft: SRS.newLeft(getState(), today()), inMine: (x) => My.hasDuplicate(My.getCards(), x) });

  function saveWord(item) {
    const plan = S.planSave(item, ctxSave());
    let rec = null;
    if (plan.kind === 'card') {
      SRS.introduce(getState(), plan.id, today());
      saveState();
      rec = { kind: 'card', id: plan.id };
    } else if (plan.kind === 'my') {
      const r = My.add(plan.fields);
      if (r.ok) rec = { kind: 'my', id: r.card.id };
    }
    if (!rec) return false;
    store.saved[S.saveKey(item.en)] = { ...rec, ep: n, en: item.en, ru: item.ru, ex: item.ex };
    persist();
    return true;
  }
  function undoSave(key) {
    const rec = store.saved[key];
    if (!rec) return;
    const st = getState(), card = st.cards[rec.id];
    // уже повторявшуюся карточку не стираем: это прогресс ученика
    if (!card?.seen) {
      if (rec.kind === 'my') My.remove(rec.id);
      else if (card) {
        delete st.cards[rec.id];
        if (st.newDay === today() && st.newCount > 0) st.newCount--;
        saveState();
      }
    }
    delete store.saved[key];
    persist();
  }

  function openWord(el) {
    if (selected === el) return closePop();
    closePop();
    selected = el;
    el.classList.add('sel');
    const found = lookup(el.word);
    const item = { en: found.en, ru: found.ru, ex: el.word.sentence };
    const key = S.saveKey(item.en);
    const actions = h('div', { class: 'st-pop-actions' });
    const drawSave = () => {
      const rec = store.saved[key];
      const from = el.closest('[data-pos]')?.querySelector('.st-s') && el.closest('.st-s');
      const fromBtn = from && player ? h('button', { type: 'button', class: 'btn ghost', id: 'st-from', onclick: () => { closePop(); player.play(queue().indexOf(from)); } }, 'Слушать отсюда') : null;
      let main;
      if (rec && stillSaved(rec)) {
        main = [h('button', { type: 'button', class: 'btn', id: 'st-save', disabled: true }, 'Сохранено'),
          h('button', { type: 'button', class: 'btn ghost', id: 'st-undo', onclick: () => { undoSave(key); drawSave(); drawEnd(); } }, 'Отменить')];
      } else {
        const plan = S.planSave(item, ctxSave());
        main = [plan.kind === 'known'
          ? h('button', { type: 'button', class: 'btn', id: 'st-save', disabled: true }, plan.label)
          : h('button', { type: 'button', class: 'btn primary', id: 'st-save', onclick: () => { if (saveWord(item)) { drawSave(); drawEnd(); } } }, 'Сохранить')];
      }
      actions.replaceChildren(...main, ...(fromBtn ? [fromBtn] : []));
    };
    const base = found.full && found.full.toLowerCase() !== S.straighten(found.shown).toLowerCase() ? found.full : null;
    pop.replaceChildren(
      h('div', { class: 'st-pop-head' },
        h('p', { class: 'st-pop-line' }, h('b', { class: 'en', lang: 'en', id: 'st-pop-en' }, found.shown),
          base ? h('span', { class: 'en st-pop-base', lang: 'en' }, ` ${base}`) : null,
          h('span', { id: 'st-pop-ru' }, ` — ${found.ru}`)),
        canSpeak() ? h('button', { type: 'button', class: 'st-icon', id: 'st-say', 'aria-label': 'Произнести', onclick: () => { player?.pause(); speak(found.shown); } }, icon('sound')) : null,
        h('button', { type: 'button', class: 'st-icon', id: 'st-pop-close', 'aria-label': 'Закрыть', onclick: closePop }, icon('close'))),
      actions);
    drawSave();
    pop.hidden = false;
  }
  listen(document, 'click', (e) => {
    const word = e.target.closest?.('.w');
    if (word && (body.contains(word))) {
      if (word.closest('summary, label')) return;
      return openWord(word);
    }
    // кнопка панели могла уже смениться другой: такое нажатие — не мимо панели
    if (!pop.hidden && e.target.isConnected && !e.target.closest?.('.st-bottom')) closePop();
  });

  // ---- прослушивание ----
  const queue = () => [...body.querySelectorAll('.st-s')].filter((el) => !el.closest('details'));
  let player = null, current = null, wake = null, touched = 0;
  const lock = async (on) => {
    try {
      if (on && !wake) wake = await navigator.wakeLock?.request('screen');
      else if (!on && wake) { const w = wake; wake = null; await w.release(); }
    } catch { wake = null; }
  };
  function showPlayer({ state: playing, i }) {
    current?.classList.remove('st-now');
    current = playing === 'idle' ? null : queue()[i] ?? null;
    current?.classList.add('st-now');
    // не тянем экран, если ученик только что листал сам
    if (current && playing === 'playing' && Date.now() - touched > 4000) current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    playerBar.hidden = playing === 'idle';
    listenBtn.hidden = playing !== 'idle' || !hasEnglishVoice();
    lock(playing === 'playing');
    if (playing === 'idle') return;
    playerBar.replaceChildren(
      h('button', { type: 'button', class: 'btn', id: 'st-prev', onclick: () => player.back() }, 'Назад'),
      h('button', { type: 'button', class: 'btn primary', id: 'st-pause', onclick: () => (player.state === 'playing' ? player.pause() : player.resume()) }, playing === 'playing' ? 'Пауза' : 'Дальше'),
      h('button', { type: 'button', class: 'btn', id: 'st-rate', 'aria-label': `Скорость ${player.rate}`, onclick: () => { player.setRate(RATES[(RATES.indexOf(player.rate) + 1) % RATES.length]); showPlayer({ state: player.state, i: player.index }); } }, `${player.rate}×`),
      h('button', { type: 'button', class: 'st-icon', id: 'st-stop', 'aria-label': 'Остановить', onclick: () => player.stop() }, icon('close')));
  }
  if (canSpeak()) {
    let voices = null;
    player = createPlayer({
      synth: speechSynthesis, Utterance: SpeechSynthesisUtterance,
      voices: () => (voices ??= pickStoryVoices(speechSynthesis.getVoices())),
      items: () => queue().map((el) => ({ text: el.say, role: el.dataset.role })),
      onChange: showPlayer,
    });
    const voicesReady = () => { voices = null; if (player.state === 'idle') listenBtn.hidden = !hasEnglishVoice(); };
    voicesReady();
    // speak.js обновляет свой список по тому же событию: проверяем после него
    listen(speechSynthesis, 'voiceschanged', () => setTimeout(voicesReady, 0));
    watchVoice(listenBtn, (ok) => { if (ok) voicesReady(); });
    listenBtn.addEventListener('click', () => {
      closePop();
      const top = queue().findIndex((el) => el.getBoundingClientRect().bottom > 40);
      player.play(window.scrollY > 120 ? Math.max(0, top) : 0);
    });
    cleanups.push(() => { player.stop(); lock(false); });
    for (const type of ['touchmove', 'wheel']) listen(window, type, () => { touched = Date.now(); }, { passive: true });
    listen(document, 'visibilitychange', () => { if (document.visibilityState === 'visible' && player.state === 'playing') { wake = null; lock(true); } });
  }

  // При открытии серия набирается порциями в отдельных задачах: начало уже читается, долгих задач нет
  let made = 0;
  for (const el of pieces()) {
    body.append(el);
    if (++made % PORTION === 0) {
      await new Promise((done) => setTimeout(done));
      if (location.hash !== hash) return;
    }
  }
  await new Promise((done) => setTimeout(done)); // конец серии (слова из неё, которые ученик учит) тоже отдельно
  if (location.hash !== hash) return;
  drawEnd();

  // ---- место чтения ----
  const saved = state.pos;
  if (saved) body.querySelector(`[data-pos="${saved}"]`)?.scrollIntoView({ block: 'start' });
  let timer = 0;
  const remember = () => {
    timer = 0;
    if (host.hidden || !body.isConnected) return;
    const first = [...body.children].find((el) => el.getBoundingClientRect().bottom > 40);
    const end = endBox.lastElementChild?.getBoundingClientRect();
    if (!first || (end && end.top < window.innerHeight)) return;
    state.pos = window.scrollY < 80 ? 0 : Number(first.dataset.pos);
    persist();
  };
  listen(window, 'scroll', () => { timer ||= setTimeout(remember, 150); }, { passive: true });
  cleanups.push(() => clearTimeout(timer));
}
