// Значок приложения: node scripts/make-icons.mjs (нужны Playwright и шрифт Avenir Next, то есть Mac).
// Строчная «en» и штрих зелёной ручкой на чернильном фоне. Всё содержимое дальше 12% от краёв, поэтому
// тот же файл годится и как maskable.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { strokePath } from '../js/pen.js';

// Штрих — тот же strokePath, что ведёт mark(), в масштабе слова на экране, увеличенный целиком: чуть длиннее
// «en», поднимается вправо и сходит на нет.
const W = 312, K = 3.2; // длина штриха в поле 512×512 и увеличение
// левый конец штриха скруглён: там перо только коснулось бумаги
const pen = strokePath(W / K, { seed: 'en', y: 0, t: 7.4 });
const rounded = pen.replace(/Z$/, `A1 1 0 0 1 ${pen.slice(1, pen.indexOf('C'))}Z`);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
<rect width="512" height="512" fill="#141815"/>
<text x="256" y="302" text-anchor="middle" font-family="'Avenir Next', Avenir" font-weight="600" font-size="272" letter-spacing="-5" fill="#fff">en</text>
<path transform="translate(${256 - W / 2} 364) rotate(-2.4 ${W / 2} 0) scale(${K})" d="${rounded}" fill="#4fd394"/>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;height:100vh">${svg}</body>`);
  await page.evaluate(() => document.fonts.ready);
  writeFileSync(new URL(`../icons/icon-${size}.png`, import.meta.url), await page.screenshot());
}
await browser.close();
