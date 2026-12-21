// UI-проверки «Моих фраз» и резервной копии: добавить, найти, повторить, карточка из ошибки, сохранить и восстановить копию.
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validate } from '../js/backup.js';

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Мои фразы и копия (test/ui-myphrases.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await p.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); }); // на настольном Chromium — скачивание
  const shot = async (name) => { await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, `my-${name}.png`) }); };
  const text = (sel) => p.locator(sel).first().textContent();
  const my = () => stored(p, 'english-tutor-my');

  // пустое состояние и пункт на главном экране
  await p.goto(URL0 + '#/practice');
  check((await text('[data-tool="my"] b')) === 'Мои фразы' && (await p.locator('#tools [data-tool="my"] .ico svg').getAttribute('data-name')) === 'bookmark', 'на главном экране в «Инструментах» есть «Мои фразы»');
  await p.click('[data-tool="my"]');
  await p.waitForSelector('#my-empty');
  check((await p.locator('#my-add').textContent()) === 'Добавить фразу' && (await p.locator('#my-empty p').count()) === 1, 'пусто: одна строка и кнопка «Добавить фразу»');
  await shot('empty');

  // добавление
  await p.click('#my-add');
  await p.fill('#my-en', 'Please find attached the report');
  await p.click('#my-save');
  check((await text('#my-msg')).includes('перевод'), 'без перевода сохранить нельзя');
  await p.fill('#my-ru', 'Во вложении отчёт');
  await p.fill('#my-ex', 'Please find attached the report for May.');
  await shot('form');
  await p.click('#my-save');
  await p.waitForSelector('#my-list .my-row');
  check((await p.locator('#my-list .my-row').count()) === 1 && (await text('#my-count')) === '1 фраза, 1 к повторению', 'фраза в списке, счётчик «1 фраза, 1 к повторению»');
  check((await my())?.[0]?.en === 'Please find attached the report', 'карточка сохранена в english-tutor-my');
  await p.click('#my-add');
  await p.fill('#my-en', 'please find attached THE report');
  await p.fill('#my-ru', 'ещё раз');
  await p.click('#my-save');
  check((await text('#my-msg')).includes('Уже в ваших фразах'), 'дубль не добавляется');
  await p.click('#my-cancel');
  await p.click('#my-add');
  await p.fill('#my-en', 'Kind regards');
  await p.fill('#my-ru', 'С уважением');
  await p.click('#my-save');
  await p.waitForSelector('#my-list .my-row');
  check((await p.locator('#my-list .my-row').count()) === 2 && (await text('#my-list .my-row b')) === 'Kind regards', 'новые карточки сверху');
  await p.fill('#my-search', 'отчёт');
  check((await p.locator('#my-list .my-row').count()) === 1, 'поиск по переводу');
  await p.fill('#my-search', 'qqq');
  check((await p.locator('#my-none').count()) === 1, 'ничего не найдено — сообщение');
  await p.fill('#my-search', '');
  check(await noOverflow(p), 'список без горизонтальной прокрутки');
  await shot('list');

  // правка
  await p.locator('#my-list .my-row', { hasText: 'Kind regards' }).click();
  await p.fill('#my-ru', 'С уважением (в конце письма)');
  await p.click('#my-save');
  await p.waitForSelector('#my-list .my-row');
  check((await text('#my-list .my-row small')) === 'С уважением (в конце письма)', 'правка сохраняется');

  // повторение
  await p.goto(URL0 + '#/review');
  await p.waitForSelector('#btn-show');
  const seen = new Set();
  for (let k = 0; k < 2; k++) {
    seen.add(await text('.stem-text'));
    check(await p.locator('#btn-show').count() === 1 && (await p.locator('.opt').count()) === 0, 'задание «Показать ответ», без вариантов');
    await p.click('#btn-show');
    await p.waitForSelector('#btn-knew');
    check((await p.locator('#btn-forgot').textContent()) === 'Не помню' && (await p.locator('.wordcard').count()) === 1, 'ответ показан: «Помню / Не помню»');
    if (k === 0) await shot('review');
    await p.click('#btn-knew');
  }
  await p.waitForSelector('#review-done');
  check(seen.has('Во вложении отчёт') && seen.has('С уважением (в конце письма)'), 'обе фразы были в общем повторении');
  const srs = await stored(p, 'english-tutor-srs');
  check(Object.keys(srs.cards).filter((id) => id.startsWith('u:')).length === 2 && Object.values(srs.cards).every((c) => c.box === 2), 'карточки «u:» в общем состоянии, после «Помню» — коробка 2');

  // карточка из ошибки
  await p.goto(URL0 + '#/check');
  await p.fill('#check-text', 'I wrote the report. Please explain me how it works. Thanks.');
  await p.click('#btn-analyze');
  await p.waitForSelector('#analysis [data-my]');
  await shot('check');
  await p.locator('#analysis .issue', { hasText: 'explain me' }).locator('[data-my]').click();
  await p.waitForSelector('#my-form');
  const vals = await p.evaluate(() => ['my-wrong', 'my-en', 'my-ru', 'my-ex'].map((id) => document.getElementById(id)?.value));
  check(vals[0] === 'explain me' && vals[1] === 'explain to me' && vals[2].length > 10 && vals[3] === 'Please explain to me how it works.', `форма заполнена из ошибки: ${vals[0]} → ${vals[1]}`);
  await shot('from-error');
  await p.fill('#my-en', 'explain to me');
  await p.click('#my-save');
  await p.waitForSelector('#my-list .my-row');
  const saved = (await my()).find((c) => c.wrong === 'explain me');
  check(saved?.en === 'explain to me' && (await p.locator('#my-list .my-row').count()) === 3, 'карточка из ошибки сохранена с полем «как я написал»');
  await p.goto(URL0 + '#/check');
  await p.fill('#check-text', 'Please explain me how it works.');
  await p.click('#btn-analyze');
  await p.waitForSelector('#analysis [data-my]');
  await p.locator('#analysis [data-my]').first().click();
  await p.waitForSelector('.my-note:not(:empty)');
  check((await text('.my-note')) === 'Уже в ваших фразах' && (await p.locator('#my-form').count()) === 0, 'такая фраза уже есть — сообщение, а не форма');

  // удаление с подтверждением
  await p.goto(URL0 + '#/my');
  await p.waitForSelector('#my-list .my-row');
  await p.locator('#my-list .my-row', { hasText: 'explain to me' }).click();
  await p.click('#my-delete');
  check(await p.locator('#my-confirm').isVisible() && (await my()).length === 3, 'удаление просит подтверждения, пока ничего не удалено');
  await p.click('#my-delete-yes');
  await p.waitForSelector('#my-list .my-row');
  check((await my()).length === 2 && !(await stored(p, 'english-tutor-srs')).cards[saved.id], 'после подтверждения карточка и её повторения удалены');

  // резервная копия
  await p.goto(URL0 + '#/settings');
  await p.waitForSelector('#backup-card');
  check((await text('#backup-last')) === 'Копий ещё не было' && await p.locator('#backup-remind').isVisible(), 'нет копии и есть фразы — строка «Копий ещё не было» и напоминание');
  await shot('settings');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#backup-save')]);
  const name = dl.suggestedFilename();
  check(/^english-tutor-\d{4}-\d{2}-\d{2}\.json$/.test(name), `имя файла копии: ${name}`);
  const path = await dl.path();
  const copy = validate(readFileSync(path, 'utf8'));
  check(copy.ok && copy.backup.data['english-tutor-my'] && copy.backup.data['english-tutor-srs'], 'в копии есть «Мои фразы» и повторения');
  check((await text('#backup-last')).startsWith('Последняя копия: ') && !(await p.locator('#backup-remind').isVisible()), 'после копии — «Последняя копия: …», напоминания нет');

  // восстановление: чужой файл не трогает прогресс
  const before = await my();
  await p.setInputFiles('#backup-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await p.waitForFunction(() => document.querySelector('#backup-status').textContent.includes('не копия'));
  const stText = await text('#backup-status');
  check(stText.includes('не копия') && await p.locator('#backup-confirm').isHidden() && JSON.stringify(await my()) === JSON.stringify(before), `чужой файл — понятная ошибка, ничего не тронуто (${stText})`);
  // потеряли данные, восстановили
  await p.evaluate(() => { localStorage.setItem('english-tutor-my', '[]'); localStorage.removeItem('english-tutor-srs'); localStorage.setItem('english-tutor-extra', '1'); });
  await p.setInputFiles('#backup-file', path);
  await p.waitForSelector('#backup-confirm:not([hidden])');
  check((await text('#backup-confirm p')).startsWith('Заменить текущий прогресс копией от ') && /\d{2}\.\d{2}\.\d{4}\?$/.test(await text('#backup-confirm p')), 'перед заменой — подтверждение с датой копии');
  await shot('restore');
  await Promise.all([p.waitForNavigation(), p.click('#backup-yes')]);
  await p.waitForFunction(() => document.querySelector('#home') && !document.querySelector('#home').hidden && document.querySelector('#home').dataset.ready);
  check(JSON.stringify(await my()) === JSON.stringify(before) && Object.keys((await stored(p, 'english-tutor-srs')).cards).length >= 2, 'после восстановления фразы и повторения на месте');
  check(await p.evaluate(() => localStorage.getItem('english-tutor-extra')) === null, 'лишние ключи, которых нет в копии, убраны');
  await p.click('#tabs [data-tab="practice"]');
  await p.waitForSelector('#practice[data-ready]:not([hidden])');
  check((await text('[data-tool="my"] small')) === '2 фразы, 0 к повторению', 'на главном экране счётчик «2 фразы, 0 к повторению»');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
