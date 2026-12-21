// Сферы для примеров: выбор в «Настройках» и пример из hr-файла в новой колоде. Подключается из test/ui.js.
import { LISTS } from '../js/words.js';
import hr from '../js/data/ex/hr-verbs.js';

export default async function ({ newPage, URL0, phone, check, noOverflow, stored }) {
  console.log('Сферы для примеров (test/ui-topics.js)');
  const p = await newPage(phone);
  await p.goto(URL0 + '#/settings');
  check(await p.isChecked('#sphere-general'), 'по умолчанию отмечено «Общие примеры»');
  check((await p.locator('#spheres input').count()) === 4 && !(await p.locator('#spheres-first').count()), 'варианты: общие, hr, tech, life; переключателя порядка нет');
  await p.check('#sphere-hr');
  await p.waitForSelector('#spheres-first');
  check((await stored(p, 'english-tutor-settings')).spheres?.join() === 'hr' && !(await p.isChecked('#sphere-general')), 'выбор сохранён, «Общие примеры» снято');
  check(await p.isChecked('#spheres-first'), '«Сначала слова моих сфер» включено по умолчанию');
  check(await noOverflow(p), 'настройки помещаются по ширине');
  // новая колода: первое слово знакомства с примером из hr-файла (слово берётся с экрана)
  await p.goto(URL0 + '#/w/verbs-1');
  await p.reload();
  await p.waitForSelector('.wcard .stem-text');
  const word = await p.textContent('.wcard .stem-text');
  const ex = (await p.locator('.wc-exbox .wc-ex').textContent()).trim();
  const general = LISTS[0].items.find((x) => x.w === word).ex;
  check(hr[word]?.[0] === ex && ex !== general, `пример слова «${word}» из hr-файла`);
  check((await p.locator('.wc-exbox mark').count()) === 1, 'слово в примере подсвечено');
  await p.close();
}
