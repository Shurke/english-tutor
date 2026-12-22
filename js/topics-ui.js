// Выбор сфер для примеров к словам: один компонент для «Настроек», первого запуска и строки «Моя сфера» в «Профессии».
import { h } from './dom.js';
import { icon } from './icons.js';
import { tick } from './pen.js';
import { SPHERES, PICK_ORDER, SAMPLE_WORD, sphereById, selectedSpheres, saveSpheres, loadSpheres, exampleIn } from './topics.js';

/** Живой образец: пример слова из каждой отмеченной сферы или обычный деловой пример, если ничего не отмечено. */
async function drawSample(box, ids) {
  const token = (box.token = (box.token ?? 0) + 1);
  const words = await import('./data/verbs.js');
  await loadSpheres(PICK_ORDER);
  if (box.token !== token) return; // пока грузилось, выбор изменился
  const general = words.default.find((x) => x.w === SAMPLE_WORD);
  const line = (label, ex, exRu) => h('li', {}, label ? h('span', { class: 'sample-label' }, label) : null, h('span', { class: 'sample-ex', lang: 'en' }, ex), h('span', { class: 'sample-ru' }, exRu));
  const rows = ids.length
    ? PICK_ORDER.filter((id) => ids.includes(id)).map((id) => { const [ex, ru] = exampleIn(id, SAMPLE_WORD) ?? [general.ex, general.exRu]; return line(sphereById(id).title, ex, ru); })
    : [line(null, general.ex, general.exRu)];
  box.replaceChildren(
    h('p', { class: 'sub' }, ids.length ? '' : 'Будут примеры из обычной деловой переписки. ', 'Например, слово ', h('b', { lang: 'en' }, SAMPLE_WORD), ':'),
    h('ul', { class: 'sample-list' }, ...rows));
}

/** Три строки с квадратом для галочки ручкой и образец. Выбор применяется сразу. */
export function spheresPicker() {
  const sample = h('div', { class: 'sphere-sample', id: 'spheres-sample', 'aria-live': 'polite' });
  const rows = PICK_ORDER.map((id) => {
    const s = sphereById(id);
    const slot = h('span', { class: 'tick-slot' });
    const input = h('input', {
      type: 'checkbox', class: 'tick-input', id: `sphere-${id}`, checked: selectedSpheres().includes(id),
      onchange: async () => {
        slot.replaceChildren(...(input.checked ? [tick({ size: 20, animate: true })] : []));
        const rest = selectedSpheres().filter((x) => x !== id);
        const ids = input.checked ? [...rest, id] : rest;
        saveSpheres(ids);
        await loadSpheres(ids);
        drawSample(sample, selectedSpheres());
      },
    });
    if (input.checked) slot.append(tick({ size: 20 }));
    return h('label', { class: 'tick-row' }, input,
      h('span', { class: 'txt' }, h('b', {}, s.title), h('span', { class: 'sub' }, s.hint)), slot);
  });
  drawSample(sample, selectedSpheres());
  return h('div', { class: 'sphere-picker' }, h('p', { class: 'pick-note' }, 'Можно выбрать несколько или ни одной.'), h('div', { class: 'sphere-list', id: 'spheres' }, ...rows), sample);
}

const section = (tag) => h('div', { class: 'spheres-block' },
  h(tag, tag === 'h3' ? { class: 'sec first' } : {}, 'Примеры к словам'),
  spheresPicker());

export const topicsSettingsCard = () => h('div', { class: 'card' }, section('h3'));

/** Экран #/spheres (строка «Моя сфера»). Первый запуск — js/first-ui.js. */
export function renderSpheres(host) {
  host.replaceChildren(
    h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/settings' }, icon('back'), 'Настройки')),
    section('h1'));
}
