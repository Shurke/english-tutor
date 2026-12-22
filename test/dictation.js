// Диктант: сравнение, разбор ошибок, подбор материала. Подключается из test/run.js.
import * as D from '../js/dictation.js';
import { rngFrom } from '../js/quick.js';
import { LESSONS } from '../js/lessons.js';

export default function run({ check }) {
  console.log('Диктант (test/dictation.js)');
  const T = 'I have 3 cats, and a dog doesn’t like them.';

  // ---- сравнение ----
  check(D.compare('i have three cats and a dog does not like them', T).perfect, 'регистр, пунктуация, цифры словами и сокращения прощаются');
  check(D.compare('We’re late.', 'We are late.').perfect && D.compare('it’s been a long day', 'It has been a long day').perfect, 'сокращения: we’re = we are, it’s = it has');
  check(D.compare('twenty-one people came', '21 people came').perfect && D.compare('I have 3 cats', 'I have three cats').perfect, 'числа: 21 = twenty-one, 3 = three');
  check(D.compare('it\'s fine', 'it’s fine').perfect, 'прямой и косой апостроф равны');
  const art = D.compare('I have three cats and the dog doesn’t like them', T);
  check(!art.perfect && art.errors.length === 1 && art.errors[0].type === 'article' && art.errors[0].kind === 'wrong', 'другой артикль — ошибка (the вместо a)');
  const noArt = D.compare('We walked to station', 'We walked to the station');
  check(noArt.errors.length === 1 && noArt.errors[0].kind === 'missing' && noArt.errors[0].type === 'article' && noArt.target.find((w) => w.t === 'the').st === 'missing', 'пропущенный артикль подсвечен в верном тексте');
  const ending = D.compare('She work at the bank every day', 'She works at the bank every day');
  check(ending.errors.length === 1 && ending.errors[0].type === 'ending' && !D.compare('He walk home', 'He walked home').perfect, 'окончание -s и -ed не прощаются');
  const prep = D.compare('We arrived in the airport', 'We arrived at the airport');
  check(prep.errors[0].type === 'preposition' && prep.errors[0].kind === 'wrong' && prep.user.find((w) => w.t === 'in').st === 'wrong', 'не тот предлог: ошибка предлога, слово помечено как неверное');
  const extra = D.compare('We arrived at the big airport', 'We arrived at the airport');
  check(extra.errors.length === 1 && extra.errors[0].kind === 'extra' && extra.user.find((w) => w.t === 'big').st === 'extra' && extra.errors[0].type === 'other', 'лишнее слово помечено');
  const wrongWord = D.compare('I have three cats and a dog does not like it', T);
  check(wrongWord.errors.some((e) => e.got === 'it' && e.want === 'them' && e.type === 'other'), 'неверное слово — «другие слова»');
  check(D.compare('', T).score === 0 && D.compare('', T).errors.length > 0, 'пустой ответ: ноль');
  check(D.compare(T, T).score === 1, 'точное совпадение: 100%');
  const half = D.compare('one two three four', 'one two five six');
  check(Math.abs(half.score - 0.5) < 1e-9, 'счёт — доля верных слов (2 из 4)');
  check(D.compare('one two three four five six', 'one two three four').score < 1, 'лишние слова снижают счёт');
  check(D.numberWords(7)[0] === 'seven' && D.numberWords(45).join(' ') === 'forty five' && D.numberWords(300).join(' ') === 'three hundred' && D.numberWords(1000) === null, 'числа словами');

  // ---- классификация ----
  check(D.classify('a', 'the') === 'article' && D.classify('', 'an') === 'article', 'классификация: артикли');
  check(D.classify('on', 'at') === 'preposition' && D.classify('', 'of') === 'preposition', 'классификация: предлоги');
  check(D.classify('work', 'works') === 'ending' && D.classify('city', 'cities') === 'ending' && D.classify('do', 'does') === 'ending' && D.classify('walk', 'walked') === 'ending', 'классификация: окончания');
  check(D.classify('go', 'went') === 'other' && D.classify('', 'quickly') === 'other', 'классификация: прочее');

  // ---- итог сессии ----
  const s = D.summarize([D.compare(T, T), noArt, ending, D.compare('We walked to a station', 'We walked to the station'), prep]);
  check(Math.abs(s.avg - (1 + noArt.score + ending.score + D.compare('We walked to a station', 'We walked to the station').score + prep.score) / 5) < 1e-9 && s.count === 5 && s.perfect === 1, 'итог: средняя точность и число безошибочных');
  check(s.top[0].type === 'article' && s.top[0].n === 2 && s.top.map((x) => x.type).join() === 'article,ending,preposition' && s.top[0].label === 'Артикли', 'итог: ошибки по убыванию');
  check(D.summarize([]).avg === 0 && D.summarize([D.compare(T, T)]).top.length === 0, 'итог: пусто и без ошибок');
  check(D.percent(0.846) === '85%', 'проценты');

  // ---- материал ----
  const good = 'Please send me the report before the meeting on Friday afternoon.';
  check(D.suitable('We should review the budget before the next meeting starts.') && !D.suitable('Too short for dictation.'), 'длина: от 8 слов');
  check(!D.suitable('I wanted to follow up on my last message — нейтральное, самое частое'), 'с русской припиской не берём');
  check(!D.suitable(Array(30).fill('word').join(' ') + '.'), 'длина: не больше 25 слов');
  check(!D.suitable('Please send the report to Maria before the meeting starts today.') && !D.suitable(good), 'имена, дни и месяцы не берём');
  check(D.suitable('I think I will take the train home this evening after work.') && D.suitable('He said I should call him back as soon as possible.'), 'I и начало предложения — не имена');
  check(!D.suitable('We met in 2019 and have worked together on this ever since.') && !D.suitable('The total cost is $300 for the whole team this year.'), 'годы и суммы не берём');
  check(!D.suitable('Touch base (with sb) before the end of the week please everyone.') && !D.suitable('We spoke today. We will meet again later this week anyway.'), 'пометки sb/скобки и два предложения не берём');
  const lesson = LESSONS.find((l) => l.steps.some((s) => s.goal === 'read' && /class="good"/.test(s.text)));
  const ex = D.lessonExamples(lesson);
  check(ex.length > 0 && ex.every((t) => !/[<>]/.test(t)), 'примеры из уроков: теги убраны');
  const cards = [
    { key: 'w:a', ex: 'We should review the budget before the next meeting starts.', exRu: 'Нужно пересмотреть бюджет.', seen: true },
    { key: 'w:b', ex: 'We should review the budget, before the next meeting starts!', exRu: 'дубль', seen: false },
    { key: 'w:c', ex: 'Short one.', exRu: '', seen: true },
  ];
  const pool = D.buildPool({ cards, lessons: [] });
  check(pool.length === 1 && pool[0].ru === 'Нужно пересмотреть бюджет.' && pool[0].seen, 'пул: дубли по словам и неподходящие отбрасываются, перевод сохраняется');
  const big = D.buildPool({ cards: Array.from({ length: 60 }, (_, i) => ({ key: `w:${i}`, ex: `We should review the budget number ${['one', 'two', 'three', 'four', 'five', 'six', 'seven'][i % 7]} ${'x'.repeat(1)}${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + ((i * 7) % 26))} before the meeting.`, seen: i < 30 })) });
  const a = D.pick(big, { level: 'short', count: 10, rng: rngFrom(5) }), b = D.pick(big, { level: 'short', count: 10, rng: rngFrom(5) }), c = D.pick(big, { level: 'short', count: 10, rng: rngFrom(6) });
  check(a.length === 10 && a.map((x) => x.id).join() === b.map((x) => x.id).join() && a.map((x) => x.id).join() !== c.map((x) => x.id).join(), 'подбор детерминирован по seed, 10 предложений');
  check(new Set(a.map((x) => x.id)).size === 10 && a.filter((x) => x.seen).length === 7, 'подбор: без повторов, около 70% из уже виденного');
  check(D.pick(big, { level: 'long', count: 10, rng: rngFrom(1) }).length === 0 || D.pick(big, { level: 'long', count: 10, rng: rngFrom(1) }).every((x) => x.text.split(' ').length >= 13), 'уровень «Длинные» берёт 13–25 слов');
}
