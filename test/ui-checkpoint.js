// Контрольная в браузере (390×844): вход, прохождение, пауза и продолжение, итог и разбор, «Путь к C1» и строка на главном.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import BANK from '../js/data/checkpoint.js';
import * as C from '../js/checkpoint.js';
import { dayOf } from '../js/srs.js';

const SHOTS = join(tmpdir(), 'english-tutor-shots');
mkdirSync(SHOTS, { recursive: true });

export default async function run({ newPage, URL0, check, noOverflow }) {
  console.log('Контрольная (test/ui-checkpoint.js)');
  const p = await newPage({ viewport: { width: 390, height: 844 } });
  const t = dayOf(new Date());
  const items = C.itemsOf(BANK.A);
  const hist = () => p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-checkpoint') || '[]'));
  const seed = (rec) => p.evaluate((r) => localStorage.setItem('english-tutor-checkpoint', JSON.stringify(r)), rec);
  const rec = (day, variant, v) => ({ day, variant, transform: v, cloze: v, wordform: v, reading: v });
  const home = async () => { await p.goto(URL0); await p.reload(); await p.waitForSelector('#home[data-ready]'); };

  // новичок: строки «Пора контрольную» нет; через 28 дней после прошлой — есть
  await home();
  check((await p.locator('#today-checkpoint').count()) === 0, 'главный: новичку строки про контрольную нет');
  await seed([rec(t - 28, 'C', 60)]);
  await home();
  check((await p.locator('#today-checkpoint').count()) === 1 && /Пора контрольную/.test(await p.textContent('#today-checkpoint')), 'главный: через 28 дней есть строка «Пора контрольную»');
  check(await p.evaluate(() => document.querySelector('#today-cp').tagName === 'P' && !document.querySelector('#today-cp').classList.contains('row')), 'это строка со ссылкой, не карточка');
  check(await noOverflow(p), 'главный без горизонтальной прокрутки');

  // вход: после C идёт A
  await p.click('#today-checkpoint');
  await p.waitForSelector('#cp-start');
  check(/Вариант A/.test(await p.textContent('body')), 'после варианта C предлагается A');
  await p.screenshot({ path: join(SHOTS, 'checkpoint-intro.png') });
  await p.click('#cp-start');

  // два ответа и перерыв
  const type = async (v) => { await p.waitForSelector('#typed'); await p.fill('#typed', v); await p.click('#cp-next'); };
  await type(items[0].step.answers[0]);
  await type(items[1].step.answers[0]);
  await p.waitForSelector('#typed');
  check((await p.locator('.feedback').count()) === 0, 'после ответа верного ответа и подсказки не видно');
  check(/3 \/ 35/.test(await p.textContent('#w-count')), 'счётчик: 3 / 35');
  await p.screenshot({ path: join(SHOTS, 'checkpoint-typed.png') });
  await p.reload();
  await p.waitForSelector('#cp-continue');
  check(/задании 3 из 35/.test(await p.textContent('#cp-resume')), 'после перезагрузки: можно продолжить с задания 3');
  await home();
  check(/Продолжить контрольную/.test(await p.textContent('#today-box a[href="#/checkpoint"]')), 'главный: «Продолжить контрольную»');
  await p.goto(URL0 + '#/checkpoint');
  await p.waitForSelector('#cp-continue');
  await p.click('#cp-continue');
  await p.waitForSelector('#typed');
  check(/3 \/ 35/.test(await p.textContent('#w-count')), 'продолжение с третьего задания');

  // «Не знаю» — отвеченное задание без ответа
  await p.click('#cp-skip');
  await p.waitForSelector('#typed');
  check(/4 \/ 35/.test(await p.textContent('#w-count')), '«Не знаю» ведёт к следующему заданию');

  // 4-е задание неверное, остальные верные
  await type('nonsense words');
  for (let i = 4; i < 30; i++) await type(items[i].step.answers[0]);
  await p.waitForSelector('.cp-text');
  check((await p.locator('.cp-q').count()) === 5 && /Elena/.test(await p.textContent('.cp-text')), 'после 30 заданий — текст и пять вопросов на одном экране');
  check(await p.locator('#cp-finish').isDisabled(), 'пока на вопросы не отвечено, «Закончить» недоступна');
  check(await noOverflow(p), 'экран с текстом без горизонтальной прокрутки');
  await p.screenshot({ path: join(SHOTS, 'checkpoint-reading.png'), fullPage: true });
  for (let k = 0; k < 5; k++) await p.click(`.opt[data-q="${k}"][data-i="${k < 3 ? items[30 + k].q.answer : (items[30 + k].q.answer + 1) % 4}"]`);
  check((await p.locator('.opt.sel').count()) === 5 && !(await p.locator('#cp-finish').isDisabled()), 'все пять вопросов отвечены: «Закончить» доступна');
  await p.click('#cp-finish');
  await p.waitForSelector('#cp-result');

  // итог: transform 8 из 10 (пропущено 3-е и неверное 4-е), чтение 3 из 5
  const pct = async (id) => parseInt(await p.textContent(`[data-skill="${id}"] b`), 10);
  check((await pct('transform')) === 80, 'итог: гибкость 80 % (8 из 10)');
  check((await pct('cloze')) === 100 && (await pct('wordform')) === 100 && (await pct('reading')) === 60, 'итог: точность 100, словообразование 100, понимание текста 60 %');
  check(/Сейчас ниже: понимание текста\./.test(await p.textContent('#cp-goal')), 'цель: назван навык ниже 80 %');
  check((await p.locator('.cp-item').count()) === 35 && (await p.locator('.cp-item[data-ok="0"]').count()) === 4, 'разбор: все 35 ответов, неверных 4');
  check((await p.locator('.cp-item[data-ok="0"] .cp-right').first().isVisible()) && (await p.locator('.cp-item .note-text').count()) === 35, 'в разборе верные ответы и пояснения');
  check(await noOverflow(p), 'итог без горизонтальной прокрутки');
  await p.screenshot({ path: join(SHOTS, 'checkpoint-result.png'), fullPage: true });
  const h1 = await hist();
  check(h1.length === 2 && h1[1].variant === 'A' && h1[1].day === t && h1[1].transform === 80, 'история: запись варианта A сегодняшним днём');
  const srs = await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}'));
  check(Object.keys(srs.cards).length === 0, 'ошибки контрольной не попали в повторение');

  // тот же день: итог открывается заново, запись не дублируется
  await p.reload();
  await p.waitForSelector('#cp-result');
  check((await hist()).length === 2, 'после перезагрузки итог виден, запись не дублируется');
  await p.click('#cp-close');
  await p.waitForSelector('#pg-path');
  check(await p.evaluate(() => localStorage.getItem('english-tutor-checkpoint-run') === null), 'после «К прогрессу» ход очищен');

  // «Путь к C1» в «Прогрессе»
  check((await p.locator('#path-table tbody tr').count()) === 4 && (await p.locator('#path-table thead th').count()) === 3, 'путь: таблица из 4 навыков и 2 контрольных');
  check(/Осталось: две контрольные подряд/.test(await p.textContent('#path-goal')) && /80 %/.test(await p.textContent('#path-goal')), 'путь: цель и сколько осталось');
  check(/Словарь/.test(await p.textContent('#path-vocab')), 'путь: строка про словарь');
  check(/Следующая контрольная/.test(await p.textContent('#path-wait')) && (await p.locator('#path-go').count()) === 0, 'путь: до срока кнопки нет, дата есть');
  check((await p.getAttribute('#path-cambridge a', 'href')).startsWith('https://www.cambridgeenglish.org/'), 'путь: ссылка на демо-тест Cambridge English');
  check(await noOverflow(p), 'прогресс без горизонтальной прокрутки');
  await p.screenshot({ path: join(SHOTS, 'checkpoint-path.png') });

  // до срока контрольная не открывается
  await p.goto(URL0 + '#/checkpoint');
  await p.waitForSelector('#cp-wait');
  check((await p.locator('#cp-start').count()) === 0 && /Следующая контрольная/.test(await p.textContent('#cp-wait')), 'раньше срока вход закрыт, показана дата');
  await home();
  check((await p.locator('#today-checkpoint').count()) === 0, 'главный: после контрольной строки нет');

  // две контрольные подряд на 80 %+: цель достигнута
  await seed([rec(t - 60, 'A', 85), rec(t - 30, 'B', 90)]);
  await p.goto(URL0 + '#/progress'); await p.reload(); await p.waitForSelector('#pg-path');
  check(/Достигнута/.test(await p.textContent('#path-goal')) && (await p.locator('#path-go').count()) === 1, 'путь: цель достигнута, контрольную можно пройти');
  await p.close();
}
