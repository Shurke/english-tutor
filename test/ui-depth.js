// UI «Глубины слов»: блок на экране «Слова», колода коллокаций и формы слова целиком, повторение карточек d:, 390×844.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import D from '../js/data/depth.js';

const SHOTS = join(tmpdir(), 'english-tutor-shots');
const GAP = /\u2003+/;
const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };

/** Правильный вариант для упражнения на экране: ищем единицу данных по тексту пропуска или предложению. */
function rightOptions(sentence, stem, kind) {
  if (sentence !== null) {
    const [before, after] = sentence.split(GAP);
    const hit = (text) => { const [b, a] = text.split('___'); return b === before && a === after; };
    if (kind === 'colloc') return D.colloc.filter((x) => hit(x.text)).flatMap((x) => x.answers);
    if (kind === 'family') return D.family.flatMap((x) => x.sentences).filter((s) => hit(s.text)).flatMap((s) => s.answers);
    return D.pair.flatMap((x) => x.items).filter((s) => hit(s.text)).map((s) => s.answer);
  }
  return D.register.filter((r) => r.ex === stem).flatMap((r) => r.formal);
}

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  mkdirSync(SHOTS, { recursive: true });
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const srsOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || 'null'));

  async function answer(p, kind, wrong = false) {
    if (await p.locator('#typed').count()) { // ввод: слово или официальный вариант
      const [before, after] = await p.evaluate(() => { const l = document.querySelector('.cloze-line'); return [l.firstChild.textContent, l.lastChild.textContent].map((s) => s.replace(/’/g, "'")); });
      let right;
      if (kind === 'register') right = D.register.flatMap((r) => r.formal.filter((f) => r.exFormal.toLowerCase() === (before + f + after).toLowerCase()));
      else right = rightOptions(`${before}\u2003\u2003${after}`, null, kind === 'family' ? 'family' : kind);
      if (!right?.length) throw new Error(`нет ответа для «${before}___${after}»`);
      await p.fill('#typed', wrong ? 'zzz' : right[0]);
      await p.click('#btn-check');
      await p.waitForSelector('#feedback');
      const verdict = await p.textContent('#feedback .verdict');
      const card = await p.textContent('#feedback');
      await p.click('#btn-next');
      return { verdict, card, typed: true };
    }
    const sentence = (await p.locator('.cloze').count()) ? await p.locator('.cloze').textContent() : null;
    const stem = sentence === null ? await p.locator('.stem-text').textContent() : null;
    const right = rightOptions(sentence, stem, kind);
    const opts = await p.locator('.opt').allTextContents();
    const idx = wrong ? opts.findIndex((o) => !right.includes(o)) : opts.findIndex((o) => right.includes(o));
    if (idx < 0) throw new Error(`нет варианта для «${sentence ?? stem}», верные: ${right}`);
    await p.locator('.opt').nth(idx).click();
    await p.waitForSelector('#feedback');
    const verdict = await p.textContent('#feedback .verdict');
    const card = await p.textContent('#feedback .wordcard');
    await p.click('#btn-next');
    return { verdict, card };
  }

  console.log('Глубина слов: блок и колода (test/ui-depth.js)');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/m/words');
    await p.waitForSelector('#depth-block');
    check((await p.textContent('.depth-title')) === 'Глубина: коллокации, формы слова, похожие слова, официальный стиль', 'на экране «Слова» блок «Глубина…»');
    check((await p.locator('#depth-block a[data-depth]').count()) === 4, 'в блоке четыре строки');
    check((await p.textContent('#depth-block')).includes('200 коллокаций') && (await p.textContent('#depth-block')).includes('60 пар'), 'в строках видно число единиц');
    check(await noOverflow(p), 'блок помещается в 390px');
    await p.screenshot({ path: join(SHOTS, 'depth-words.png') });

    await p.click('a[data-depth="colloc"]');
    await p.waitForFunction(() => document.querySelector('#wscreen h2')?.textContent === 'Коллокации');
    check((await p.locator('[data-deck]').count()) === 14 && (await p.textContent('#wscreen h2')) === 'Коллокации', 'вид «Коллокации»: 14 колод');
    await p.screenshot({ path: join(SHOTS, 'depth-colloc.png') });
    await p.click('[data-deck="colloc-1"]');
    await p.waitForSelector('#w-step');

    // знакомство: 15 карточек, у каждой фраза, перевод и список ошибок
    let intro = 0, shot = false;
    while (await p.locator('.stem-text').count() && !(await p.locator('.cloze').count()) && intro < 15) {
      if (!(await p.locator('.wrong-chips').count())) { check(false, 'в карточке коллокации нет блока «Так обычно ошибаются»'); }
      if (!shot) { shot = true; check(await noOverflow(p), 'карточка знакомства помещается в 390px'); await p.screenshot({ path: join(SHOTS, 'depth-intro.png') }); }
      await p.click('#btn-next'); intro++;
    }
    check(intro === 15, `знакомство: 15 карточек (${intro})`);
    let n = 0, first = true, notes = 0;
    while (!(await p.locator('#deck-done').count()) && n < 60) {
      if (n === 0) { check(await noOverflow(p), 'упражнение помещается в 390px'); await p.screenshot({ path: join(SHOTS, 'depth-ex.png') }); }
      const r = await answer(p, 'colloc', first && (first = false, true));
      if (r.card.trim().length > 12) notes++;
      n++;
    }
    await p.waitForSelector('#deck-done');
    check(n === 15 * 2 + 1 || n >= 30, `два круга по 15 и повтор ошибки (${n})`);
    check(notes === n, 'после каждого ответа — карточка с пояснением');
    const st = await srsOf(p);
    check(Object.keys(st.cards).length === 15 && Object.keys(st.cards).every((id) => id.startsWith('d:c:') && st.cards[id].box === 1), '15 коллокаций в повторениях, коробка 1');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.goto(URL0 + '#/depth/colloc');
    await p.waitForFunction(() => document.querySelector('#wscreen h2')?.textContent === 'Коллокации');
    check((await p.textContent('[data-deck="colloc-1"] .end')).includes('0 / 15'), 'в списке колод виден прогресс «выучено 0 / 15»');
    await p.context().close();
  }

  console.log('Глубина слов: ввод коллокации с соседним значением');
  {
    const p = await newPage(view);
    const t = today();
    await p.goto(URL0);
    await p.evaluate(([t]) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { 'd:c:take-a-risk': { box: 4, due: t, seen: 3, lapses: 0, last: t - 5 } }, newDay: 0, newCount: 0 })), [t]);
    await p.goto(URL0 + '#/review');
    await p.reload();
    await p.waitForSelector('#typed');
    await p.fill('#typed', 'pose');
    await p.click('#btn-check');
    await p.waitForSelector('#alt-note:not([hidden])');
    check((await p.textContent('#alt-note')).includes('Тоже сочетание, но значит «представлять риск»') && (await p.textContent('#alt-note')).includes('Здесь: «рискнуть, пойти на риск»'), 'ответ соседней коллокации — подсказка с двумя значениями');
    check((await p.locator('#feedback').count()) === 0 && (await p.inputValue('#typed')) === '' && !(await p.locator('#typed').isDisabled()), 'это не ответ: поле очищено, ввод повторяется');
    await p.fill('#typed', 'take');
    await p.click('#btn-check');
    await p.waitForSelector('#feedback.right');
    check((await srsOf(p)).cards['d:c:take-a-risk'].lapses === 0, 'после подсказки верный ответ засчитан без ошибки');
    await p.context().close();
  }

  console.log('Глубина слов: формы, пары, регистр и повторение');
  {
    const p = await newPage(view);
    for (const kind of ['family', 'pair', 'register']) {
      await p.goto(URL0 + `#/depth/${kind}/1`);
      await p.waitForSelector('#w-step');
      const total = (await p.textContent('#w-count')).split('/')[1].trim();
      let intro = 0;
      while (!(await p.locator('.opt').count()) && intro < 15) { await p.click('#btn-next'); intro++; }
      let n = 0;
      while (!(await p.locator('#deck-done').count()) && n < 40) {
        if (n === 0) { check(await noOverflow(p), `${kind}: упражнение помещается в 390px`); await p.screenshot({ path: join(SHOTS, `depth-${kind}.png`) }); }
        const r = await answer(p, kind);
        if (r.verdict !== 'Верно') { check(false, `${kind}: ответ по данным не принят (${n})`); break; }
        n++;
      }
      check(n >= 15 && (await p.locator('#deck-done').count()) === 1, `${kind}: колода пройдена верными ответами (${n}, шагов ${total})`);
      check((await p.textContent('#deck-done')).startsWith('Без ошибок'), `${kind}: без ошибок`);
    }
    const st = await srsOf(p);
    check(Object.keys(st.cards).filter((id) => id.startsWith('d:f:')).length === 15 && Object.keys(st.cards).filter((id) => id.startsWith('d:p:')).length === 15, 'карточки видов лежат в повторениях');

    // карточки d: в «Повторении на сегодня» и в прогрессе
    const t = today();
    const cs = Object.fromEntries(Object.entries(st.cards).slice(0, 5).map(([id, c]) => [id, { ...c, due: t }]));
    await p.evaluate(([cs]) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: cs, newDay: 0, newCount: 0 })), [cs]);
    await p.goto(URL0);
    await p.reload();
    check(/Сегодня 5 слов и выражений на повторение/.test(await p.textContent('#today-box')), 'на главном: 5 карточек d: к повторению');
    await p.goto(URL0 + '#/review');
    await p.waitForSelector('#r-step');
    let done = 0;
    for (let k = 0; k < 5; k++) {
      await p.waitForSelector('.opt');
      const prompt = await p.textContent('.task');
      const kindOfPrompt = prompt.includes('нужную форму') ? 'family' : (await p.locator('.cloze').count()) ? 'pair' : 'register';
      const r = await answer(p, kindOfPrompt);
      if (r.verdict === 'Верно') done++;
    }
    check(done === 5, 'повторение: пять карточек d: отвечены верно');
    await p.goto(URL0 + '#/progress/sections');
    await p.waitForSelector('#pg-words');
    check((await p.textContent('#pg-depth')).includes('Глубина: коллокации') && (await p.locator('#pg-depth .pg-row').count()) === 4, 'в «Прогрессе» четыре строки глубины, считаются как слова');
    check(await noOverflow(p), 'прогресс помещается в 390px');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
}
