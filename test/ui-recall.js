// UI: повторение фраз набором — пропуск в примере, перевод с подсказкой по первым буквам, своя фраза.
export default async function run({ newPage, URL0, phone, check, noOverflow }) {
  console.log('Повторение фраз набором (test/ui-recall.js)');
  const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  const stored = (key) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const review = async (id) => {
    await p.goto(URL0 + '#/');
    await p.evaluate(([i, d]) => {
      // свои фразы сами встают в очередь повторения: кладём только ту, что проверяем
      localStorage.setItem('english-tutor-my', JSON.stringify(i === 'u:1' ? [{ id: 'u:1', en: 'explain to me', ru: 'объяснить мне', ex: 'Please explain to me how it works.', wrong: 'explain me', created: 1 }] : []));
      localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { [i]: { box: 3, due: d, seen: 3, lapses: 0, last: d - 9, s: 7, d: 5, lv: 2 } }, newDay: 0, newCount: 0 }));
    }, [id, today()]);
    await p.reload();
    await p.evaluate(() => { location.hash = '#/review'; });
    await p.waitForSelector('#typed');
  };
  const type = async (v) => { await p.fill('#typed', v); await p.press('#typed', 'Enter'); };
  // идиомы на коробке 3 бывают и на стиль или частицу: случай выбираем сами
  await p.addInitScript(() => { Math.random = () => 0.6; });

  for (const [id, what] of [['p:hows-it-going', 'фраза'], ['i:touch-base', 'идиома'], ['u:1', 'своя фраза']]) {
    await review(id);
    const gap = await p.locator('.cloze-line').count(), meaning = await p.locator('.tf-ru').count();
    const ru = { 'p:hows-it-going': 'Как дела', 'i:touch-base': 'связаться', 'u:1': 'объяснить мне' }[id];
    check(gap === 1 && meaning === 1 && (await p.textContent('.tf-ru')).includes(ru) && await p.locator('#btn-hint').count() === 0, `${what}: значение сверху и пропуск в примере`);
    check(await noOverflow(p), `${what}: без горизонтальной прокрутки`);
  }

  // «How’s it going?» стоит в примере целиком; без пропуска — разорванная фраза
  await review('i:narrow-down');
  check(await p.locator('.cloze-line').count() === 0 && await p.locator('#btn-hint').count() === 1, 'разорванная фраза: перевод и кнопка «Подсказка»');
  await p.click('#btn-hint');
  check((await p.textContent('#hint')) === 'n… sth d…', 'подсказка — первые буквы каждого слова');
  check(await noOverflow(p), 'с подсказкой: без горизонтальной прокрутки');
  await type('narrow sth down');
  await p.waitForSelector('#feedback.right');
  const card = (await stored('english-tutor-srs')).cards['i:narrow-down'];
  check((await p.textContent('#feedback')).includes('с подсказкой') && card.box === 3, 'с подсказкой: верно, но карточка не продвигается');
}
