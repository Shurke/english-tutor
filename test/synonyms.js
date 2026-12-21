// Тесты синонимов (js/data/synonyms.js, js/synonyms.js): данные, распознавание, подсказка по буквам, srs.hold.
// Подключается из test/run.js одной строкой.
import SYN from '../js/data/synonyms.js';
import { LISTS } from '../js/words.js';
import { synonymHit, letterHint, synonymsOf } from '../js/synonyms.js';
import * as S from '../js/srs.js';

export default async function ({ check }) {
  console.log('Синонимы');
  const byList = Object.fromEntries(LISTS.map((l) => [l.id, new Set(l.items.map((x) => x.w))]));
  const all = new Set(LISTS.flatMap((l) => l.items.map((x) => x.w)));
  const keys = Object.keys(SYN);
  check(keys.every((k) => all.has(k)), `все ключи есть в списках слов (${keys.length})`);
  check(keys.filter((k) => byList.verbs.has(k)).length >= 400, 'для большинства глаголов есть синонимы');
  check(keys.every((k) => SYN[k].length >= 1 && SYN[k].length <= 5), 'у каждого слова 1–5 синонимов');
  check(keys.every((k) => !SYN[k].includes(k)), 'синоним не совпадает со словом');
  check(keys.every((k) => new Set(SYN[k]).size === SYN[k].length), 'нет дублей в списке синонимов');
  check(keys.every((k) => SYN[k].every((s) => s === s.trim() && /^[A-Za-z' -]+$/.test(s))), 'синонимы — английские слова и фразы (аббревиатуры вроде HQ допустимы)');
  // синоним, который сам есть в списке: у той карточки другое значение (ru) и свой ключ; для текущей карточки он остаётся заменой
  const clash = keys.flatMap((k) => SYN[k].filter((s) => all.has(s) && s !== k).map((s) => `${k}→${s}`));
  console.log(`  · синонимов, совпадающих с целевым словом другой карточки: ${clash.length} (допустимо: на каждой карточке проверяется только её слово)`);
  check(SYN.address.includes('resolve') && SYN.address.includes('deal with'), 'address: resolve, deal with');

  check(synonymHit('address', 'resolve') === 'resolve', 'resolve — синоним address');
  check(synonymHit('address', '  To Resolve ') === 'resolve', 'регистр, пробелы и «to» прощаются');
  check(synonymHit('address', 'resolved') === 'resolve', 'форма синонима (resolved) тоже распознаётся');
  check(synonymHit('address', 'dealing with') === 'deal with', 'форма фразы (dealing with)');
  check(synonymHit('address', 'address') === null && synonymHit('address', 'addresses') === null, 'само слово и его формы — не синоним');
  check(synonymHit('address', 'banana') === null && synonymHit('address', '') === null, 'чужое слово и пустой ввод — не синоним');
  check(synonymsOf('нет-такого').length === 0, 'нет записи — пустой список');

  const a = letterHint('address'), TH = '\u2009';
  check(a.text === ['a', '_', '_', '_', '_', '_', '_'].join(TH), `подсказка: ${a.text}`);
  check(a.label === '7 букв, начинается на a', `подпись для VoiceOver: ${a.label}`);
  const p = letterHint('deal with');
  check(p.text === `d${TH}_${TH}_${TH}_ / w${TH}_${TH}_${TH}_`, 'фраза — по словам через « / »');
  check(p.label.startsWith('2 слова: 4 буквы, начинается на d'), `подпись фразы: ${p.label}`);
  check(letterHint('set').label === '3 буквы, начинается на s' && letterHint('go').label.startsWith('2 буквы'), 'склонение «буква/буквы/букв»');

  const st = S.fresh();
  st.cards['w:address'] = { box: 4, due: 100, seen: 3, lapses: 1, last: 90 };
  S.hold(st, 'w:address', 100);
  const c = st.cards['w:address'];
  check(c.box === 4 && c.lapses === 1 && c.seen === 4 && c.due === 101 && c.last === 100, 'hold: коробка и ошибки прежние, повторение завтра');
  st.cards['w:later'] = { box: 5, due: 100, seen: 3, lapses: 0, last: 90 };
  S.hold(st, 'w:later', 90);
  check(st.cards['w:later'].due === 91, 'hold приближает срок до завтрашнего дня');
}
