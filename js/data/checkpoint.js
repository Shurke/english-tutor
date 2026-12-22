// Банк ежемесячной контрольной (#/checkpoint): три варианта A, B, C. В уроках эти задания не встречаются (проверяет test/checkpoint.js).
// В каждом варианте: 10 transform, 10 cloze, 10 wordform, один текст (250–350 слов) и 5 вопросов к нему.
// Уровень C1, деловой контекст, американский английский. Формат заданий с вводом — как в js/data/input-kit.js.
import { transform as T, cloze as C, wordform as W } from './input-kit.js';

/**
 * Вопрос к тексту: один верный вариант из четырёх. kind — что проверяет вопрос: detail (факт из текста),
 * implied (скрытый смысл) или tone (тон и цель). at — место верного ответа среди вариантов (0–3).
 */
const Q = (kind, text, right, wrong, at, note) => {
  const options = wrong.slice();
  options.splice(at, 0, right);
  return { kind, text, options, answer: at, note };
};

const A = {
  transform: [
    T('I regret not accepting their offer earlier.', 'wish', 'I', 'their offer earlier.', ['wish I had accepted'],
      'Сожаление о прошлом: I wish + Past Perfect (wish I had accepted).',
      { accept: ['wish I had [accepted|taken]', 'wish that I had accepted'],
        traps: [{ answers: ['wish I would have accepted', 'wish I accepted'], say: 'О прошлом после wish нужен Past Perfect.' }] }),
    T('It was a mistake to launch the product without testing it.', 'should', 'We', 'the product without testing it.',
      ['should not have launched', 'should never have launched'],
      'Упрёк за прошлое действие: should not have + третья форма глагола (launched).',
      { accept: ['should [not|never] have [released|introduced|rolled out]'],
        traps: [{ answers: ['should not launch', 'should not had launched'], say: 'Упрёк о прошлом: should not have + третья форма.' }] }),
    T('People say that the CEO will step down next year.', 'said', 'The CEO', 'step down next year.', ['is said to'],
      'Безличное сообщение о том, что говорят: subject + is said to + инфинитив.',
      { accept: ['is said to [be going to|be about to|be planning to|be preparing to]'],
        traps: [{ answers: ['is said that'], say: 'После The CEO is said не ставят that: дальше идёт инфинитив.' }] }),
    T('The deadline was so tight that we could not review the draft.', 'such', 'It was', 'that we could not review the draft.',
      ['such a tight deadline'],
      'So + прилагательное превращается в such + a + прилагательное + существительное: such a tight deadline.',
      { near: [{ answers: ['so tight a deadline'], say: 'Очень книжный и верный вариант, но используйте ключевое слово.' }],
        traps: [{ answers: ['such tight deadline', 'so tight deadline'], say: 'Deadline — исчисляемое: нужен артикль.' }] }),
    T('As soon as we finished the call, the client phoned again.', 'hardly', '', 'when the client phoned again.',
      ['hardly had we finished the call'],
      'Hardly в начале предложения требует инверсии: Hardly had we finished…, when…',
      { ask: 'Начните с hardly.',
        accept: ['hardly had we [finished|ended|completed] [the|our] call', 'hardly had we hung up'],
        near: [{ answers: ['we had hardly [finished|ended|completed] [the|our] call'], say: 'Так тоже верно, но здесь тренируем порядок, когда hardly стоит первым.' }],
        traps: [{ answers: ['hardly we had finished the call'], say: 'После hardly в начале нужен порядок как в вопросе.' }] }),
    T('The IT team will install the new software for us on Monday.', 'have', 'We', 'the new software installed on Monday.',
      ['will have', 'are going to have'],
      'Каузатив: have + дополнение + третья форма глагола (have the software installed): работу делает кто-то другой.',
      { accept: ['shall have'],
        near: [{ answers: ['are having', 'will be having'], say: 'Так тоже можно, но используйте ключевое слово в той форме, что дана.' }] }),
    T('The manager said, “I did not approve the transfer.”', 'denied', 'The manager', 'the transfer.',
      ['denied approving', 'denied having approved'],
      'После deny идёт герундий: denied approving или denied having approved.',
      { accept: ['denied ever [approving|having approved]'],
        near: [{ answers: ['denied [that|] [he|she|they] [had|] approved'], say: 'Это верно, но здесь тренируем конструкцию с -ing после denied.' }],
        traps: [{ answers: ['denied to approve'], say: 'После deny не бывает инфинитива.' }] }),
    T('If the shipment had arrived on time, we would have met the deadline.', 'had', '', 'on time, we would have met the deadline.',
      ['had the shipment arrived'],
      'Условие в прошлом без if: Had + подлежащее + третья форма (Had the shipment arrived…).',
      { ask: 'Скажите то же без if: начните с had.',
        near: [{ answers: ['if the shipment had arrived'], say: 'Верно, но попробуйте обойтись без if.' }] }),
    T('You can access the file only if you have a password.', 'unless', 'You', 'you have a password.',
      ['cannot access the file unless'],
      'Only if = не… unless: You cannot access the file unless you have a password.',
      { accept: ['cannot [open|gain access to] the file unless', 'will not be able to access the file unless', 'are [not able|unable] to access the file unless'],
        traps: [{ answers: ['can access the file unless'], say: 'Получается обратный смысл: нужно отрицание.' }] }),
    T('We did not expect the quarterly results to be so weak.', 'surprise', 'The weak quarterly results', 'us.',
      ['came as a surprise to', 'were a surprise to'],
      'Устойчивое выражение: come as a surprise to somebody.',
      { accept: ['came as [a|a big|a complete|a real] surprise to', 'were [a big|a complete|a real] surprise to', 'have come as a surprise to', 'have been a surprise to'],
        near: [{ answers: ['did [really|] surprise'], say: 'Так тоже верно, но здесь тренируем выражение с существительным surprise.' }],
        traps: [{ answers: ['were surprise to', 'came as surprise to'], say: 'Surprise здесь с артиклем.' }] }),
  ],
  cloze: [
    C('The new policy will take ___ from the first of January.', ['effect'], 'Take effect — «вступать в силу».',
      { traps: [{ answers: ['place'], say: 'Take place — «происходить», а не «вступать в силу».' }] }),
    C('Not only ___ the report contain errors, it was also two weeks late.', ['did'],
      'После Not only в начале предложения идёт инверсия: did the report contain.',
      { sentenceRu: 'Мало того что в отчёте были ошибки, его ещё и сдали на две недели позже.',
        near: [{ answers: ['does'], say: 'Грамматически возможно, но речь о прошлом: ошибки были в отчёте, когда его сдали.' }] }),
    C('She is highly regarded ___ her ability to negotiate under pressure.', ['for'], 'Be regarded for — ценят за что-то.'),
    C('I would appreciate it if you ___ send me the final figures by noon.', ['could', 'would'],
      'Вежливая просьба: I would appreciate it if you could / would + глагол.',
      { near: [{ answers: ['can', 'will'], say: 'Так говорят, но в вежливой просьбе после I would appreciate it if нужна более мягкая форма.' }] }),
    C('By the time the new CEO arrives, we will ___ completed the restructuring.', ['have'],
      'Future Perfect: will have + третья форма (will have completed): к моменту в будущем всё уже сделано.'),
    C('The proposal was rejected on the ___ that it was too expensive.', ['grounds', 'basis'],
      'On the grounds that — «на том основании, что».',
      { sentenceRu: 'Предложение отклонили на том основании, что оно слишком дорогое.', accept: ['ground'] }),
    C('Hardly ___ the meeting started when the fire alarm went off.', ['had'],
      'Hardly… when требует Past Perfect с инверсией: Hardly had the meeting started.'),
    C('Had I known about the problem earlier, I ___ have acted differently.', ['would', 'could', 'might'],
      'Третье условное без if: Had I known…, I would have acted.',
      { sentenceRu: 'Если бы я знал о проблеме раньше, я бы действовал иначе.',
        near: [{ answers: ['should'], say: 'Так пишут в официальном британском английском, в американском здесь другое слово.' }] }),
    C('We are not in a position to comment ___ the ongoing investigation.', ['on', 'about'], 'Comment on — комментировать что-то.',
      { accept: ['upon'] }),
    C('The manager insisted that the report ___ submitted by Friday.', ['be'],
      'После insist that в официальном американском английском — сослагательное наклонение: be submitted (без -s и без was).',
      { near: [{ answers: ['is', 'was', 'gets'], say: 'Британцы так пишут, но здесь тренируем американское сослагательное после требования: be, без времени и лица.' }] }),
  ],
  wordform: [
    W('Her ___ to detail made her an excellent auditor.', 'ATTEND', ['attention'], 'Attend → attention: суффикс -tion, пишется attention.',
      { accept: ['attentiveness'] }),
    W('The company’s ___ of the market lasted for a decade.', 'DOMINATE', ['dominance', 'domination'], 'Dominate → dominance или domination.'),
    W('It would be ___ to ignore the warning signs.', 'RESPONSIBLE', ['irresponsible'], 'Responsible → irresponsible: приставка ir- перед r.',
      { traps: [{ answers: ['responsible'], say: 'Смысл обратный: нужна приставка.' }] }),
    W('The ___ of the two firms created a market leader.', 'MERGE', ['merger', 'merging'], 'Merge → merger (слияние компаний).'),
    W('The results were ___ with the previous year’s figures.', 'COMPARE', ['comparable'], 'Compare → comparable: прилагательное «сопоставимый».',
      { near: [{ answers: ['compared'], say: 'Так можно, но это форма того же глагола. Образуйте прилагательное.' }] }),
    W('His ___ to criticism surprised the whole team.', 'SENSITIVE', ['sensitivity'], 'Sensitive → sensitivity: суффикс -ity.',
      { accept: ['insensitivity', 'sensitiveness'] }),
    W('The ___ of the schedule allowed us to absorb the delay.', 'FLEXIBLE', ['flexibility'], 'Flexible → flexibility: -ble меняется на -bility.'),
    W('She was ___ praised for her handling of the crisis.', 'WIDE', ['widely'], 'Wide → widely: наречие с -ly.'),
    W('The company is ___ for the quality of its customer service.', 'FAME', ['famous', 'famed'], 'Fame → famous или famed: «известный чем-то».'),
    W('The ___ of the new regulations remain unclear.', 'IMPLY', ['implications'], 'Imply → implications. Глагол remain стоит во множественном числе, значит и существительное — во множественном.',
      { traps: [{ answers: ['implication'], say: 'Глагол remain стоит во множественном числе.' }] }),
  ],
  reading: {
    title: 'Письмо о плане запуска',
    text: `Subject: Follow-up on Thursday’s call

Hi Marcus,

Thanks for walking us through the revised rollout plan on Thursday. I know how much work went into it, and I appreciate the candor about the staffing constraints.

I have now had a chance to review the plan with Priya and with Finance. Our impression is that the timeline is ambitious, though not impossible. The February go-live depends on three things: the vendor delivering the integration module by January 15, the pilot group completing training before the holidays, and no further changes to the scope. The first is outside our control, the second is plausible, and the third, as we both know, has not held in the past.

I would therefore suggest that we treat February as a target rather than a commitment, and say so in the update to the executive committee. I would rather they hear about the risks from us now than discover them in March. At the same time, I do not want to give the impression that the team lacks confidence in the plan. It does not, and your work on the pilot has been exactly what we needed.

Could you send me a short list of the decisions you need from us by Wednesday? If there is anything that can be settled before the vendor meeting on the 9th, it would help to have it on the table. Please also note that Daniel will be joining your next status call. He has asked to listen in, not to take over, and I would be grateful if you would make him feel welcome.

I will be traveling next week but will check email in the evenings.

Best regards,
Elena`,
    questions: [
      Q('detail', 'What does Elena suggest telling the executive committee?', 'That February should be treated as a target, and that there are risks',
        ['That the vendor has already missed its deadline and the plan must change', 'That the go-live has been moved to March because of staffing problems', 'That the team no longer believes in the plan and needs more time'], 0,
        'Элена предлагает считать февраль целью, а не обязательством, и сказать комитету о рисках: treat February as a target rather than a commitment.'),
      Q('detail', 'Which of the three conditions does Elena see as outside the team’s control?', 'The vendor delivering the integration module',
        ['The pilot group completing training before the holidays', 'The scope staying unchanged until the launch', 'Finance approving the timeline in January'], 2,
        'О первом условии прямо сказано: The first is outside our control. Первое — поставка модуля вендором.'),
      Q('detail', 'What does Elena ask Marcus to send her by Wednesday?', 'A short list of the decisions he needs from management',
        ['A revised rollout plan with the vendor’s new dates', 'A summary of the vendor’s contract and its penalties', 'A draft of the update for the executive committee'], 1,
        'Просьба в тексте: Could you send me a short list of the decisions you need from us by Wednesday? Нужен краткий список решений, которые Маркусу требуются от руководства.'),
      Q('implied', 'Why does Elena say that the third condition “has not held in the past”?', 'She is tactfully pointing out that scope changes have caused problems before',
        ['She is announcing that the scope will be reduced next quarter', 'She is praising Marcus for keeping the scope under control', 'She is asking Marcus to explain a recent change in scope'], 3,
        'Фраза as we both know, has not held in the past — мягкий намёк: объём работ уже менялся и раньше, и это создавало проблемы. Прямо Маркуса никто не упрекает.'),
      Q('tone', 'Why does Elena explain that Daniel “has asked to listen in, not to take over”?', 'To reassure Marcus that he stays in charge while management follows the project more closely',
        ['To warn Marcus that Daniel will replace him', 'To ask Marcus to train Daniel', 'To explain that Daniel lacks experience'], 0,
        'Руководство хочет видеть ход проекта, но Элена заранее успокаивает Маркуса: он остаётся ответственным, Дэниел только слушает.'),
    ],
  },
};

const B = {
  transform: [
    T('It is not necessary for you to attend the briefing.', 'need', 'You', 'attend the briefing.', ['do not need to', 'need not'],
      'Отсутствие необходимости: do not need to + инфинитив или need not + глагол без to.',
      { accept: ['do not really need to', 'will not need to', 'have no need to'] }),
    T('I am sorry that I did not send the invoice earlier.', 'apologize', 'I', 'the invoice earlier.',
      ['apologize for not sending', 'apologize for not having sent'],
      'После apologize for идёт герундий: apologize for not sending.',
      { accept: ['[must|do] apologize for not sending', 'apologize for [failing to send|having failed to send]'],
        near: [{ answers: ['apologize that I did not send'], say: 'Так тоже можно, но здесь тренируем предлог и -ing после apologize.' }],
        traps: [{ answers: ['apologize for not send'], say: 'После предлога — форма на -ing.' }] }),
    T('The first proposal is more detailed than the second one.', 'less', 'The second proposal', 'the first one.', ['is less detailed than'],
      'Сравнение «меньше»: less + прилагательное + than.',
      { traps: [{ answers: ['is less detailed then'], say: 'В сравнении нужно than, а then значит «тогда».' }] }),
    T('We will continue the project only if the client agrees to the new terms.', 'condition', 'We will continue the project',
      'the client agrees to the new terms.', ['on condition that', 'on the condition that'],
      'Условие в договорном стиле: on (the) condition that + предложение.',
      { accept: ['only on [the|] condition that', 'under the condition that', '[only|] on [the|] condition'],
        traps: [{ answers: ['in condition that', 'with condition that'], say: 'Проверьте предлог перед condition.' }] }),
    T('We found the error only after the audit.', 'until', 'We did not find', 'the audit.',
      ['the error until after', 'the error until'],
      'Только после = не… until: We did not find the error until (after) the audit.',
      { accept: ['the [mistake|problem] until [after|]'] }),
    T('Employees must not use personal devices for work.', 'prohibited', 'Employees', 'using personal devices for work.', ['are prohibited from'],
      'Запрет в официальном стиле: be prohibited from + герундий.',
      { accept: ['are strictly prohibited from', 'have been prohibited from'],
        traps: [{ answers: ['are prohibited to'], say: 'После prohibited — предлог from и -ing.' }] }),
    T('Nobody had told us that the system would be down.', 'informed', 'We', 'that the system would be down.',
      ['had not been informed', 'had never been informed', 'were not informed', 'were never informed'],
      'Пассив: we had not been informed / were not informed (нам не сообщили).',
      { accept: ['had not been informed [in advance|beforehand]', 'were not informed [in advance|beforehand]', 'had not previously been informed', '[had not been|were not] informed by anyone'],
        traps: [{ answers: ['did not informed', 'have not informed'], say: 'Нам сообщают, а не мы: нужен пассив.' }] }),
    T('The manager required all staff to complete the training.', 'made', 'The manager', 'complete the training.', ['made all staff', 'made all the staff'],
      'Make + дополнение + инфинитив без to: made all staff complete.',
      { accept: ['made all of the staff', 'made all [the|] employees', 'made everyone', 'made everybody', 'made all [the|] staff members', 'made [every|each] employee', 'made [every|each] staff member'],
        traps: [{ answers: ['made all staff to', 'made everyone to'], say: 'После make не ставят to.' }] }),
    T('They believe the fire started in the storage room.', 'believed', 'The fire', 'started in the storage room.', ['is believed to have'],
      'Безличный пассив с прошедшим действием: is believed to have + третья форма (to have started).',
      { traps: [{ answers: ['is believed to'], say: 'Пожар уже случился: инфинитив должен показывать прошлое.' }] }),
    T('Can I take a few days off next week?', 'mind', 'Would you', 'a few days off next week?', ['mind if I took', 'mind if I take'],
      'Вежливая просьба: Would you mind if I took…? После would you mind if прошедшее время (took) звучит мягче; if I take тоже говорят.',
      { accept: ['mind if I had', 'mind me taking', 'mind my taking'],
        traps: [{ answers: ['mind if I will take'], say: 'После if не ставят will.' }] }),
  ],
  cloze: [
    C('We apologize for any inconvenience this may have ___.', ['caused', 'created'], 'Cause inconvenience — «доставить неудобства»: have caused.',
      { accept: ['occasioned'] }),
    C('Neither the manager nor the engineers ___ aware of the change.', ['were'],
      'При neither… nor глагол согласуется с ближайшим подлежащим (engineers — множественное число): were.',
      { traps: [{ answers: ['was'], say: 'Глагол согласуется с ближайшим подлежащим — engineers.' }] }),
    C('The negotiations broke ___ after both sides refused to compromise.', ['down', 'off'], 'Break down / break off — «сорваться, прерваться».'),
    C('All applications must be received no ___ than 5 p.m. on Friday.', ['later'], 'No later than — «не позднее».',
      { traps: [{ answers: ['late'], say: 'Нужна сравнительная степень.' }] }),
    C('The figures are ___ to change without notice.', ['subject', 'liable'], 'Subject to change — «могут быть изменены».',
      { sentenceRu: 'Цифры могут быть изменены без предупреждения.',
        near: [{ answers: ['likely', 'bound', 'due', 'apt', 'prone', 'set', 'going', 'open'], say: 'По смыслу подходит, но в официальной оговорке другое слово.' }] }),
    C('It is high time we ___ a decision.', ['made'], 'It is high time + Past Simple: пора было принять решение (make a decision).',
      { sentenceRu: 'Нам давно пора принять решение.',
        accept: ['took', 'reached'],
        traps: [{ answers: ['make'], say: 'После It is high time we глагол стоит в прошедшем времени.' }] }),
    C('The company has been under growing ___ to reduce its carbon emissions.', ['pressure'], 'Be under pressure to + инфинитив — «быть под давлением».'),
    C('No sooner had we signed the contract ___ the client changed the terms.', ['than'], 'No sooner… than: «едва… как».',
      { traps: [{ answers: ['when'], say: 'No sooner сочетается не с when, а с тем же словом, что и сравнения.' }] }),
    C('The CEO, ___ decision it was to close the plant, declined to comment.', ['whose'], 'Притяжательное относительное слово: whose decision (решение которого).',
      { traps: [{ answers: ['who’s'], say: 'Who’s — это who is. Для «чей» пишут иначе.' }] }),
    C('The team is expected to act on its own ___ without waiting for instructions.', ['initiative'], 'On one’s own initiative — «по собственной инициативе».',
      { sentenceRu: 'Ожидается, что команда будет действовать по собственной инициативе, не дожидаясь указаний.',
        near: [{ answers: ['authority', 'judgment'], say: 'Так можно, но здесь тренируем выражение «по собственной инициативе».' }] }),
  ],
  wordform: [
    W('The ___ of the building will be completed by June.', 'RENOVATE', ['renovation'], 'Renovate → renovation: -ate меняется на -ation.'),
    W('We need a more ___ approach to risk management.', 'SYSTEM', ['systematic'], 'System → systematic: «системный, упорядоченный».',
      { accept: ['systemic'] }),
    W('The new hire proved to be remarkably ___.', 'RELY', ['reliable'], 'Rely → reliable: «надёжный».'),
    W('Employees have complained about the lack of ___ in the decision process.', 'TRANSPARENT', ['transparency'], 'Transparent → transparency: -t меняется на -cy.'),
    W('The product’s ___ was damaged by a series of recalls.', 'REPUTE', ['reputation'], 'Repute → reputation: «репутация».'),
    W('They offered a ___ lower price than their competitors.', 'CONSIDER', ['considerably'], 'Consider → considerably: наречие усиливает lower («заметно ниже»).',
      { traps: [{ answers: ['considerable'], say: 'Перед lower нужно наречие.' }] }),
    W('The ___ between the two departments slowed everything down.', 'COMPETE', ['competition'], 'Compete → competition: суффикс -ition.'),
    W('Her ___ to work late every night is admirable.', 'WILLING', ['willingness'], 'Willing → willingness: суффикс -ness.'),
    W('The old system is completely ___ for our needs, so we are replacing it.', 'ADEQUATE', ['inadequate'], 'Adequate → inadequate: приставка in- даёт противоположный смысл.'),
    W('The ___ of the survey surprised even the researchers.', 'FIND', ['findings'], 'Find → findings: «результаты, выводы» — существительное обычно во множественном числе.',
      { accept: ['finding'] }),
  ],
  reading: {
    title: 'Служебная записка о командировках',
    text: `To: All department heads
From: Karen Whitfield, Chief Financial Officer
Subject: Travel and expense guidelines for the next fiscal year

As you know, the company enters the next fiscal year with a clear commitment to controlling discretionary spending. I want to thank everyone for the cooperation shown during the budget review. The savings you identified in the third quarter were significant, and they have allowed us to protect headcount for now.

Effective January 1, the following guidelines will apply to all business travel.

Domestic trips must be approved by the department head at least two weeks in advance. Where a video call can reasonably achieve the same result, we ask that it be considered first. International travel will continue to require approval from my office. Requests will be reviewed on a case-by-case basis, and priority will be given to client-facing trips that are directly tied to revenue.

Attendance at conferences will be limited to one representative per department. Colleagues who attend are expected to share what they learned with their teams within thirty days. Hotel bookings should be made through the company’s travel portal, which has negotiated rates in most major cities.

I recognize that some of these changes will be unwelcome, particularly for teams that rely on in-person contact with customers. Nobody is questioning the value of that work. However, the current market makes it essential that every expense can be clearly justified.

Questions about these guidelines can be directed to Ahmed Rahman in Finance. I would ask that you share this memo with your teams before the end of the month.`,
    questions: [
      Q('detail', 'Who must approve international trips?', 'The office of the Chief Financial Officer',
        ['The head of each department, two weeks in advance', 'Ahmed Rahman, who handles questions in Finance', 'The company’s travel portal, after a video call'], 1,
        'International travel will continue to require approval from my office — то есть от офиса финансового директора.'),
      Q('detail', 'What are colleagues who attend a conference expected to do afterward?', 'Share what they learned with their teams within thirty days',
        ['Submit a written report to Finance within thirty days', 'Book next year’s conferences through the travel portal', 'Present their findings to the executive committee in person'], 0,
        'В тексте: Colleagues who attend are expected to share what they learned with their teams within thirty days. Нужно рассказать об увиденном своей команде.'),
      Q('detail', 'Which trips will receive priority?', 'Client-facing trips tied directly to revenue',
        ['Trips to conferences attended by department heads', 'Trips booked at least two weeks in advance', 'Trips to cities where the company has negotiated rates'], 3,
        'В тексте: priority will be given to client-facing trips that are directly tied to revenue. Приоритет у поездок к клиентам, связанных с выручкой.'),
      Q('implied', 'What does the phrase “protect headcount for now” suggest?', 'Job cuts could still happen if spending is not kept under control',
        ['The company plans to hire more people once costs fall', 'Employees will receive raises if the budget is met', 'Business travel will be cancelled completely next year'], 2,
        'For now («пока что») намекает, что сокращения возможны позже. Экономия позволила сохранить штат лишь пока.'),
      Q('tone', 'What is the purpose of “Nobody is questioning the value of that work. However…”?', 'To acknowledge the concerns of client-facing teams while making clear that the rules will stand',
        ['To invite teams to appeal the new rules if they disagree', 'To apologize for the changes and promise to review them', 'To suggest that the value of the work is now in doubt'], 1,
        'Автор признаёт, что правила неудобны для команд с клиентами, и сразу же с However подтверждает, что правила остаются.'),
    ],
  },
};

const C_ = {
  transform: [
    T('I am sure the delay was caused by a technical fault.', 'must', 'The delay', 'caused by a technical fault.', ['must have been'],
      'Уверенный вывод о прошлом: must have + третья форма (must have been caused).',
      { accept: ['must [certainly|surely|definitely] have been'],
        traps: [{ answers: ['must be', 'must has been'], say: 'Вывод о прошлом: must have + третья форма.' }] }),
    T('He almost never comments on his colleagues’ work.', 'rarely', '', 'on his colleagues’ work.', ['rarely does he comment'],
      'Rarely в начале предложения вызывает инверсию: Rarely does he comment (глагол без -s).',
      { ask: 'Начните с rarely.',
        accept: ['rarely if ever does he comment', 'very rarely does he comment'],
        near: [{ answers: ['he [very|] rarely comments'], say: 'Так тоже верно, но здесь тренируем порядок, когда rarely стоит первым.' }],
        traps: [{ answers: ['rarely he comments', 'rarely does he comments'], say: 'Нужен вопросительный порядок: does + подлежащее + начальная форма.' }] }),
    T('People expect interest rates to fall next year.', 'expected', 'Interest rates', 'fall next year.', ['are expected to'],
      'Безличная конструкция: subject + be expected to + инфинитив.',
      { accept: ['are [widely|generally] expected to'],
        traps: [{ answers: ['are expected'], say: 'После expected нужно to.' }] }),
    T('The lack of communication caused most of the problems.', 'was', '', 'that caused most of the problems.', ['it was the lack of communication'],
      'Выделение подлежащего: It was + выделяемое слово + that…',
      { ask: 'Выделите причину: дело было именно в ней.',
        accept: ['it was [a|] lack of communication'],
        near: [{ answers: ['there was [a|] lack of communication'], say: 'Так тоже верно, но здесь тренируем выделение причины: начните с it.' }] }),
    T('I realized how serious the problem was only after the audit.', 'only', 'It was', 'I realized how serious the problem was.', ['only after the audit that'],
      'Расщеплённое предложение: It was only after… that…',
      { ask: 'Выделите момент, когда это стало понятно.',
        accept: ['only once the audit was [over|completed|finished] that', 'only after the audit was [over|completed|finished] that', 'only following the audit that', 'only when the audit was [over|completed|finished] that'],
        traps: [{ answers: ['only after the audit'], say: 'В расщеплённом предложении после выделенной части нужно that.' }] }),
    T('I would prefer you not to share the draft yet.', 'rather', 'I would', 'share the draft yet.', ['rather you did not', 'rather you do not'],
      'Would rather + подлежащее + Past Simple: I would rather you did not…',
      { accept: ['rather you did not', 'rather you not'] }),
    T('However hard we try, we cannot meet that deadline.', 'matter', 'No', 'we try, we cannot meet that deadline.', ['matter how hard'],
      'No matter how hard = however hard: «как бы сильно мы ни старались».',
      { accept: ['matter how much'],
        traps: [{ answers: ['matter how hardly', 'matter what hard'], say: 'После no matter — how и прилагательное или наречие hard.' }] }),
    T('We should start looking for a new supplier now.', 'time', 'It is', 'we started looking for a new supplier.', ['high time', 'about time'],
      'It is (high / about) time + Past Simple: давно пора начать.',
      { accept: ['time', '[high|about|] time that'] }),
    T('She was so tired that she could not finish the presentation.', 'too', 'She', 'finish the presentation.', ['was too tired to'],
      'Too + прилагательное + to + инфинитив: слишком… чтобы.',
      { accept: ['was [far|much] too tired to', 'felt too tired to'],
        traps: [{ answers: ['was so tired to', 'was too tired for'], say: 'Конструкция: too + прилагательное + to.' }] }),
    T('Sales rose by five percent in March.', 'rise', 'There was', 'in sales in March.',
      ['a five percent rise', 'a five-percent rise', 'a 5 percent rise', 'a 5% rise'],
      'Глагол превращается в существительное: There was a five percent rise in sales.',
      { accept: ['a rise of [five percent|5%|5 percent|five per cent]', 'a [five per cent|5 per cent] rise'],
        traps: [{ answers: ['five percent rise', '5% rise'], say: 'Rise исчисляемое: нужен артикль.' }] }),
  ],
  cloze: [
    C('The manager is responsible ___ overseeing the whole project.', ['for'], 'Be responsible for + герундий.',
      { traps: [{ answers: ['of'], say: 'Responsible сочетается с другим предлогом.' }] }),
    C('The board approved the plan, ___ the objections of two members.', ['despite', 'notwithstanding'], 'Despite + существительное: «несмотря на».',
      { sentenceRu: 'Совет директоров одобрил план, несмотря на возражения двух своих членов.',
        accept: ['over', 'against', 'overriding', 'overruling'] }),
    C('I would have called you earlier if I ___ known it was urgent.', ['had'], 'Третье условное: if + Past Perfect (had known), would have + третья форма.'),
    C('This is the client ___ we have worked with for over ten years.', ['whom', 'that', 'who'], 'Относительное местоимение в роли дополнения: whom или that (who в разговорной речи).'),
    C('The project is already behind schedule, and the weather has made matters ___.', ['worse'], 'Make matters worse — «усугубить положение».'),
    C('We would like to take this opportunity to thank you ___ your continued support.', ['for'], 'Thank somebody for something: благодарить за что-то.'),
    C('It goes ___ saying that every figure must be verified before publication.', ['without'], 'It goes without saying — «само собой разумеется».'),
    C('Under no circumstances ___ employees share their login details.', ['should', 'must', 'may', 'can'],
      'После Under no circumstances идёт инверсия: should (must, may) employees share.',
      { sentenceRu: 'Сотрудники ни при каких обстоятельствах не должны сообщать свои данные для входа.',
        accept: ['shall', 'will', 'would'],
        near: [{ answers: ['do'], say: 'Это уже констатация, а не правило. Нужен модальный глагол.' }] }),
    C('The tenants were given a month’s notice to ___ the premises.', ['vacate', 'leave'], 'Vacate the premises — «освободить помещение».',
      { sentenceRu: 'Жильцам дали месяц, чтобы освободить помещение.',
        accept: ['quit', 'clear'] }),
    C('We should not take their silence ___ granted.', ['for'], 'Take something for granted — «считать само собой разумеющимся».'),
  ],
  wordform: [
    W('The ___ of the two proposals made the choice difficult.', 'SIMILAR', ['similarity', 'similarities'], 'Similar → similarity: суффикс -ity.'),
    W('The CEO’s ___ remarks angered investors.', 'CARE', ['careless'], 'Care → careless: суффикс -less («без»).',
      { accept: ['uncaring'] }),
    W('Mr. Alvarez has been appointed ___ director of the division.', 'EXECUTE', ['executive'], 'Execute → executive: executive director — «исполнительный директор».'),
    W('The company was fined for the ___ disposal of chemical waste.', 'LEGAL', ['illegal'], 'Legal → illegal: приставка il- перед l.'),
    W('The two sides reached a ___ agreement after long talks.', 'SATISFY', ['satisfactory', 'satisfying'], 'Satisfy → satisfactory (удовлетворительный).'),
    W('An ___ number of complaints forced the company to act.', 'INCREASE', ['increasing', 'increased'], 'Increase → increasing: «растущее число».'),
    W('The ___ of the old system will be gradual.', 'REPLACE', ['replacement'], 'Replace → replacement: суффикс -ment.'),
    W('There is a strong ___ between sleep and productivity.', 'CONNECT', ['connection'], 'Connect → connection: суффикс -ion.'),
    W('She spoke ___ about the risks involved.', 'FRANK', ['frankly'], 'Frank → frankly: наречие с -ly.'),
    W('The ___ of our supplier delayed the delivery.', 'BANKRUPT', ['bankruptcy'], 'Bankrupt → bankruptcy: суффикс -cy.'),
  ],
  reading: {
    title: 'Письмо с отказом',
    text: `Dear Ms. Okafor,

Thank you for the detailed proposal your team submitted on November 12 and for the time you spent presenting it to our leadership group. We were impressed by the thought behind it, and several of our colleagues commented on the clarity of your presentation.

After careful consideration, we have decided not to proceed with the engagement at this time. This was not an easy decision. The strengths of your firm are well known to us, and we have no concerns about the quality of the work you would deliver. Our decision reflects a different set of priorities for the coming year, in particular the need to keep the first phase of the project within the budget approved by our board.

I should add that your fee structure, while competitive for a project of this scope, assumed a level of external support that we are not currently in a position to commit to. We would be open to revisiting the discussion if the scope were to change. Should that happen, I would be glad to ask my colleagues to reconnect with you.

Please do not take this letter as a reflection on your team’s work. We have already recommended your firm to two partner organizations that are looking for similar expertise, and we hope to find another opportunity to work together in the future. Please also pass on our thanks to Mr. Patel, who answered our many questions so patiently.

I would be grateful if you could treat the details of our budget as confidential.

With best regards,
Daniel Brooks
Director of Operations, Harland Medical Group`,
    questions: [
      Q('detail', 'What is the main reason for declining the proposal?', 'The need to keep the first phase within the budget approved by the board',
        ['Doubts about the quality of the work the firm would deliver', 'A weak presentation by Ms. Okafor’s team to the leadership group', 'A decision to hire another firm with a lower fee'], 2,
        'Главная причина названа прямо: keep the first phase of the project within the budget approved by our board. Качество работы сомнений не вызывает.'),
      Q('detail', 'What has Mr. Brooks’s organization already done for Ms. Okafor’s firm?', 'Recommended it to two other organizations',
        ['Paid for the time spent on the presentation', 'Offered it a smaller contract for the first phase', 'Introduced it to the board of directors'], 1,
        'В тексте: We have already recommended your firm to two partner organizations. Фирму рекомендовали двум другим организациям.'),
      Q('detail', 'When would the discussion be reopened?', 'If the scope of the project changed',
        ['If the firm lowered its fee by a large amount', 'If the presentation were repeated for the board', 'If another firm withdrew from the process'], 0,
        'В тексте: We would be open to revisiting the discussion if the scope were to change. Вернуться к разговору готовы, если изменится объём проекта.'),
      Q('implied', 'What does the writer imply with “while competitive for a project of this scope, assumed a level of external support…”?', 'The fee level is not the problem: the proposal relies on more outside support than the client can commit to',
        ['The fee was higher than that of other firms', 'The firm made a mistake in its cost calculations', 'The writer wants to negotiate the fee downward'], 3,
        'Цены названы конкурентными, значит дело не в их уровне: предложение рассчитано на такой объём внешней поддержки, на который клиент сейчас пойти не может.'),
      Q('tone', 'How would you describe the tone of the letter?', 'Courteous but firm, leaving the door open without a promise',
        ['Apologetic and unsure about the decision it announces', 'Critical but professional, with complaints about the firm', 'Warm and committed to a future partnership with the firm'], 2,
        'Благодарность и похвалы смягчают отказ (This was not an easy decision), но решение окончательное, а будущее сотрудничество — только надежда (we hope), не обещание.'),
    ],
  },
};

export default { A, B, C: C_ };
