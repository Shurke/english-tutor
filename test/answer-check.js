// Проверка ответов с клавиатуры (js/answer-check.js): регистр, пунктуация, сокращения, опечатки, подсветка, sb/sth, фразы.
import * as A from '../js/answer-check.js';
import { newSession, currentStep, advance, submit, isExercise, correctText, TYPED } from '../js/check.js';
import { expandPhrase } from '../js/answer-check.js';
import { toTyped } from '../js/recall.js';

export default function run({ check }) {
  console.log('\nПроверка ответов с клавиатуры (test/answer-check.js)');
  const ok = (step, input) => A.checkAnswer(step, input).ok;
  const cl = { goal: 'cloze', text: '___ the delay, we met the deadline.', answers: ['Despite'] };
  const tr = { goal: 'transform', text: 'x', key: 'may', before: 'The client', after: 'the invoice.', answers: ['may not have received'] };
  const wf = { goal: 'wordform', text: 'It is far more ___ than before.', base: 'EFFECT', answers: ['effective'] };
  const ru = { goal: 'translate', ru: 'x', answers: ['I do not know the answer.', 'I don’t have the answer.'] };

  // нормализация
  check(A.normalize('  Hello,   WORLD!  ') === 'hello world', 'регистр, пробелы и пунктуация не важны');
  check(ok(cl, 'despite') && ok(cl, ' Despite. ') && ok(cl, 'DESPITE'), 'cloze: регистр, пробелы, точка');
  check(!ok(cl, 'In spite') && !ok(cl, 'Despit') && !ok(cl, ''), 'cloze: чужие слова, опечатка и пустой ввод — неверно');
  check(A.normalize('“Quoted” text') === 'quoted text' && A.normalize('it’s') === "it's" && A.normalize('it‘s') === "it's", 'кавычки и апострофы унифицируются');
  check(A.normalize('at 10 a.m.') === 'at 10 am', 'a.m. = am');

  // сокращения
  check(ok(ru, 'I don’t know the answer') && ok(ru, "I don't know the answer") && ok(ru, 'i do not know the answer'), 'don’t = do not (любой апостроф)');
  check(ok(ru, 'I do not have the answer.') && ok(ru, 'I don’t have the answer'), 'несколько допустимых ответов');
  const pairs = [['it’s ready', 'it is ready'], ['I’m here', 'I am here'], ['we’ve left', 'we have left'], ['won’t go', 'will not go'], ['can’t go', 'can not go'],
    ['can’t go', 'cannot go'], ['cannot go', 'can not go'], ['they’re late', 'they are late'], ['I’ll call', 'I will call'], ['shouldn’t go', 'should not go'],
    ['let’s go', 'let us go'], ['she’s been here', 'she has been here'], ['I’d go', 'I would go'], ['I’d gone', 'I had gone'], ['isn’t it', 'is not it']];
  const bad = pairs.filter(([a, b]) => !A.matchAny(a, [b]) || !A.matchAny(b, [a]));
  check(bad.length === 0, `сокращения равны полной форме${bad.length ? ': ' + bad.map((x) => x.join(' ≠ ')).join('; ') : ''}`);
  check(A.matchAny('the client’s here', ['the client is here']) && !A.matchAny('the client is file', ['the client’s file']) && A.matchAny('the client’s file', ['the client’s file']), '’s после существительного в ответе ученика — ещё и is/has; принадлежность в эталоне — нет');
  check(!A.matchAny('I will go', ['I would go']), 'разные слова не равны');

  // transform
  check(ok(tr, 'may not have received') && ok(tr, 'May not have received.'), 'transform: верный ответ');
  const r1 = A.checkAnswer(tr, 'might not have received');
  check(!r1.ok && r1.keyMissing && r1.best === 'may not have received', 'transform: нет ключевого слова — отмечено');
  const r2 = A.checkAnswer(tr, 'may not has received');
  check(!r2.ok && !r2.keyMissing && !A.checkAnswer(tr, 'may not have recieved').ok, 'transform: опечатки не прощаются');

  // wordform
  check(ok(wf, 'effective') && !ok(wf, 'effect') && !ok(wf, 'effectively'), 'wordform: только верная форма');
  check(!A.checkAnswer(wf, 'effectiv').ok, 'wordform: опечатка не прощается');

  // translate: опечатки
  const t2 = { goal: 'translate', ru: 'x', answers: ['Please confirm receipt of the invoice.'] };
  const ty = A.checkAnswer(t2, 'Please confirm recipt of the invoice.');
  check(ty.ok && ty.typo?.got === 'recipt' && ty.typo?.want === 'receipt', 'translate: опечатка в слове от 6 букв прощается с пометкой');
  const ty2 = A.checkAnswer(t2, 'Please confirm receipt of the invoce.');
  check(ty2.ok && ty2.typo.want === 'invoice', 'translate: invoce → invoice');
  check(!A.checkAnswer(t2, 'Please confirm reciept of the invoice.').ok, 'translate: перестановка букв — две ошибки, не опечатка');
  check(!A.checkAnswer(t2, 'Please confirm recipt of the invoce.').ok, 'translate: две опечатки — неверно');
  check(!A.checkAnswer({ goal: 'translate', ru: 'x', answers: ['We need a plan.'] }, 'We need a plon.').ok, 'translate: слова короче 6 букв не прощаются');
  check(!A.checkAnswer({ ...t2, goal: 'cloze' }, 'Please confirm recipt of the invoice.').ok, 'вне translate опечатки не прощаются');
  check(A.lev('kitten', 'sitting') === 3 && A.lev('abc', 'abc') === 0, 'расстояние Левенштейна');

  // ближайший ответ и подсветка
  const t3 = { goal: 'translate', ru: 'x', answers: ['Could you send me the report?', 'Please send me the final report today.'] };
  const w = A.checkAnswer(t3, 'Could you send the report?');
  check(!w.ok && w.best === 'Could you send me the report?', 'ближайший допустимый ответ');
  check(w.diff.answer.filter((x) => !x.ok).map((x) => x.t).join() === 'me' && w.diff.user.every((x) => x.ok), 'подсветка: пропущенное слово отмечено в ответе, ученик без лишних');
  const w2 = A.checkAnswer(t3, 'Could you send me the file?');
  check(w2.diff.user.filter((x) => !x.ok).map((x) => x.t).join() === 'file?' && w2.diff.answer.filter((x) => !x.ok).map((x) => x.t).join() === 'report?', 'подсветка: заменённое слово отмечено с обеих сторон');
  check(A.wordDiff('a b c', 'a b c').same === 3, 'wordDiff: одинаковые строки');

  // фразы: раскрытие и sb/sth
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check(eq(expandPhrase('touch base (with sb)'), ['touch base with sb', 'touch base']), 'скобки: необязательное раскрыто');
  check(eq(expandPhrase('flag (up) a concern'), ['flag up a concern', 'flag a concern']), 'скобки в середине');
  check(eq(expandPhrase('chase sb/sth up'), ['chase sb up']), 'sb/sth — одно слово-заменитель');
  check(eq(expandPhrase('Long time no see'), ['Long time no see']), 'без скобок без изменений');
  check(eq(expandPhrase('on short notice / at short notice'), ['on short notice', 'at short notice']), 'варианты через /');
  const ph = (en) => ({ goal: 'translate', ru: 'x', answers: expandPhrase(en) });
  check(ok(ph('touch base (with sb)'), 'touch base with my manager') && ok(ph('touch base (with sb)'), 'touch base') && ok(ph('touch base (with sb)'), 'Touch base with him.'), 'sb: любые слова или пропуск');
  check(ok(ph('fit sb in'), 'fit me in') && ok(ph('fit sb in'), 'fit the new client in') && ok(ph('fit sb in'), 'fit in'), 'fit sb in: me / the new client / пропуск');
  check(!ok(ph('fit sb in'), 'fit me out') && !ok(ph('fit sb in'), 'fit one two three four in'), 'sb не заменяет лишнего: чужая частица и больше трёх слов — неверно');
  check(ok(ph('bring sth up'), 'bring it up') && ok(ph('bring sth up'), 'bring the issue up') && ok(ph('bring sth up'), 'bring up'), 'sth: местоимение, существительное, пропуск');
  check(ok(ph('work around (sb’s schedule)'), 'work around her schedule') && ok(ph('work around (sb’s schedule)'), 'work around'), 'sb’s');
  check(ok(ph('How’s it going?'), 'how is it going') && ok(ph('How’s it going?'), 'HOW’S IT GOING'), 'фраза: сокращение и регистр');
  check(!ok(ph('Long time no see'), 'long time see'), 'фраза: пропущенное слово — неверно');
  check(!ok(ph('push sth back'), ''), 'пустой ввод неверен');

  // типы шагов и ход урока
  check(TYPED.every((g) => isExercise({ goal: g })), 'четыре новых типа — упражнения');
  check(correctText(tr) === 'The client may not have received the invoice.', `correctText transform: ${correctText(tr)}`);
  check(correctText(cl) === 'Despite the delay, we met the deadline.' && correctText(wf) === 'It is far more effective than before.', 'correctText cloze и wordform: предложение с ответом');
  check(correctText({ ...ru, shown: 'I don’t know' }) === 'I don’t know' && correctText(ru) === 'I do not know the answer.', 'correctText translate');
  const lesson = { id: 't', steps: [{ goal: 'read' }, { goal: 'choose' }, { goal: 'write' }, tr, cl, { goal: 'order' }] };
  const s = newSession(lesson);
  check(JSON.stringify(s.queue) === '[0,1,3,4,5,2]', `write идёт последним, остальной порядок прежний: ${s.queue}`);
  const seq = []; while (!s.finished) { seq.push(currentStep(s).goal); submit(s, true); advance(s); }
  check(seq.at(-1) === 'write' && seq.length === 6, 'ход урока показывает write последним');
  const s2 = newSession({ id: 't', steps: [{ goal: 'read' }, { goal: 'choose' }, { goal: 'write' }] });
  check(JSON.stringify(s2.queue) === '[0,1,2]', 'без шагов после write порядок не меняется');

  // карточки: перевод набором
  const it = { id: 'x', ru: 'Давно не виделись', en: 'Long time no see', note: 'n' };
  const pick = { id: 'p:x', type: 'choice', kind: 'en-ru' };
  check(toTyped(pick, 3, it).step?.goal === 'translate' && toTyped(pick, 3, it).type === 'step', 'с коробки 3 вместо выбора — перевод набором');
  check(toTyped(pick, 2, it) === pick, 'до коробки 3 перевода набором нет');
  check(toTyped({ ...pick, kind: 'style' }, 5, it).type === 'choice' && toTyped(pick, 5, { ...it, ru: '' }) .type === 'choice'
    && toTyped(pick, 5, { ...it, en: 'I will get back to you as soon as I can today' }).type === 'choice', 'стиль, карточка без перевода и длинное предложение остаются выбором');
}
