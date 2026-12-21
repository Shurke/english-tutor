// Виды ошибок (js/mistakes.js): сравнение настоящих пар «верно / ученик», вид по уроку и пулы упражнений.
import * as X from '../js/mistakes.js';
import { LESSONS } from '../js/lessons.js';
import { SCENARIOS } from '../js/everyday.js';
import { RULE_INFO } from '../js/writecheck.js';
import { decks as idiomDecks } from '../js/idioms.js';
import { KINDS as DEPTH, idsOf } from '../js/depth.js';
import { totalWords } from '../js/words.js';

const PAIRS = [
  ['I sent you the report yesterday.', 'I sent you report yesterday.', 'articles'],
  ['She is an engineer.', 'She is engineer.', 'articles'],
  ['We need a new plan.', 'We need the new plan.', 'articles'],
  ['Please send it to the client.', 'Please send it to a client.', 'articles'],
  ['We will meet on Monday.', 'We will meet in Monday.', 'prepositions'],
  ['It depends on the budget.', 'It depends from the budget.', 'prepositions'],
  ['Let us discuss the budget.', 'Let us discuss about the budget.', 'prepositions'],
  ['I look forward to hearing from you.', 'I look forward hearing from you.', 'prepositions'],
  ['I am interested in this role.', 'I am interested for this role.', 'prepositions'],
  ['Could you send me the file?', 'Could send you me the file?', 'questions'],
  ['Where is the meeting room?', 'Where the meeting room is?', 'questions'],
  ['Do you know where he works?', 'Do you know where works he?', 'questions'],
  ['I usually work from home.', 'I work usually from home.', 'adverbs'],
  ['We have already paid the invoice.', 'We already have paid the invoice.', 'adverbs'],
  ['He speaks English fluently.', 'He speaks fluently English.', 'adverbs'],
  ['We received the documents from the bank.', 'We received from the bank the documents.', 'statement'],
  ['The team finished the project.', 'The project finished the team.', 'statement'],
  ['I have already sent the invoice.', 'I already sent the invoice.', 'perfect-past'],
  ['Did you see my email?', 'Have you seen my email?', 'perfect-past'],
  ['We have worked here since May.', 'We are working here since May.', 'perfect-past'],
  ['The client had left before we arrived.', 'The client left before we arrived.', 'past-perfect'],
  ['We will send the contract.', 'We send the contract.', 'future'],
  ['The report was written by Anna.', 'The report wrote by Anna.', 'passive'],
  ['You should call them.', 'You call them.', 'modals'],
  ['Do you agree?', 'Are you agree?', 'questions'],
  ['She works in sales.', 'She work in sales.', 'verb-form'],
  ['We are waiting for your reply.', 'We are wait for your reply.', 'verb-form'],
  ['He sent the invoice.', 'He send the invoice.', 'verb-form'],
  ['We decided to postpone it.', 'We decide to postpone it.', 'verb-form'],
  ['I avoid making promises.', 'I avoid make promises.', 'verb-form'],
  ['We need to make a decision.', 'We need to make a decisive.', 'word-form'],
  ['It was a productive meeting.', 'It was a production meeting.', 'word-form'],
  ['Thank you for the information.', 'Thank you for the infromation.', 'spelling'],
  ['We received your application.', 'We recieved your application.', 'spelling'],
  ['This is a separate issue.', 'This is a seperate issue.', 'spelling'],
  ['The deadline is tight.', 'The timeline is short.', ''],
  ['I can’t join the call.', 'I cannot join the call.', ''],
  ['We are ready.', '', ''],
];

export default function run({ check }) {
  console.log('\nВиды ошибок (test/mistakes.js)');
  const wrong = PAIRS.map(([r, g, want]) => [r, g, want, X.compare(r, g).join()]).filter(([, , want, got]) => got !== want);
  check(PAIRS.length >= 30 && !wrong.length, wrong.length ? wrong.map((x) => `«${x[1]}» → ${x[3] || '—'}, нужно ${x[2] || '—'}`).join('; ') : `compare: ${PAIRS.length} пар`);
  check(X.compare('We sent a letter to the bank.', 'We sent letter the bank.').join() === 'articles,prepositions', 'две причины разом: артикль и предлог');

  const noKind = LESSONS.filter((l) => !X.kindById(X.lessonKind(l.id))).map((l) => l.id);
  check(!noKind.length && Object.keys(X.LESSON_KIND).every((id) => LESSONS.some((l) => l.id === id)), 'у каждого урока есть вид, и лишних уроков в таблице нет');
  check(Object.keys(X.RULE_KIND).every((r) => RULE_INFO[r] && X.kindById(X.RULE_KIND[r])), 'правила проверки текста ведут к существующим видам');
  const step = { goal: 'cloze', text: 'We met ___ Monday.', answers: ['on'] };
  check(X.kindsOf(step, 'gr-prepositions').join() === 'prepositions' && X.kindsOf(step, 'request', 'in').join() === 'prepositions' && X.kindsOf(step, 'request').join() === 'register', 'сначала сравнение с ответом, затем урок');
  check(X.kindsOf(step, 'request', 'in', { kind: 'spelling' }).join() === 'spelling' && X.kindsOf(step, 'gr-perfect', 'x', { kind: 'form' }).join() === 'perfect-past'
    && X.kindsOf(step, 'request', 'x', { kind: 'form' }).join() === 'verb-form' && X.kindsOf(step, 'gr-articles', 'x', { kind: 'word' }).join() === 'articles', 'info.kind — главный источник, form уточняется уроком');
  check(X.kindsOf({ ...step, kinds: ['modals'] }, 'request', 'in').join() === 'modals', 'step.kinds важнее всего');
  check(X.cardKind('w:a', 1) === 'meaning' && X.cardKind('w:a', 2) === 'word-choice' && X.cardKind('i:x') === 'idioms' && X.cardKind('d:c:x') === 'collocation' && X.cardKind('d:r:x') === 'register' && X.cardKind('g:go') === 'verb-form', 'cardKind по префиксу и уровню');

  const cards = { 'w:': totalWords(), 'i:': idiomDecks().flatMap((d) => d.ids).length, 'd:c:': idsOf(DEPTH.find((k) => k.code === 'c')).length, 'd:f:': idsOf(DEPTH.find((k) => k.code === 'f')).length };
  const sizes = X.KINDS.map((k) => ({ id: k.id, ex: X.poolOf(k.id, SCENARIOS).length, cards: cards[X.CARD_KINDS[k.id]] ?? 0 }));
  console.log('    вид             упражнений  карточек');
  for (const s of sizes) console.log(`    ${s.id.padEnd(15)} ${String(s.ex).padStart(10)}  ${String(s.cards || '').padStart(8)}`);
  check(sizes.every((s) => s.ex >= 8 || s.cards >= 8), 'по каждому виду есть чем тренироваться: не меньше 8 заданий');
}
