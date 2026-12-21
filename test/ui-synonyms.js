// UI: синоним вместо слова в повторении — мягкое сообщение, подсказка по буквам, затем верное слово (карточка не продвигается и не сбрасывается).
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default async function run({ newPage, URL0, phone }) {
  let failures = 0;
  const check = (c, m) => { if (c) console.log(`  ✓ ${m}`); else { failures++; console.log(`  ✗ ${m}`); } };
  const dir = join(tmpdir(), 'english-tutor-shots'); mkdirSync(dir, { recursive: true });
  const t = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const p = await newPage({ ...phone, viewport: { width: 390, height: 844 } });
  await p.goto(URL0 + '#/review');
  await p.evaluate((d) => localStorage.setItem('english-tutor-srs', JSON.stringify({ cards: { 'w:address': { box: 5, due: d, seen: 5, lapses: 0, last: d - 30, s: 35, d: 5, lv: 2 } }, newDay: 0, newCount: 0 })), t());
  await p.reload();
  check(await p.locator('#typed').count() === 1, 'карточка из высокой коробки — ввод слова');
  check(!(await p.locator('#syn-note').isVisible()) && await p.locator('.letters').count() === 0, 'подсказки по буквам сначала нет');
  await p.fill('#typed', 'resolve');
  await p.press('#typed', 'Enter');
  await p.waitForSelector('#syn-note:not([hidden])');
  const note = await p.textContent('#syn-note');
  check(note.includes('Верно по смыслу, но здесь нужно другое слово') && !note.includes('address'), 'мягкое сообщение без названия слова');
  check(await p.locator('#feedback').count() === 0 && await p.locator('#typed').isEnabled(), 'не ошибка: поле снова готово к вводу');
  check((await p.inputValue('#typed')) === '' && await p.evaluate(() => document.activeElement?.id === 'typed'), 'поле очищено и в фокусе');
  check((await p.locator('#syn-note .sr-only').textContent()) === '7 букв, начинается на a', 'подпись для VoiceOver');
  check((await p.locator('#syn-note [aria-hidden]').textContent()).replace(/\u2009/g, '') === 'a______', 'подсказка: первая буква и пропуски');
  await p.screenshot({ path: join(dir, 'synonyms-390x844.png') });
  await p.fill('#typed', 'address');
  await p.press('#typed', 'Enter');
  await p.waitForSelector('#feedback');
  check((await p.textContent('#feedback .verdict')).includes('после подсказки'), 'верное слово после подсказки отмечено как слабое');
  const c = await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs')).cards['w:address']);
  check(c.box === 5 && c.lapses === 0 && c.seen === 6 && c.due === t() + 1, 'карточка не продвинулась и не сбросилась, вернётся завтра');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'нет горизонтальной прокрутки');
  await p.context().close();
  return failures;
}
