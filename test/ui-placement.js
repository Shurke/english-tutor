// Входной тест словаря в браузере (390×844): прохождение, итог, пометка слов, перенос, главный экран, «Прогресс», повтор.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LISTS } from '../js/words.js';

const SHOTS = join(tmpdir(), 'english-tutor-shots');
mkdirSync(SHOTS, { recursive: true });

export default async function run({ newPage, URL0, check, noOverflow }) {
  console.log('Входной тест словаря (test/ui-placement.js)');
  const p = await newPage({ viewport: { width: 390, height: 844 } });
  const all = LISTS.flatMap((l) => l.items);
  const srs = () => p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}'));
  const count = async (prefix = 'w:') => Object.keys((await srs()).cards).filter((id) => id.startsWith(prefix)).length;
  const home = async () => { await p.goto(URL0); await p.reload(); await p.waitForSelector('#home[data-ready]'); };

  /** Пройти тест: knows(word) — отвечать верно в обоих кругах, иначе «Не знаю». */
  async function takeTest(knows = () => true) {
    const n = [0, 0];
    for (;;) {
      await p.waitForSelector('#pl-word, #pl-result');
      if (!(await p.locator('#pl-word').count())) break;
      const shown = (await p.textContent('#pl-word')).trim();
      const back = (await p.getAttribute('#pl-word', 'lang')) === 'ru';
      const opts = (await p.locator('.opt').allTextContents()).map((x) => x.trim());
      const word = back ? all.find((x) => x.ru === shown && opts.includes(x.w)) : all.find((x) => x.w === shown);
      await p.click(knows(word) ? `.opt[data-i="${opts.indexOf(back ? word.w : word.ru)}"]` : '#pl-no');
      n[back ? 1 : 0]++;
    }
    return n;
  }

  // новый ученик: предложение на главном — строка под «Словами», не карточка
  await home();
  check((await p.locator('#placement-offer').count()) === 1 && (await p.locator('#placement-offer').getAttribute('href')) === '#/placement', 'главный: у нового ученика в «Сегодня» есть строка с предложением теста');
  check(await p.evaluate(() => !!document.querySelector('#today-foot #placement-offer')), 'строка стоит в конце «Сегодня»');
  check(await noOverflow(p), 'главный без горизонтальной прокрутки');

  // экран «Слова» → тест
  await p.goto(URL0 + '#/m/words');
  await p.click('#placement-link');
  await p.waitForSelector('#pl-start');
  check(await noOverflow(p), 'вводный экран без горизонтальной прокрутки');
  await p.screenshot({ path: join(SHOTS, 'placement-intro.png') });
  await p.click('#pl-start');
  await p.waitForSelector('#pl-word');
  check((await p.locator('.opt').count()) === 5 && (await p.locator('#pl-no').count()) === 1 && (await p.locator('#pl-yes').count()) === 0, 'вопрос: 5 переводов и «Не знаю», кнопки «Знаю» нет');
  check(await p.evaluate(() => [...document.querySelectorAll('.opt, #pl-no')].every((b) => b.getBoundingClientRect().height >= 44)), 'кнопки ответа не ниже 44 px');
  await p.screenshot({ path: join(SHOTS, 'placement-question.png') });
  await p.click('#pl-no'); // первое слово — «не знаю», дальше всё верно
  const r1 = await takeTest();
  check(r1[0] === 59 && r1[1] === 59, `второй круг — только верные слова (${r1[0] + 1} и ${r1[1]})`);
  const text = (await p.textContent('#pl-result')).trim();
  check(/^Знакомо примерно \d+% слов B2 и \d+% слов C1\.$/.test(text), `итог: «${text}»`);
  const wk = Object.entries((await srs()).cards).filter(([id]) => id.startsWith('w:'));
  check(wk.length === 59 && wk.every(([, c]) => c.box === 5 && c.seen === 0), `знакомые слова стали карточками в коробке 5: ${wk.length}`);
  check((await p.textContent('#pl-marked')).includes('отмечено'), 'сказано, сколько слов отмечено');
  await p.screenshot({ path: join(SHOTS, 'placement-result.png'), fullPage: true });
  check(await noOverflow(p), 'итог без горизонтальной прокрутки');

  // главный и модуль после теста
  await home();
  check((await p.locator('#placement-offer').count()) === 0, 'после теста предложение с главного исчезло');
  const wordsStatus = (await p.textContent('[data-module="words"] .status')).trim();
  const learned = Object.values((await srs()).cards).filter((c) => c.box >= 5).length;
  check(wordsStatus === `Выучено ${learned} из 1500`, `главный: «${wordsStatus}» совпадает с числом карточек`);
  await p.goto(URL0 + '#/m/words');
  await p.waitForSelector('#w-lists');
  const stats = (await p.locator('.wstats b').allTextContents()).map(Number);
  check(stats[0] === learned, `экран «Слова»: выучено ${stats[0]}`);
  check((await p.textContent('#placement-link')).includes('Знакомо: B2'), 'на экране «Слова» видно последний результат');
  const deck1 = await p.evaluate(() => document.querySelector('[data-deck="verbs-1"] .end').textContent);
  check(/выучено \d+ \/ 20/.test(deck1), `колода: «${deck1}»`);

  // «Прогресс»
  await p.goto(URL0 + '#/progress/sections');
  await p.waitForSelector('#pg-vocab');
  const line = (await p.textContent('#pg-vocab')).trim();
  check(/^Словарь: B2 \d+%, C1 \d+%$/.test(line), `прогресс: «${line}»`);
  check((await p.locator('#pg-placement-go').count()) === 0 && /Повторить тест можно/.test(await p.textContent('#pg-placement-wait')), 'повтор раньше, чем через 30 дней, недоступен: показана дата');
  await p.screenshot({ path: join(SHOTS, 'placement-progress.png') });

  // повторный тест раньше срока
  await p.goto(URL0 + '#/placement');
  await p.waitForSelector('#pl-wait');
  check((await p.locator('#pl-start').count()) === 0 && /через 30 дней/.test(await p.textContent('#pl-wait')), 'тест раньше срока не начать: сказано, когда можно');

  // повтор через 30 дней: другие слова, коробки не меняются
  const first = await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-placement'))[0]);
  const cardsBefore = JSON.stringify((await srs()).cards);
  await p.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('english-tutor-placement'));
    h[0].day -= 31;
    localStorage.setItem('english-tutor-placement', JSON.stringify(h));
  });
  await p.goto(URL0 + '#/progress/sections');
  await p.reload();
  await p.waitForSelector('#pg-placement-go');
  await p.click('#pg-placement-go');
  await p.waitForSelector('#pl-start');
  await p.click('#pl-start');
  await takeTest(() => false);
  await p.waitForSelector('#pl-result');
  const second = await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-placement')));
  check(second.length === 2 && second[1].ids.every((id) => !first.ids.includes(id)), 'повторный тест взял другие слова');
  // сохранение могло дополниться полями s, d, lv — сравниваем прежние поля
  const old = (cards) => JSON.stringify(Object.entries(cards).map(([id, c]) => [id, c.box, c.due, c.seen, c.lapses, c.last]));
  check(old((await srs()).cards) === old(JSON.parse(cardsBefore)), 'повторный тест, где ничего не знаю, не меняет карточки');
  await p.goto(URL0 + '#/progress/sections');
  await p.waitForSelector('#pg-vocab-note');
  check(/с прошлого замера: B2 −\d+, C1 −\d+/.test(await p.textContent('#pg-vocab-note')), 'в «Прогрессе» видно изменение с прошлого замера');

  await p.close();
  return 0;
}
