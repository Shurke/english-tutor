// UI-проверки модуля «Идиомы»: подключается из test/ui.js.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import IDIOMS, { THEMES } from '../js/data/idioms.js';
import { particleOf, STYLES } from '../js/idioms.js';

export default async function run({ newPage, URL0, phone }) {
  let failures = 0;
  const check = (cond, m) => { if (cond) console.log(`  ✓ ${m}`); else { failures++; console.log(`  ✗ ${m}`); } };
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const view = { ...phone, viewport: { width: 375, height: 667 } };
  const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]'); }, sel);
  const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const srsOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || 'null'));
  const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };

  /** Ответить на упражнение по идиоме (верный вариант берём из данных); возвращает { verdict, kind }. */
  async function answer(p, wrong = false) {
    let kind;
    if (await p.locator('#typed').count()) {
      kind = 'particle';
      const ru = await p.locator('.stem-sub').textContent();
      const it = IDIOMS.find((x) => x.ru === ru);
      await p.fill('#typed', wrong ? 'zzz' : ` ${particleOf(it.en).answer.toUpperCase()} `);
      await p.click('#btn-check');
    } else {
      const opts = await p.locator('.opt').allTextContents();
      let right;
      if (await p.locator('.cloze').count()) {
        kind = 'cloze';
        const [before, after] = (await p.locator('.cloze').textContent()).split(/\u2003+/);
        right = opts.find((o) => IDIOMS.find((x) => x.en === o && x.ex.startsWith(before) && x.ex.endsWith(after)));
      } else if (await p.locator('.stem-sub').count()) {
        kind = 'style';
        const stem = await p.locator('.stem-text').textContent();
        right = opts[STYLES.indexOf(IDIOMS.find((x) => x.en === stem).style)];
      } else {
        const stem = await p.locator('.stem-text').textContent();
        const byEn = IDIOMS.find((x) => x.en === stem);
        kind = byEn ? 'en-ru' : 'ru-en';
        right = byEn ? byEn.ru : IDIOMS.find((x) => x.ru === stem).en;
      }
      const idx = wrong ? opts.findIndex((o) => o !== right) : opts.indexOf(right);
      await p.locator('.opt').nth(idx).click();
    }
    await p.waitForSelector('#feedback');
    const verdict = await p.textContent('#feedback .verdict');
    const card = await p.textContent('#feedback .wordcard');
    await p.click('#btn-next');
    return { verdict, kind, card };
  }

  console.log('Модуль «Идиомы»: экран тем');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/course');
    check((await p.locator('#modules a.row[data-module="idioms"] .status').textContent()) === '190 выражений', 'на главном «Идиомы» не начаты: объём');
    await p.click('#modules a.row[data-module="idioms"]');
    await p.waitForSelector('#wscreen:not([hidden])');
    await p.waitForSelector('[data-deck]'); // экран «Идиомы» грузится по требованию
    check((await p.locator('[data-deck]').count()) === THEMES.length, `${THEMES.length} тем-колод`);
    check((await p.textContent('#wscreen h2')) === 'Идиомы', 'заголовок «Идиомы»');
    check(await noOverflow(p), 'список тем помещается в 375px');
    await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, 'idioms-module.png') });
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Тема до конца');
  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/i/calls');
    await p.waitForSelector('#w-step');
    const theme = IDIOMS.filter((x) => x.theme === 'calls');
    const n = theme.length;
    let sawSpoken = false, sawNote = false, shot = false;
    for (let k = 0; k < n; k++) {
      const it = theme[k];
      const en = (await p.locator('.stem-text').textContent()).trim();
      if (en !== it.en) { check(false, `знакомство: ожидалось «${it.en}», показано «${en}»`); break; }
      const badge = (await p.locator('.style-badge').first().textContent()).trim();
      const want = { email: 'Уместно в письме', spoken: 'Только в разговоре', formal: 'Официально' }[it.style];
      if (badge !== want) check(false, `${it.en}: пометка «${badge}», ожидалась «${want}»`);
      if (it.style === 'spoken') { sawSpoken = true; if (!(await p.locator('.alt-box').textContent()).includes(it.alt.slice(0, 10))) check(false, `${it.en}: нет замены`); }
      if (it.note) { sawNote = true; if (!(await p.locator('.note').textContent()).includes('Подвох')) check(false, `${it.en}: нет подвоха`); }
      if (!shot && it.style === 'spoken') { shot = true; check(await noOverflow(p), 'знакомство помещается в 375px'); await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, 'idioms-intro.png') }); }
      await p.click('#btn-next');
    }
    check(sawSpoken && sawNote, 'в теме есть spoken-единицы с заменой и единицы с подвохом (проверены)');
    const kinds = {}, cards = [];
    let first = true, total = 0;
    while (!(await p.locator('#deck-done').count())) {
      if (total === 0) { check(await noOverflow(p), 'упражнение помещается в 375px'); await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, 'idioms-ex.png') }); }
      const r = await answer(p, first && (first = false, true));
      kinds[r.kind] = (kinds[r.kind] || 0) + 1;
      if (r.kind === 'style') cards.push(r.card);
      total++;
      if (total > n * 5) break;
    }
    await p.waitForSelector('#deck-done');
    check(kinds['ru-en'] >= n && kinds.cloze >= n - 1 && kinds.style >= 3 && kinds.particle >= 1, `круги: ${JSON.stringify(kinds)}`);
    check(cards.some((c) => c.includes('В письме лучше')) && cards.every((c) => /уместно|разговоре|Официально/i.test(c)), 'после style-упражнения показаны пометка стиля и замена для письма');
    check((await p.textContent('#deck-done')) === 'Колода пройдена', 'итог: одна ошибка — «Колода пройдена»');
    const st = await srsOf(p);
    check(Object.keys(st.cards).length === n && Object.keys(st.cards).every((id) => id.startsWith('i:') && st.cards[id].box === 1), `все ${n} идиом в повторениях, коробка 1`);
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);

    // идиомы появляются в ежедневном повторении вместе со словами
    const t = today();
    const cs = Object.fromEntries(Object.entries(st.cards).slice(0, 4).map(([id, c]) => [id, { ...c, due: t }]));
    cs['w:allocate'] = { box: 1, due: t, seen: 1, lapses: 0, last: t - 1 };
    await p.evaluate(([cs]) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: cs, newDay: 0, newCount: 0 })), [cs]);
    await p.goto(URL0);
    await p.reload();
    check(/Сегодня 5 слов и выражений на повторение/.test(await p.textContent('#today-box')), 'на главном: 4 идиомы + 1 слово = 5 карточек');
    await p.goto(URL0 + '#/review');
    await p.waitForSelector('#r-step');
    const { LISTS } = await import('../js/words.js');
    const words = LISTS.flatMap((l) => l.items);
    let idiomCount = 0;
    for (let k = 0; k < 5; k++) {
      const opts = await p.locator('.opt').allTextContents();
      const typed = await p.locator('#typed').count();
      const stemTxt = (await p.locator('.stem-text').count()) ? (await p.locator('.stem-text').textContent()).trim() : '';
      const isCloze = await p.locator('.cloze').count();
      const idiomOpts = opts.length > 0 && opts.some((o) => IDIOMS.some((x) => x.en === o || x.ru === o) );
      const isIdiom = typed ? !!(await p.locator('.stem-sub').count()) : isCloze ? idiomOpts : (IDIOMS.some((x) => x.en === stemTxt || x.ru === stemTxt));
      if (isIdiom) { idiomCount++; await answer(p); continue; }
      // слово
      if (typed) {
        const w = words.find((x) => x.ru === stemTxt);
        await p.fill('#typed', w.w); await p.click('#btn-check');
      } else if (isCloze) {
        const [before, after] = (await p.locator('.cloze').textContent()).split(/\u2003+/);
        const right = opts.find((o) => words.find((x) => x.w === o && x.ex.startsWith(before) && x.ex.endsWith(after)));
        await p.locator('.opt').nth(opts.indexOf(right)).click();
      } else {
        const w = words.find((x) => x.w === stemTxt), wr = words.find((x) => x.ru === stemTxt);
        await p.locator('.opt').nth(opts.indexOf(w ? w.ru : wr.w)).click();
      }
      await p.waitForSelector('#feedback'); await p.click('#btn-next');
    }
    await p.waitForSelector('#review-done');
    const st2 = await srsOf(p);
    check(Object.keys(cs).filter((id) => id.startsWith('i:')).every((id) => st2.cards[id].seen >= 1 && st2.cards[id].last === t), 'идиомы из повторения получили оценку и обновились в srs');
    check(idiomCount === 4, 'в сессии были 4 идиомы и слово');
    await p.context().close();
  }

  console.log('Идиомы: тёмная тема');
  {
    const p = await newPage({ ...view, colorScheme: 'dark', reducedMotion: 'reduce' });
    await p.goto(URL0 + '#/i/chat');
    await p.waitForSelector('.wcard');
    check(await noOverflow(p), 'без горизонтальной прокрутки');
    await p.waitForTimeout(200); await p.screenshot({ path: join(SHOTS, 'idioms-dark.png') });
    await p.context().close();
  }
  return failures;
}
