// На экране апостроф типографский (’), в данных — прямой. Здесь он приводится обратно там, где проверки читают
// или ищут текст на странице, чтобы сравнивать с данными. Что на экране именно ’, проверяет core в ui.js.

export const plain = (s) => s?.replace(/’/g, "'");
const loose = (t) => (t instanceof RegExp ? new RegExp(t.source.replace(/'/g, "['’]"), t.flags)
  : typeof t === 'string' && t.includes("'") ? new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]"), 'i') : t);

let done = false;
export function plainQuotes(page) {
  if (done) return;
  done = true;
  const Page = Object.getPrototypeOf(page), Locator = Object.getPrototypeOf(page.locator('body'));
  const wrap = (proto, name, make) => { const orig = proto[name]; proto[name] = make(orig); };
  for (const proto of [Page, Locator]) {
    wrap(proto, 'textContent', (orig) => async function (...a) { return plain(await orig.apply(this, a)); });
    wrap(proto, 'locator', (orig) => function (sel, opts) { return orig.call(this, sel, opts?.hasText ? { ...opts, hasText: loose(opts.hasText) } : opts); });
    wrap(proto, 'getByText', (orig) => function (text, opts) { return orig.call(this, opts?.exact && typeof text === 'string' && text.includes("'") ? new RegExp(`^\\s*${loose(text).source}\\s*$`) : loose(text), opts); });
  }
  wrap(Locator, 'allTextContents', (orig) => async function () { return (await orig.call(this)).map(plain); });
  wrap(Locator, 'filter', (orig) => function (opts) { return orig.call(this, opts?.hasText ? { ...opts, hasText: loose(opts.hasText) } : opts); });
}
