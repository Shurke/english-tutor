// «Мои фразы» и резервная копия: логика, источник «u:», дубли, сборка/проверка/восстановление копии. Подключается из test/run.js.
import * as M from '../js/myphrases.js';
import * as B from '../js/backup.js';
import * as S from '../js/srs.js';
import { analyze } from '../js/writecheck.js';
import { describe } from '../js/quick.js';
import { checkAnswer, expandPhrase } from '../js/answer-check.js';

export default function run({ check, fail }) {
  console.log('Мои фразы и копия (test/myphrases.js)');
  const ok = check;
  const DAY = 20000;
  const full = { en: 'Please find attached the report', ru: 'Во вложении отчёт', ex: 'Please find attached the report for May.', wrong: '' };

  // ---- карточки ----
  let r = M.addCard([], full, 1000);
  ok(r.ok && r.list.length === 1 && /^u:[0-9a-z]+$/.test(r.card.id) && r.card.created === 1000, 'карточка добавляется: id «u:…», created');
  ok(!M.addCard([], { ...full, en: ' ' }).ok && !M.addCard([], { ...full, ru: '' }).ok, 'en и ru обязательны');
  ok(M.addCard([], { en: 'a', ru: 'б' }).ok, 'ex и wrong по желанию');
  const dup = M.addCard(r.list, { ...full, en: '  please FIND attached   the report ' }, 2000);
  ok(!dup.ok && dup.duplicate && /Уже в ваших фразах/.test(dup.error), 'дубль по en (без регистра и лишних пробелов) не добавляется');
  const two = M.addCard(r.list, { en: 'Kind regards', ru: 'С уважением' }, 1000);
  ok(two.ok && two.card.id !== r.card.id && two.list.length === 2, 'два добавления в одну миллисекунду получают разные id');
  const three = M.addCard(two.list, { en: 'As discussed', ru: 'Как обсуждали' }, 3000);
  ok(three.list[0].en === 'As discussed', 'новые карточки идут первыми');
  ok(M.search(three.list, 'KIND').length === 1 && M.search(three.list, 'отчёт').length === 1 && M.search(three.list, 'May').length === 1 && M.search(three.list, '').length === 3 && M.search(three.list, 'zzz').length === 0, 'поиск по en, ru, примеру; пустой запрос — всё');
  const up = M.updateCard(three.list, r.card.id, { ...full, ru: 'Отчёт во вложении' });
  ok(up.ok && up.list.find((c) => c.id === r.card.id).ru === 'Отчёт во вложении' && up.list.length === 3, 'правка меняет карточку, id тот же');
  ok(!M.updateCard(three.list, r.card.id, { ...full, en: 'Kind regards' }).ok, 'правка в чужой дубль не проходит');
  ok(M.updateCard(three.list, r.card.id, { ...full }).ok, 'сохранить карточку без изменений можно (сама себе не дубль)');
  ok(M.removeCard(three.list, r.card.id).length === 2, 'удаление');
  ok(!M.addCard([], { en: 'x'.repeat(201), ru: 'я' }).ok, 'слишком длинная фраза отклоняется');

  // ---- хранение ----
  const back = M.load(JSON.stringify(three.list));
  ok(back.length === 3 && back[0].en === 'As discussed', 'сохранение и загрузка: те же карточки');
  ok(M.load('мусор').length === 0 && M.load('{"a":1}').length === 0 && M.load(JSON.stringify([null, 5, { en: 'a' }, { id: 'x:1', en: 'a', ru: 'б' }])).length === 0, 'мусор и карточки без ru или с чужим id отбрасываются');
  const twice = M.load(JSON.stringify([{ id: 'u:a', en: 'Hello', ru: 'Привет', created: 1 }, { id: 'u:b', en: 'hello', ru: 'Привет', created: 2 }]));
  ok(twice.length === 1, 'дубли при загрузке отбрасываются');

  // ---- повторения ----
  const state = S.fresh();
  let list = M.addCard(M.addCard([], full, 1).list, { en: 'Kind regards', ru: 'С уважением' }, 2).list;
  ok(M.syncSrs(list, state, DAY) === 2 && state.cards[list[0].id].due === DAY && state.cards[list[0].id].box === 1, 'новые карточки сразу «на сегодня», коробка 1');
  ok(state.newCount === 0 && S.newLeft(state, DAY) === S.NEW_PER_DAY, 'общий лимит новых за день не расходуется');
  ok(M.syncSrs(list, state, DAY) === 0, 'повторная синхронизация ничего не меняет');
  // лимит 20 новых своих в день
  let many = [];
  for (let i = 0; i < 25; i++) many = M.addCard(many, { en: `phrase ${i}`, ru: `фраза ${i}` }, 10 + i).list;
  const st2 = S.fresh();
  ok(M.syncSrs(many, st2, DAY) === M.MY_NEW_PER_DAY && Object.keys(st2.cards).length === 20, 'в день вводится не больше 20 своих карточек');
  ok(!st2.cards[many[0].id] && !!st2.cards[many[24].id], 'вперёд идут более старые карточки');
  ok(M.syncSrs(many, st2, DAY) === 0, 'в тот же день остальные не вводятся');
  ok(M.syncSrs(many, st2, DAY + 1) === 5 && Object.keys(st2.cards).length === 25, 'на следующий день вводятся остальные');
  const c0 = M.counts(many, st2, DAY + 1);
  ok(c0.total === 25 && c0.due === 25 && M.countText({ total: 5, due: 2 }) === '5 фраз, 2 к повторению' && M.countText({ total: 1, due: 1 }) === '1 фраза, 1 к повторению', 'счётчик «N фраз, M к повторению»');

  // ---- упражнения ----
  // источник «u:» подключён; карточки берутся из localStorage (в Node его нет), поэтому проверяем через временное хранилище
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i], get length() { return store.size; } };
  const fromErr = analyze('Please explain me how it works.').issues[0];
  const prefill = M.fromIssue('Please explain me how it works. Thanks.', fromErr);
  ok(prefill.wrong === 'explain me' && prefill.en === 'explain to me' && prefill.ex === 'Please explain to me how it works.' && prefill.ru.length > 10, 'карточка из ошибки: wrong, en, ru и предложение с исправлением');
  const noFix = M.fromIssue('We could suggest to do it.', { start: 3, end: 20, found: 'could suggest to', message: 'Пояснение', fix: null });
  ok(noFix.en === '' && noFix.ex === '' && noFix.wrong === 'could suggest to', 'нет готового исправления — en и ex пустые');
  ok(M.sentenceAround('One. Two three. Four.', 6, 9).text === ' Two three.', 'предложение вокруг места');
  const added = M.add(prefill);
  ok(added.ok && !M.add(prefill).ok && M.add(prefill).duplicate, 'карточка из ошибки добавляется; повтор — дубль');
  const id = added.card.id;
  ok(S.isLive(id) && S.sourceOf(id) && JSON.parse(store.get(M.KEY)).length === 1, 'источник «u:» живой, карточка сохранена в english-tutor-my');
  ok(JSON.parse(store.get('english-tutor-srs')).cards[id]?.due >= 0, 'карточка сразу попала в повторения');
  ok(S.dueIds(S.load(store.get('english-tutor-srs')), S.dayOf(new Date())).includes(id), 'карточка есть в «Повторении на сегодня»');
  const ex1 = S.sourceOf(id).exercise(id, { box: 1 });
  ok(ex1.type === 'recall' && ex1.stem === prefill.ru && ex1.stemSub === 'Вы писали: explain me' && !ex1.sentence && ex1.reveal.title === 'explain to me', 'коробка 1: перевод и «Вы писали», затем «Показать ответ»');
  const ex2 = S.sourceOf(id).exercise(id, { box: 2 });
  ok(ex2.type === 'recall' && ex2.sentence && ex2.sentence.before === 'Please ' && ex2.sentence.after === ' how it works.', 'коробка 2: пример с пропуском на месте фразы');
  const plain = M.add({ en: 'Kind regards', ru: 'С уважением', ex: 'Good luck.' }).card;
  const ex3 = S.sourceOf(plain.id).exercise(plain.id, { box: 2 });
  ok(ex3.type === 'recall' && !ex3.sentence && !ex3.stemSub, 'без фразы в примере — всегда обычное вспоминание');
  const ex4 = S.sourceOf(id).exercise(id, { box: 3 }), ex5 = S.sourceOf(plain.id).exercise(plain.id, { box: 5 });
  ok(ex4.type === 'step' && ex4.step.goal === 'translate' && ex4.step.ru === prefill.ru && ex4.step.answers.includes('explain to me') && ex4.step.note === 'Вы писали: explain me', 'коробка 3: перевод набором, «Вы писали» в пояснении');
  ok(ex5.type === 'step' && ex5.step.shown === 'Kind regards' && ex5.step.note == null && checkAnswer(ex5.step, 'kind regards.').ok && checkAnswer(ex5.step, 'Kind regrads').ok === false, 'ввод: регистр и точка прощаются');
  ok(checkAnswer({ goal: 'translate', answers: expandPhrase('Please find attached the document') }, 'Please find atached the document').typo !== null, 'опечатка в одну букву в слове от 6 букв прощается');
  ok(describe(id)?.module === 'my' && describe(id).text === 'explain to me', 'быстрое занятие видит карточку «u:»');
  M.remove(id);
  ok(!S.isLive(id) && !JSON.parse(store.get('english-tutor-srs')).cards[id], 'удаление убирает карточку и её повторения');

  // ---- резервная копия ----
  const entries = { 'english-tutor-srs': '{"cards":{}}', 'english-tutor-my': '[]', 'english-tutor-settings': '{"theme":"dark","apiKey":"sk-secret","model":"m"}' };
  const fake = { length: 4, key: (i) => ['english-tutor-srs', 'other', 'english-tutor-my', 'english-tutor-settings'][i], getItem: (k) => ({ ...entries, other: 'x' })[k] };
  ok(Object.keys(B.collect(fake)).length === 3 && !('other' in B.collect(fake)), 'в копию берутся только ключи english-tutor-*');
  const now = new Date(2026, 2, 5, 10, 0, 0);
  const bk = B.build(B.collect(fake), now);
  ok(bk.app === 'english-tutor' && bk.version === B.VERSION && bk.date === now.toISOString() && B.fileName(now) === 'english-tutor-2026-03-05.json', 'формат копии и имя файла');
  ok(!JSON.stringify(bk).includes('sk-secret') && JSON.parse(bk.data['english-tutor-settings']).theme === 'dark', 'ключ API в копию не попадает, остальные настройки — да');
  ok(B.validate(JSON.stringify(bk)).ok && B.validate(bk).ok, 'своя копия проходит проверку');
  const bad = [['не JSON', 'привет'], ['чужой файл', '{"app":"other","data":{}}'], ['массив', '[]'], ['нет данных', '{"app":"english-tutor","version":1,"date":"2026-03-05T00:00:00Z"}'],
    ['чужой ключ', JSON.stringify({ ...bk, data: { 'foo': 'x' } })], ['значение не строка', JSON.stringify({ ...bk, data: { 'english-tutor-srs': {} } })],
    ['версия новее', JSON.stringify({ ...bk, version: 99 })], ['нет даты', JSON.stringify({ ...bk, date: 'вчера' })]];
  for (const [name, text] of bad) { const v = B.validate(text); ok(!v.ok && typeof v.error === 'string' && v.error.length > 10, `не наш файл (${name}) — понятная ошибка`); }
  const current = { 'english-tutor-srs': '{"cards":{"w:x":1}}', 'english-tutor-extra': '1', 'english-tutor-settings': '{"theme":"light","apiKey":"sk-mine"}' };
  const p = B.plan(B.validate(bk).backup, current);
  ok(p.remove.length === 1 && p.remove[0] === 'english-tutor-extra' && p.set['english-tutor-srs'] === '{"cards":{}}' && p.set['english-tutor-my'] === '[]', 'план восстановления: ключи копии записываются, лишние удаляются');
  const kept = JSON.parse(p.set['english-tutor-settings']);
  ok(kept.theme === 'dark' && kept.apiKey === 'sk-mine', 'восстановление берёт тему из копии и сохраняет ключ API этого устройства');
  const target = { data: { ...current }, setItem(k, v) { this.data[k] = v; }, removeItem(k) { delete this.data[k]; } };
  B.apply(target, p);
  ok(target.data['english-tutor-srs'] === '{"cards":{}}' && !('english-tutor-extra' in target.data), 'apply: хранилище совпадает с копией');
  ok(B.dateLabel(bk.date) === '05.03.2026', 'дата копии для человека');
  // напоминание
  const day = 86400000;
  ok(B.lastText(null) === 'Копий ещё не было' && B.lastText(bk.date) === 'Последняя копия: 05.03.2026', 'строка «Последняя копия»');
  ok(B.needsReminder(null, now, 3) && !B.needsReminder(null, now, 0), 'копий не было, фразы есть — напомнить; фраз нет — нет');
  ok(!B.needsReminder(now.toISOString(), new Date(now.getTime() + 14 * day), 3) && B.needsReminder(now.toISOString(), new Date(now.getTime() + 15 * day), 3), 'напоминание — когда копии больше 14 дней');
  ok(B.lastBackup('{"at":"2026-03-05T10:00:00.000Z"}') === '2026-03-05T10:00:00.000Z' && B.lastBackup('мусор') === null, 'дата последней копии читается из хранилища');
  delete globalThis.localStorage;
}
