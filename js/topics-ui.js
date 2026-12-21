// Выбор сфер для примеров к словам: один компонент для «Настроек», экрана первого запуска и строки «Моя сфера» в «Профессии».
import { h } from './dom.js';
import { icon } from './icons.js';
import { SPHERES, PICK_ORDER, SAMPLE_WORD, sphereById, selectedSpheres, saveSpheres, loadSpheres, exampleIn } from './topics.js';

/** Живой образец: пример слова из каждой отмеченной сферы или общий пример, если ничего не отмечено. */
async function drawSample(box, ids) {
  const [{ loadSpheres: load }, words] = await Promise.all([import('./topics.js'), import('./data/verbs.js')]);
  await load(PICK_ORDER);
  const general = words.default.find((x) => x.w === SAMPLE_WORD);
  const line = (label, ex, exRu) => h('li', {}, h('span', { class: 'sample-label' }, label), h('span', { class: 'sample-ex', lang: 'en' }, ex), h('span', { class: 'sample-ru' }, exRu));
  const rows = ids.length
    ? PICK_ORDER.filter((id) => ids.includes(id)).map((id) => { const [ex, ru] = exampleIn(id, SAMPLE_WORD) ?? [general.ex, general.exRu]; return line(sphereById(id).title, ex, ru); })
    : [line('Без выбора: нейтральные деловые примеры', general.ex, general.exRu)];
  box.replaceChildren(h('p', { class: 'sub' }, 'Например, слово ', h('b', { lang: 'en' }, SAMPLE_WORD), ':'), h('ul', { class: 'sample-list' }, ...rows));
}

/** Заголовок, пояснение, три пункта, образец и строка про несколько сфер. Выбор применяется сразу; onChange(ids) — для экрана первого запуска. */
export function spheresPicker({ onChange, heading = 'h3' } = {}) {
  const list = h('div', { class: 'sphere-list', id: 'spheres' });
  const sample = h('div', { class: 'sphere-sample', id: 'spheres-sample', 'aria-live': 'polite' });
  async function change(ids) { saveSpheres(ids); await loadSpheres(ids); draw(); onChange?.(selectedSpheres()); }
  function draw() {
    const sel = selectedSpheres();
    list.replaceChildren(...PICK_ORDER.map((id) => {
      const s = sphereById(id);
      return h('label', { class: 'switch-row' },
        h('input', { type: 'checkbox', id: `sphere-${id}`, checked: sel.includes(id), onchange: (e) => change(e.target.checked ? [...selectedSpheres(), id] : selectedSpheres().filter((x) => x !== id)) }),
        h('span', {}, h('b', {}, s.title), s.hint ? h('span', { class: 'sub' }, s.hint) : null));
    }));
    drawSample(sample, sel);
  }
  draw();
  return h('div', { class: 'sphere-picker' },
    h(heading, heading === 'h3' ? { class: 'sec first' } : {}, 'Примеры к словам'),
    h('p', {}, 'К каждому новому слову показываем фразу-пример. Выберите, о чём должны быть фразы.'),
    list, sample,
    h('p', { class: 'sub', id: 'spheres-note' }, 'Если отмечено несколько, у каждого слова будет пример из одной из сфер.'));
}

export const topicsSettingsCard = () => h('div', { class: 'card' }, spheresPicker());

const back = h.bind(null, 'header', { class: 'bar' });

/** Экран #/spheres (строка «Моя сфера») и первый запуск #/spheres/first: «Ваша сфера» с кнопкой «Пропустить». */
export function renderSpheres(host, mode) {
  if (mode === 'first') {
    const go = h('a', { class: 'btn primary', id: 'spheres-skip', href: '#/' }, 'Пропустить');
    host.replaceChildren(
      h('h2', {}, 'Ваша сфера'),
      h('p', {}, 'Курс идёт по трём направлениям: База, Профессия и Продвинутый уровень. Для начала выберите, о чём будут примеры к словам.'),
      spheresPicker({ onChange: (ids) => { go.textContent = ids.length ? 'Дальше' : 'Пропустить'; } }),
      go);
    return;
  }
  host.replaceChildren(back(h('a', { class: 'back', href: '#/settings' }, icon('back'), 'Настройки')), spheresPicker({ heading: 'h1' }));
}
