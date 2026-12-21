// «Перепиши точнее» и режим «на время» в браузере. Подключается из test/ui.js.
// Время подделываем подменой Date.now (window.__skew): полоска и оценка скорости читают его же.
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { LESSONS } from '../js/lessons.js';
import { getStep, xid } from '../js/lesson-cards.js';
import { dayOf } from '../js/srs.js';
import { tokensOf } from '../js/check.js';
import { playUpgrade } from './ui-input.js';

/** Любой ответ на карточку слова, идиомы и т. п.: выбор, ввод или «Показать ответ». */
async function answerCard(p) {
  if (await p.locator('#btn-show').count()) { await p.click('#btn-show'); await p.click('#btn-knew'); return; }
  if (await p.locator('#form-0').count()) { await p.fill('#form-0', 'zzz'); await p.fill('#form-1', 'zzz'); await p.click('#btn-check'); }
  else if (await p.locator('#typed').count()) { await p.fill('#typed', 'zzz'); await p.click('#btn-check'); }
  else await p.locator('.opt').first().click();
  await p.waitForSelector('#feedback');
}

const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('«Перепиши точнее» (test/ui-upgrade.js)');
  const small = { ...phone, viewport: { width: 390, height: 844 } };
  const lesson = LESSONS.find((l) => l.id === 'adv-hedging');
  const at = lesson.steps.findIndex((s) => s.goal === 'upgrade');
  const step = lesson.steps[at];

  {
    const p = await newPage(small);
    const open = async () => { // урок помечен пройденным: входной проверки перед ним нет
      await p.goto(URL0);
      await p.evaluate((id) => { localStorage.clear(); localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: { [id]: { stars: 1, runs: 1, at: 1 } } })); }, lesson.id);
      await p.goto(URL0 + '#/l/' + lesson.id);
      await p.reload(); await p.waitForSelector('#lesson:not([hidden])'); };
    // дойти до первого шага upgrade: остальные шаги проходим верно
    const toStep = async () => {
      await open();
      const { playRight } = await import('./ui-input.js');
      for (const st of lesson.steps.slice(0, at)) await playRight(p, st);
      await p.waitForSelector('#upgrade-text');
    };
    await toStep();
    check((await p.textContent('.task')) === step.task && (await p.textContent('.tf-text')) === step.text, 'показаны задание и исходное предложение');
    check((await p.locator('#upgrade-text').getAttribute('lang')) === 'en', 'поле ввода помечено английским');
    await p.screenshot({ path: join(tmpdir(), 'upgrade-input.png') });

    // пусто: ничего не происходит
    await p.click('#btn-check');
    check((await p.locator('#feedback').count()) === 0, 'пустой ответ не проверяется');

    // нет нужной конструкции: подсказка, образцы, чек-лист, сразу ошибка
    await p.fill('#upgrade-text', 'The new system is faster than the old one.');
    await p.click('#btn-check');
    await p.waitForSelector('#feedback');
    check((await p.textContent('#feedback .verdict')) === 'Неверно.' && (await p.textContent('#upgrade-hint')).includes('нет нужной конструкции'), 'нет must: подсказка и «Не совсем»');
    check((await p.locator('.up-models li').count()) === step.models.length - 1 && (await p.locator('.markup').count()) === 1 && (await p.locator('.up-checklist li').count()) === step.checklist.length, 'первый образец — правкой в своём предложении, остальные списком, и чек-лист');
    check((await p.locator('#btn-match').count()) === 0, 'после непройденного must самооценки нет');
    check(await noOverflow(p), 'разбор помещается по ширине');
    let srs = await stored(p, 'english-tutor-srs');
    check(srs?.cards?.[xid(lesson.id, at)]?.box === 1, 'непройденный must — карточка x: в коробке 1');
    await p.screenshot({ path: join(tmpdir(), 'upgrade-wrong.png') });

    // must пройден, «Нет» — ошибка
    await toStep();
    await p.fill('#upgrade-text', 'The new system seems to be faster, informations say so.');
    await p.click('#btn-check');
    await p.waitForSelector('#btn-match');
    check((await p.locator('#btn-nomatch').count()) === 1 && (await p.textContent('#btn-match')) === 'Совпало по смыслу', 'после must — кнопки «Совпало по смыслу» и «Нет»');
    check((await p.textContent('#upgrade-issues')).includes('informations'), 'writecheck показывает ошибку во введённом предложении');
    await p.screenshot({ path: join(tmpdir(), 'upgrade-check.png') });
    check(await noOverflow(p), 'экран самопроверки помещается по ширине');
    await p.click('#btn-nomatch');
    check((await p.textContent('#feedback .verdict')) === 'Неверно.' && (await p.locator('#btn-next').count()) === 1, '«Нет» — ошибка и кнопка «Дальше»');

    // «Совпало по смыслу» — верно, замечаний нет
    await toStep();
    await p.fill('#upgrade-text', step.models[0]);
    await p.press('#upgrade-text', 'Enter');
    await p.waitForSelector('#btn-match');
    check((await p.textContent('#upgrade-issues')).includes('замечаний нет'), 'образец: замечаний нет');
    await p.click('#btn-match');
    check((await p.textContent('#feedback .verdict')) === 'Верно' && (await p.locator('#feedback.right').count()) === 1, '«Совпало по смыслу» — засчитано');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Режим «на время» (test/ui-upgrade.js)');
  {
    const p = await newPage(small);
    await p.addInitScript(() => { const real = Date.now.bind(Date); window.__skew = 0; Date.now = () => real() + window.__skew; });
    const TY = ['cloze', 'wordform', 'transform', 'translate'];
    const src = LESSONS.filter((l) => l.steps.some((s) => TY.includes(s.goal))); // пройденные уроки с вводом
    const t = dayOf(new Date());
    const ids = src.flatMap((l) => l.steps.map((s, k) => (TY.includes(s.goal) ? xid(l.id, k) : null)).filter(Boolean));
    const seed = async (timed) => {
      await p.evaluate(([lids, ids, t, timed]) => {
        localStorage.setItem('english-tutor-progress', JSON.stringify({ lessons: Object.fromEntries(lids.map((id) => [id, { stars: 3, runs: 1, at: 1 }])) }));
        const cards = {};
        for (const id of ids) cards[id] = { box: 2, due: t, seen: 1, lapses: 0, last: t - 3 };
        localStorage.setItem('english-tutor-srs', JSON.stringify({ cards, newDay: 0, newCount: 0 }));
        localStorage.setItem('english-tutor-quick-size', '30');
        if (timed) localStorage.setItem('english-tutor-quick-timed', '1'); else localStorage.removeItem('english-tutor-quick-timed');
      }, [src.map((l) => l.id), ids, t, timed]);
    };
    const skew = async (ms) => { await p.evaluate((n) => { window.__skew += n; }, ms); await p.waitForTimeout(250); };
    await p.goto(URL0);

    // настройка
    await p.goto(URL0 + '#/settings');
    check((await p.locator('#quick-timed').count()) === 1 && !(await p.isChecked('#quick-timed')), 'в настройках есть переключатель «На время», по умолчанию выключен');
    await p.check('#quick-timed');
    check((await p.evaluate(() => localStorage.getItem('english-tutor-quick-timed'))) === '1', 'выбор сохраняется');
    await p.reload();
    check(await p.isChecked('#quick-timed'), 'после перезагрузки переключатель включён');
    await p.screenshot({ path: join(tmpdir(), 'timed-settings.png') });

    // без режима: полоски нет
    await seed(false);
    await p.goto(URL0 + '#/quick');
    await p.reload();
    await p.waitForSelector('#q-step .task');
    check((await p.locator('#q-timer').count()) === 0, 'без режима «на время» полоски нет');

    // с режимом
    await seed(true);
    await p.goto(URL0 + '#/quick');
    await p.reload();
    await p.waitForSelector('#q-step .task');
    const seen = { fast: false, slow: false, late: false };
    const cardOf = async (id) => (await stored(p, 'english-tutor-srs')).cards[id];
    let shot = false;
    for (let n = 0; n < 30 && !(await p.locator('#quick-done').count()); n++) {
      const id = await p.getAttribute('#q-step', 'data-id');
      const st = getStep(id)?.step;
      const typed = st && TY.includes(st.goal);
      const timed = !st || ['cloze', 'wordform', 'transform', 'translate'].includes(st.goal); // карточки слов тоже на время
      if (timed !== ((await p.locator('#q-timer').count()) === 1)) check(false, `${st?.goal ?? id}: полоска ${timed ? 'должна быть' : 'есть у задания без лимита'}`);
      if (typed) {
        const limit = ['transform', 'translate'].includes(st.goal) ? 20000 : 10000;
        const w0 = await p.evaluate(() => parseFloat(document.querySelector('#q-timer-bar').style.width));
        await skew(limit / 2);
        const w1 = await p.evaluate(() => parseFloat(document.querySelector('#q-timer-bar').style.width));
        check(w0 > 90 && w1 > 35 && w1 < 62, `${st.goal}: полоска убывает (${Math.round(w0)}% → ${Math.round(w1)}%)`);
        if (!shot) { shot = true; await p.screenshot({ path: join(tmpdir(), 'timed-bar.png') }); }
        const scenario = !seen.fast ? 'fast' : !seen.slow ? 'slow' : !seen.late ? 'late' : 'fast';
        if (scenario === 'slow') await skew(limit * 0.3);
        if (scenario === 'late') { await skew(limit * 0.6); check((await p.textContent('#q-timer-note')).includes('Время вышло') && (await p.locator('#q-timer.over').count()) === 1, 'после лимита: «Время вышло», полоска пустая'); check(await p.locator('#typed').isEnabled(), 'после лимита ответ можно дописать'); }
        await p.fill('#typed', st.answers[0]);
        await p.click('#btn-check');
        await p.waitForSelector('#feedback');
        const c = await cardOf(id), verdict = await p.textContent('#feedback .verdict');
        if (scenario === 'fast' && !seen.fast) { seen.fast = true; check(c.box === 3 && verdict === 'Верно', 'быстрый верный ответ: коробка 2 → 3'); }
        else if (scenario === 'slow') { seen.slow = true; check(c.box === 2 && verdict === 'Верно' && (await p.textContent('#q-timer-note')).includes('Медленно'), 'медленный верный ответ: засчитан, коробка прежняя, есть пометка'); }
        else if (scenario === 'late') { seen.late = true; check(c.box === 1 && c.lapses === 1, 'после лимита верный ответ — ошибка, коробка 1'); }
      } else {
        const st2 = st ?? {};
        if (!st) { await answerCard(p); await p.click('#btn-next'); continue; }
        if (st2.goal === 'upgrade') { await playUpgrade(p, st2); continue; } // без лимита, полоски нет
        if (st2.goal === 'arrange') {
          for (const sent of st2.sentences) await p.click(`.arr-item[data-i="${st2.items.indexOf(sent)}"]`);
          await p.click('#btn-check');
        } else if (st2.goal === 'order') {
          for (const w of tokensOf(st2.answers[0])) await p.locator('#bank button.tok', { hasText: new RegExp(`^${esc(w)}$`) }).first().click();
          await p.click('#btn-check');
        } else if (st2.options) await p.click(`.opt[data-i="${st2.answer}"]`);
        else { await p.locator('.opt').first().click(); }
        await p.waitForSelector('#feedback');
      }
      await p.click('#btn-next');
    }
    await p.waitForSelector('#quick-done');
    check(seen.fast && seen.slow && seen.late, 'проверены быстрый, медленный и просроченный ответы');
    check((await p.textContent('#quick-late')).includes('1'), 'в итоге: не уложились во время — 1');
    check(await noOverflow(p), 'итог помещается по ширине');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
}
