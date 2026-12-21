// UI-проверки модуля «Письма» в браузере (подключается из test/ui.js): урок с шагом write, экран проверки текста,
// настройки. Разбор с ИИ выключен (js/features.js): проверяем, что его нет на экранах и в сеть ничего не уходит.
import { MODULES, LESSONS } from '../js/lessons.js';
import { tokensOf } from '../js/check.js';
import { isTyped, playTyped, playUpgrade, sessionOrder } from './ui-input.js';

const AI_WORDS = /ИИ|Anthropic|API/;

export async function run({ newPage, URL0, phone, check, visible, noOverflow, stored }) {
  const lessons = LESSONS.filter((l) => l.module === 'letters');
  const small = { ...phone, viewport: { width: 375, height: 667 } };

  console.log('Письма: главный экран и модуль');
  {
    const p = await newPage(small);
    await p.goto(URL0 + '#/practice');
    check((await p.locator('#tools .row').count()) === 4, 'в «Практике»: быстрое занятие, повторение, диктант, мои фразы');
    await p.goto(URL0 + '#/course');
    check((await p.locator('#modules a.row[data-module="letters"]').count()) === 1, 'модуль «Письма» открывается с главного экрана');
    check(await noOverflow(p), 'главный экран помещается в 375px');
    await p.click('#modules a.row[data-module="letters"]');
    await p.waitForSelector('#module:not([hidden])');
    check((await p.locator('#lessons .row').count()) === 12 && (await p.textContent('#module-stats')).includes('Пройдено 0 из 12'), '12 уроков, пройдено 0 из 12');
    check(await noOverflow(p), 'список уроков помещается в 375px');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Письма: урок с шагом write');
  {
    const p = await newPage(small);
    const les = lessons[0];
    await p.goto(URL0 + '#/l/' + les.id);
    await p.waitForSelector('#lesson:not([hidden])');
    // упражнения: одно ошибочное, остальные верно
    let wrongDone = false;
    for (const st of sessionOrder(les.steps).slice(0, -1)) {
      if (st.goal === 'read') { await p.click('#btn-next'); continue; }
      if (isTyped(st)) { await playTyped(p, st); continue; }
      if (st.goal === 'upgrade') { await playUpgrade(p, st); continue; }
      const wrong = !wrongDone && st.goal !== 'order';
      if (wrong) wrongDone = true;
      if (st.goal === 'order') {
        for (const w of tokensOf(st.answers[0])) await p.locator('#bank button.tok', { hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
        await p.click('#btn-check');
      } else await p.click(`.opt[data-i="${wrong ? (st.answer + 1) % st.options.length : st.answer}"]`);
      await p.waitForSelector('#feedback');
      await p.click('#btn-next');
    }
    // повтор ошибки в конце основного круга идёт после write; сначала сам шаг write
    const write = les.steps.find((x) => x.goal === 'write');
    check(await visible(p, '#write-text'), 'последний шаг — поле для письма');
    check(await p.isDisabled('#btn-check'), '«Проверить» ждёт текста');
    check((await p.textContent('#step .theory')).includes('Анне'), 'показана ситуация по-русски');
    check((await p.getAttribute('#write-text', 'autocapitalize')) === 'sentences' && parseFloat(await p.evaluate(() => getComputedStyle(document.querySelector('#write-text')).fontSize)) >= 16, 'поле удобно на iPhone (шрифт ≥ 16px, заглавные буквы)');
    check(await noOverflow(p), 'шаг write помещается в 375px');
    const draft = 'Hi Anna,\n\nI need the informations about salaries. Could you please to send it by Thursday?\n\nThanks';
    await p.fill('#write-text', draft);
    check((await stored(p, 'english-tutor-drafts'))?.['lesson:' + les.id] === draft, 'черновик автосохраняется в localStorage');
    check(!(await p.isDisabled('#btn-check')), 'после ввода «Проверить» доступна');
    await p.click('#btn-check');
    await p.waitForSelector('#analysis');
    const marks = await p.locator('#hl-text mark.hl').allTextContents();
    check(marks.some((m) => m === 'informations') && marks.some((m) => /^Could you please to/.test(m)), `ошибки подсвечены: ${marks.join(' | ')}`);
    check((await p.locator('#analysis .issue.lvl-error').count()) >= 2 && (await p.textContent('#analysis .issue')).includes('неисчисляемое'), 'под текстом пояснения по-русски');
    check((await p.locator('#analysis .issue-fix').first().textContent()).includes('information'), 'есть предложение исправления');
    await p.click('#hl-text mark.hl >> nth=0');
    check((await p.locator('#analysis .issue.focus').count()) === 1, 'нажатие на подсвеченное место выделяет пояснение');
    check((await p.locator('#checklist input[type=checkbox]').count()) === write.checklist.length, `чек-лист самопроверки: ${write.checklist.length} пунктов`);
    await p.click('#checklist label >> nth=0');
    check(await p.isChecked('#checklist input >> nth=0'), 'галочку можно отметить');
    check((await p.textContent('#model pre')) === write.model, 'показан образец письма');
    check(await noOverflow(p), 'результат проверки помещается в 375px');
    // исправляем и проверяем снова
    await p.fill('#write-text', write.model);
    await p.click('#btn-recheck');
    check((await p.locator('#hl-text mark.hl-error').count()) === 0, 'образец проходит проверку без ошибок');
    check((await p.textContent('#analysis-sum')).length > 10, 'есть сводка по проверке');
    const hist = await stored(p, 'english-tutor-history');
    check(Array.isArray(hist) && hist.length === 2 && hist[1].counts['plural-uncountable'] === 1, 'проверки попали в историю');
    await p.click('#btn-next');
    // после write — повтор ошибочного упражнения
    check(await visible(p, '#lesson-phase'), 'после шага write идёт повтор упражнения с ошибкой');
    const bad = les.steps.find((s) => s.goal === 'choose' || s.goal === 'fix');
    await p.click(`.opt[data-i="${bad.answer}"]`);
    await p.waitForSelector('#feedback');
    await p.click('#btn-next');
    await p.waitForSelector('#result:not([hidden])');
    check((await p.locator('#result-stars span:not(.off)').count()) === 3 - 1 && (await stored(p, 'english-tutor-progress')).lessons[les.id].stars === 2, 'звёзды считаются только по упражнениям: одна ошибка — две звезды, write на них не влияет');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Письма: все уроки проходятся');
  {
    const p = await newPage(small);
    let overflow = 0;
    for (const les of lessons) {
      await p.goto(URL0 + '#/l/' + les.id);
      for (const st of sessionOrder(les.steps)) {
        if (!(await noOverflow(p))) overflow++;
        if (st.goal === 'read') { await p.click('#btn-next'); continue; }
        if (isTyped(st)) { await playTyped(p, st); continue; }
        if (st.goal === 'upgrade') { await playUpgrade(p, st); continue; }
        if (st.goal === 'write') {
          await p.fill('#write-text', st.model);
          await p.click('#btn-check');
          await p.waitForSelector('#analysis');
          if (!(await noOverflow(p))) overflow++;
          await p.click('#btn-next');
          continue;
        }
        if (st.goal === 'order') {
          for (const w of tokensOf(st.answers[0])) await p.locator('#bank button.tok', { hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
          await p.click('#btn-check');
        } else await p.click(`.opt[data-i="${st.answer}"]`);
        await p.waitForSelector('#feedback');
        await p.click('#btn-next');
      }
      await p.waitForSelector('#result:not([hidden])');
    }
    check(overflow === 0, `ни один шаг не выходит за 375px (нарушений: ${overflow})`);
    const all = await stored(p, 'english-tutor-progress');
    check(lessons.every((l) => all.lessons[l.id]?.stars === 3), 'все 12 уроков проходятся на три звезды');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Письма: экран «Проверить мой текст»');
  {
    const p = await newPage(small);
    await p.goto(URL0 + '#/course');
    await p.click('#course a[data-tool="check"]');
    await p.waitForSelector('#check:not([hidden])');
    check(await p.isDisabled('#btn-analyze'), '«Проверить» ждёт текста');
    check((await p.locator('#btn-ai, #check-ai, #check-audience').count()) === 0 && !AI_WORDS.test(await p.textContent('#check')), 'разбор с ИИ выключен: нет кнопки, поля адресата и упоминаний');
    check((await p.textContent('#check-freq')).includes('частые ошибки'), 'есть блок «Ваши частые ошибки»');
    const t1 = 'Hi Anna, i very like your idea. Please explain me how it works?';
    await p.fill('#check-text', t1);
    await p.click('#btn-analyze');
    await p.waitForSelector('#analysis');
    const marks = await p.locator('#hl-text mark.hl').allTextContents();
    check(['i', 'I very like', 'explain me', 'How it works?'].filter((x) => marks.some((m) => m.toLowerCase().includes(x.toLowerCase().replace('how it works?', 'how it works')))).length >= 3 || marks.length >= 3, `подсвечены ошибки: ${marks.join(' | ')}`);
    check(await noOverflow(p), 'экран проверки помещается в 375px');
    // частые ошибки: вторая проверка с теми же ошибками
    await p.fill('#check-text', 'i think it is fine. i very like the plan.');
    await p.click('#btn-analyze');
    check((await p.locator('#check-freq .freq li').count()) >= 1 && (await p.textContent('#check-freq')).includes('в 2 из последних'), '«Ваши частые ошибки» показывают повторяющиеся правила');
    check((await p.locator('#check-history .row.hist').count()) === 2, 'в истории две проверки');
    check(await noOverflow(p), 'экран с историей и частыми ошибками помещается в 375px');
    await p.click('#check-history .row.hist >> nth=1');
    check((await p.inputValue('#check-text')) === t1, 'нажатие по записи истории возвращает текст в поле');
    await p.reload();
    check((await p.inputValue('#check-text')) === t1, 'черновик восстанавливается после перезагрузки');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Письма: настройки без разбора с ИИ');
  {
    const p = await newPage(small);
    const outside = [];
    p.on('request', (r) => { if (!r.url().startsWith(URL0)) outside.push(r.url()); });
    await p.goto(URL0 + '#/settings');
    await p.waitForSelector('#settings:not([hidden])');
    check((await p.locator('#key-input, #model-select, #btn-save').count()) === 0 && !AI_WORDS.test(await p.textContent('#settings')), 'нет раздела ключа API и упоминаний ИИ');
    check(await noOverflow(p), 'настройки помещаются в 375px');
    await p.evaluate(() => localStorage.setItem('english-tutor-history', JSON.stringify([{ at: 1, text: 'x', counts: {} }])));
    await p.click('#btn-clear');
    check((await stored(p, 'english-tutor-history')).length === 0, 'историю можно очистить');
    check(outside.length === 0, 'в сеть ничего не уходит');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
}
