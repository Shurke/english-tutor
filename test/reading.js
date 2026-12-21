// Модуль «Чтение»: данные (длина, вопросы, глоссы), разбор текста, прогресс и карточки ошибок «r:». Подключается из test/run.js.
import * as R from '../js/reading.js';
import * as S from '../js/srs.js';
import { exerciseStepCheck } from './reading-helpers.js';

export default function run({ check, fail }) {
  console.log('Чтение (test/reading.js)');
  const T = R.allTexts();
  const body = (t) => t.paras.join('\n');
  const cyr = /[А-Яа-яЁё]/;

  // ---- состав ----
  check(T.length === 24 && R.textsOf('b2').length === 8 && R.textsOf('c1').length === 16, `24 текста: 8 уровня B2+ и 16 уровня C1 (${R.textsOf('b2').length} и ${R.textsOf('c1').length})`);
  check(new Set(T.map((t) => t.id)).size === T.length && T.every((t) => /^[a-z0-9-]+$/.test(t.id)), 'id уникальны и в kebab-case');
  check(T.every((t) => cyr.test(t.title) && cyr.test(t.genre) && ['b2', 'c1'].includes(t.level)), 'название и жанр по-русски, уровень b2 или c1');
  check(new Set(T.map((t) => t.genre)).size >= 6, `жанров: ${new Set(T.map((t) => t.genre)).size} (письма, отчёт, записка, новость, политика, разбор, предложение, отзыв)`);
  check(T.filter((t) => t.genre === 'Переписка').length >= 5 && T.filter((t) => t.genre === 'Переписка').every((t) => (body(t).match(/^From:/gm) ?? []).length >= 3 && (body(t).match(/^From:/gm) ?? []).length <= 5), 'переписки: цепочки из 3–5 писем');

  // ---- тексты ----
  for (const t of T) {
    const n = R.wordCount(t);
    if (n < 300 || n > 600) fail(`${t.id}: ${n} слов, нужно 300–600`);
    if (!t.paras.length || t.paras.some((p) => typeof p !== 'string' || !p.trim())) fail(`${t.id}: пустой абзац`);
  }
  check(T.every((t) => R.wordCount(t) >= 300 && R.wordCount(t) <= 600), `длина каждого текста 300–600 слов (${Math.min(...T.map(R.wordCount))}–${Math.max(...T.map(R.wordCount))})`);
  check(T.every((t) => !cyr.test(body(t))), 'текст только на английском');
  const brit = /\b(colour|favour|behaviour|organis\w+|centre|programme|analys(e|ed|es|ing)\b|labour|licence|realis(e|ed|es|ing|ation)\b|apologis\w+|prioritis\w+|recognis\w+|catalogue|cheque|whilst|amongst|learnt)\b/i;
  check(T.every((t) => !brit.test(body(t))), 'американский вариант: британских написаний нет');
  check(T.every((t) => !/\s{2,}[^\n]|[“”]\w+[“”]/.test(body(t).replace(/\n+/g, ' ')) && !/ ,|,,|\.\./.test(body(t))), 'нет двойных пробелов и лишних знаков');

  // ---- глоссы ----
  for (const t of T) {
    const miss = t.gloss.filter((g) => !body(t).includes(g.en)).map((g) => g.en);
    if (miss.length) fail(`${t.id}: gloss не найден в тексте: ${miss.join(', ')}`);
  }
  check(T.every((t) => t.gloss.length >= 8 && t.gloss.length <= 15), `8–15 слов и выражений в gloss (${Math.min(...T.map((t) => t.gloss.length))}–${Math.max(...T.map((t) => t.gloss.length))})`);
  check(T.every((t) => t.gloss.every((g) => g.en.trim() && cyr.test(g.ru)) && new Set(t.gloss.map((g) => g.en.toLowerCase())).size === t.gloss.length), 'у каждой записи gloss есть перевод; повторов нет');
  check(T.every((t) => t.gloss.every((g) => body(t).includes(g.en))), 'каждое выражение gloss встречается в тексте дословно');

  // ---- вопросы ----
  check(T.every((t) => t.questions.length >= 5 && t.questions.length <= 6), 'вопросов по 5–6');
  check(T.every((t) => t.questions.every((q) => q.options.length === 4 && new Set(q.options).size === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)), 'у вопроса 4 разных варианта и один верный');
  check(T.every((t) => t.questions.every((q) => q.q.trim().endsWith('?') && !cyr.test(q.q) && q.options.every((o) => !cyr.test(o)) && cyr.test(q.explain))), 'вопросы и варианты по-английски, пояснение по-русски');
  check(T.every((t) => t.questions.filter((q) => q.kind === 'infer').length >= 2), 'минимум 2 вопроса на скрытый смысл, тон, намерение в каждом тексте');
  check(T.every((t) => t.questions.every((q) => ['detail', 'infer'].includes(q.kind))), 'вид вопроса: detail или infer');
  const spots = new Set(T.flatMap((t) => t.questions.map((q) => q.answer)));
  const lens = T.flatMap((t) => t.questions.map((q) => q.options[q.answer].length >= Math.max(...q.options.map((o) => o.length))));
  check(spots.size === 4 && lens.filter(Boolean).length / lens.length <= 0.4, `верный вариант стоит на разных местах (${[...spots].sort()}) и самый длинный не чаще 40% (${Math.round((lens.filter(Boolean).length / lens.length) * 100)}%)`);

  // ---- резюме и пункты ----
  const sents = (s) => (s.match(/[.!?](\s|$)/g) ?? []).length;
  check(T.every((t) => t.summary.length >= 2 && t.summary.length <= 3 && t.summary.every((s) => sents(s) >= 2 && sents(s) <= 3 && !cyr.test(s))), 'образцовых резюме 2–3, в каждом 2–3 предложения');
  check(T.every((t) => t.points.length >= 3 && t.points.length <= 4 && t.points.every((p) => p.trim() && !cyr.test(p))), 'ключевых мыслей 3–4');

  // ---- разбор текста для нажатия ----
  const t0 = R.textById('office-move');
  const parts = R.tokenize(t0.paras, t0.gloss);
  check(t0.paras.every((p, i) => parts[i].map((x) => x.text).join('') === p), 'разбор: части склеиваются обратно в абзац без потерь');
  check(parts.flat().filter((x) => x.type === 'gloss').length === t0.gloss.length, `разбор: каждое выражение выделено один раз (${t0.gloss.length})`);
  check(T.every((t) => R.tokenize(t.paras, t.gloss).flat().filter((x) => x.type === 'gloss').length === t.gloss.length), 'разбор: во всех текстах выделены все выражения gloss');
  const w = parts.flat().filter((x) => x.type === 'word');
  check(w.length > 250 && w.every((x) => /^[A-Za-z0-9]/.test(x.text)) && w.every((x, k) => t0.paras[0].length >= 0 && x.end > x.start), 'разбор: слова отдельно, без знаков препинания');
  const two = R.tokenize(['Please follow up. Then follow up again.'], [{ en: 'follow up', ru: 'x' }])[0];
  check(two.filter((x) => x.type === 'gloss').length === 1 && two.find((x) => x.type === 'gloss').start === 7, 'выражение выделяется только в первом месте');
  const part = R.tokenize(['The follower will follow up.'], [{ en: 'follow', ru: 'x' }])[0];
  check(part.find((x) => x.type === 'gloss').start === 18, 'выражение ищется по границам слов («follower» не считается)');
  const para = 'Hi Luis,\n\nWe start at 3 p.m. on Monday. Could you confirm? Thanks, Mr. Brown.';
  check(R.sentenceAt(para, para.indexOf('Monday')) === 'We start at 3 p.m. on Monday.', 'предложение вокруг слова: «p.m.» не конец предложения');
  check(R.sentenceAt(para, para.indexOf('confirm')) === 'Could you confirm?' && R.sentenceAt(para, 1) === 'Hi Luis,', 'предложение: вопрос и строка приветствия');
  check(R.sentenceAt(para, para.indexOf('Brown')) === 'Thanks, Mr. Brown.', 'предложение: «Mr.» не конец предложения');
  check(T.every((t) => t.paras.every((p) => R.sentenceAt(p, 0).length <= 400)), 'примеры из текста помещаются в поле «Пример» (до 400 знаков)');
  check(R.isHead('From: A\nTo: B\nSubject: C') && R.isHead('Customer Support Report, Q3') && !R.isHead('Thank you for your help with this.') && R.isHead('MEMO\nTo: All'), 'заголовки писем и документов не озвучиваются');

  // ---- прогресс ----
  let p = R.load('не json');
  check(R.readCount(p) === 0 && R.sectionOf(p).text === '24 текста' && R.sectionOf(p).bar === null, 'пусто: «24 текста» без полоски');
  R.markRead(p, 'office-move', 3, 5, 100);
  check(R.isRead(p, 'office-move') && R.doneLabel(p.done['office-move']) === 'прочитан, 3 из 5', 'прочитан: «прочитан, 3 из 5»');
  R.markRead(p, 'office-move', 2, 5, 101);
  check(p.done['office-move'].right === 3 && p.done['office-move'].day === 100, 'повторное чтение не ухудшает лучший результат');
  R.markRead(p, 'office-move', 5, 5, 102);
  R.markSummary(p, 'office-move');
  check(p.done['office-move'].right === 5 && p.done['office-move'].summary === true, 'лучший результат и отметка о резюме сохраняются');
  check(R.sectionOf(p).text === 'В процессе · 1 из 24 текстов' && Math.abs(R.sectionOf(p).bar.seen - 1 / 24) < 1e-9, `статус раздела: ${R.sectionOf(p).text}`);
  for (const t of T) R.markRead(p, t.id, 1, t.questions.length, 1);
  check(R.sectionOf(p).text === 'Завершено', 'все прочитаны: «Завершено»');
  const back = R.load(JSON.stringify(p));
  check(R.readCount(back) === 24 && back.done['office-move'].summary, 'сохранение и загрузка без потерь');
  const bad = R.load(JSON.stringify({ done: { nope: { right: 1, total: 2 }, 'office-move': { right: 99, total: 99, day: 5 } }, drafts: { nope: 'x', 'expense-policy': 'text' } }));
  check(!bad.done.nope && bad.done['office-move'].right === 5 && bad.done['office-move'].total === 5 && bad.drafts['expense-policy'] === 'text' && !bad.drafts.nope, 'загрузка: чужие id отброшены, числа приведены к допустимым');
  const dr = R.setDraft(R.fresh(), 'office-move', 'Hello');
  check(dr.drafts['office-move'] === 'Hello' && !R.setDraft(dr, 'office-move', '  ').drafts['office-move'], 'черновик резюме сохраняется и стирается');
  check(R.levelStats(p, 'b2').total === 8 && R.levelStats(p, 'c1').read === 16, 'счёт по уровням');

  // ---- карточки ошибок «r:» ----
  const id = R.rid('vendor-delay', 2);
  check(id === 'r:vendor-delay:2' && !!R.getItem(id) && !R.getItem('r:vendor-delay:99') && !R.getItem('r:nope:0'), 'карточка r:<текст>:<вопрос>: есть данные, неверные id отбрасываются');
  check(S.sourceOf(id)?.getItem(id) && S.isLive(id) && !S.isLive('r:nope:0'), 'источник «r» подключён к повторениям');
  const state = S.fresh();
  S.grade(state, id, false, 10);
  check(state.cards[id]?.box === 1 && S.dueIds(state, 11).includes(id), 'ошибка в вопросе: карточка в коробке 1 и возвращается в повторение');
  const ex = S.sourceOf(id).exercise(id);
  const lab = S.sourceOf(id).label(id);
  check(ex.type === 'step' && ex.step.goal === 'choose' && ex.step.options.length === 4 && ex.step.text.includes('«Поставщик срывает сроки»'), 'упражнение: тот же вопрос с названием текста');
  check(exerciseStepCheck(ex.step, R.textById('vendor-delay').questions[2]) && lab.sub === 'Поставщик срывает сроки' && lab.text.endsWith('?'), 'упражнение и подпись совпадают с данными вопроса');
  check(T.every((t) => t.questions.every((_, i) => R.getItem(R.rid(t.id, i)))), 'у каждого вопроса есть карточка');
}
