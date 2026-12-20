// UI-проверки модуля «Письма» в браузере (подключается из test/ui.js): урок с шагом write, экран проверки текста,
// настройки и разбор с ИИ. Сеть не используется: запросы к api.anthropic.com перехватываются и подменяются.
import { MODULES, LESSONS } from '../js/lessons.js';
import { tokensOf } from '../js/check.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
const AI_REPLY = {
  content: [{ type: 'text', text: JSON.stringify({
    corrected: 'Hi Anna,\n\nCould you send me the figures by Thursday?\n\nThanks,\nIvan',
    edits: [{ from: 'Send me', to: 'Could you send me', why: 'Просьба в форме вопроса звучит вежливее.', category: 'тон' }],
    tone: { rating: 'слишком резко', comment: 'Первая версия звучит как приказ.' },
    tips: ['Начинайте просьбу с Could you…'],
  }) }],
  stop_reason: 'end_turn',
};

export async function run({ newPage, URL0, phone, check, visible, noOverflow, stored }) {
  const lessons = LESSONS.filter((l) => l.module === 'letters');
  const small = { ...phone, viewport: { width: 375, height: 667 } };

  console.log('Письма: главный экран и модуль');
  {
    const p = await newPage(small);
    await p.goto(URL0);
    check((await p.locator('#tools .row').count()) === 3, 'на главном экране три пункта: прогресс, проверка текста и настройки');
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
    for (const st of les.steps.slice(0, -1)) {
      if (st.goal === 'read') { await p.click('#btn-next'); continue; }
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
    const write = les.steps.at(-1);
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
      for (const st of les.steps) {
        if (!(await noOverflow(p))) overflow++;
        if (st.goal === 'read') { await p.click('#btn-next'); continue; }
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
    await p.goto(URL0);
    await p.click('#tools a[data-tool="check"]');
    await p.waitForSelector('#check:not([hidden])');
    check(await p.isDisabled('#btn-analyze') && await p.isDisabled('#btn-ai'), 'кнопки ждут текста');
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
    // ИИ без ключа ведёт в настройки с объяснением
    await p.click('#btn-ai');
    await p.waitForSelector('#settings:not([hidden])');
    check(await visible(p, '#settings-reason') && (await p.textContent('#settings-reason')).includes('ключ'), 'без ключа кнопка ИИ ведёт в настройки с объяснением');
    check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }

  console.log('Письма: настройки и разбор с ИИ');
  {
    const p = await newPage(small);
    const requests = [];
    let mode = 'ok';
    await p.route('https://api.anthropic.com/**', async (route) => {
      const r = route.request();
      if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      requests.push({ url: r.url(), headers: r.headers(), body: r.postDataJSON() });
      if (mode === 'ok') return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(AI_REPLY) });
      if (mode === '401') return route.fulfill({ status: 401, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ error: { message: 'invalid x-api-key' } }) });
      return route.abort('failed');
    });
    await p.goto(URL0 + '#/settings');
    await p.waitForSelector('#settings:not([hidden])');
    const text = await p.textContent('#settings');
    check(text.includes('только на этом устройстве') && text.includes('только по нажатию') && text.includes('Anthropic'), 'на экране написано, где хранится ключ и что уходит в сеть');
    check((await p.getAttribute('#key-input', 'type')) === 'password', 'ключ вводится в скрытое поле');
    check(await noOverflow(p), 'настройки помещаются в 375px');
    await p.fill('#key-input', 'ключ с русскими буквами');
    await p.click('#btn-save');
    check((await p.textContent('#settings-status')).includes('лишние символы') && (await stored(p, 'english-tutor-settings')) === null, 'ключ с лишними символами не сохраняется');
    const KEY = 'sk-ant-api03-TESTKEY-abcdefgh1234';
    await p.fill('#key-input', KEY);
    await p.selectOption('#model-select', 'claude-haiku-5-5');
    await p.click('#btn-save');
    const st = await stored(p, 'english-tutor-settings');
    check(st?.apiKey === KEY && st.model === 'claude-haiku-5-5', 'ключ и модель сохранены в english-tutor-settings');
    check(!(await p.content()).includes(KEY) && (await p.getAttribute('#key-input', 'placeholder')).includes('1234') && !(await p.getAttribute('#key-input', 'placeholder')).includes('TESTKEY'), 'ключ на экране не показывается целиком');

    await p.goto(URL0 + '#/check');
    await p.fill('#check-audience', 'коллеге из финансов');
    await p.fill('#check-text', 'Send me the figures by Thursday.');
    check(requests.length === 0, 'пока кнопка не нажата, ничего не отправляется');
    await p.click('#btn-ai');
    await p.waitForSelector('#ai-result');
    check(requests.length === 1 && requests[0].url === 'https://api.anthropic.com/v1/messages', 'один запрос на api.anthropic.com/v1/messages');
    check(requests[0].headers['x-api-key'] === KEY && requests[0].headers['anthropic-version'] === '2023-06-01' && requests[0].headers['anthropic-dangerous-direct-browser-access'] === 'true', 'заголовки: x-api-key, anthropic-version, direct-browser-access');
    check(!requests[0].url.includes('sk-ant') && requests[0].body.model === 'claude-haiku-5-5' && requests[0].body.messages[0].content.includes('коллеге из финансов') && requests[0].body.messages[0].content.includes('Send me the figures'), 'ключ не в адресе; выбранная модель, адресат и текст в запросе');
    check((await p.textContent('#ai-tone')).includes('слишком резко') && (await p.textContent('#ai-tone')).includes('приказ'), 'показана оценка тона');
    check((await p.locator('#ai-diff .diff-del').count()) >= 1 && (await p.locator('#ai-diff .diff-add').count()) >= 1, 'правки показаны по словам (зачёркнуто / добавлено)');
    check((await p.textContent('#ai-edits')).includes('Просьба в форме вопроса') && (await p.textContent('#ai-edits')).includes('тон'), 'список правок: было → стало, почему, категория');
    check((await p.textContent('#ai-corrected')).includes('Could you send me the figures') && (await p.textContent('#ai-tips')).includes('Could you'), 'исправленный текст и советы');
    check(await noOverflow(p), 'разбор ИИ помещается в 375px');
    check((await p.locator('#check-result #analysis').count()) === 1, 'разбор по правилам показан вместе с ИИ');
    // ошибка ключа
    mode = '401';
    await p.click('#btn-ai');
    await p.waitForSelector('#ai-error');
    check((await p.textContent('#ai-error')).includes('Ключ не подошёл') && (await p.locator('#ai-error a[href="#/settings"]').count()) === 1, 'ошибка 401: понятный текст и ссылка в настройки');
    // нет сети
    mode = 'net';
    await p.click('#btn-ai');
    await p.waitForFunction(() => document.querySelector('#ai-error')?.textContent.includes('Нет связи'));
    check(true, 'нет сети: «Нет связи с api.anthropic.com…»');
    check(!(await p.isDisabled('#btn-ai')) && (await p.textContent('#btn-ai')) === 'Разобрать с ИИ', 'после ошибки кнопка снова доступна');
    // удаление ключа
    await p.goto(URL0 + '#/settings');
    await p.click('#btn-forget');
    check((await stored(p, 'english-tutor-settings')).apiKey === '', 'ключ можно удалить');
    await p.click('#btn-clear');
    check((await stored(p, 'english-tutor-history')).length === 0, 'историю можно очистить');
    check(p.errors.filter((e) => !/Failed to load resource|net::ERR/.test(e)).length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
    await p.context().close();
  }
}
