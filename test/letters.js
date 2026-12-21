// Проверки модуля «Письма» без сети и браузера: данные уроков, офлайн-проверка текста (writecheck),
// разбор ответа ИИ (ai.js, fetch подменён заглушкой), история и частые ошибки (store.js).
// Запускается из test/run.js или отдельно: node test/letters.js
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULES, LESSONS } from '../js/lessons.js';
import * as K from '../js/check.js';
import * as W from '../js/writecheck.js';
import * as A from '../js/ai.js';
import * as S from '../js/store.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Для каждого правила: bad — тексты, где оно обязано сработать; good — нормальные тексты, где молчит. kind — вид текста.
const words = (n) => Array.from({ length: n }, (_, i) => `word${String.fromCharCode(97 + (i % 26))}`).join(' ');
const CASES = {
  'plural-uncountable': { bad: ['Thank you for the informations.', 'We need more equipments.', 'Many feedbacks arrived.'], good: ['Thank you for the information.', 'Several pieces of equipment arrived.', 'We use the data daily.'] },
  'a-uncountable': { bad: ['Could I get a feedback?', 'It was an advice.', 'We bought a software.'], good: ['Please fill in the feedback form.', 'He is a software engineer.', 'Could I get some feedback?', 'That is a good piece of advice.'] },
  'uncountable-verb': { bad: ['The information are wrong.', 'The feedback were helpful.'], good: ['The information is wrong.', 'Which software are you using?', 'What equipment are we ordering?'] },
  'many-uncountable': { bad: ['There was many information.', 'We got several feedback from clients.'], good: ['Many software engineers joined.', 'We got a lot of feedback from clients.', 'Few software tools are free.'] },
  'much-countable': { bad: ['There were much people.', 'We have much problems.'], good: ['There was much discussion.', 'There were many people.'] },
  'people-is': { bad: ['People is waiting.'], good: ['People are waiting.', 'The people issue is complex.'] },
  'discuss-about': { bad: ['We will discuss about the budget.', 'We discussed about it.'], good: ['We will discuss the budget.', 'Let us talk about the budget.', 'The discussion about the budget was short.'] },
  'explain-me': { bad: ['Please explain me the process.', 'He explained us the plan.'], good: ['Please explain the process to me.', 'Could you explain how it works?', 'Please explain US policy.', 'She will explain her decision.'] },
  'tell-to': { bad: ['Please tell to me the price.', 'He told to us everything.'], good: ['Please tell me the price.', 'Please tell them to wait.', 'Say it to me.'] },
  'depend-from': { bad: ['It depends from the budget.', 'That depends of the client.'], good: ['It depends on the budget.', 'We are dependent on the supplier.'] },
  'according-to-me': { bad: ['According to me, it is too early.', 'According to my opinion, it is fine.'], good: ['According to the report, sales grew.', 'In my opinion, it is too early.'] },
  'on-my-opinion': { bad: ['On my opinion, it is fine.', 'By my opinion we should wait.'], good: ['In my opinion, it is fine.', 'Please give me your opinion.'] },
  'i-very-like': { bad: ['I very like this idea.', 'I very want to join.'], good: ['I really like this idea.', 'I like this idea very much.', 'I am very pleased.'] },
  'do-mistake': { bad: ['I did a mistake in the report.', 'We do many mistakes.', 'They did errors in the invoice.'], good: ['I made a mistake in the report.', 'We do error handling in the code.', 'What does this error mean?'] },
  'since-period': { bad: ['I have worked here since 2 years.', 'We have waited since three weeks.'], good: ['I have worked here since 2019.', 'I have worked here for two years.', 'It has been quiet since two weeks ago.'] },
  'am-agree': { bad: ['I am agree with you.', 'I’m agree with the plan.'], good: ['I agree with you.', 'We all agree with the plan.', 'He is agreeable.'] },
  'question-order': { bad: ['How it works?', 'Hi Anna, what you think?', 'Why you did not reply?'], good: ['How does it work?', 'What do you think?', 'Do you know how it works?', 'How are you?', 'Who is it?'] },
  'indirect-question': { bad: ['Could you tell me how does it work?', 'I wonder why is it so slow.', 'Let me know when are you free.'], good: ['Could you tell me how it works?', 'Let me know when you are free.', 'How does it work?'] },
  'on-the-meeting': { bad: ['I will be on the meeting tomorrow.', 'We discussed it on the meeting.'], good: ['I will be at the meeting tomorrow.', 'Please send me the notes on the meeting.', 'Please comment on the meeting agenda.'] },
  'time-prep': { bad: ['See you at Monday.', 'Let us meet in next week.', 'The call is on 3 pm.', 'Let us meet in Friday.'], good: ['See you on Monday.', 'Let us meet next week.', 'The call is at 3 pm.', 'We will look at Friday’s numbers.', 'It starts in 10 minutes.'] },
  'in-attachment': { bad: ['I send the file in attachment.'], good: ['I send the file attached.', 'Please see the attachment.'] },
  'in-the-end-of': { bad: ['Please pay in the end of the month.'], good: ['In the end, we agreed.', 'Please pay at the end of the month.'] },
  'regarding-to': { bad: ['Regarding to your question, yes.'], good: ['Regarding your question, yes.', 'With regard to your question, yes.'] },
  'suggest-to': { bad: ['I suggest to move the meeting.', 'She suggested to use the old file.'], good: ['I suggest moving the meeting.', 'I suggest that we move the meeting.', 'He suggested to me that we wait.'] },
  'looking-forward-to': { bad: ['I look forward to hear from you.', 'Looking forward to see you.'], good: ['I look forward to hearing from you.', 'I am looking forward to seeing you.', 'We look forward to meeting you.'] },
  'could-you-to': { bad: ['Could you please to send the file?', 'Can you to help me?'], good: ['Could you please send the file?', 'Would you like to join us?', 'Can you go to the office?'] },
  'let-make-to': { bad: ['Please let me to know.', 'It makes me to think.'], good: ['Please let me know.', 'It makes me think.', 'Let us go to the meeting.'] },
  'wait-your': { bad: ['I am waiting your answer.', 'We wait your reply.'], good: ['I am waiting for your answer.', 'Please wait your turn.'] },
  'working-since': { bad: ['I am working here since 2019.', 'We’re waiting since Monday.'], good: ['I have been working here since 2019.', 'I am working here because I like it.', 'We are running tests since the build failed.'] },
  'then-than': { bad: ['It is better then expected.', 'This is faster then the old tool.'], good: ['It is better than expected.', 'First we test, then we ship.', 'If it is better, then we keep it.', 'We can meet later then.'] },
  'its-its': { bad: ['Its a good plan.', 'Its not ready yet.'], good: ['It’s a good plan.', 'The team presented its results.', 'Its very existence is unclear.'] },
  'your-welcome': { bad: ['Your welcome!', 'Thanks! Your welcome.'], good: ['You’re welcome!', 'Please read your welcome email.'] },
  'misspelling': { bad: ['We recieved the file.', 'It is definately ready.', 'Please send alot of details.'], good: ['We received the file.', 'It is definitely ready.'] },
  'repeated-word': { bad: ['Thank you for the the file.'], good: ['I knew that that was a risk.', 'She had had enough.', 'This is very, very important.'] },
  'lowercase-i': { bad: ['i think we should wait.', 'Hello, i am Ivan.', 'i’m ready.'], good: ['I think we should wait.', 'See item (i) below.', 'That is the plan, i.e. the budget.', 'Please check the Wi-Fi.'] },
  'space-before-punct': { bad: ['Hello , Anna.', 'Thanks for your help .', 'Is it ready ?'], good: ['Hello, Anna.', 'Wait ... then go.', 'Great :)', 'Open at 10:30 or 11:30.'] },
  'no-space-after-punct': { bad: ['Hello,Anna.', 'Thanks.Please reply.'], good: ['Hello, Anna.', 'The price is 1,000 euros.', 'Write to john.smith@example.com today.', 'See www.example.com for details.', 'Use e.g. Python.'] },
  'lowercase-sentence': { bad: ['We start today. we finish tomorrow.', 'Is it ready? yes it is.'], good: ['We use e.g. Python and i.e. Java.', 'We start at 5 p.m. tomorrow.', 'Wait... then go.', 'Steps: 1. apples 2. pears.', 'See fig. three for details.'] },
  'double-space': { bad: ['Hello  Anna.'], good: ['Hello Anna.', 'Line one.\n\n  Indented line.'] },
  'dear-sirs': { bad: ['Dear Sirs,', 'Dear Sir,'], good: ['Dear Sir or Madam,', 'Dear Ms. Lee,'] },
  'do-the-needful': { bad: ['Please do the needful.', 'Kindly do the needful today.'], good: ['Please send the form.', 'We did what was needed.'] },
  'kindly-revert': { bad: ['Kindly revert at the earliest.', 'Please revert back to me.', 'We will revert back soon.'], good: ['Please revert the changes.', 'We had to revert back to the previous version.', 'Please get back to me.'] },
  'hope-fine': { bad: ['Hope you are fine.', 'I hope you are fine.', 'Hope you’re fine.'], good: ['I hope you are well.', 'I hope you are doing well.'] },
  'i-want': { bad: ['I want you to send the file.', 'I want your answer today.', 'I want it done by Friday.'], good: ['I would like you to send the file.', 'I want to thank you for your help.', 'I want to apologize for the delay.', 'I want the best for our clients.'] },
  'passive-formal': { bad: ['It is requested that you reply.', 'Please be informed that the office is closed.', 'You are kindly requested to wait.'], good: ['Could you please reply?', 'The office is closed on Monday.', 'We were asked to wait.'] },
  'wordy': { bad: ['Due to the fact that it rained, we stayed.', 'With regards to your email, yes.'], good: ['Because it rained, we stayed.', 'With regard to your email, yes.'] },
  'multi-punct': { bad: ['Please reply!!!', 'Why??', 'Really?!'], good: ['Please reply!', 'Why?', 'Wait... ok.'] },
  'all-caps': { bad: ['This is URGENT, please reply.', 'Please reply VERY SOON.', 'DO NOT SEND this file.'], good: ['Please send the PDF and the HTML.', 'We follow the GDPR and SEPA rules.', 'Please send your IBAN SWIFT details.', 'The API is ready.'] },
  'chat-shorthand': { kind: 'letter', bad: ['Pls send the file.', 'Thx for your help.'], good: ['Please send the file.', 'Thanks for your help.'] },
  'long-sentence': { bad: [`${words(40)}.`], good: [`${words(30)}.`, 'It is short. So is this one.'] },
  'no-greeting': { kind: 'letter', bad: ['We need the report by Friday.\n\nThanks,\nIvan'], good: ['Hi Anna,\n\nWe need the report.\n\nThanks,\nIvan', 'Subject: Report\n\nDear Mr. Lee,\n\nWe need it.\n\nBest,\nIvan'] },
  'no-signoff': { kind: 'letter', bad: ['Hi Anna,\n\nWe need the report by Friday.'], good: ['Hi Anna,\n\nWe need the report.\n\nBest regards,\nIvan', 'Hi Anna,\n\nPlease send it.\n\nThanks!'] },
  'weekend': { bad: ['See you on the weekend.', 'We work at the weekend.'], good: ['See you this weekend.', 'Have a good weekend!'] },
  'as-per-last': { bad: ['As per my last email, I need the file.', 'Per my previous message, the file is due.'], good: ['As I mentioned in my last email, the file is due.', 'Please see my last email.'] },
  'asap': { bad: ['Please reply ASAP.', 'Please reply as soon as possible.'], good: ['Please reply by Friday.'] },
  'many-exclamations': { kind: 'letter', bad: ['Hi!\n\nGreat news! We won! Thanks!'], good: ['Thanks!', 'Great news! We won.'] },
  'many-i': { bad: ['I wrote. I called. I waited. I wrote again.'], good: ['We wrote. We called. They waited. I wrote again.', 'I wrote to you. Please reply.'] },
  'long-letter': { kind: 'letter', bad: [`Hi Anna,\n\n${words(260)}.\n\nThanks,\nIvan`], good: [`Hi Anna,\n\n${words(100)}.\n\nThanks,\nIvan`] },
};

// Нормальные тексты: ни ошибок, ни замечаний по стилю
const GOOD_TEXTS = [
  'Hi Anna,\n\nThanks for your message. I will send the updated figures by Thursday, and we can go through them together on Friday if that works for you.\n\nBest regards,\nIvan',
  'Dear Mr. Lee,\n\nI am writing to follow up on the proposal I sent last week. Could you let me know whether you have any questions? I would be happy to arrange a short call.\n\nKind regards,\nIvan Petrov',
  'Quick question: do you know where the Q3 report is saved? I looked in the shared folder, but it is not there.',
  'Thanks, that works for me. See you on Tuesday at 10 a.m.',
  'Hello team,\n\nThe release is planned for March 15 (see the plan in section 2.1, e.g. the test phase). Please send your comments by Monday.\n\nThanks,\nIvan',
];

export async function run() {
  let failures = 0;
  const fail = (m) => { failures++; console.log(`  ✗ ${m}`); };
  const ok = (m) => console.log(`  ✓ ${m}`);
  const check = (c, m) => (c ? ok(m) : fail(m));
  const ids = (text, kind = 'chat') => W.analyze(text, { kind }).issues.map((i) => i.rule);

  // ---------------- данные уроков ----------------
  console.log('письма: уроки');
  const mod = MODULES.find((m) => m.id === 'letters');
  check(!!mod && !mod.soon, 'модуль «Письма» подключён и открыт');
  const L = LESSONS.filter((l) => l.module === 'letters');
  check(L.length === 12, `уроков: ${L.length}`);
  const wanted = ['request', 'followup', 'meeting', 'delay', 'decline', 'disagree', 'feedback', 'escalate', 'clarify', 'intro', 'thanks', 'chat'];
  check(wanted.every((id) => L.some((l) => l.id === id)), 'все двенадцать ситуаций из задания на месте');
  check(new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, 'id уроков уникальны во всём приложении');
  const hasRu = (t) => /[а-яё]/i.test(t), hasLatin = (t) => /[a-z]/i.test(t);
  const ms = (w) => [...w].sort().join('\u0000');
  let exTotal = 0;
  const goodLis = [];
  for (const l of L) {
    const where = `урок ${l.id}`;
    if (!l.title || !hasRu(l.title) || !l.summary || !l.icon) fail(`${where}: нужны title (по-русски), summary и icon`);
    const st = l.steps.filter((x) => !K.TYPED.includes(x.goal) && x.goal !== 'upgrade'); // шаги с вводом проверяет test/input-data.js, upgrade — test/upgrade.js
    if (st[0].goal !== 'read') fail(`${where}: начинается не с теории`);
    if (st.filter((s) => s.goal === 'read').length < 2) fail(`${where}: теории меньше двух шагов`);
    const exs = st.filter(K.isExercise);
    exTotal += exs.length;
    if (exs.length < 8 || exs.length > 10) fail(`${where}: упражнений ${exs.length}, нужно 8–10`);
    if (st.at(-1).goal !== 'write' || st.filter((s) => s.goal === 'write').length !== 1) fail(`${where}: последним должен быть единственный шаг write`);
    if (!st.some((s) => s.goal === 'order') || !st.some((s) => s.goal === 'choose') || !st.some((s) => s.goal === 'fix')) fail(`${where}: нужны все три типа упражнений`);
    st.forEach((s, k) => {
      const w = `${where}, шаг ${k + 1} (${s.goal})`;
      if (s.goal === 'read') {
        if (!hasRu(s.text) || !hasLatin(s.text)) fail(`${w}: теория — по-русски с английскими примерами`);
        for (const m of s.text.matchAll(/<li class="good">(.*?)<\/li>/g)) goodLis.push(m[1].replace(/<[^>]+>/g, '').split(' — ')[0]);
      } else if (s.goal === 'write') {
        if (!hasRu(s.ru) || s.ru.length < 80) fail(`${w}: ситуация (ru) по-русски и достаточно подробная`);
        if (!['letter', 'chat'].includes(s.kind)) fail(`${w}: kind должен быть letter или chat`);
        if (!Array.isArray(s.checklist) || s.checklist.length < 4 || s.checklist.length > 6 || s.checklist.some((c) => !hasRu(c))) fail(`${w}: чек-лист 4–6 пунктов по-русски`);
        if (typeof s.model !== 'string' || s.model.length < 40 || hasRu(s.model)) fail(`${w}: образец (model) на английском`);
        const res = W.analyze(s.model, { kind: s.kind });
        const bad = res.issues.filter((i) => i.level !== 'tip');
        if (bad.length) fail(`${w}: образец не проходит собственную проверку: ${bad.map((i) => `${i.rule} «${i.found}»`).join('; ')}`);
        if (s.kind === 'letter' && res.kind !== 'letter') fail(`${w}: образец письма определился как чат`);
      } else if (K.isExercise(s)) {
        if (!hasRu(s.explain)) fail(`${w}: нужно пояснение explain по-русски`);
        if (s.goal === 'order') {
          if (!hasRu(s.ru)) fail(`${w}: нужен русский смысл`);
          for (const a of s.answers) {
            if (ms(K.tokensOf(a)) !== ms(s.words)) fail(`${w}: слова не совпадают с ответом «${a}»`);
            if (K.assemble(K.tokensOf(a), s.end) !== a) fail(`${w}: ответ «${a}» не собирается из слов банка — добавьте имя собственное в PROPER`);
          }
          if (s.words.length < 3 || s.words.length > 14) fail(`${w}: слов ${s.words.length}, нужно 3–14`);
          if (K.checkOrder(s, s.words)) fail(`${w}: слова уже стоят в правильном порядке`);
          if (s.words.some((x) => /^[A-Z]/.test(x) && !K.PROPER.has(x))) fail(`${w}: заглавные слова в банке`);
          s.answers.forEach((a) => { goodLis.push(a); });
        } else {
          if (!s.options || s.options.length < 2 || s.options.length > 4 || new Set(s.options).size !== s.options.length) fail(`${w}: 2–4 разных варианта`);
          if (s.options.filter((_, i) => K.checkChoice(s, i)).length !== 1) fail(`${w}: должен быть ровно один верный вариант`);
          if (s.goal === 'fix' && (s.options.includes(s.bad) || !s.bad)) fail(`${w}: ошибочное предложение должно быть вне вариантов`);
          if (s.goal === 'choose' && !hasRu(s.text)) fail(`${w}: нужен text по-русски`);
          goodLis.push(s.options[s.answer]);
        }
      } else fail(`${w}: неизвестный тип`);
    });
  }
  ok(`${L.reduce((n, l) => n + l.steps.length, 0)} шагов, упражнений ${exTotal}`);
  const pos = [0, 1, 2, 3].map((p) => L.flatMap((l) => l.steps).filter((s) => s.options && s.answer === p).length);
  check(pos.filter((n) => n > 0).length >= 3 && Math.max(...pos) < 0.6 * pos.reduce((a, b) => a + b, 0), `верный вариант стоит на разных местах: ${pos.join('/')}`);
  // шаг write не считается упражнением и не влияет на звёзды
  const sess = K.newSession(L[0]);
  let guard = 0;
  while (!sess.finished && guard++ < 100) { if (K.isExercise(K.currentStep(sess))) K.submit(sess, true); K.advance(sess); }
  check(sess.finished && sess.mistakes === 0 && K.starsFor(sess.mistakes) === 3 && !K.isExercise({ goal: 'write' }), 'урок с шагом write проходится, звёзды считаются только по упражнениям');
  // примеры «верно» из теории и верные ответы не должны ругаться на ошибки: защита от ложных срабатываний
  const falsePos = goodLis.map((t) => ({ t, bad: W.analyze(t, { kind: 'chat' }).issues.filter((i) => i.level === 'error') })).filter((x) => x.bad.length);
  check(falsePos.length === 0, falsePos.length ? `ложные срабатывания на верных примерах: ${falsePos.map((x) => `«${x.t}» → ${x.bad.map((i) => i.rule)}`).join('; ')}` : `${goodLis.length} верных примеров из уроков проходят проверку без ошибок`);

  // ---------------- writecheck ----------------
  console.log('письма: writecheck');
  const ruleIds = W.RULES.map((r) => r.id);
  check(new Set(ruleIds).size === ruleIds.length, `правил: ${ruleIds.length}, id уникальны`);
  check(W.RULES.every((r) => ['error', 'style', 'tip'].includes(r.level) && r.title), 'у каждого правила есть уровень и название');
  check(ruleIds.every((id) => CASES[id]) && Object.keys(CASES).every((id) => ruleIds.includes(id)), 'у каждого правила есть тесты (и нет лишних)');
  check(W.RULES.filter((r) => r.level === 'error').length >= 25 && W.RULES.some((r) => r.level === 'style') && W.RULES.some((r) => r.level === 'tip'), 'есть правила всех трёх уровней');
  const missed = [], noisy = [];
  for (const [id, c] of Object.entries(CASES)) {
    const kind = c.kind ?? 'chat';
    for (const t of c.bad) if (!ids(t, kind).includes(id)) missed.push(`${id}: «${t.slice(0, 50)}»`);
    for (const t of c.good) if (ids(t, kind).includes(id)) noisy.push(`${id}: «${t.slice(0, 50)}»`);
  }
  check(missed.length === 0, missed.length ? `не сработали: ${missed.join(' | ')}` : 'каждое правило срабатывает на своих примерах с ошибкой');
  check(noisy.length === 0, noisy.length ? `ложные срабатывания: ${noisy.join(' | ')}` : 'ни одно правило не срабатывает на верных примерах');
  for (const t of GOOD_TEXTS) {
    const bad = W.analyze(t).issues.filter((i) => i.level !== 'tip');
    if (bad.length) fail(`нормальный текст ругается: ${bad.map((i) => `${i.rule} «${i.found}»`).join('; ')}`);
  }
  ok(`${GOOD_TEXTS.length} нормальных текстов проходят без ошибок и замечаний по стилю`);
  check(!ids('Pls send the file.', 'chat').includes('chat-shorthand') && !ids('Hello there', 'chat').includes('no-greeting') && ids('hello', 'chat').length === 0, 'в чате не требуем приветствия и подписи и терпим сокращения');
  const iss = W.analyze('i think informations are ready .', { kind: 'chat' }).issues;
  check(iss.every((x, k) => k === 0 || iss[k - 1].start <= x.start) && iss.length >= 3, 'замечания отсортированы по месту в тексте');
  check(iss.every((x) => x.message && /[а-яё]/i.test(x.message) && x.found === 'i think informations are ready .'.slice(x.start, x.end)), 'у каждого замечания пояснение по-русски и точное место в тексте');
  check(W.analyze('').issues.length === 0 && W.analyze('   \n ').issues.length === 0 && W.analyze(null).issues.length === 0, 'пустой текст — нет замечаний');
  check(W.detectKind('Thanks, will do!') === 'chat' && W.detectKind(`Hi,\n\n${words(30)}\n\nBest,\nIvan`) === 'letter' && W.detectKind(words(50)) === 'letter', 'detectKind: чат или письмо');
  const txt = 'Hi Anna, i think the informations is ready .  Thanks';
  const a1 = W.analyze(txt, { kind: 'chat' });
  check(W.segments(txt, a1.issues).map((s) => s.text).join('') === txt, 'segments склеиваются обратно в исходный текст');
  const cnt = W.countByLevel(a1.issues);
  check(cnt.error >= 2 && cnt.error + cnt.style + cnt.tip === a1.issues.length, `countByLevel: ${JSON.stringify(cnt)}`);
  check(W.analyze('Hi Anna,\n\nPlease do the needful.\n\nBest,\nIvan').issues.some((i) => i.rule === 'do-the-needful' && i.fix === null && i.level === 'style'), 'у правил без точной замены fix = null');
  check(W.analyze('The informations.', { kind: 'chat' }).issues[0].fix === 'information', 'для правил с точной заменой есть fix');

  // ---------------- ИИ ----------------
  console.log('письма: разбор с ИИ (fetch подменён)');
  const KEY = 'sk-ant-test-0123456789abcdef';
  const logs = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info, debug: console.debug };
  const spy = (k) => (...a) => { logs.push(a.join(' ')); orig[k]?.apply(console, a); };
  const reply = (obj, extra = {}) => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }], stop_reason: 'end_turn', ...extra });
  const GOOD = { corrected: 'Could you send me the report?', edits: [{ from: 'Send me', to: 'Could you send me', why: 'Так вежливее.', category: 'тон' }], tone: { rating: 'слишком резко', comment: 'Просьба звучит как приказ.' }, tips: ['Начинайте просьбу с Could you…'] };
  const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

  const req = A.buildRequest('Send me the report.', { apiKey: KEY, model: 'claude-haiku-5-5' }, 'начальнику');
  const rb = JSON.parse(req.init.body);
  check(req.url === 'https://api.anthropic.com/v1/messages' && req.init.method === 'POST', 'POST на api.anthropic.com/v1/messages');
  check(req.init.headers['x-api-key'] === KEY && req.init.headers['anthropic-version'] === '2023-06-01' && req.init.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'нужные заголовки');
  check(!req.url.includes(KEY) && !req.url.includes('sk-ant') && !req.init.body.includes(KEY), 'ключ только в заголовке: ни в адресе, ни в теле');
  check(rb.model === 'claude-haiku-5-5' && A.buildRequest('x', {}).init.body.includes('claude-sonnet-5-5') && A.MODELS.length === 2, 'модель по умолчанию Sonnet 5.5, можно выбрать Haiku 5.5');
  check(rb.messages[0].content.includes('Send me the report.') && rb.messages[0].content.includes('начальнику') && rb.system.includes('JSON') && rb.system.includes('RUSSIAN'), 'в запросе текст, адресат и инструкция вернуть JSON с пояснениями по-русски');
  check(A.SETTINGS_KEY === 'english-tutor-settings', 'ключ хранения настроек english-tutor-settings');
  check(A.loadSettings(null).model === 'claude-sonnet-5-5' && A.loadSettings('{мусор').apiKey === '' && A.loadSettings('{"apiKey":" k ","model":"gpt"}').apiKey === 'k' && A.loadSettings('{"apiKey":"k","model":"gpt"}').model === 'claude-sonnet-5-5' && A.loadSettings(JSON.stringify({ apiKey: 'k', model: 'claude-haiku-5-5' })).model === 'claude-haiku-5-5', 'loadSettings: значения по умолчанию, обрезка пробелов, проверка модели');
  check(!A.maskKey(KEY).includes('0123456789') && A.maskKey(KEY).endsWith('cdef'), 'maskKey не показывает ключ целиком');

  const p1 = A.parseReply(reply(GOOD));
  check(p1.corrected === GOOD.corrected && p1.edits.length === 1 && p1.edits[0].category === 'тон' && p1.tone.rating === 'слишком резко' && p1.tips.length === 1, 'parseReply: исправление, правки, тон, советы');
  check(A.parseReply(reply('```json\n' + JSON.stringify(GOOD) + '\n```')).corrected === GOOD.corrected, 'parseReply: JSON в блоке ```');
  check(A.parseReply(reply('Here you go:\n' + JSON.stringify(GOOD) + '\nHope it helps!')).edits.length === 1, 'parseReply: JSON с текстом вокруг');
  const q = A.parseReply(reply({ corrected: 'x', edits: [{ from: 'a', to: 'b', why: 'w', category: 'Grammar' }, { from: 'c', to: 'c', why: 'same' }, { from: 5, to: 'z' }, { from: 'd', to: 'e', why: 'v', category: 'что-то' }], tone: 'ок', tips: ['1', '2', '3', '4', 5] }));
  check(q.edits.length === 2 && q.edits[0].category === 'грамматика' && q.edits[1].category === '' && q.tone.comment === 'ок' && q.tips.length === 3, 'parseReply: категории приводятся к известным, лишнее отбрасывается, советов не больше трёх');
  const expectCode = (fn, code) => { try { fn(); return false; } catch (e) { return e instanceof A.AIError && e.code === code && /[а-яё]/i.test(e.message); } };
  check(expectCode(() => A.parseReply(reply('not json')), 'bad-reply') && expectCode(() => A.parseReply(reply({ edits: [] })), 'bad-reply') && expectCode(() => A.parseReply({ content: [] }), 'bad-reply') && expectCode(() => A.parseReply(null), 'bad-reply') && expectCode(() => A.parseReply(reply(GOOD, { stop_reason: 'max_tokens' })), 'bad-reply'), 'parseReply: мусор, нет corrected, пустой и обрезанный ответ — понятная ошибка');

  const d = A.diffWords('Send me the report today', 'Could you send me the report today');
  check(d.map((x) => x.type).join() === 'del,add,same' || d.some((x) => x.type === 'add'), 'diffWords находит вставки и удаления');
  const d2 = A.diffWords('I want the file', 'Could you send the file');
  check(d2.filter((x) => x.type === 'same').map((x) => x.text).join(' ') === 'the file' && d2.some((x) => x.type === 'del' && x.text.includes('want')) && d2.some((x) => x.type === 'add' && x.text.includes('send')), 'diffWords: общее «the file», замена по словам');
  check(A.diffWords('a b', 'a b').every((x) => x.type === 'same') && A.diffWords('', 'a').length === 1 && A.diffWords('', '').length === 0, 'diffWords: одинаковые, пустые');
  const re = A.diffWords('x y z', 'x q z').map((x) => x.type).join();
  check(re === 'same,del,add,same', `diffWords: замена слова — удаление и вставка (${re})`);

  for (const k of Object.keys(orig)) console[k] = spy(k);
  let calls = [];
  const mock = (res) => async (url, init) => { calls.push({ url, init }); if (typeof res === 'function') return res(url, init); return res; };
  const out = {};
  const settings = { apiKey: KEY, model: 'claude-sonnet-5-5' };
  try {
    out.ok = await A.reviewText('Send me the report.', settings, { fetchImpl: mock(resp(200, reply(GOOD))), audience: 'коллеге' });
    out.codes = {};
    for (const [name, res] of Object.entries({ 401: resp(401, { error: { message: 'invalid x-api-key' } }), 403: resp(403, {}), 404: resp(404, {}), 429: resp(429, {}), 500: resp(500, null), 529: resp(529, {}),
      credit: resp(400, { error: { message: 'Your credit balance is too low' } }), 400: resp(400, { error: { message: 'bad thing' } }), 413: resp(413, {}), json: resp(200, { content: [{ type: 'text', text: 'oops' }] }) })) {
      try { await A.reviewText('Hello', settings, { fetchImpl: mock(res) }); out.codes[name] = 'нет ошибки'; } catch (e) { out.codes[name] = [e.code, e.message]; }
    }
    try { await A.reviewText('Hello', settings, { fetchImpl: mock(() => { throw new TypeError('Failed to fetch'); }) }); } catch (e) { out.codes.network = [e.code, e.message]; }
    try { await A.reviewText('Hello', settings, { timeoutMs: 20, fetchImpl: (u, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))) }); } catch (e) { out.codes.timeout = [e.code, e.message]; }
    for (const [name, args] of Object.entries({ nokey: ['Hello', { apiKey: '' }], badkey: ['Hello', { apiKey: 'ключ ' + KEY }], empty: ['   ', settings], long: ['x'.repeat(A.MAX_CHARS + 1), settings] })) {
      const before = calls.length;
      try { await A.reviewText(args[0], args[1], { fetchImpl: mock(resp(200, reply(GOOD))) }); out.codes[name] = 'нет ошибки'; } catch (e) { out.codes[name] = [e.code, e.message, calls.length === before]; }
    }
  } finally { Object.assign(console, orig); }
  check(out.ok.corrected === GOOD.corrected && out.ok.diff.some((x) => x.type !== 'same') && out.ok.edits.length === 1, 'reviewText: возвращает исправление, правки и diff');
  check(calls[0].url === A.API_URL && calls[0].init.headers['x-api-key'] === KEY && !calls[0].url.includes(KEY) && JSON.parse(calls[0].init.body).messages[0].content.includes('коллеге'), 'reviewText: один запрос с ключом в заголовке');
  const exp = { 401: 'auth', 403: 'auth', 404: 'model', 429: 'rate', 500: 'server', 529: 'server', credit: 'billing', 400: 'bad-request', 413: 'too-long', json: 'bad-reply', network: 'network', timeout: 'timeout', nokey: 'no-key', badkey: 'bad-key', empty: 'empty', long: 'too-long' };
  const wrong = Object.entries(exp).filter(([k, c]) => !Array.isArray(out.codes[k]) || out.codes[k][0] !== c || !/[а-яё]/i.test(out.codes[k][1]));
  check(wrong.length === 0, wrong.length ? `ошибки сети и ключа: ${wrong.map(([k]) => `${k} → ${JSON.stringify(out.codes[k])}`).join('; ')}` : 'ошибки ключа, лимитов, сети, времени и ответа — понятным текстом по-русски');
  check(['nokey', 'badkey', 'empty', 'long'].every((k) => out.codes[k][2] === true), 'без ключа, с плохим ключом, пустым или слишком длинным текстом запрос не отправляется');
  check(!logs.some((l) => l.includes(KEY) || l.includes('sk-ant')), 'ключ не попадает в консоль');
  check(Object.values(out.codes).every((v) => !Array.isArray(v) || !v[1].includes(KEY)), 'ключ не попадает в тексты ошибок');

  // ---------------- история и частые ошибки ----------------
  console.log('письма: история');
  check(S.HISTORY_KEY.startsWith('english-tutor-') && S.DRAFTS_KEY.startsWith('english-tutor-') && S.HISTORY_MAX === 20, 'ключи хранения с префиксом english-tutor-, лимит 20');
  let hist = [];
  for (let i = 0; i < 25; i++) hist = S.addHistory(hist, `Text number ${i}, informations.`, W.analyze(`Text number ${i}, informations.`), 1000 + i);
  check(hist.length === 20 && hist[0].text.includes('24') && hist[19].text.includes('5,'), 'в истории последние 20 текстов, новые первыми');
  const same = S.addHistory(hist, hist[0].text, W.analyze(hist[0].text), 5000);
  check(same.length === 20 && same[0].at === 5000, 'повторная проверка того же текста не дублирует запись');
  check(JSON.stringify(S.loadHistory(JSON.stringify(hist))) === JSON.stringify(hist) && S.loadHistory('мусор').length === 0 && S.loadHistory('[{"x":1},null,{"text":"a","counts":{}}]').length === 1, 'loadHistory: круговой обмен, мусор отбрасывается');
  const fq = S.frequentMistakes(hist);
  check(fq.length >= 1 && fq[0].id === 'plural-uncountable' && fq[0].checks === 20 && fq[0].total === 20 && /[а-яё]/i.test(fq[0].title), 'frequentMistakes: «informations» — самая частая ошибка');
  let h2 = S.addHistory([], 'We need ASAP help.', W.analyze('We need ASAP help.'));
  check(S.frequentMistakes(h2).length === 0, 'одна проверка — ещё не «частая» ошибка');
  h2 = S.addHistory(h2, 'Please reply ASAP, thanks.', W.analyze('Please reply ASAP, thanks.'));
  check(S.frequentMistakes(h2).every((f) => f.level !== 'tip'), 'советы в частые ошибки не попадают');
  const dr = S.setDraft({}, 'check', 'Hello');
  check(S.setDraft(dr, 'check', '').check === undefined && S.loadDrafts(JSON.stringify(dr)).check === 'Hello' && Object.keys(S.loadDrafts('[1]')).length === 0, 'черновики: запись, удаление пустого, мусор');

  // ---------------- офлайн-кэш ----------------
  console.log('письма: офлайн-кэш');
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const assets = [...(sw.match(/const ASSETS = \[([\s\S]*?)\];/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const f of ['css/letters.css', 'js/letters-ui.js', 'js/writecheck.js', 'js/ai.js', 'js/store.js', 'js/data/letters.js']) check(assets.includes(f), `${f} есть в ASSETS`);
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  check(html.includes('css/letters.css') && html.includes('id="check"') && html.includes('id="settings"') && readFileSync(join(ROOT, 'js/tracks.js'), 'utf8').includes("'#/check'") && html.includes('href="#/settings"'), 'index.html: экраны проверки и настроек, пункты на главном экране, стили');

  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = await run();
  console.log(f ? `\n${f} ошибок` : '\nВсё в порядке');
  process.exit(f ? 1 : 0);
}
