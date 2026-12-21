// UI-проверки экрана «Прогресс» и значков (подключается из test/ui.js).
export default async function run({ newPage, URL0, phone }) {
  let failures = 0;
  const check = (cond, m) => { if (cond) console.log(`  ✓ ${m}`); else { failures++; console.log(`  ✗ ${m}`); } };
  const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const view = { ...phone, viewport: { width: 390, height: 844 } };
  const d = new Date(), t = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const seed = (p, key, val) => p.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, val]);
  const card = (box, due, lapses) => ({ box, due, seen: 2, lapses, last: t - 1 });

  {
    const p = await newPage(view);
    await p.goto(URL0 + '#/practice');
    check((await p.locator('#tools .ico').count()) === 0 && (await p.locator('#tools .go svg[data-name="chevron"]').count()) === 4, 'в «Практике» строки без значков, со стрелкой');
    await p.click('#tabs [data-tab="progress"]');
    await p.waitForSelector('#pg-activity');
    check((await p.textContent('#pg-weak')).includes('Здесь появятся') && (await p.textContent('#pg-mistakes')).includes('Появятся'), 'без данных — пояснения вместо пустых списков');
    check((await p.locator('#pg-load .pg-chart li').count()) === 7, 'нагрузка на 7 дней');
    check(await noOverflow(p), 'пустой прогресс помещается в 390px');
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await seed(p, 'english-tutor-srs', { newDay: 0, newCount: 0, cards: { 'w:allocate': card(1, t - 1, 3), 'w:clarify': card(6, t + 2, 1), 'i:touch-base': card(2, t + 1, 5) } });
    await seed(p, 'english-tutor-activity', { goal: 20, celebrated: 0, days: { [t]: { c: 3, l: 0 }, [t - 1]: { c: 30, l: 0 }, [t - 5]: { c: 1, l: 0 } } });
    await seed(p, 'english-tutor-history', [1, 2].map((i) => ({ at: i, kind: 'chat', text: `t${i}`, counts: { 'plural-uncountable': 1 } })));
    await p.goto(URL0 + '#/progress');
    check((await p.textContent('#pg-streak')) === '2 дня' && (await p.textContent('#pg-best')) === '2 дня', 'серия и лучшая серия');
    check((await p.locator('#pg-activity .cal-cell').count()) === 16 * 7, 'календарь за 16 недель');
    check((await p.textContent('#pg-words .pg-row >> nth=0')).includes('выучено'), 'по каждому списку слов есть расшифровка цифр');
    check((await p.locator('#pg-words .pg-row').count()) === 3 && (await p.locator('#pg-idioms .pg-row').count()) > 3, 'списки слов и темы идиом');
    const theme = p.locator('#pg-idioms details .pg-row').first();
    check((await p.locator('#pg-idioms .pg-row:visible').count()) === 1 && !(await theme.isVisible()), 'идиомы: сначала только сводная строка');
    check((await p.locator('#pg-idioms summary').boundingBox()).height >= 44, 'раскрытие тем — цель ≥ 44px');
    await p.click('#pg-idioms summary');
    check(await theme.isVisible() && await noOverflow(p), 'по нажатию раскрывается список тем');
    check((await p.locator('[id^="pg-lessons"] .pg-row').count()) >= 2, 'уроки по модулям');
    const weak = await p.locator('#pg-weak [data-weak]').evaluateAll((a) => a.map((x) => x.dataset.weak));
    check(weak.join() === 'i:touch-base,w:allocate,w:clarify', 'слабые места по числу ошибок');
    check((await p.locator('#pg-mistakes .pg-mistake').count()) === 1, 'частая ошибка из проверок');
    check(await noOverflow(p), 'нет горизонтальной прокрутки');
    await p.click('[data-weak="w:allocate"]');
    await p.waitForSelector('#wscreen .wcard');
    check((await p.textContent('#wscreen .stem-text')) === 'allocate', 'нажатие открывает карточку слова');
    await p.click('#wscreen .back');
    await p.waitForSelector('#pg-weak');
    await p.click('[data-weak="i:touch-base"]');
    await p.waitForSelector('#wscreen .wcard .style-badge svg');
    check(await noOverflow(p), 'карточка идиомы открывается и помещается');
    await p.goto(URL0 + '#/progress/%E0%A4%A');
    await p.waitForSelector('#pg-activity');
    check(p.errors.length === 0, `битый адрес карточки — общий экран, без ошибок ${p.errors.join('; ')}`);
    await p.context().close();
  }
  return failures;
}
