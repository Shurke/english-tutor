// Теория урока приходит готовым HTML: английские примеры помечаются lang="en" (с русскими пояснениями внутри — только
// английские куски), прямые апострофы при показе заменяются.
import { curly, mixed } from './dom.js';

export function markEnglish(theory) {
  const walk = document.createTreeWalker(theory, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) n.data = curly(n.data);
  for (const el of theory.querySelectorAll('.ex li, i')) {
    if (!/[а-яё]/i.test(el.textContent)) { el.setAttribute('lang', 'en'); continue; }
    const texts = [];
    const inner = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = inner.nextNode(); n; n = inner.nextNode()) texts.push(n);
    for (const n of texts) n.replaceWith(...mixed(n.data));
  }
}
