// Русские слова всегда системным шрифтом: на всех экранах ни один текстовый узел с кириллицей (и ни один русский
// плейсхолдер) не набран --font-en. Обходятся корневые экраны, модули, колоды, каждый шаг каждого урока до и после
// ответа и по карточке каждого вида из всех источников.

/** В странице: что сейчас на экране набрано английским шрифтом, хотя написано по-русски. */
function scan(where) {
  const en = 'Avenir', bad = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (/[а-яё]/i.test(n.data) && !el.closest('script, style') && getComputedStyle(el).fontFamily.includes(en)) bad.push(`${where}: <${el.tagName.toLowerCase()} class="${el.className}"> ${n.data.trim().slice(0, 50)}`);
  }
  for (const el of document.querySelectorAll('[placeholder]')) {
    if (/[а-яё]/i.test(el.placeholder) && getComputedStyle(el, '::placeholder').fontFamily.includes(en)) bad.push(`${where}: плейсхолдер «${el.placeholder.slice(0, 40)}»`);
  }
  return bad;
}

/** Следить за всеми страницами прогона: всё, что тесты открывают, проверяется заодно. Находки складываются в found. */
export async function watchFont(page, found) {
  page.on('console', (m) => { if (m.text().startsWith('ru-en: ')) found.add(m.text().slice(7)); });
  await page.addInitScript(`(${(src) => {
    const scanNow = (0, eval)(`(${src})`), seen = new Set();
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      setTimeout(() => {
        queued = false;
        if (!document.body) return;
        for (const x of scanNow(location.hash || '#/')) if (!seen.has(x)) { seen.add(x); console.debug(`ru-en: ${x}`); }
      }, 30);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  }})(${JSON.stringify(String(scan))})`);
}

export default async function ({ newPage, URL0, phone, check }) {
  console.log('Шрифт русского текста (test/ui-font.js)');
  const p = await newPage(phone);
  await p.addInitScript(`window.__scan = ${scan}`);
  const found = new Set();
  const look = async (where) => { for (const x of await p.evaluate((w) => window.__scan(w), where)) found.add(x); };

  const routes = ['', '#/course', '#/practice', '#/progress', '#/progress/sections', '#/settings', '#/check', '#/my', '#/dictation', '#/quick', '#/review',
    '#/reading', '#/everyday', '#/phrases', '#/irregular', '#/checkpoint', '#/placement', '#/spheres', '#/m/words', '#/m/idioms',
    ...['order', 'letters', 'grammar', 'advanced', 'general'].map((m) => `#/m/${m}`), '#/w/verbs-1', '#/depth/colloc', '#/depth/forms'];
  for (const hash of routes) {
    await p.goto(URL0 + hash);
    await p.waitForTimeout(150);
    await look(hash || '#/');
  }

  // уроки и карточки рисуются прямо в странице теми же функциями, что и в приложении
  await p.goto(URL0 + '#/settings');
  const rendered = await p.evaluate(async () => {
    const [{ LESSONS }, { renderStepExercise }, { renderExercise }, S, { h, curly }] = await Promise.all(
      ['lessons', 'step-ui', 'exercise-ui', 'srs', 'dom'].map((m) => import(`./js/${m}.js`)));
    await import('./js/review-ui.js'); // подключает все источники карточек
    await import('./js/quick.js');
    const bad = [];
    const host = h('div');
    document.querySelector('main').replaceChildren(h('section', { class: 'screen' }, host));
    const answer = () => {
      host.querySelector('.opt')?.click();
      for (const t of [...host.querySelectorAll('#bank button.tok')]) host.querySelector(`#bank button.tok[data-w="${t.dataset.w}"]`)?.click();
      host.querySelector('#btn-check:not(:disabled)')?.click();
      for (const i of host.querySelectorAll('input.typed, textarea')) i.value = 'zzz';
      host.querySelector('form')?.requestSubmit();
      host.querySelector('#btn-show')?.click();
    };
    let steps = 0;
    for (const l of LESSONS) {
      for (const step of l.steps) {
        if (step.goal === 'write') continue;
        host.replaceChildren();
        if (step.goal === 'read') {
          host.append(h('div', { class: 'theory', html: step.text }));
          (await import('./js/theory.js')).markEnglish(host);
        } else renderStepExercise(host, step, { onAnswer: () => {}, onNext: () => {} });
        bad.push(...window.__scan(`${l.id} ${step.goal}`));
        answer();
        bad.push(...window.__scan(`${l.id} ${step.goal}, ответ`));
        steps++;
      }
    }
    const DECKS = { w: 'words', i: 'idioms', p: 'phrases', g: 'irregular', d: 'depth', e: 'everyday' };
    let cards = 0;
    for (const [prefix, name] of Object.entries(DECKS)) {
      const mod = await import(`./js/${name}.js`), src = S.sourceOf(`${prefix}:x`);
      const ids = [];
      if (name === 'words') ids.push(...mod.LISTS.flatMap((x) => x.items.map((w) => mod.wid(w.w))));
      else if (name === 'idioms') ids.push(...mod.decks().flatMap((d) => d.ids));
      else if (name === 'phrases' || name === 'irregular') ids.push(...mod.decks().flatMap((d) => d.ids));
      else if (name === 'depth') ids.push(...mod.KINDS.flatMap((k) => mod.idsOf(k)));
      for (const id of ids) {
        for (const box of [1, 3, 5]) {
          renderExercise(host, src.exercise(id, { box, rng: () => .3 }), { onAnswer: () => {}, onNext: () => {} });
          bad.push(...window.__scan(`${id} box${box}`));
          answer();
          bad.push(...window.__scan(`${id} box${box}, разбор`));
        }
        cards++;
      }
    }
    return { bad: [...new Set(bad)], steps, cards };
  });
  for (const x of rendered.bad) found.add(x);
  // один пример на место в разметке
  const list = [...new Map([...found].map((x) => [x.match(/<[^>]*>|плейсхолдер.*/)?.[0].replace(/ (right|wrong)\b/, ''), x])).values()];
  check(!found.size, `кириллица не набрана английским шрифтом (экранов ${routes.length}, шагов ${rendered.steps}, карточек ${rendered.cards})${found.size ? `: ${found.size} мест, например ${list.slice(0, 20).join(' | ')}` : ''}`);
  await p.context().close();
}
