// Мелкие помощники интерфейса для модулей слов и повторений.
export const $ = (sel) => document.querySelector(sel);

/** Прямой апостроф внутри английского слова при показе выглядит опечаткой: we've → we’ve. Данные и проверка ответов не меняются. */
export const curly = (s) => s.replace(/(?<=[A-Za-z])'(?=[A-Za-z])|(?<=[a-z]s)'(?= [a-z])/g, '’');

export const isMixed = (s) => /[а-яё]/i.test(s);

/** Строка, где английский перемешан с русским: латинские куски получают lang="en", русские остаются системным шрифтом. */
export function mixed(s) {
  return s.split(/([A-Za-z](?:[A-Za-z0-9'’ .,;:!?()\/→–—…-]*[A-Za-z0-9.!?…)])?)/).map((part, i) => {
    if (i % 2 === 0) return part;
    const el = document.createElement('span');
    el.lang = 'en';
    el.textContent = curly(part);
    return el;
  }).filter(Boolean);
}

/** Создать элемент: h('button', { class: 'btn', onclick }, 'текст', ...). Текст вставляется как текст, не как HTML. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; // только для собственных данных уроков
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids) if (kid != null) el.append(typeof kid === 'string' && tag !== 'textarea' ? curly(kid) : kid);
  return el;
}

export const plural = (n, one, few, many) => {
  const m = n % 100, d = n % 10;
  return m > 10 && m < 15 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many;
};
