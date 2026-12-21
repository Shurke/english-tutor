// UI-проверки диктанта: пункт на главном, нет голоса, сессия из 10 предложений, подсветка ошибок, итог. Озвучка замокана.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MOCK = () => {
  window.__spoken = [];
  const mock = { getVoices: () => [{ lang: 'en-GB', name: 'Mock', localService: true }], speak: (u) => window.__spoken.push({ text: u.text, rate: u.rate }), cancel() {}, addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: mock, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
};

export default async function run({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Диктант (test/ui-dictation.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });

  // без английского голоса
  {
    const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
    await p.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); });
    await p.goto(URL0 + '#/practice');
    check((await p.locator('#tools [data-tool="dictation"] b').textContent()) === 'Диктант' && (await p.locator('#tools [data-tool="dictation"] .ico svg').getAttribute('data-name')) === 'dictation', 'на главном экране в «Инструментах» есть «Диктант» со своей иконкой');
    await p.click('[data-tool="dictation"]');
    await p.waitForSelector('#dict-novoice');
    check((await p.textContent('#dict-novoice')).includes('нет английского голоса') && (await p.locator('#dict-start').count()) === 0, 'нет голоса: понятная строка вместо диктанта');
    await p.context().close();
  }

  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await p.addInitScript(MOCK);
  const shot = async (name) => { await p.waitForTimeout(300); await p.screenshot({ path: join(SHOTS, `dictation-${name}.png`) }); };
  const spoken = () => p.evaluate(() => window.__spoken);
  await p.goto(URL0 + '#/practice');
  await p.click('[data-tool="dictation"]');
  await p.waitForSelector('#dict-start');
  check((await p.locator('.dict-seg .seg-btn').count()) === 2 && (await p.locator('.dict-seg .seg-btn.on').getAttribute('data-level')) === 'short', 'старт: переключатель «Короткие / Длинные», по умолчанию короткие');
  await shot('start');

  // длинные
  await p.click('[data-level="long"]');
  check((await p.evaluate(() => localStorage.getItem('english-tutor-dictation-level'))) === 'long', 'выбор уровня запоминается');
  await p.click('#dict-start');
  await p.waitForSelector('#dict-input');
  let sp = await spoken();
  check(sp.length === 1 && sp[0].text.split(/\s+/).length >= 13, 'длинные: предложение от 13 слов озвучено сразу');
  await p.click('.back[aria-label="Закрыть"]');
  await p.waitForSelector('#home:not([hidden])');
  await p.click('#tabs [data-tab="practice"]');
  await p.click('[data-tool="dictation"]');
  await p.waitForSelector('#dict-start');
  check((await p.locator('.dict-seg .seg-btn.on').getAttribute('data-level')) === 'long', 'уровень сохранён между входами');
  await p.click('[data-level="short"]');
  await p.evaluate(() => { window.__spoken.length = 0; });
  await p.click('#dict-start');
  await p.waitForSelector('#dict-input');

  const last = async () => (await spoken()).filter((s) => s.rate !== 0.6).at(-1).text;
  const first = await last();
  check(first.split(/\s+/).length >= 8 && first.split(/\s+/).length <= 12 && (await p.textContent('#d-count')) === '1 / 10', 'короткие: 8–12 слов, счётчик 1 / 10');
  await p.click('#dict-slow');
  await p.click('#dict-again');
  sp = await spoken();
  check(sp.at(-2).rate < sp.at(-1).rate && sp.at(-2).text === first && sp.at(-1).text === first, '«Медленнее» говорит тише темпом, «Ещё раз» повторяет то же предложение');
  check(await noOverflow(p), 'экран диктанта без горизонтальной прокрутки');
  await shot('step');

  // 1: точный ответ (регистр и знаки не важны)
  await p.fill('#dict-input', first.toLowerCase().replace(/[.,!?]/g, ''));
  await p.click('#btn-check');
  await p.waitForSelector('#feedback');
  check((await p.textContent('#dict-verdict')) === 'Верно!', 'без регистра и пунктуации засчитано');
  await p.click('#btn-next');

  // 2: ошибка (пропущено последнее слово и испорчено первое)
  await p.waitForFunction(() => document.getElementById('d-count').textContent === '2 / 10');
  const second = await last();
  const ws = second.replace(/[.!?]$/, '').split(/\s+/);
  await p.fill('#dict-input', ['zzz', ...ws.slice(1, -1)].join(' '));
  await p.click('#btn-check');
  await p.waitForSelector('#feedback');
  check((await p.textContent('#dict-verdict')).startsWith('Точность: ') && (await p.locator('.yours .dw-bad').count()) >= 1 && (await p.locator('.correct .dw-miss').count()) >= 2, 'ошибки подсвечены в строке ученика и в верном тексте');
  check((await p.locator('.correct').textContent()).includes(ws.at(-1)), 'ниже верный текст');
  check(await noOverflow(p), 'разбор без горизонтальной прокрутки');
  await shot('feedback');
  await p.click('#btn-next');

  // остальные: 3-я без артикля/с артиклем, остальные точно
  for (let k = 3; k <= 10; k++) {
    await p.waitForFunction((n) => document.getElementById('d-count')?.textContent === `${n} / 10`, k);
    const t = await last();
    const withoutThe = t.replace(/\bthe\s+/i, '');
    await p.fill('#dict-input', k === 3 && withoutThe !== t ? withoutThe : t);
    await p.press('#dict-input', 'Enter');
    await p.waitForSelector('#feedback');
    await p.click('#btn-next');
  }
  await p.waitForSelector('#dict-done');
  check((await p.textContent('#dict-score')).startsWith('Средняя точность: ') && (await p.textContent('#dict-perfect')).startsWith('Без ошибок: '), 'итог: средняя точность и число безошибочных');
  const types = await p.locator('#dict-errors li').evaluateAll((l) => l.map((x) => x.dataset.type));
  check(types.length >= 1 && (await p.textContent('#dict-errors')).includes('Самые частые ошибки'), `итог: самые частые ошибки (${types.join(', ')})`);
  check(await noOverflow(p), 'итог без горизонтальной прокрутки');
  await shot('done');
  const act = await stored(p, 'english-tutor-activity');
  check(JSON.stringify(act).includes('10'), 'занятие записано в активность (серия дней)');
  await p.click('#dict-restart');
  await p.waitForSelector('#dict-start');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();
}
