// Перевод по нажатию: слова из словаря в пояснениях и примерах; в задании до ответа выключено.
export default async function ({ newPage, URL0, phone, check, noOverflow }) {
  console.log('Перевод по нажатию (test/ui-tapwords.js)');
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const words = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent), sel);
  const cardTitle = () => p.evaluate(() => document.querySelector('#card').getAttribute('aria-label'));
  const gone = () => p.waitForFunction(() => !document.querySelector('#card')?.open);
  await p.goto(URL0 + '#/l/questions');
  await p.waitForSelector('#lesson .theory, #precheck');
  if (await p.$('#precheck')) await p.click('#precheck .btn:not(.primary), #precheck .btn >> nth=1');
  await p.waitForSelector('.theory .tw');

  const found = await p.evaluate(async () => {
    const { lookup } = await import('./js/tap-words.js');
    return ['amended', 'amend', 'went', 'deadlines', 'qwertyx', 'the'].map((w) => lookup(w));
  });
  check(found[0] === 'w:amend' && found[1] === 'w:amend' && found[2] === 'g:go' && found[3] === 'w:deadline', `формы слова находят карточку (${found})`);
  check(found[4] === null && found[5] === null, 'чего нет в словаре — не находится');

  const theory = await words('.theory .tw');
  check(theory.length > 0 && !theory.includes('the'), `в правиле помечены только словарные слова (${theory.slice(0, 6)})`);
  await p.click('.theory .tw >> nth=0');
  await p.waitForFunction(() => document.querySelector('#card')?.open);
  check((await cardTitle()).length > 0 && (await p.evaluate(() => location.hash)) === '#/l/questions', 'нажатие открывает карточку, урок на месте');
  await noOverflow(p, 'карточка из правила');
  await p.keyboard.press('Escape');
  await gone();

  // задание: до ответа ни одного помеченного слова
  await p.click('#btn-next');
  await p.waitForSelector('#step .bank, #step .opts');
  const task = () => p.evaluate(() => document.querySelectorAll('#step .tw').length);
  check((await task()) === 0, 'в задании до ответа нажимать нечего');
  // доходим до задания с исправлением: его предложение до ответа закрыто, после — открыто
  for (let i = 0; i < 4 && !(await p.$('#step .wrong-sentence')); i++) {
    if (await p.$('#step .bank')) {
      for (const t of await p.$$('#step #bank .tok:not(.ghost)')) await t.click();
      await p.click('#btn-check');
    } else if (await p.$('#step .opts')) await p.click('#step .opt >> nth=0');
    await p.click('#btn-next');
    await p.waitForSelector('#step .bank, #step .opts, #step .theory');
    if (!(await p.$('#feedback'))) check((await p.evaluate(() => document.querySelectorAll('#step .opts .tw, #step .bank .tw, #step .wrong-sentence .tw').length)) === 0, 'новое задание снова закрыто');
  }
  check(!!(await p.$('#step .wrong-sentence')) && (await task()) === 0, 'предложение с ошибкой до ответа без перевода');
  await p.click('#step .opt >> nth=0');
  await p.waitForSelector('#feedback');
  await p.waitForSelector('#step .wrong-sentence .tw');
  check(true, 'после ответа слова задания нажимаются');
  await p.click('#step .wrong-sentence .tw >> nth=0');
  await p.waitForFunction(() => document.querySelector('#card')?.open);
  await p.keyboard.press('Escape');
  await gone();
  check(await p.evaluate(() => document.activeElement?.id === 'btn-next'), 'фокус остаётся на «Дальше»');

  // пример в карточке ведёт к другой карточке; своё слово в нём не помечено
  await p.goto(URL0 + '#/progress/w%3Aamend');
  await p.waitForSelector('#wscreen .wc-ex .tw, #wscreen .wc-ex');
  await p.waitForTimeout(300);
  check(!(await words('#wscreen .wcard .stem .tw')).length, 'заголовок карточки не помечен');
}
