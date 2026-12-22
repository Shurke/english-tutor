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
    await p.waitForSelector('#pg-empty');
    check((await p.locator('#wscreen .pg, #wscreen .cal, #wscreen .pg-chart').count()) === 0 && !/(^|\D)0(\D|$)/.test(await p.textContent('#wscreen')), 'новичку — без нулей и пустых графиков');
    check((await p.getAttribute('#pg-start', 'href')) === '#/today' && await noOverflow(p), 'одна фраза и кнопка первого шага');
    check(p.errors.length === 0, `новый экран без ошибок ${p.errors.join('; ')}`);
    await p.context().close();
  }
  const srs = { newDay: 0, newCount: 0, cards: {
    'w:allocate': card(1, t - 1, 3), 'w:clarify': card(6, t + 2, 1), 'i:touch-base': card(2, t + 1, 5),
    'w:defer': { box: 5, due: t + 30, seen: 0, lapses: 0, last: t },
  } };
  const learner = { v: 1, misses: [1, 2, 3, 4, 5, 6].map((i) => ({ id: `m${i}`, wrong: `I am agree ${i}.`, right: `I agree ${i}.`, ru: 'x', wrongDay: t - 9, rightDay: t - i })) };
  const activity = { goal: 20, celebrated: 0, days: { [t]: { c: 3, l: 0 }, [t - 1]: { c: 30, l: 0 }, [t - 2]: { c: 8, l: 0 }, [t - 5]: { c: 1, l: 0 } } };
  const full = async (p) => {
    await seed(p, 'english-tutor-srs', srs);
    await seed(p, 'english-tutor-learner', learner);
    await seed(p, 'english-tutor-activity', activity);
    await seed(p, 'english-tutor-history', [1, 2].map((i) => ({ at: i, kind: 'chat', text: `t${i}`, counts: { 'plural-uncountable': 1 } })));
  };
  {
    const p = await newPage(view);
    await full(p);
    await p.goto(URL0 + '#/progress');
    const before = await p.evaluate(() => localStorage.getItem('english-tutor-srs'));
    check((await p.textContent('#pg-lead')) === '1 слово или выражение вы запомнили надолго', 'главная фраза: только выученное самим, без отмеченного тестом');
    check((await p.locator('#wall a').evaluateAll((a) => a.map((x) => x.dataset.id).sort())).join() === 'i:touch-base,w:allocate,w:clarify', 'на стене начатые слова и выражения');
    check((await p.textContent('#wall [data-id="w:clarify"]')) === 'clarify, помните крепко', 'у слова есть подпись для озвучки');
    const weight = (id) => p.locator(`#wall [data-id="${id}"] [lang="en"]`).evaluate((e) => Number(getComputedStyle(e).fontWeight));
    check(await weight('w:clarify') === 700 && await weight('w:allocate') === 400, 'крепкое слово жирнее');
    check((await p.locator('#pg-turns .pg-turn').count()) === 5 && (await p.locator('#pg-turns .pen').count()) >= 10, 'пять исправленных ошибок, отмечены пером');
    await p.click('#turns-more');
    check((await p.locator('#pg-turns .pg-turn').count()) === 6, '«Показать все» открывает остальные');
    check([4 * 7, 5 * 7].includes(await p.locator('#pg-activity .cal-cell').count()) && (await p.locator('#pg-activity .d3').count()) === 1, 'короткая история — четыре недели, выполненная цель зелёная');
    check((await p.textContent('#pg-days')) === '4 дня с занятиями' && (await p.textContent('#pg-streak')).includes('3 дня'), 'дни с занятиями и серия от трёх дней');
    const weak = await p.locator('#pg-weak [data-weak]').evaluateAll((a) => a.map((x) => x.dataset.weak));
    check(weak.join() === 'i:touch-base,w:allocate', 'что не получается — только от двух ошибок, по их числу');
    check((await p.locator('#pg-load .pg-chart li').count()) === 7 && (await p.locator('#pg-path').count()) === 1, 'повторения на 7 дней и путь к C1');
    check((await p.locator('#pg-improved, #pg-memory').count()) === 0, 'пока ответов мало, разделов тренера нет');
    check(await noOverflow(p), 'нет горизонтальной прокрутки');
    await p.click('#wall [data-id="w:allocate"]');
    await p.waitForSelector('#card[open] .wcard');
    check((await p.textContent('#card .stem-text')) === 'allocate', 'слово на стене открывает карточку');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#card[open]', { state: 'detached' });
    await p.click('[data-weak="i:touch-base"]');
    await p.waitForSelector('#card[open] .wcard .style-badge svg');
    check(await noOverflow(p), 'карточка идиомы открывается и помещается');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#card[open]', { state: 'detached' });
    await p.click('#pg-sections');
    await p.waitForSelector('#pg-words');
    check((await p.textContent('#pg-words .pg-row >> nth=0')).includes('выучено'), 'по каждому списку слов есть расшифровка цифр');
    check((await p.locator('#pg-words .pg-row').count()) === 3 && (await p.locator('#pg-idioms .pg-row').count()) > 3, 'списки слов и темы идиом');
    check((await p.locator('[id^="pg-lessons"] .pg-row').count()) >= 2, 'уроки по модулям');
    const theme = p.locator('#pg-idioms details .pg-row').first();
    check(!(await theme.isVisible()) && (await p.locator('#pg-idioms summary').boundingBox()).height >= 44, 'темы идиом свёрнуты, раскрытие — цель ≥ 44px');
    await p.click('#pg-idioms summary');
    check(await theme.isVisible() && await noOverflow(p), 'по нажатию раскрывается список тем');
    check((await p.locator('#pg-mistakes .pg-mistake').count()) === 1 && (await p.textContent('#pg-best')).includes('3'), 'частые ошибки и лучшая серия на месте');
    check((await p.evaluate(() => localStorage.getItem('english-tutor-srs'))) === before, 'сохранённое не переписано');
    await p.goto(URL0 + '#/progress/%E0%A4%A');
    await p.waitForSelector('#pg-activity');
    check(p.errors.length === 0, `битый адрес карточки — общий экран, без ошибок ${p.errors.join('; ')}`);
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await full(p);
    await p.route('**/js/insights.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const insights = () => ({ enough: true,
      improved: [{ id: 'a', title: 'Артикли', text: 'Артикли: раньше ошибка в 4 ответах из 10, за три недели ошибок не было.' }],
      work: [{ id: 'b', title: 'Предлоги', text: 'Предлоги: за три недели 3 ошибки в 9 ответах.', href: '#/l/order-1' }],
      words: {}, memory: { recalled: 0.87, expected: 0.9, reviews: 120 } });` }));
    await p.goto(URL0 + '#/progress');
    check((await p.textContent('#pg-improved')).includes('Что стало лучше') && (await p.getAttribute('[data-work="b"]', 'href')) === '#/l/order-1', 'с модулем тренера: что стало лучше и над чем работать');
    check((await p.locator('#pg-weak [data-weak]').count()) === 0 && /87%.*120.*90%/.test(await p.textContent('#pg-memory')), 'слабые виды вместо карточек, память одной фразой');
    check(await noOverflow(p) && p.errors.length === 0, 'помещается, без ошибок');
    await p.context().close();
  }
  {
    const p = await newPage(view);
    await seed(p, 'english-tutor-srs', { newDay: 0, newCount: 0, cards: { 'w:allocate': card(1, t + 1, 1) } });
    await seed(p, 'english-tutor-activity', { goal: 20, celebrated: 0, days: { [t]: { c: 3, l: 0 }, [t - 200]: { c: 3, l: 0 } } });
    await p.goto(URL0 + '#/progress');
    check((await p.locator('#pg-weak').count()) === 0, 'одна ошибка — раздела трудного нет');
    check((await p.locator('#pg-activity .cal-cell').count()) === 16 * 7 && (await p.textContent('#pg-days')).endsWith('за 16 недель'), 'длинная история — 16 недель и подпись об этом');
    await p.context().close();
  }
  for (const n of [400, 1500]) {
    const p = await newPage(view);
    const words = await (await import('../js/words.js')).LISTS.flatMap((l) => l.items.map((x) => `w:${x.w}`));
    const ids = words.slice(0, n);
    await seed(p, 'english-tutor-srs', { newDay: 0, newCount: 0, cards: Object.fromEntries(ids.map((id, i) => [id, { box: 1 + (i % 6), due: t + 3, seen: 2, lapses: 0, last: t - (i % 40) }])) });
    await p.goto(URL0 + '#/progress'); // первый заход подгружает модули
    await p.waitForSelector('#wall');
    const ms = await p.evaluate(async () => {
      const [{ wallEl }, { wallCards }, { getState }] = await Promise.all([import('./js/word-wall.js'), import('./js/progress-stats.js'), import('./js/srs-store.js')]);
      const at = performance.now();
      const box = document.createElement('div');
      box.append(...wallEl(wallCards(getState())));
      document.querySelector('#wscreen').prepend(box);
      void box.offsetHeight;
      const spent = performance.now() - at;
      box.remove();
      return spent;
    });
    check(ids.length === n && ms <= 100, `стена на ${ids.length} карточек: первый показ ${Math.round(ms)} мс`);
    check((await p.locator('#wall a').count()) === 80 && await noOverflow(p), 'сначала 80 слов, без прокрутки вбок');
    await p.click('#wall-more');
    check((await p.locator('#wall a').count()) === n && await noOverflow(p), `«Показать все ${n}»`);
    await p.context().close();
  }
  return failures;
}
