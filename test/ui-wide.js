// `node test/ui.js --wide-font`: те же проверки со шрифтами той ширины, что на GitHub. Только для Mac.
// На Ubuntu нет Avenir Next и SF: русский интерфейс набирается Liberation Sans (по ширине это Arial),
// английский текст — DejaVu Sans (это Verdana, увеличенная на 0,5–1 %). Строки выходят шире и переносятся иначе.
// Подменяется только то, что отдаёт тестовый сервер; файлы приложения не меняются.

// проверки самого шрифта: с подменой они ничего не говорят о приложении
export const WIDE_SKIP = ['ui-font'];

// Имя «Avenir GH» — для английского текста приложения. Настоящую Verdana тоже расширяем: проверки, которые сами включают
// «широкий запасной шрифт» через Verdana, на GitHub получают DejaVu Sans.
// Отдельные буквы у DejaVu и Verdana расходятся в обе стороны, а строки бывают впритык (запас меньше пикселя),
// поэтому поправка своя у каждого знака: «процент=коды знаков», измерено в Chromium на ubuntu-latest и на Mac.
// Знаки не из списка — средняя поправка.
const PER_CHAR = {
  400: '64.9=4a 70.1=49 74.3=2f,3a,3b,5c,7c 78.7=2a,5f,60,2013 79.6=2d 80.9=6a 83.8=2190,2192 86=28,29,5b,5d 87.4=2c,2e,b7 88.3=25 88.8=2116 90.4=20,a0 92.3=b0 92.6=72 94.3=53 94.7=4b 94.9=ab,bb 95.9=42b 96.4=427 97.5=3f 97.7=447 97.8=66 97.9=6b 98.5=42f 99=432 99.1=423 99.2=422 99.4=59 99.5=74,44b 99.6=42d 99.8=418,419 99.9=44 100=24,30,31,32,33,34,35,36,37,38,39,40,42,43,45,46,47,4c,4e,4f,50,51,52,55,56,57,58,73,76,77,78,79,7a,401,410,411,412,415,41e,420,421,425,443,445,2014,20ac 100.2=48,68,6d,6e,75,7b,7d,41d,41f 100.3=22 100.4=44d,44e,44f 100.5=431 100.6=5a 100.8=42c 100.9=6f,43e 101.5=69,6c 101.6=437,438,439 101.7=444 101.8=21,54 102=61,62,64,67,70,71,426,430,440 102.1=43a 102.3=27 102.4=4d,41c 102.5=23,2b,3c,3d,3e,5e,7e,d7,41a,41b,2212 102.7=43d,43f 102.9=43b 103=441 103.2=65,435,44c,451 103.7=41 103.8=428 104.1=417 104.5=42e,448 104.7=414,429 105.2=424 105.6=63,446 106.1=449 106.4=42a 107.3=26 107.8=413 108.3=2022 108.4=43c 110.3=44a 110.7=416 111.1=434 111.5=433 112.9=201c,201d 113=436 117.6=442 118.3=2018,2019 122.3=2026 128.5=20bd',
  700: '53=2f,5c 67.1=4a 67.3=7c 68.2=49 70.4=5f,60,2013 73.6=2a 76=ab,bb 78.8=25 83.8=2190,2192 84.2=28,29,5b,5d 85.2=6a,b0 86.5=2d 88.8=22 89.9=2022 92.2=27 93=2116 93.5=432 94.1=3f 94.2=44f 94.4=77 95.4=2026 95.8=53 96=66,43d,43f 96.5=78,445,44b 96.7=23,2b,3c,3d,3e,5e,7e,d7,2212 96.9=42f 97.4=438,439,44c 97.5=7a,42b 97.8=57,44e 97.9=24,30,31,32,33,34,35,36,37,38,39,44d,20ac 98.3=59,42e 98.4=41b,433 98.5=52,6d,43c 98.9=4e,437 99=418,419,42d 99.2=6b,72,441 99.6=3a,3b,436 99.8=41,410 100=42,44,45,48,4c,4f,50,51,55,68,6e,6f,75,401,412,413,415,41d,41e,41f,420,422,43e,2014 100.2=79,7b,7d,431,443 100.3=69,6c 100.4=73,76 100.5=417,447 100.6=4b,411,42c 100.9=63 101=58,425 101.1=61,430,44a 101.2=26,43a 101.3=47 101.4=43,56,421 101.7=446 101.8=20,a0 102.2=65,435,451 102.5=62,64,67,70,71,440 102.7=427,444 103.1=54 103.3=43b 103.6=42a 103.8=40 104.3=424 104.7=423 104.8=5a 104.9=74 105=4d,41c 105.1=46 105.3=2c,2e,b7 106=414,41a,448 106.1=428 108.5=442 109.1=449 109.2=426 109.8=416 112=201c,201d 112.7=429 113.5=21 114.5=2018,2019 117=434 140.7=20bd',
};

const face = (family, local, weight, size, range) =>
  `@font-face { font-family: "${family}"; src: local("${local}"); font-weight: ${weight}; size-adjust: ${size}; unicode-range: ${range}; }\n`;
const FACES = ['Avenir GH', 'Verdana'].flatMap((family) => [['Verdana', '100 500', 400], ['Verdana Bold', '501 900', 700]].flatMap(([local, weight, measured]) => [
  face(family, local, weight, '100.5%', 'U+0000-03FF, U+0500-10FFFF'),
  face(family, local, weight, '101.1%', 'U+0400-04FF'),
  // объявленное позже перекрывает общее
  ...PER_CHAR[measured].split(' ').map((g) => { const [percent, codes] = g.split('='); return face(family, local, weight, `${percent}%`, codes.split(',').map((c) => `U+${c}`).join(', ')); }),
])).join('');

/** Стили приложения с подменённым шрифтом (имя «Avenir GH» оставлено похожим: проверка «русский не Avenir» работает). */
export function widen(css, file) {
  const out = css
    .replace(/--font-en:[^;}]*/g, '--font-en: "Avenir GH", sans-serif')
    .replace(/font-family:\s*-apple-system[^;}]*/g, 'font-family: Arial, sans-serif');
  return file.endsWith('style.css') ? FACES + out : out;
}

// ширина этих строк при 100px на GitHub (ubuntu-latest, Chromium из Playwright 1.63), обычный и жирный
const RU = 'Съешь же ещё этих мягких французских булок, да выпей чаю. Пройдено 3 из 8 уроков без ошибок';
const EN = 'The quick brown fox jumps over the lazy dog. Could you please send the revised figures by Friday?';
const GITHUB = [['ru', 400, 4592, 5279], ['en', 400, 4391, 4954], ['ru', 700, 4921, 5839], ['en', 700, 4734, 5586]];

/** На открытой странице приложения: не уже, чем на GitHub, и не шире на 2 %. Возвращает расхождения. */
export function widthMismatches(page) {
  return page.evaluate(async ({ RU, EN, GITHUB }) => {
    const bad = [];
    for (const [lang, weight, ui, english] of GITHUB) {
      for (const [where, expected] of [['интерфейс', ui], ['английский', english]]) {
        const s = document.createElement('span');
        s.lang = where === 'английский' ? 'en' : 'ru';
        s.textContent = lang === 'ru' ? RU : EN;
        s.style.cssText = `position:absolute;white-space:nowrap;font-size:100px;font-weight:${weight};letter-spacing:normal`;
        document.body.append(s);
        await document.fonts.ready;
        const w = Math.round(s.getBoundingClientRect().width);
        s.remove();
        if (w < expected * 0.997 || w > expected * 1.02) bad.push(`${where} ${lang} ${weight}: ${w} вместо ${expected}`);
      }
    }
    return bad;
  }, { RU, EN, GITHUB });
}
