// Повторение фраз набором (js/recall.js): в каждой карточке с коробки 3 есть пример с пропуском или подсказка.
import { checkAnswer } from '../js/answer-check.js';
import { exactSpan, firstLetters, toTyped } from '../js/recall.js';
import PHRASES from '../js/data/phrases.js';
import IDIOMS from '../js/data/idioms.js';
import { SCENARIOS } from '../js/everyday.js';

export default function testRecall({ check }) {
  console.log('Повторение фраз: пропуск в примере или подсказка (test/recall.js)');
  const rng = () => 0.3;
  const cards = [...PHRASES, ...IDIOMS];
  const bad = [], lost = [];
  let gaps = 0, hints = 0;
  for (const it of [...cards, ...SCENARIOS.flatMap((s) => [...s.vocab, ...s.functional])]) {
    const ex = toTyped({ id: it.id ?? it.en, type: 'choice', kind: 'ru-en' }, 3, it);
    if (ex.type !== 'step') continue; // длинные и без перевода остаются выбором
    const s = ex.step;
    if (s.goal === 'cloze') {
      gaps++;
      if (s.text.replace('___', s.answers[0]) !== it.ex || s.meaning !== it.ru || s.letters !== firstLetters(s.answers[0])) bad.push(it.en);
      if (!checkAnswer(s, s.answers[0]).ok) lost.push(it.en);
    } else {
      hints++;
      if (s.letters !== firstLetters(s.answers[0]) || !s.letters) bad.push(it.en);
    }
  }
  check(cards.length > 100 && gaps > 100 && hints > 20 && !bad.length, `с пропуском ${gaps}, с подсказкой ${hints}, карточек фраз и идиом ${cards.length}${bad.length ? `; неладно: ${bad.slice(0, 8).join(', ')}` : ''}`);
  check(!lost.length, `фраза из примера засчитывается${lost.length ? `, кроме: ${lost.slice(0, 8).join(', ')}` : ''}`);

  const pin = { en: 'pin down', ru: 'точно определить, зафиксировать (дату, цифру)', ex: 'We pinned down a date for the launch.', exRu: 'Мы зафиксировали дату запуска.' };
  const s = toTyped({ id: 'x', type: 'choice' }, 3, pin).step;
  check(s.text === 'We ___ a date for the launch.' && s.answers[0] === 'pinned down', 'пропуск в примере, ответ в форме примера');
  const near = checkAnswer(s, 'pin down');
  check(!near.ok && /форма/.test(near.near?.say ?? ''), 'та же фраза в другой форме — вторая попытка');
  // «Could you ___ a call»: schedule и arrange тоже подходят по смыслу — просим вспомнить другую, а не ошибка
  const set = toTyped({ id: 'x', type: 'choice' }, 3, IDIOMS.find((x) => x.id === 'set-up')).step;
  check(set.goal === 'cloze' && set.letters === 's… u…' && checkAnswer(set, 'set up').ok, 'пропуск «set up»: подсказка «s… u…»');
  for (const word of ['schedule', 'arrange', 'organize']) {
    const res = checkAnswer(set, word);
    check(!res.ok && /другая фраза/.test(res.near?.say ?? ''), `${word} вместо set up — вторая попытка, не ошибка`);
  }
  check(['zzz', 'cancel', 'attend'].every((w) => !checkAnswer(set, w).near), 'слова с другим смыслом — обычный неверный ответ');
  check(firstLetters('pin down') === 'p… d…' && firstLetters('pin sth down') === 'p… sth d…', 'первые буквы каждого слова');
  check(exactSpan('Let’s narrow the list down today.', 'narrow sth down') === null && exactSpan('We need to narrow down the list.', 'narrow sth down') === null, 'разорванная фраза — без пропуска');
  const two = toTyped({ id: 'x', type: 'choice' }, 3, { en: 'zzz qqq', ru: cards[0].ru }).step;
  const other = checkAnswer(two, cards[0].en.replace(/\s*\([^)]*\)/g, '').split('/')[0]);
  check(!other.ok && /другая фраза/.test(other.near?.say ?? ''), 'другая фраза с тем же переводом — не ошибка, а просьба вспомнить эту');
}
