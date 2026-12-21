// Карточка «Мои сферы» в «Настройках»: из каких сфер брать примеры к словам.
import { h } from './dom.js';
import { SPHERES, selectedSpheres, sphereFirst, saveSpheres, saveSphereFirst, loadSpheres } from './topics.js';

export function topicsSettingsCard() {
  const status = h('p', { class: 'sub', id: 'spheres-status', role: 'status' });
  const box = h('div', { id: 'spheres' });
  async function draw() {
    const sel = selectedSpheres();
    const change = async (ids) => { saveSpheres(ids); await loadSpheres(ids); status.textContent = ids.length ? 'Сохранено: примеры будут из выбранных сфер.' : 'Сохранено: примеры общие.'; draw(); };
    const row = (id, title, checked, onchange) => h('label', { class: 'switch-row' },
      h('input', { type: 'checkbox', id: `sphere-${id}`, checked, onchange: (e) => onchange(e.target.checked) }), h('span', {}, h('b', {}, title)));
    box.replaceChildren(
      row('general', 'Общие примеры', sel.length === 0, (on) => change(on ? [] : sel)),
      ...SPHERES.map((s) => row(s.id, s.title, sel.includes(s.id), (on) => change(on ? [...sel, s.id] : sel.filter((x) => x !== s.id)))),
      ...(sel.length ? [h('label', { class: 'switch-row' },
        h('input', { type: 'checkbox', id: 'spheres-first', checked: sphereFirst(), onchange: (e) => { saveSphereFirst(e.target.checked); status.textContent = 'Сохранено.'; } }),
        h('span', {}, h('b', {}, 'Сначала слова моих сфер'), h('span', { class: 'sub' }, 'В новой колоде такие слова идут раньше остальных.')))] : []));
  }
  draw();
  return h('div', { class: 'card' }, h('h3', { class: 'sec first' }, 'Мои сферы'),
    h('p', {}, 'Примеры к словам будут из этих сфер. Если для слова примера в сфере нет, покажем общий.'), box, status);
}
