// Пояснение не утверждает неверного: верные ответы не из списка не получают «нужно / лишнее», настоящие ошибки — получают причину.
import * as A from '../js/answer-check.js';
import { coachInfo } from '../js/answer-diag.js';

/** «урок:шаг» или начало русского задания | ответ ученика */
const CORRECT = `followup:12|I am writing to remind you about my email from Monday.
followup:12|I wanted to remind you of my email from Monday.
followup:12|I am writing with a reminder about my Monday email.
meeting:13|Sadly, I will need to move our meeting to next week.
meeting:13|Unfortunately, I must postpone the meeting until next week.
meeting:13|Unfortunately, I have to push the meeting back to next week.
decline:12|Sadly, we are unable to accept your offer.
decline:12|Unfortunately, we are not in a position to accept your offer.
disagree:13|It may be worth considering another option.
disagree:13|Maybe we should think about a different option.
disagree:13|Perhaps another option is worth considering.
escalate:12|The issue has been unresolved for three days now.
escalate:12|The problem has remained unsolved for the past three days.
clarify:13|Am I right that the deadline is on Friday?
clarify:13|Do I understand it right that Friday is the deadline?
thanks:12|Thank you so much for all your help on this project.
thanks:12|Many thanks for the help with the project.
chat:13|I am in a meeting at the moment. I will get back to you later.
chat:13|I'm in the middle of a meeting, so I will answer you later.
g-weekend:12|We drove out to the lake at the weekend.
g-weekend:12|At the weekend we went to the lake.
g-wishes:11|Happy birthday! All the best to you.
g-chat:12|That sounds great, count me in.
g-dining:11|Could we get the bill, please?
g-dining:11|May I have our check, please?
g-health:12|I need some medicine for my allergy.
g-health:12|I need something to help with my allergies.
g-connectors:11|Honestly, I am not completely sure.
g-connectors:11|To tell you the truth, I'm not so sure.
g-culture:12|I appreciate your honesty, thank you.
g-culture:12|Thanks for your honesty, I really appreciate it.
g-smalltalk-keep:11|And how about yourself?
Не хочу поднимать|I don't want to make a big fuss, but could you keep the noise down after ten?
Не хочу поднимать|I don't want to cause a fuss, but could you be a bit quieter after ten?
Давай разберёмся|Let's figure out who is responsible for what.
Давай разберёмся|Let's work out who is doing what.
Эти авокадо|These avocados are not ripe yet. Are there any others?
У нас столик|We have a table booked for seven under the name Reed.
У нас столик|We've got a reservation at seven o'clock under the name of Reed.
Приходи к пяти|Come by at five and we can cook together.
Мы не успеем|We'll miss the connection if our flight is delayed.
Можно осмотреть|May I check the car over before I pick it up?
Не подскажете|Excuse me, do you know how I can get to the station?
Я неважно себя|I haven't been feeling very well for the past three days.
Можно принимать|Is it okay to take this on an empty stomach?
Давай не терять|Let's stay in contact.
Спасибо, что не забываешь|Thank you for thinking about me, but I won't be able to come.
Желаю тебе скорейшего|I hope you get well soon.
Желаю тебе скорейшего|Wishing you a quick recovery.
Я чувствую, что меня|I feel I've been ripped off: this is a faulty product.
Ноутбук ещё|The laptop is still covered by the warranty, so repairs should be free.
В нашем районе|The power has been out in our neighborhood for three hours.
В нашем районе|We have had no electricity in our area for three hours now.
Мой диван|My sofa got soaked from a burst pipe.
Я потянула|I've pulled a muscle, so I'm going to have to miss the game.
Эта книга|This book is so gripping that you won't be able to put it down.
Прогноз обещает|The forecast is calling for heavy rain this afternoon.
Мою зарплату|My salary is paid into my account, but the transfer is still being processed.
request:12|Would you mind sending me the report by Friday?
request:12|Can you please get the report to me before Friday?
request:13|I would be grateful if you could confirm you received it.
delay:12|Sorry for the late reply.
delay:12|I am sorry it took me so long to reply.
feedback:13|Could you give me some feedback on the report?
intro:13|Let me introduce my colleague Anna to you.
g-travel:12|How long will it take to get to the airport?
g-home:12|I'm calling because my internet isn't working.
meeting:12|Let's meet up on Thursday in the morning.
request:12|Please send me the report before Friday.
request:12|Could you please email me the report by Friday?
followup:13|Have you had a chance to go through our proposal?
followup:13|Did you get a chance to review our proposal?
delay:13|You will have the new schedule from us by Wednesday.
delay:13|We'll be sending you an updated schedule by Wednesday.
decline:13|Thanks for inviting me, but I can't attend.
disagree:12|I understand your point, but I don't completely agree.
feedback:12|I really liked the way your presentation was structured.
feedback:13|Would you mind giving me feedback on my report?
escalate:13|Could you please look into this matter urgently?
intro:13|I'd like you to meet my colleague Anna.
thanks:13|Working with you has been a pleasure.
chat:12|Could you send the file to me, please?
g-smalltalk-start:12|Is this your first time here?
g-weekend:11|What are you doing this weekend?
g-colleagues:12|Shall we have lunch together?
g-travel:11|I booked a room under the name Ivanov.
g-dining:12|I'd like to return this and get my money back.
g-home:11|The heating in our flat isn't working.
g-health:11|My head has been hurting for two days.
g-connectors:12|Incidentally, did you see the email from yesterday?
meeting:12|How about meeting on Thursday morning?
clarify:12|Could you clarify what you mean exactly?`;
const ERRORS = `request:12|Could you send me report by Friday?
request:13|I would appreciate it if you could to confirm receipt.
followup:12|I am writing to follow up my email from Monday.
followup:12|I am writing to follow up on my email from the Monday.
meeting:13|Unfortunately, I have to reschedule the meeting on next week.
meeting:13|Unfortunately, I have to reschedule meeting for next week.
meeting:13|Unfortunately, I have reschedule the meeting for next week.
delay:12|I apologize for delay in replying.
delay:12|I apologize for the delay in reply.
delay:12|I apologize the delay in replying.
decline:12|Unfortunately, we will not be able accept your offer.
decline:12|Unfortunately, we will not can accept your offer.
disagree:13|Perhaps we should to consider another option.
disagree:13|Perhaps we should considering another option.
disagree:13|Perhaps we should consider other option.
disagree:12|I see your point, but I am not quite agree.
feedback:13|Could you give me a feedback on my report?
feedback:13|Could you give me feedbacks on my report?
feedback:12|I liked structure of your presentation.
escalate:12|The problem has been unresolved since three days.
escalate:13|Please look on this issue urgently.
clarify:12|Could you clarify what exactly do you mean?
clarify:13|Do I understand correct that the deadline is Friday?
clarify:13|Do I understand correctly that deadline is Friday?
intro:12|Let me to introduce myself. I am the head of sales.
thanks:12|Thank you very much for your help with project.
thanks:12|Thank you very much for your help in the project.
thanks:13|It was a pleasure to working with you.
thanks:13|It was pleasure to work with you.
chat:13|I am on a meeting right now. I will reply later.
chat:13|I am in meeting right now. I will reply later.
g-weekend:12|We went on the lake over the weekend.
g-weekend:12|We went to lake over the weekend.
g-wishes:11|Happy birthday! I wish you all best.
g-travel:12|How long does it take for get to the airport?
g-travel:12|How long does it takes to get to the airport?
g-dining:12|I would like to return this and get refund.
g-health:11|I have a headache since two days.
g-home:12|I am calling because I have problem with my internet.
g-home:12|I am calling because I have a problem in my internet.
g-home:11|The heating in our apartment does not working.
g-connectors:12|By the way, did you saw yesterday's email?
g-culture:12|Thank you for be honest, I appreciate it.
g-colleagues:11|Do you want some coffee? I just heading to the kitchen.
Давай разберёмся|Let's to sort out who does what.
Эти авокадо|This avocados aren't ripe yet. Do you have any others?
У нас столик|We have reservation for seven under Reed.
У нас столик|We have a reservation on seven under Reed.
Мы не успеем|We won't make our connection if the flight will run late.
Не подскажете|Could you tell me how can I get to the station?
Я неважно себя|I've been feeling under the weather since three days.
Можно принимать|Can I take this on empty stomach?
Можно осмотреть|Can I walk around the car before I will take it?
Ноутбук ещё|The laptop is still on warranty, so the repair should be free.
Я потянула|I pulled a muscle, so I'll must sit out the game.
Прогноз обещает|The forecast says there will be a pouring rain after lunch.
Мой диван|My couch got soaked because a burst pipe.
Желаю тебе скорейшего|I wish you speedy recovery.
Спасибо, что не забываешь|Thanks for thinking of me, but I can't to make it.
g-health:12|I need something from allergies.
thanks:12|Thank you very much for help me with the project.
delay:13|We will send you the updated schedule by the Wednesday.
adverbs:12|saw never
gr-future:12|will going to
gr-present:13|start
gr-articles:14|a
gr-prepositions:14|of
request:12|Could you send me the report until Friday?
followup:13|Have you had a chance to look on our proposal?
delay:13|We will send you the updated schedule on Wednesday next.
decline:13|Thank you for the invitation, but I am not able attend.
disagree:12|I see your point, but I not quite agree.
feedback:12|I liked the structure of you presentation.
escalate:13|Please look into this issues urgently.
intro:13|I would like to introduce you with my colleague Anna.
thanks:13|It was a pleasure to work with your.
chat:12|Can you send me file, please?
g-colleagues:12|Let's have a lunch together.
g-travel:11|I have a reservation on the name Ivanov.
g-home:11|The heating in our apartment not working.
g-weekend:11|What are your plans on the weekend?
g-smalltalk-start:12|Have you ever be here before?`;

export default async function run({ check }) {
  console.log('Честные пояснения (test/diag-honest.js)');
  const L = await import('../js/lessons.js'), E = await import('../js/everyday.js');
  await import('../js/words.js');
  const all = [], seen = new Set();
  const walk = (o) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    if (o.goal && o.ru && o.answers) all.push(o);
    Object.values(o).forEach(walk);
  };
  walk({ ...E });
  const answers = (list) => list.split('\n').map((line) => {
    const [id, input] = line.split('|'), [lesson, i] = id.split(':');
    const step = i ? L.lessonById(lesson).steps[i] : all.find((s) => s.ru.startsWith(id));
    return { input, r: A.checkAnswer(step, input) };
  });
  const sure = ({ r }) => !!(r.trap || (r.diag && r.diag.sure !== false && r.diag.say) || (r.diag?.also && r.diag.also.sure !== false));
  const wrongOnly = (list) => list.filter((x) => !x.r.ok && !x.r.near);

  const right = answers(CORRECT), claimed = wrongOnly(right).filter(sure);
  check(right.length >= 60 && !claimed.length, `верных ответов ${right.length} (не из списка ${wrongOnly(right).length}): утверждающих пояснений нет${claimed.map((x) => ` | ${x.input} → ${x.r.trap?.say ?? x.r.diag.say}`).join('')}`);
  const neutral = wrongOnly(right).filter((x) => !/^(В образце|Не совпало)/.test(x.r.diag.say ?? ''));
  check(!neutral.length, `у остальных — только правда об образце${neutral.map((x) => ` | ${x.input} → ${x.r.diag.say}`).join('')}`);
  const bad = answers(ERRORS), named = bad.filter((x) => !x.r.ok && sure(x));
  check(bad.length >= 60 && bad.every((x) => !x.r.ok) && named.length >= 0.85 * bad.length, `настоящие ошибки: конкретная причина у ${named.length} из ${bad.length}`);

  // доводка: чужое подлежащее, запись ученика, ловушка без «не совпало», противоречие
  const [a, b, c, d] = answers(`g-home:11|The radiators in our apartment aren't working.
Мой диван промок|A burst pipe left my sofa soaked.
clarify:12|What exactly do you mean by that?
thanks:12|I'm really thankful, thank you very much for your help with the project.`);
  const texts = ({ r }) => [r.trap?.say ?? r.diag.say, r.diag.also?.say].filter(Boolean).join(' // ');
  check(!sure(a) && !/Нужна/.test(texts(a)), `согласование при другом подлежащем не утверждаем: ${texts(a)}`);
  check(texts(b) === 'Не совпало с образцом. Сравните с ним свой вариант.', `без противоречий «нет X, а здесь X»: ${texts(b)}`);
  check(c.r.trap && !texts(c).includes('Не совпало') && !String(c.r.diag.say).includes('Не совпало'), `рядом с ловушкой нет «не совпало»: ${texts(c)}`);
  check(!/i am/.test(texts(d)), `слова ученика — как набраны: ${texts(d)}`);
  const typed = answers('thanks:12|Thank you very much, I\'m grateful for your help with the project.')[0];
  check(!/«i am|«i /.test(texts(typed)), `I с заглавной: ${texts(typed)}`);

  // доводка 2: сокращения в кусках образца, -s у глагола, форма вместо вставки, ловушка без повтора
  const C = await import('../js/answer-check.js'), { fragment } = await import('../js/answer-diag.js');
  const steps = [...all, ...L.LESSONS.flatMap((l) => l.steps)].filter((s) => s.answers?.some((x) => /['’](t|m|re|ve|ll|d|s)\b|cannot/i.test(x)));
  const doubled = /n['’]t not|['’]m am|['’]re are|['’]ve have|['’]ll will|['’]d (would|had)|['’]s (is|has|us)\b|cannot not|can['’]t not|won['’]t not/i;
  const bad2 = [];
  let pieces = 0;
  for (const s of steps) for (const x of s.answers) {
    const ops = C.nearest(x, [x]).ops.filter((o) => o.op !== 'skip');
    for (let i = 0; i < ops.length; i++) for (let j = i + 1; j <= ops.length; j++) {
      pieces++;
      const t = fragment(ops, ops.slice(i, j));
      if (doubled.test(t)) bad2.push(t);
    }
  }
  check(steps.length > 20 && pieces > 500 && !bad2.length, `куски образца с сокращениями (${steps.length} шагов, ${pieces} кусков) без повторов${bad2.length ? ': ' + bad2.slice(0, 5).join(' | ') : ''}`);
  const [e, f, g, h] = answers(`Эти авокадо|These avocados still need a few days. Do you have any others?
Прогноз обещает|The forecast say there will be pouring rain after lunch.
Давай разберёмся|Let's sort out who do what.
feedback:13|Could you give me a feedback on my report?`);
  check(!doubled.test(texts(e)) && /aren’t ripe yet/.test(texts(e)), `сокращение один раз: ${texts(e)}`);
  check(sure(f) && /«says», а не «say»/.test(texts(f)), `-s при том же подлежащем: ${texts(f)}`);
  check(/«does», а не «do»/.test(texts(g)), `форма важнее вставки: ${texts(g)}`);
  check(h.r.trap && !h.r.diag.say && !h.r.diag.also, `ловушка без повтора: ${texts(h)} / ${h.r.diag.say ?? ''}`);

  // trust-7: грамматика не сходит за опечатку, и по частям составного слова тоже
  const { typoOk } = await import('../js/answer-diag.js');
  const forgiven = [['carefull', 'carefully'], ['usuall', 'usually'], ['recieve', 'receive'], ['wellknown', 'well-known']];
  const strict = [['germans-speaking', 'german-speaking'], ['tens-year-old', 'ten-year-old'], ['threes-day', 'three-day'], ['walks-ins', 'walk-ins'], ['cos-signer', 'co-signer'],
    ['pages-turner', 'page-turner'], ['reports', 'report'], ['arrived', 'arrive'], ['awaiting', 'waiting'], ['manager', 'manage']];
  check(forgiven.every(([g, w]) => typoOk(g, w)) && !strict.some(([g, w]) => typoOk(g, w)), `опечатка: ${[...forgiven.filter(([g, w]) => !typoOk(g, w)), ...strict.filter(([g, w]) => typoOk(g, w))].map((x) => x.join('→')).join(' ') || 'орфография прощается, грамматика нет'}`);
  // ложные причины на верных ответах: вариант того же задания, перестановка обстоятельств, превосходная степень
  const one = (accept, answers, input) => { const r = C.checkAnswer({ goal: 'translate', ru: 'x', answers, accept }, input); return r.ok ? null : r.trap?.say ?? (r.diag.sure === false ? null : r.diag.say); };
  const claims = [
    one(['we will discuss salary [later|tomorrow]', 'we will discuss the salary soon'], ['We will discuss salary later.'], 'We will discuss the salary later.'),
    one([], ['We met at the conference last month.'], 'Last month at the conference we met.'),
    one([], ['I met her at the conference last month.'], "I met her at last month's conference."),
    one([], ['The first weeks were the hardest.'], 'The first weeks were hardest.'),
    one([], ['How long have you been here?'], 'For how long have you been here?'),
    one([], ['Never accept lower wages.'], "Don't accept lower pay."),
  ].filter(Boolean);
  check(!claims.length, `без ложных причин на верных ответах${claims.length ? ': ' + claims.join(' | ') : ''}`);

  // trust-7b: множественное без артикля, согласование с чужим подлежащим, обстоятельство времени, существительное после is / the
  const more = [
    one([], ['Do not agree to a lower rate.'], 'Do not agree to lower rates.'),
    one([], ['Explain the policy to the new employee.'], 'Explain the policy to new employees.'),
    one([], ["It's the people that make this job interesting."], "It's the team that makes this job interesting."),
    one([], ['Yesterday I got an email from the bank.'], 'I got an email yesterday from the bank.'),
    one([], ['All I want is to sleep.'], 'All I want is sleep.'),
    one([], ['Who did the interview?'], 'Who did the interviewing?'),
  ].filter(Boolean);
  check(!more.length, `ещё без ложных причин${more.length ? ': ' + more.join(' | ') : ''}`);

  // trust-10: the opportunity to, is в придаточном, still перед not, in warranty; ловушка без своего слова
  const still = [
    one([], ['Have you had an opportunity to look at it?'], 'Have you had the opportunity to look at it?'),
    one([], ['I like the way it was structured.'], 'I like the way it is structured.'),
    one([], ['The problem is still not solved.'], 'The problem still is not solved.'),
    one([], ['The laptop is under warranty.'], 'The laptop is in warranty.'),
  ].filter(Boolean);
  check(!still.length, `trust-10 без ложных причин${still.length ? ': ' + still.join(' | ') : ''}`);
  const trapped = (answers, trap, say, input) => C.checkAnswer({ goal: 'translate', ru: 'x', answers, traps: [{ answers: [trap], say }] }, input).trap;
  const back = ['I would like to return this and get a refund.', 'I would like to return this back and get a refund', 'Return уже значит «вернуть»: back лишнее.'];
  check(!trapped([back[0]], back[1], back[2], 'I would like to bring this back and get a refund.') && trapped([back[0]], back[1], back[2], 'I want to returned this back and get a refund.'),
    'ловушка по месту расхождения молчит, когда в ответе нет слова, на котором она построена');

  const unsure = right.find((x) => !x.r.ok && !x.r.near && !x.r.trap);
  check(coachInfo(unsure.r).unsure === true && !('kind' in coachInfo(unsure.r)) && !('unsure' in coachInfo(named.find((x) => !x.r.trap).r)), 'тренеру: unsure без kind; у доказанной причины флага нет');
}
