// Тесты данных словаря (js/data/{verbs,nouns,adjectives}-more.js: слова 41–500 каждого списка).
// Подключается из test/run.js одной строкой. Эталонные файлы verbs/nouns/adjectives.js (если есть в ветке) тоже участвуют в проверке дублей.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NAMES = ['verbs', 'nouns', 'adjectives'];
const COUNT = 460;
const hasRu = (t) => /[а-яё]/i.test(t);
const IRR = {repay:['repaid'],freeze:['froze','frozen'],bring:['brought'],build:['built'],buy:['bought'],choose:['chose','chosen'],cut:['cut'],deal:['dealt'],draw:['drew','drawn'],drive:['drove','driven'],feed:['fed'],feel:['felt'],find:['found'],forbid:['forbade','forbidden'],forecast:['forecast'],foresee:['foresaw','foreseen'],get:['got','gotten'],give:['gave','given'],hold:['held'],keep:['kept'],lead:['led'],lend:['lent'],let:['let'],make:['made'],mean:['meant'],overtake:['overtook','overtaken'],overrun:['overran'],pay:['paid'],put:['put'],read:['read'],rebuild:['rebuilt'],redo:['redid','redone'],run:['ran'],say:['said'],see:['saw','seen'],seek:['sought'],sell:['sold'],send:['sent'],set:['set'],shed:['shed'],show:['shown'],shrink:['shrank','shrunk'],spend:['spent'],spread:['spread'],stand:['stood'],strike:['struck'],take:['took','taken'],teach:['taught'],tell:['told'],think:['thought'],undergo:['underwent','undergone'],undertake:['undertook','undertaken'],understand:['understood'],undo:['undid','undone'],upset:['upset'],win:['won'],withdraw:['withdrew','withdrawn'],write:['wrote','written'],overcome:['overcame'],bear:['bore','borne'],begin:['began','begun'],break:['broke','broken'],bid:['bid'],burst:['burst'],cost:['cost'],fall:['fell','fallen'],grow:['grew','grown'],hide:['hid','hidden'],hit:['hit'],lay:['laid'],lose:['lost'],meet:['met'],rise:['rose','risen'],speak:['spoke','spoken'],steal:['stole','stolen'],swear:['swore','sworn'],throw:['threw','thrown'],wear:['wore','worn'],withhold:['withheld'],uphold:['upheld'],outperform:[],mislead:['misled'],override:['overrode','overridden'],oversee:['oversaw','overseen'],overlook:[],underline:[],lead:['led'],sit:['sat'],spin:['spun'],bind:['bound'],bet:['bet'],become:['became'],come:['came'],do:['did','done'],go:['went','gone'],know:['knew','known'],leave:['left'],offset:['offset'],reset:['reset'],reshape:[],reapply:[],undercut:['undercut'],inset:[],shut:['shut'],split:['split'],quit:['quit'],rewrite:['rewrote','rewritten'],resell:['resold'],retell:['retold'],unwind:['unwound'],withstand:['withstood'],outweigh:[],foretell:['foretold'],sustain:[],ring:['rang','rung'],hurt:['hurt'],lie:['lay','lain']};
// формы слова в примере: как в js/words.js (formsOf) плюс неправильные глаголы и множественное число существительных
function forms(kind, w) {
  const s = new Set([w]);
  if (kind === 'adjectives') return [...s];
  s.add(w + 's'); s.add(w + 'es');
  if (/[^aeiou]y$/.test(w)) { s.add(w.slice(0, -1) + 'ies'); s.add(w.slice(0, -1) + 'ied'); }
  if (kind === 'verbs') {
    s.add(w + 'ed'); s.add(w + 'ing');
    if (/e$/.test(w)) { s.add(w + 'd'); s.add(w.slice(0, -1) + 'ing'); }
    const l = w.slice(-1); s.add(w + l + 'ed'); s.add(w + l + 'ing');
    for (const f of IRR[w] ?? []) s.add(f);
  } else {
    if (/(f|fe)$/.test(w)) s.add(w.replace(/fe?$/, 'ves'));
    if (/is$/.test(w)) s.add(w.replace(/is$/, 'es'));
    if (/(on|um)$/.test(w)) s.add(w.slice(0, -2) + 'a');
    if (/ix$/.test(w)) s.add(w.replace(/ix$/, 'ices'));
  }
  return [...s];
}

export default async function ({ check, fail, ok }) {
  console.log('словарь (слова 41–500)');
  const seen = new Map();
  const note = (w, where) => { if (seen.has(w)) fail(`дубль «${w}»: ${where} и ${seen.get(w)}`); else seen.set(w, where); };
  for (const n of NAMES) {
    const p = `js/data/${n}.js`;
    if (existsSync(join(ROOT, p))) for (const it of (await import('../' + p)).default) note(it.w, p);
  }
  for (const kind of NAMES) {
    const file = `js/data/${kind}-more.js`;
    const items = (await import('../' + file)).default;
    check(items.length === COUNT, `${file}: ${COUNT} слов (сейчас ${items.length})`);
    let bad = 0;
    const err = (w, msg) => { bad++; fail(`${kind}: «${w}» — ${msg}`); };
    for (const it of items) {
      const { w, ru, ex, exRu, col, lvl } = it;
      if (typeof w !== 'string' || !/^[a-z][a-z-]*$/.test(w)) { err(w, 'слово: строчные латинские буквы'); continue; }
      note(w, file);
      if (!ru || !hasRu(ru)) err(w, 'нет перевода ru');
      if (!ex || !/[a-z]/i.test(ex) || !/[.?!]$/.test(ex)) err(w, 'нет примера ex (с точкой в конце)');
      else if (!new RegExp('\\b(' + forms(kind, w).join('|').replace(/-/g, '\\-') + ')\\b', 'i').test(ex)) err(w, 'пример не содержит слово: ' + ex);
      if (!exRu || !hasRu(exRu)) err(w, 'нет перевода примера exRu');
      if (!Array.isArray(col) || col.length < 2 || col.length > 3 || col.some((c) => !c || hasRu(c))) err(w, 'col: 2–3 английские коллокации');
      if (lvl !== 'B2' && lvl !== 'C1') err(w, 'lvl: B2 или C1');
      if (it.unc !== undefined && it.unc !== true) err(w, 'unc может быть только true');
      if (it.unc && kind !== 'nouns') err(w, 'unc только у существительных');
      if (it.note !== undefined && !hasRu(it.note)) err(w, 'note по-русски');
      const extra = Object.keys(it).filter((k) => !['w', 'ru', 'ex', 'exRu', 'col', 'lvl', 'unc', 'note'].includes(k));
      if (extra.length) err(w, 'лишние поля: ' + extra.join(', '));
    }
    if (!bad) ok(`${file}: поля, примеры с формами слова, дубли`);
  }
}
