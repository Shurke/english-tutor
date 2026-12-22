// Входной тест словаря в браузере (390×844): прохождение, итог, пометка слов, перенос, главный экран, «Прогресс», повтор.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LISTS } from '../js/words.js';
import PSEUDO from '../js/data/pseudowords.js';

const SHOTS = join(tmpdir(), 'english-tutor-shots');
mkdirSync(SHOTS, { recursive: true });

export default async function run({ newPage, URL0, check, noOverflow }) {
  console.log('Входной тест словаря (test/ui-placement.js)');
  const p = await newPage({ viewport: { width: 390, height: 844 } });
  const all = LISTS.flatMap((l) => l.items);
  const fakes = new Set(PSEUDO);
  const srs = () => p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}'));
  const count = async (prefix = 'w:') => Object.keys((await srs()).cards).filter((id) => id.startsWith(prefix)).length;
  const home = async () => { await p.goto(URL0); await p.reload(); await p.waitForSelector('#home[data-ready]'); };

  /** Пройти тест: knowReal(word) — ответ по настоящему слову, knowFake — по ненастоящим; проверка переводом — верная или нет. */
  async function takeTest({ knowReal = () => true, knowFake = false, rightChoice = true }) {
    let n = 0, checks = 0;
    for (;;) {
      await p.waitForSelector('#pl-word, #pl-result, #pl-unreliable');
      if (!(await p.locator('#pl-word').count())) break;
      const w = (await p.textContent('#pl-word')).trim();
      if (await p.locator('.opt').count()) { // проверка переводом
        checks++;
        const ru = all.find((x) => x.w === w).ru;
        const opts = await p.locator('.opt').allTextContents();
        const right = opts.indexOf(ru);
        await p.click(`.opt[data-i="${rightChoice ? right : (right + 1) % opts.length}"]`);
        continue;
      } else {
        const yes = fakes.has(w) ? knowFake : knowReal(all.find((x) => x.w === w));
        await p.click(yes ? '#pl-yes' : '#pl-no');
      }
      n++;
    }
    return { n, checks };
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
  check((await p.locator('#pl-yes').count()) === 1 && (await p.locator('#pl-no').count()) === 1, 'вопрос: «Знаю» и «Не знаю»');
  check(await p.evaluate(() => [...document.querySelectorAll('#pl-yes, #pl-no')].every((b) => b.getBoundingClientRect().height >= 44)), 'кнопки ответа не ниже 44 px');
  await p.screenshot({ path: join(SHOTS, 'placement-question.png') });
  await p.click('#pl-no'); // первое слово — «не знаю», дальше действуем по правилам
  const r1 = await takeTest({ knowReal: () => true, knowFake: false });
  check(r1.n + 1 === 80, `в тесте 80 слов (ответов: ${r1.n + 1})`);
  check(r1.checks >= 17 && r1.checks <= 20, `проверка переводом на каждое третье «знаю»: ${r1.checks} из ~59`);
  const text = (await p.textContent('#pl-result')).trim();
  check(/^Знакомо примерно \d+ % слов B2 и \d+ % слов C1\.$/.test(text), `итог: «${text}»`);
  const cards = (await srs()).cards;
  const wk = Object.entries(cards).filter(([id]) => id.startsWith('w:'));
  check(wk.length >= 55 && wk.every(([, c]) => c.box === 5 && c.seen === 0), `знакомые слова стали карточками в коробке 5: ${wk.length}`);
  check((await p.textContent('#pl-marked')).includes('отмечено'), 'сказано, сколько слов отмечено');
  check((await p.locator('.pl-offer').count()) === 2, 'при оценке от 80 % предложен перенос по B2 и C1');
  await p.screenshot({ path: join(SHOTS, 'placement-result.png'), fullPage: true });
  check(await noOverflow(p), 'итог без горизонтальной прокрутки');

  // перенос: сначала подтверждение с числом слов, отмена возвращает к кнопке, подтверждение отмечает
  const before = await count();
  const label = await p.textContent('#pl-offer-B2');
  const num = Number(label.match(/\d+/)[0]);
  await p.click('#pl-offer-B2');
  check((await p.textContent('.pl-offer[data-level="B2"]')).includes(`${num} `) && /нельзя/.test(await p.textContent('.pl-offer[data-level="B2"]')), 'подтверждение называет число слов и предупреждает, что отмены нет');
  check((await count()) === before, 'до подтверждения карточек не прибавилось');
  await p.click('#pl-cancel-B2');
  check((await p.locator('#pl-offer-B2').count()) === 1 && (await count()) === before, '«Не отмечать» возвращает к предложению');
  await p.click('#pl-offer-B2');
  await p.click('#pl-confirm-B2');
  await p.waitForSelector('#pl-done-B2');
  check((await count()) === before + num, `перенос: добавлено ${num} слов`);
  const st = await srs();
  check(st.newCount === undefined || st.newCount === 0, 'дневной лимит новых карточек не потрачен');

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
  check(/^Словарь: B2 \d+ %, C1 \d+ %$/.test(line), `прогресс: «${line}»`);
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
  await takeTest({ knowReal: () => false, knowFake: false });
  await p.waitForSelector('#pl-result');
  const second = await p.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-placement')));
  check(second.length === 2 && second[1].ids.every((id) => !first.ids.includes(id)), 'повторный тест взял другие слова');
  // сохранение могло дополниться полями s, d, lv — сравниваем прежние поля
  const old = (cards) => JSON.stringify(Object.entries(cards).map(([id, c]) => [id, c.box, c.due, c.seen, c.lapses, c.last]));
  check(old((await srs()).cards) === old(JSON.parse(cardsBefore)), 'повторный тест, где ничего не знаю, не меняет карточки');
  await p.goto(URL0 + '#/progress/sections');
  await p.waitForSelector('#pg-vocab-note');
  check(/с прошлого замера: B2 −\d+, C1 −\d+/.test(await p.textContent('#pg-vocab-note')), 'в «Прогрессе» видно изменение с прошлого замера');

  // ненадёжный результат: много «знаю» по выдуманным словам, знакомым ничего не отмечено
  const q = await newPage({ viewport: { width: 390, height: 844 } });
  await q.goto(URL0);
  await q.evaluate(() => { localStorage.clear(); });
  await q.goto(URL0 + '#/placement');
  await q.reload();
  await q.waitForSelector('#pl-start');
  await q.click('#pl-start');
  for (;;) {
    await q.waitForSelector('#pl-word, #pl-unreliable, #pl-result');
    if (!(await q.locator('#pl-word').count())) break;
    if (await q.locator('.opt').count()) { await q.click('.opt >> nth=0'); continue; }
    await q.click('#pl-yes');
  }
  check((await q.locator('#pl-unreliable').count()) === 1 && /ненадёжный.*несуществующих слов/.test(await q.textContent('#pl-unreliable')), 'много «знаю» по выдуманным: результат помечен ненадёжным');
  const qs = await q.evaluate(() => JSON.parse(localStorage.getItem('english-tutor-srs') || '{"cards":{}}'));
  check(!Object.keys(qs.cards).some((id) => id.startsWith('w:')) && (await q.locator('.pl-offer').count()) === 0, 'при ненадёжном результате знакомыми ничего не отмечено, переноса нет');
  await q.screenshot({ path: join(SHOTS, 'placement-unreliable.png') });
  // ненадёжный замер можно повторить сразу
  await q.goto(URL0 + '#/placement');
  await q.reload();
  await q.waitForSelector('#pl-start');
  check((await q.locator('#pl-start').count()) === 1, 'после ненадёжного замера тест можно пройти сразу');
  await q.close();
  await p.close();
  return 0;
}
