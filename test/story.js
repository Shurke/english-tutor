// Сериал: формат рукописи, ветки, письма, перевод всех слов всех серий, плеер. Подключается из test/run.js.
import { readFileSync } from 'node:fs';
import * as S from '../js/story.js';
import { createPlayer, pickStoryVoices } from '../js/story-audio.js';
import { storyStatus, nextEpisode } from '../js/story-entry.js';
import EPISODES from '../js/data/story/index.js';
import { WORDS, CONTRACTIONS, NAMES } from '../js/data/story/lexicon.js';
import irregular from '../js/data/irregular.js';
import { build, plan, validate } from '../js/backup.js';

const SAMPLE = `# 2 | A "Test"
> Анонс.

Prose *italic* and **bold**.
Same paragraph.

***

:::letter voice=rusk | From: Ann
Hi "you",

:::if w1=a
First.
:::
:::if w1=b
Second.
:::
:::

:::write w1
task: Напишите.
pick a: раз
pick b: два
show: later
words: in advance | on it
model: Line one.
Line two.
:::

:::sign | CORRECTION
{{w1}}
:::

== gloss
in advance | заранее`;

export default async function ({ check }) {
  console.log('Сериал (test/story.js)');
  const ep = S.parse(SAMPLE);
  check(ep.n === 2 && ep.title === 'A “Test”' && ep.teaser === 'Анонс.' && ep.blocks.map((b) => b.t).join() === 'p,break,doc,write,doc', 'разбор: заголовок, анонс, блоки');
  check(ep.blocks[0].text === 'Prose italic and bold. Same paragraph.' && ep.blocks[0].marks.map((m) => m.k).join() === 'i,b', 'курсив и жирный без звёздочек');
  const letter = ep.blocks[2], w = ep.blocks[3];
  check(letter.kind === 'letter' && letter.voice === 'rusk' && letter.title.text === 'From: Ann' && letter.blocks[0].text === 'Hi “you”,', 'документ: вид, голос, заголовок, кавычки типографские');
  check(w.later && w.picks.length === 2 && w.words.join() === 'in advance,on it' && w.models.a === 'Line one.\nLine two.' && w.models.b === w.models.a, 'write: поля, многострочный образец, model b = model');
  const lines = (picks) => S.resolveIfs(ep.blocks, picks)[2].blocks.filter((b) => b.t === 'line').map((b) => b.text).join('|');
  check(lines({}) === 'Hi “you”,|First.' && lines({ w1: 'a' }) === lines({}) && lines({ w1: 'b' }) === 'Hi “you”,|Second.', 'обе ветки if; без выбора — ветка a');
  check(ep.blocks[4].kind === 'sign' && ep.blocks[4].blocks[0].t === 'ref', '{{w1}} внутри документа');
  const store = S.fresh();
  check(S.letterFor(store, w).text === w.models.a && !S.letterFor(store, w).own, '{{w}} без письма — образец');
  store.texts.w1 = { text: 'My <b>own</b>.' };
  check(S.letterFor(store, w).text === 'My <b>own</b>.' && S.letterFor(store, w).own, '{{w}} — письмо ученика как есть, без разметки');
  store.texts.w1 = { skip: true };
  store.picks.w1 = 'b';
  check(!S.letterFor(store, w).own && !S.isOpenWrite(store, 'w1'), 'пропуск: образец, блок закрыт');
  let threw = 0;
  for (const bad of ['нет заголовка', '# 1 | A\n\n:::form\nx', '# 1 | A\n\n:::poster\nx\n:::']) { try { S.parse(bad); } catch { threw++; } }
  check(threw === 3, 'ошибки формата не проходят молча');

  // предложения и выражения
  const cut = (t) => S.sentences(t).map((s) => t.slice(s.a, s.b));
  check(cut('I met Mr. Rusk at 5:15 p.m. on Route 9. He said “Hi.” Then E. Rusk left!').length === 3, 'предложения не режутся на Mr., p.m., инициале');
  check(cut('1. Name: Emmett Rusk').length === 1, 'номер строки бланка — не предложение');
  check(S.glossSpans('I’m told it’s “Run” here', [{ en: "I'm told", ru: '' }, { en: '"Run"', ru: '' }]).length === 2, 'gloss находится при любых кавычках');
  check(S.tokenize('At 5:15, box 4, L-2 p.m.').map((t) => t.w).join() === 'At,box,L-2,p.m', 'числа и время — не слова');

  // все серии
  check(EPISODES.length >= 1 && EPISODES.every((e, i) => e.n === i + 1), `серии по порядку: ${EPISODES.length}`);
  const forms = S.irregularForms(irregular), lex = { words: WORDS, contractions: CONTRACTIONS };
  const parsed = [], missing = [], untranslated = new Set();
  for (const meta of EPISODES) {
    const e = S.parse((await meta.load()).default);
    parsed.push(e);
    const texts = S.englishOf(e);
    for (const g of e.gloss) if (!g.ru || !texts.some((t) => S.glossSpans(t.text, [g]).length)) missing.push(`${e.n}: ${g.en}`);
    for (const t of texts) {
      const spans = S.glossSpans(t.text, e.gloss);
      for (const tok of S.tokenize(t.text)) {
        if (spans.some((s) => tok.a < s.b && tok.b > s.a) || S.isName(tok.w, NAMES)) continue;
        if (!S.translate(tok.w, lex, forms)) untranslated.add(`${e.n}:${tok.w}`);
      }
    }
    check(e.n === meta.n && e.title === meta.title && meta.writes.join() === e.blocks.filter((b) => b.t === 'write').map((b) => b.id).join(), `серия ${meta.n}: оглавление совпадает с рукописью (node test/story-import.js)`);
  }
  check(!missing.length, missing.length ? `нет в тексте дословно: ${missing.join('; ')}` : 'каждая строка gloss дословно есть в своей серии');
  check(!untranslated.size, untranslated.size ? `без перевода: ${[...untranslated].slice(0, 20).join(', ')}` : 'перевод есть у каждого слова всех серий');
  const writes = parsed.flatMap(S.writesOf);
  const refs = parsed.flatMap((e) => S.walk(e.blocks).filter((b) => b.t === 'ref').map((b) => b.id));
  check(refs.every((id) => writes.some((x) => x.id === id)), 'у каждого {{w}} есть своё письмо');
  check(writes.filter((x) => x.later).every((x) => refs.includes(x.id)), 'письмо с show: later появляется ниже');
  const t = (word) => S.translate(word, lex, forms)?.lemma;
  check(t('lives') === 'live' && t('noting') === 'note' && t('hissed') === 'hiss' && t('scarves') === 'scarf' && t('tried') === 'try' && t('didn’t') === 'did not', 'леммы');

  // сохранение
  const ctx = { cardId: (x) => (x === 'lose' ? 'w:lose' : null), cards: {}, newLeft: 5, inMine: () => false };
  const item = { en: 'lose', ru: 'терять', ex: 'I lose.' };
  check(S.planSave(item, ctx).kind === 'card' && S.planSave(item, { ...ctx, newLeft: 0 }).kind === 'my', 'слово приложения — карточка; лимит новых исчерпан — «Моя фраза»');
  check(S.planSave(item, { ...ctx, cards: { 'w:lose': {} } }).label === 'Уже учите' && S.planSave(item, { ...ctx, inMine: () => true }).kind === 'known', 'уже изучаемое не добавляется');

  // хранилище
  check([null, '{', '[]', '{"eps":5,"texts":{"__proto__":1}}'].every((r) => JSON.stringify(S.load(r)) === JSON.stringify(S.fresh())), 'битые данные не ломают');
  const st = S.fresh();
  st.drafts.w1 = 'draft'; st.texts.w2 = { text: 'sent' }; st.eps[1] = { pos: 300, done: true, day: 5 };
  check(JSON.stringify(S.load(JSON.stringify(st))) === JSON.stringify(st), 'черновик, письмо и место чтения сохраняются');
  const copy = validate(JSON.stringify(build({ [S.KEY]: JSON.stringify(st) })));
  check(copy.ok && plan(copy.backup, {}).set[S.KEY] === JSON.stringify(st), 'прогресс сериала попадает в резервную копию');

  // вход
  check(storyStatus().text === `Сериал на английском, ${S.TOTAL} серий` && nextEpisode().href === '#/s/1', 'storyStatus и nextEpisode до начала');
  let raw = null;
  globalThis.localStorage = { getItem: () => raw, setItem() {} };
  raw = JSON.stringify({ eps: { 1: { done: true } } });
  check(storyStatus().text === `Серия 2: ${EPISODES[1].title}` && nextEpisode().sub === storyStatus().text, 'в процессе: следующая серия');
  raw = JSON.stringify({ eps: Object.fromEntries(EPISODES.map((e) => [e.n, { done: true }])) });
  check(nextEpisode() === null && (EPISODES.length < S.TOTAL || storyStatus().text === 'Прочитано'), 'всё прочитано');
  delete globalThis.localStorage;
  check(!/story-ui|lexicon/.test(readFileSync(new URL('../js/story-entry.js', import.meta.url), 'utf8')), 'вход не тянет тексты и словарь');

  // плеер
  const said = [], states = [];
  let last;
  const synth = { speak: (u) => { said.push(u); last = u; }, cancel() {} };
  class U { constructor(text) { this.text = text; } }
  const v = pickStoryVoices([{ name: 'Daniel', lang: 'en-GB' }, { name: 'Samantha', lang: 'en-US' }, { name: 'Milena', lang: 'ru-RU' }]);
  check(v.joan.voice.name === 'Samantha' && v.rusk.voice.name === 'Daniel', 'два голоса');
  const one = pickStoryVoices([{ name: 'Samantha', lang: 'en-US' }]);
  check(one.rusk.voice === one.joan.voice && one.rusk.pitch < 1 && pickStoryVoices([]) === null, 'один голос — Раск ниже тоном; нет голосов — null');
  const p = createPlayer({ synth, Utterance: U, voices: () => v, items: () => [{ text: 'one', role: 'joan' }, { text: 'two', role: 'rusk' }, { text: 'three', role: 'joan' }], onChange: (s) => states.push(s.state) });
  p.play(0);
  const first = last;
  first.onend();
  check(said.map((u) => u.text).join() === 'one,two' && last.voice.name === 'Daniel', 'по порядку, по одному предложению, голосом Раска');
  p.pause();
  first.onend(); last.onend();
  check(said.length === 2 && p.state === 'paused', 'пауза: отменённые utterance ничего не двигают');
  p.resume();
  check(last.text === 'two', 'продолжение с того же предложения');
  p.back();
  check(last.text === 'one', 'назад на предложение');
  p.setRate(1.1);
  check(last.text === 'one' && last.rate === 1.1, 'скорость применяется к текущему предложению');
  last.onend(); last.onend(); last.onend();
  check(p.state === 'idle' && states.at(-1) === 'idle', 'в конце очереди плеер останавливается');
}
