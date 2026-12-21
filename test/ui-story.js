// UI сериала: вход из «Курса», список, чтение, перевод и сохранение в одно касание, письмо, место чтения, прослушивание,
// узкий экран, тёмная тема. Озвучка замокана.
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MOCK = () => {
  window.__spoken = [];
  window.__last = null;
  const mock = { getVoices: () => [{ lang: 'en-US', name: 'Samantha', localService: true }],
    speak: (u) => { window.__last = u; window.__spoken.push(u.text); }, cancel() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: mock, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
};

export default async function run({ newPage, URL0, check, noOverflow, stored }) {
  console.log('Сериал (test/ui-story.js)');
  const SHOTS = join(tmpdir(), 'english-tutor-shots');
  mkdirSync(SHOTS, { recursive: true });
  const view = (width = 390, height = 844, extra = {}) => ({ viewport: { width, height }, hasTouch: true, ...extra });
  const open = async (opts) => {
    const p = await newPage(opts);
    await p.addInitScript(MOCK);
    // модуля тренера в приложении ещё нет: отдаём заглушку и смотрим, что ему передали
    await p.route('**/js/coach-words.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const noteSeen = (ids) => { window.__seen = ids; };' }));
    return p;
  };
  const go = async (p, hash, sel) => { await p.goto(URL0 + hash); await p.waitForSelector(sel); };
  const big = (p, sel) => p.locator(sel).evaluateAll((els) => els.filter((e) => e.offsetParent).every((e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }));
  const story = (p) => stored(p, 'english-tutor-story');

  // ---- вход и список ----
  const p = await open(view());
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.removeItem('english-tutor-story'); } });
  await go(p, '#/course', '#course[data-ready]');
  check((await p.textContent('#track-adv [data-track-row="story"] small')) === 'Сериал на английском, 8 серий', 'строка «История» в «Курсе»');
  await p.click('[data-track-row="story"]');
  await p.waitForSelector('#st-list');
  check((await p.locator('.st-ep').count()) === 8 && (await p.textContent('#st-start')) === 'Начать', 'список: 8 серий и «Начать»');
  const names = await p.locator('.st-ep b').allTextContents();
  check(names[0] === 'An Umbrella, Green' && names.slice(1).every((t, i) => t === `Серия ${i + 2}`), 'названия дальше следующей серии скрыты');
  check(await noOverflow(p), 'список без горизонтальной прокрутки');

  // ---- чтение и перевод ----
  await p.click('#st-start');
  await p.waitForSelector('#st-body .w');
  const fs = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#st-body')); return [parseFloat(c.fontSize), parseFloat(c.lineHeight) / parseFloat(c.fontSize)]; });
  check(fs[0] === 19 && Math.abs(fs[1] - 1.6) < 0.01, 'шрифт 19px, строка 1.6');
  check((await p.evaluate(() => [...document.querySelectorAll('#st-body .w')].every((w) => getComputedStyle(w).textDecorationLine === 'none'))), 'подчёркиваний нет');
  check((await p.locator('.st-write').count()) === 1 && !(await p.locator('#st-end > *').count()) && !(await p.textContent('#st-body')).includes('four o’clock'), 'после письма серия скрыта');
  const top0 = await p.locator('.st-p').nth(1).evaluate((e) => e.getBoundingClientRect().top);
  await p.locator('.w[data-gloss="used to be my job"]').first().click();
  check((await p.textContent('#st-pop-en')) === 'used to be my job' && (await p.textContent('#st-pop-ru')).includes('раньше было моей работой'), 'выражение целиком и перевод');
  check(top0 === await p.locator('.st-p').nth(1).evaluate((e) => e.getBoundingClientRect().top), 'панель не сдвигает текст');
  check(await big(p, '#st-pop button'), 'кнопки панели не меньше 44px');
  await p.locator('.w', { hasText: /^twice$/ }).first().click();
  check((await p.textContent('#st-pop-en')) === 'twice' && (await p.locator('.w.sel').count()) === 1, 'другое слово меняет панель');
  await p.click('#st-save');
  const my = await stored(p, 'english-tutor-my');
  check((await p.textContent('#st-save')) === 'Сохранено' && my.length === 1 && my[0].en === 'twice' && my[0].ex.startsWith('I read box 4 twice'), 'одно касание: «Моя фраза» с предложением из истории');
  await p.click('#st-undo');
  check((await p.textContent('#st-save')) === 'Сохранить' && (await stored(p, 'english-tutor-my')).length === 0 && !Object.keys((await stored(p, 'english-tutor-srs')).cards).length, '«Отменить» убирает');
  await p.locator('.w', { hasText: /^calendar$/ }).first().click();
  await p.click('#st-pop-close');
  check(await p.locator('#st-pop').isHidden(), 'панель закрывается');

  // ---- письмо ----
  check((await p.locator('#st-input-w1').count()) === 1, 'поле письма');
  await p.check('input[name="pick-w1"][value="b"]');
  await p.fill('#st-input-w1', 'Dear Mr. Rusk');
  await p.click('#st-send-w1');
  check((await p.textContent('.st-msg')).includes('хотя бы 5 слов'), 'короткий текст не уходит');
  const draft = 'Dear Mr. Rusk, I am agree with <b>you</b> about the date.';
  await p.fill('#st-input-w1', draft);
  await go(p, '#/story', '#st-list');
  await go(p, '#/s/1', '#st-input-w1');
  check((await p.inputValue('#st-input-w1')) === draft && await p.isChecked('input[name="pick-w1"][value="b"]'), 'черновик и вариант сохраняются');
  await p.click('#st-send-w1');
  check((await p.locator('.st-issues li').count()) > 0 && (await p.locator('#st-fix, #st-send-anyway').count()) === 2, 'ошибки: «Исправить» и «Отправить так»');
  await p.locator('#st-input-w1').scrollIntoViewIfNeeded();
  const y0 = await p.evaluate(() => scrollY);
  await p.click('#st-send-anyway');
  const y1 = await p.evaluate(() => scrollY);
  check((await p.textContent('.st-own .st-own-text')) === draft && !(await p.locator('.st-own b').count()), 'письмо ученика — только текст, без разметки');
  check(Math.abs(y1 - y0) < 80 && (await p.textContent('#st-body')).includes('four o’clock'), `серия раскрылась на месте, прокрутка не прыгнула (${y0} → ${y1})`);
  check(!(await p.locator('.st-model').evaluate((d) => d.open)) && (await p.textContent('.st-model')).includes('I may be missing something'), '«Как написала Джоан» свёрнуто, образец варианта b');
  await p.click('.st-edit');
  check((await p.inputValue('#st-input-w1')) === draft, '«Изменить» возвращает текст в поле');
  await p.click('#st-skip-w1');
  check((await p.textContent('.st-write')).includes('I may be missing something') && (await story(p)).texts.w1.skip, '«Пусть напишет Джоан»: образец на месте письма');

  // ---- место чтения ----
  await p.locator('[data-pos="900"], [data-pos="1000"]').first().evaluate((e) => e.scrollIntoView());
  await p.waitForTimeout(400);
  const pos = (await story(p)).eps[1].pos;
  await go(p, '#/story', '#st-list');
  check((await p.textContent('#st-start')) === 'Продолжить: серия 1', '«Продолжить: серия 1»');
  await go(p, '#/s/1', '#st-body .w');
  await p.waitForTimeout(100);
  const at = await p.evaluate((n) => document.querySelector(`[data-pos="${n}"]`).getBoundingClientRect().top, pos);
  check(pos > 0 && Math.abs(at) < 60, `место чтения восстановлено (абзац ${pos}, ${Math.round(at)}px)`);

  // ---- конец серии ----
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('english-tutor-story')).eps[1].done);
  check((await p.textContent('#st-next')) === 'Серия 2: The Man in the Gray Hat', 'кнопка следующей серии');
  await p.waitForFunction(() => window.__seen);
  check((await p.evaluate(() => window.__seen.every((id) => /^[wi]:/.test(id)) && window.__seen.length > 5)), 'тренеру переданы id слов приложения');
  check(Object.values((await stored(p, 'english-tutor-activity')).days)[0].l === 1, 'прочитанная серия засчитана в цель дня');
  await p.screenshot({ path: join(SHOTS, 'story-end.png') });

  // ---- прослушивание ----
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.click('#st-listen');
  await p.evaluate(() => window.__last.onend());
  const said = await p.evaluate(() => window.__spoken);
  check(said.length === 2 && said[0] === 'The form arrived on a Tuesday.' && (await p.locator('.st-s.st-now').count()) === 1, 'по предложению, текущее подсвечено');
  check(await big(p, '#st-player button'), 'кнопки плеера не меньше 44px');
  await p.click('#st-pause');
  check((await p.textContent('#st-pause')) === 'Дальше', 'пауза');
  await p.click('#st-pause');
  check((await p.evaluate(() => window.__spoken.at(-1))) === said[1], 'продолжает с того же предложения');
  await p.click('#st-stop');
  check(await p.locator('#st-player').isHidden() && await p.locator('#st-listen').isVisible(), 'стоп');
  await p.locator('.w', { hasText: /^calendar$/ }).first().click();
  await p.click('#st-from');
  check((await p.evaluate(() => window.__spoken.at(-1))).includes('calendar on the wall'), '«Слушать отсюда»');
  check(p.errors.length === 0, `нет ошибок в консоли ${p.errors.join('; ')}`);
  await p.context().close();

  // ---- остановка у письма; узкий экран; тёмная тема ----
  const q = await open(view(320, 568, { colorScheme: 'dark' }));
  await go(q, '#/s/2', '#st-input-w2');
  await q.click('#st-listen');
  let n = 0;
  while (await q.locator('#st-player').isVisible() && n++ < 300) await q.evaluate(() => window.__last.onend());
  const heard = await q.evaluate(() => window.__spoken);
  check(heard.at(-1).includes('to a person'), 'прослушивание останавливается у письма');
  check(await noOverflow(q), 'серия на 320×568 без горизонтальной прокрутки');
  check((await q.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(18, 19, 21)', 'тёмная тема');
  // все серии с пропущенными письмами: раскрываются целиком и помещаются в 320px
  let wide = 0, texts = '';
  await q.evaluate(() => localStorage.setItem('english-tutor-story', JSON.stringify({ v: 1, texts: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((i) => [`w${i}`, { skip: true }])) })));
  for (let i = 1; i <= 8; i++) {
    await go(q, `#/s/${i}`, i === 8 ? '#st-fin' : '#st-next');
    if (!(await noOverflow(q))) wide++;
    texts += await q.textContent('#st-body');
  }
  check(wide === 0 && !texts.includes('{{') && !texts.includes(':::'), 'все 8 серий отрисованы целиком и помещаются в 320px');
  check((await q.locator('.st-doc-sign [data-ref="w8"]').count()) === 1 && (await q.textContent('.st-doc-sign .st-doc-title')) === 'CORRECTION', 'плакат CORRECTION с поправкой');
  await q.screenshot({ path: join(SHOTS, 'story-sign-dark.png') });
  check(q.errors.length === 0, `нет ошибок в консоли ${q.errors.join('; ')}`);
  await q.context().close();

  // ---- слово приложения: карточка в одно касание и список в конце серии ----
  const c = await open(view());
  await c.addInitScript(() => localStorage.setItem('english-tutor-story', JSON.stringify({ v: 1, texts: { w1: { skip: true } } })));
  await go(c, '#/s/1', '#st-next');
  await c.locator('.w', { hasText: /^applied$/ }).first().click();
  await c.click('#st-save');
  const srs = await stored(c, 'english-tutor-srs');
  check(!!srs.cards['w:apply'] && srs.newCount === 1 && !(await stored(c, 'english-tutor-my'))?.length, 'слово из «Слов»: введена карточка, «Моя фраза» не нужна');
  check((await c.textContent('#st-learning')).includes('apply') && (await c.textContent('#st-saved')).includes('apply'), 'конец серии: слово в обоих списках');
  await c.click('#st-undo');
  const after = await stored(c, 'english-tutor-srs');
  check(!after.cards['w:apply'] && after.newCount === 0 && !(await c.locator('#st-saved, #st-learning').count()), '«Отменить»: карточки и списков нет');
  await c.context().close();

  // ---- show: later, слово приложения ----
  const r = await open(view());
  await r.addInitScript(() => localStorage.setItem('english-tutor-story', JSON.stringify({ v: 1, texts: { w6: { text: 'All drivers: please look for an old man in a gray coat.' } } })));
  await go(r, '#/s/6', '#st-next');
  check((await r.textContent('[data-write="w6"] .st-sent')) === 'Отправлено' && !(await r.locator('[data-write="w6"] .st-own-text').count()) && (await r.textContent('[data-ref="w6"]')).includes('old man in a gray coat'), 'show: later — письмо появляется ниже, не на месте');
  await r.context().close();
}
