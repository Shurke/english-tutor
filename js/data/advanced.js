// Модуль «Продвинутая грамматика и стиль» (B2 → C1): десять уроков, уроки 6–10 — в advanced2.js.
// Формат шагов — в начале js/lessons.js. Здесь же конструкторы шагов с вводом (transform, cloze, wordform: формат совпадает
// с js/data/input-kit.js) и пометка pre — упражнения «входной проверки» урока (4–5 в каждом).
// Номер шага — часть id карточки ошибки «x:<урок>:<номер>»: новые шаги добавляйте только в конец урока.
// Английский: американский, деловой. Апостроф — ’ (проверка ответов приравнивает его к ').
import { buildAdvanced2 } from './advanced2.js';

export const pre = (step) => ({ ...step, pre: true });
export const ex = (...items) => `<ul class="ex">${items.map((s) => (s.startsWith('*') ? `<li class="bad">${s.slice(1)}</li>` : `<li class="good">${s}</li>`)).join('')}</ul>`;
export const transform = (text, key, before, after, answers, note, extra) => ({ goal: 'transform', text, key, before, after, answers, note, ...extra });
export const cloze = (text, answers, note, extra) => ({ goal: 'cloze', text, answers, note, ...extra });
export const wordform = (text, base, answers, note, extra) => ({ goal: 'wordform', text, base, answers, note, ...extra });

export function buildAdvanced(h) {
  const { read, choose, fix, arrange } = h;
  const L = [];
  const lesson = (id, title, summary, steps) => L.push({ id, icon: String(L.length + 1), title, summary, steps });

  // ---------- 1. Номинализация ----------
  lesson('adv-nominal', 'Номинализация', 'The decision to postpone…: когда существительное вместо глагола', [
    read(`<p><b>Номинализация</b> — действие или качество названо существительным вместо глагола или прилагательного. Так пишут отчёты, резюме проекта и официальные письма: предложение становится компактным и безличным.</p>
${ex('We decided to postpone the launch. → <b>The decision</b> to postpone the launch surprised no one.', 'Sales grew quickly. → The <b>rapid growth</b> in sales surprised analysts.', 'The system failed, so we lost data. → The <b>failure</b> of the system led to <b>data loss</b>.')}
<p>Глагол становится существительным (decide → decision, implement → implementation, fail → failure, improve → improvement, analyze → analysis), наречие — прилагательным (quickly → rapid). Существительные тянут за собой свои предлоги: <i>increase in, reduction in, response to, demand for, decision to</i>.</p>`),
    pre(wordform('The ___ of the new billing system will take six months.', 'IMPLEMENT', ['implementation'],
      'Implement → implementation: к глаголу добавляется -ation.')),
    pre(transform('Nobody was surprised that the board decided to cut the budget.', 'decision', 'The', 'to cut the budget surprised nobody.',
      ['board’s decision', 'decision by the board', 'decision of the board'],
      'Решение принадлежит совету: the board’s decision или the decision by/of the board, а за ним — to + инфинитив.',
      { accept: ['board decision', 'decision [made|taken] by the board'],
        traps: [{ answers: ['decision board', 'boards decision'], say: 'Чьё решение, показывают через ’s или предлог после decision.' }] })),
    choose('Как короче и формальнее сказать: “The company expanded rapidly, and this surprised analysts”?', 'The company’s rapid expansion surprised analysts.',
      ['The company’s rapidly expansion surprised analysts.', 'The company’s expanding rapid surprised analysts.'],
      'Глагол expanded становится существительным expansion, а наречие rapidly — прилагательным rapid: перед существительным стоит прилагательное.'),
    fix('The analyse of the results took two weeks.', 'The analysis of the results took two weeks.',
      ['The analyzation of the results took two weeks.', 'The analytic of the results took two weeks.'],
      'Существительное от analyze — analysis (мн. число analyses). Analyzation почти не употребляют и считают ошибкой, а analytic — прилагательное.'),
    wordform('The new policy guarantees the ___ of support around the clock.', 'AVAILABLE', ['availability'],
      'Available → availability: прилагательное на -able даёт существительное на -ability.',
      { traps: [{ answers: ['available'], say: 'После the нужно существительное.' }] }),
    read(`<p>Номинализация уместна в отчёте, резюме и договоре: она передаёт факты без «кто что сделал». В письме коллеге и в чате она утяжеляет текст: пропадают люди и действия.</p>
${ex('We delayed the review because we revised how approvals work.', '*The delay of the review was caused by the revision of the approval process.')}
<p>Проверка: если в предложении подряд три-четыре существительных с <i>of</i> (<i>the implementation of the revision of the process</i>), верните глаголы. Номинализация вместе с пассивом прячет исполнителя, а в рабочей переписке читателю обычно нужно знать, кто что делает.</p>`),
    pre(choose('Вы пишете коллеге и объясняете, что проверку пришлось отложить, потому что вы изменили порядок согласования. Какой вариант проще и яснее, без нагромождения существительных?',
      'We delayed the review because we revised how approvals work.',
      ['The delay of the review was caused by the revision of the approval process.', 'Revision of the approval process resulted in the delay of the review.'],
      'В письме коллеге лучше глаголы и люди: we delayed, we revised. Остальные варианты грамматически верны, но состоят из цепочки существительных и пассива.')),
    transform('The team’s adoption of the new tool led to a reduction in errors.', 'adopted', 'Errors fell after', 'the new tool.',
      ['the team adopted', 'the team had adopted'],
      'Чтобы упростить фразу, верните глагол: adoption → adopted, reduction → fell. Появляется подлежащее и действие.',
      { accept: ['the team [fully|] adopted', 'the team [has|had] [fully|] adopted', 'our team adopted'],
        near: [{ answers: ['they [had|] adopted'], say: 'Понятно, но потерялось, кто это сделал. Назовите команду.' }] }),
    pre(cloze('There has been a significant increase ___ demand for the new product.', ['in'],
      'После increase, decrease, reduction, rise, fall о том, что именно выросло или упало, говорим in; of называет величину (an increase of 5%).',
      { traps: [{ answers: ['of'], say: 'Of называет величину роста (of 5%), а что выросло — другой предлог.' }, { answers: ['for'], say: 'После increase не ставят for.' }] })),
    cloze('Please send us your response ___ our proposal by Friday.', ['to'],
      'Response to, solution to, reaction to, answer to: у этих существительных предлог to.',
      { traps: [{ answers: ['on', 'for'], say: 'Response сочетается с другим предлогом: «ответ на» здесь не on и не for.' }] }),
    transform('Because the vendor failed to meet the requirements, we ended the contract.', 'failure', 'The', 'to meet the requirements led us to end the contract.',
      ['vendor’s failure', 'failure of the vendor', 'failure by the vendor'],
      'Fail → failure; исполнитель остаётся при существительном: the vendor’s failure или the failure of/by the vendor.',
      { traps: [{ answers: ['vendor failure'], say: 'Чья неудача, показывают через ’s или of.' }] }),
    wordform('The ___ between the two teams improved after the restructuring.', 'COMMUNICATE', ['communication'],
      'Communicate → communication: на конце -ate меняется на -ation.',
      { accept: ['communications'] }),
  ]);

  // ---------- 2. Причастные обороты ----------
  lesson('adv-participle', 'Причастные обороты', 'Having reviewed the contract…, the issues raised…', [
    read(`<p>Причастный оборот заменяет придаточное предложение и делает текст короче. <b>Подлежащее у него общее с главным предложением.</b></p>
${ex('<b>Having reviewed</b> the contract, we sent it to Legal. (= After we had reviewed…)', '<b>Not having received</b> a reply, we called the supplier again.', '<b>Written</b> in a hurry, the report contained several errors.', '<b>Asked</b> about the budget, he declined to comment.')}
<p>Форма <b>-ing</b> — действие одновременно или причина; <b>having + причастие</b> — действие раньше главного; <b>причастие III</b> — пассивный смысл. Отрицание ставится перед причастием: <i>Not having…</i>.</p>
<p>Сокращённые придаточные с who/which/that: <i>the issues (that were) raised in the meeting, the team (that is) working on the migration, the report (which was) sent yesterday.</i></p>`),
    pre(transform('After we had reviewed the contract, we sent it to Legal.', 'having', '', 'the contract, we sent it to Legal.',
      ['having reviewed'],
      'Действие было раньше главного, поэтому having + причастие III: Having reviewed the contract, we sent it to Legal.',
      { accept: ['having [carefully|] reviewed', 'having finished reviewing'],
        near: [{ answers: ['after reviewing'], say: 'Верно по-английски, но нужно слово HAVING: начните с него.' }],
        traps: [{ answers: ['having review'], say: 'После having нужна третья форма.' }] })),
    pre(choose('Какое предложение построено верно?', 'Not having received a reply, we called the supplier again.',
      ['Not have received a reply, we called the supplier again.', 'Not having received a reply, the supplier was called again.'],
      'Отрицание ставится перед having: Not having received. В варианте с the supplier was called again подлежащее — поставщик, а ответа не получили «мы»: оборот «повис».')),
    transform('The people who are handling the migration need more time.', 'handling', 'The people', 'need more time.',
      ['handling the migration', 'currently handling the migration'],
      'Who/which/that + are можно опустить: the people handling the migration.',
      { ask: 'Сократите придаточное, без who.', accept: ['[currently|] handling the migration'],
        near: [{ answers: ['who are [currently|] handling the migration'], say: 'Верно по-английски, но нужно без who: сократите придаточное.' }],
        traps: [{ answers: ['are [currently|] handling the migration'], say: 'Без who в предложении окажется два сказуемых.' }] }),
    fix('Having reviewed the proposal, the budget looked too high.', 'Having reviewed the proposal, we found the budget too high.',
      ['Having reviewed the proposal, the budget seemed to us too high.', 'Having been reviewed the proposal, we found the budget too high.'],
      'Предложение (proposal) просматривали люди, а не бюджет, поэтому подлежащим главного предложения должно быть we. Having been reviewed — пассив, после него дополнение the proposal невозможно.'),
    cloze('___ been warned about the delay, the client was not surprised.', ['Having'],
      'Клиента предупредили заранее, поэтому он не удивился: Having been warned. Having + been + причастие III — пассив действия, которое произошло раньше.',
      { traps: [{ answers: ['Have'], say: 'Здесь нужна форма на -ing: оборот относится к the client.' }] }),
    read(`<p><b>Висячее причастие</b> (dangling participle) — оборот, подлежащее которого не совпадает с подлежащим главного предложения. Читателю кажется, что действие выполняет не тот.</p>
${ex('*Having signed the agreement, the project can now begin. (проект не подписывал)', 'Having signed the agreement, we can now begin the project.', '*Walking into the room, the projector was on.', 'Walking into the room, I noticed the projector was on.')}
<p>Как исправить: сделать общее подлежащее или вернуть придаточное (<i>After we signed the agreement, the project can begin</i>). Некоторые обороты стали предлогами, и им «висеть» разрешено: <i>based on, given, considering, according to</i>.</p>`),
    pre(choose('В каком предложении причастный оборот «висит» (подлежащее главного предложения не выполняет это действие)?',
      'Walking into the meeting room, the projector was already on.',
      ['Walking into the meeting room, I noticed the projector was already on.', 'Having read the report, she called the client.', 'Asked about the delay, the manager said nothing.'],
      'Заходил в комнату человек, а в главном предложении подлежащее — the projector. В остальных предложениях подлежащее общее: I, she, the manager.')),
    pre(fix('Having signed the agreement, the project can now begin.', 'Having signed the agreement, we can now begin the project.',
      ['Having signed the agreement, the project can now be begun.', 'Having been signed the agreement, the project can now begin.'],
      'Договор подписали люди, значит нужно подлежащее we. Замена глагола на пассив (the project can now be begun) не помогает: подписавшим всё равно оказывается проект.')),
    pre(transform('As we have not received your payment, we are sending a reminder.', 'having', 'Not', 'your payment, we are sending a reminder.',
      ['having received', 'having yet received'],
      'Причина в прошлом: Not having received. Подлежащее общее — we.',
      { accept: ['having [as yet|] received'],
        traps: [{ answers: ['having receive'], say: 'После having нужна третья форма.' }] })),
    wordform('The costs ___ with the move were higher than expected.', 'ASSOCIATE', ['associated'],
      'Сокращённое придаточное: the costs (which were) associated with the move. Нужно причастие III.',
      { traps: [{ answers: ['associating'], say: 'Расходы связывают с переездом: нужно причастие с пассивным смыслом.' }] }),
    transform('Because the client had not been told about the delay, he was surprised.', 'having', 'Not', 'told about the delay, the client was surprised.',
      ['having been'],
      'Пассив в прошедшем времени: having been told. Not идёт перед having.',
      { traps: [{ answers: ['having'], say: 'Клиенту не сообщили: нужен пассив.' }] }),
    wordform('The article, ___ in a hurry, contained several errors.', 'WRITE', ['written'],
      'Пассивный смысл («его написали»): причастие III written.',
      { sentenceRu: 'Статья, написанная в спешке, содержала несколько ошибок.',
        near: [{ answers: ['rewritten'], say: 'Это «переписанная», а на экране «написанная»: без приставки.' }],
        traps: [{ answers: ['wrote', 'writing'], say: 'Статью писали: нужна третья форма.' }] }),
  ]);

  // ---------- 3. Модальные глаголы о прошлом ----------
  lesson('adv-modal', 'Модальные о прошлом', 'must have been, can’t have known, might well have, should have', [
    read(`<p>Модальный глагол + <b>have + причастие III</b> показывает, насколько вы уверены в том, что случилось.</p>
${ex('He <b>must have missed</b> the email. (почти уверен: да)', 'She <b>can’t have known</b> about the change. (почти уверен: нет)', 'The file <b>may / might / could have been deleted</b>. (возможно)', 'The client <b>might well have</b> seen the draft. (очень возможно)')}
<p>Степень уверенности: <i>must have</i> → <i>might well have</i> → <i>may / might / could have</i> → <i>may not / might not have</i> → <i>can’t / couldn’t have</i>. Отрицательный вывод — <b>can’t / couldn’t have</b>; в американском английском часто и <i>must not have</i>. Сокращённое mustn’t have в этом смысле встречается редко.</p>`),
    pre(choose('Выберите форму: «Kim didn’t reply to our message. She ___ it, because it was sent to the wrong address.»', 'can’t have received',
      ['must have received', 'should have received', 'needn’t have received'],
      'Сообщение ушло не по тому адресу — почти точно, что она его не получила: can’t have received.')),
    cloze('The server was down all night, so the backup ___ have finished.', ['can’t', 'couldn’t', 'cannot'],
      'Вывод «наверняка нет» о прошлом: can’t / couldn’t have finished.',
      { also: [{ answers: ['won’t', 'wouldn’t'], say: 'Верно. Это прогноз. Вывод «этого не могло случиться» — can’t have.' }],
        traps: [{ answers: ['mustn’t'], say: 'Mustn’t обычно значит запрет. Вывод «наверняка нет» о прошлом — can’t или couldn’t have.' }] }),
    pre(transform('I am sure that Tom forgot to attach the file.', 'must', 'Tom', 'to attach the file.',
      ['must have forgotten'],
      'Уверенный вывод о прошлом: must have + причастие III (forgotten).',
      { accept: ['must have [simply|just] forgotten'],
        traps: [{ answers: ['must have forgot', 'must had forgotten', 'must has forgotten'], say: 'Must have + третья форма глагола.' }, { answers: ['must forgot'], say: 'О прошлом: после must нужно have.' }] })),
    fix('She must have known about the problem, because she looked completely surprised.', 'She can’t have known about the problem, because she looked completely surprised.',
      ['She couldn’t knew about the problem, because she looked completely surprised.', 'She can’t have know about the problem, because she looked completely surprised.'],
      'Удивилась — значит, не знала. Для «наверняка нет» нужно can’t have + причастие III (known).'),
    pre(transform('It is quite likely that the client has already seen the draft.', 'well', 'The client', 'already seen the draft.',
      ['may well have', 'might well have', 'could well have'],
      'Well усиливает вероятность: may / might / could well have + причастие III.',
      { accept: ['[may|might|could] very well have'],
        traps: [{ answers: ['may have well', 'might have well'], say: 'Well ставят перед have.' }] })),
    read(`<p>Эти формы говорят и об оценке прошлого: что надо было сделать, чего не надо было, что было возможно.</p>
${ex('We <b>should have sent</b> the draft earlier. (не отправили — зря)', 'We <b>shouldn’t have sent</b> it without checking. (отправили — зря)', 'You <b>could have called</b> me. (был вариант, не позвонили)', 'We <b>needn’t have booked</b> a room. (забронировали, но это не понадобилось)')}
<p><i>Needn’t have</i> — скорее британский вариант. В американском английском скажут <i>We didn’t need to book a room</i> или <i>We didn’t have to…</i>; но тогда неясно, бронировали ли. Mustn’t have для «не надо было» не используют.</p>`),
    pre(choose('Выберите форму: «The meeting started without us because nobody told us the new time. Someone ___ us.»', 'should have told',
      ['must have told', 'needn’t have told', 'can’t have told'],
      'Упрёк о прошлом: should have + причастие III. Must have told противоречит фразе «nobody told us».')),
    cloze('We ___ have sent the draft to the client; it wasn’t ready, and now they’re confused.', ['shouldn’t'],
      'Отправили зря: shouldn’t have sent.',
      { traps: [{ answers: ['mustn’t'], say: 'Mustn’t — запрет на будущее, а не упрёк за прошлое.' }, { answers: ['couldn’t'], say: 'Получится «мы не могли отправить», но клиенты уже что-то получили.' }] }),
    fix('He might have forget to send the invoice.', 'He might have forgotten to send the invoice.',
      ['He might forgot to send the invoice.', 'He might had forgotten to send the invoice.'],
      'После might have — причастие III: forgotten. Без have форму нужно ставить в инфинитив: He might forget.'),
    choose('Выберите форму: «We booked a room, but the meeting was moved online. We ___ it.»', 'needn’t have booked',
      ['must not have booked', 'can’t have booked', 'could not book'],
      'Бронь сделана, но оказалась лишней: needn’t have booked. В американском английском чаще We didn’t need to book.'),
    transform('It was possible to avoid the delay, but nobody tried.', 'could', 'We', 'the delay, but nobody tried.',
      ['could have avoided', 'could have prevented'],
      'Был шанс, но им не воспользовались: could have + причастие III.',
      { accept: ['could have [easily|] [avoided|prevented]', 'could easily have [avoided|prevented]'],
        near: [{ answers: ['should have [avoided|prevented]', 'might have [avoided|prevented]'], say: 'Верно по-английски, но нужно слово COULD.' }],
        traps: [{ answers: ['could avoid', 'could prevent'], say: 'О прошлом: после could нужно have + третья форма.' }] }),
    transform('Perhaps the client misread the invoice.', 'might', 'The client', 'the invoice.',
      ['might have misread', 'might have misunderstood'],
      'Предположение о прошлом: might have + причастие III.',
      { accept: ['might have [simply|just] [misread|misunderstood]', 'might well have misread', 'might have misinterpreted'],
        near: [{ answers: ['may have misread', 'could have misread'], say: 'Верно по-английски, но нужно слово MIGHT.' }],
        traps: [{ answers: ['might misread', 'might had misread'], say: 'О прошлом: might have + третья форма.' }] }),
  ]);

  // ---------- 4. Hedging ----------
  lesson('adv-hedging', 'Hedging: смягчение', 'It would appear that…, tends to, to some extent, arguably', [
    read(`<p><b>Hedging</b> — смягчение утверждения, чтобы не обещать больше, чем показывают данные. В отчёте, статье и деловом анализе категоричность выглядит как ошибка: вы не можете знать всё.</p>
${ex('The new campaign <b>appears to have</b> increased sales.', '<b>It would appear that</b> the delay was caused by a supplier error.', 'This result <b>suggests that</b> the strategy works.', 'Customers <b>tend to</b> dislike the new layout.', 'The results are <b>largely</b> consistent with our earlier findings.')}
<p>Средства: глаголы (<i>seem, appear, suggest, tend to</i>), модальные (<i>may, might, could</i>), наречия (<i>arguably, largely, relatively, probably</i>), обороты (<i>to some extent, in some cases, as far as we can tell</i>). Обычно хватает одной пометки на утверждение: <i>It would seem that perhaps the figures may possibly be wrong</i> звучит неуверенно.</p>`),
    pre(transform('The new campaign increased sales.', 'appears', 'The new campaign', 'increased sales.',
      ['appears to have'],
      'Appears to have + причастие III: вывод о прошлом, смягчённый глаголом.',
      { accept: ['appears to have [successfully|actually]'],
        traps: [{ answers: ['appears to'], say: 'Дальше стоит increased: перед ним нужно ещё одно слово.' }] })),
    pre(cloze('It would ___ that the delay was caused by a supplier error.', ['appear', 'seem'],
      'It would appear / seem that — устойчивая осторожная формула для вывода.')),
    choose('Как осторожно сформулировать вывод по данным: «Снижение продаж вызвано повышением цен»?', 'The drop in sales may be partly due to the price increase.',
      ['The price increase caused the drop in sales.', 'The drop in sales may possibly perhaps be due to the price increase.'],
      'Достаточно одной пометки: may be partly due to. The price increase caused… звучит слишком категорично, а в may possibly perhaps смягчение нагромождено.'),
    wordform('The results are ___ consistent with our earlier findings.', 'LARGE', ['largely'],
      'Largely — «в основном»: прилагательное large даёт наречие largely.',
      { traps: [{ answers: ['large'], say: 'Слово определяет consistent, значит нужно наречие.' }] }),
    cloze('The new process works well in most cases, but to some ___ it still depends on the team.', ['extent', 'degree'],
      'To some extent / to some degree — «в какой-то мере».'),
    read(`<p>Смягчение нужно там, где вы делаете вывод, прогноз или критикуете чужую работу. Оно мешает там, где читателю нужно действие: просьбы, сроки, инструкции, статус.</p>
${ex('Please send the report by Friday.', '*I was just wondering whether it might be possible for you to perhaps send the report by Friday.', 'The draft seems a bit long; we might shorten the second section.')}
<p>Факты (даты, цифры, решения) не смягчают: пишите <i>The meeting is at 10</i>, а не <i>It would appear that the meeting is at 10</i>. Если смягчение стоит везде, читатель не поймёт, в чём вы уверены.</p>`),
    pre(choose('Как лучше попросить коллегу прислать отчёт до пятницы?', 'Please send the report by Friday.',
      ['I was just wondering whether it might be possible for you to perhaps send the report by Friday.', 'It would seem that the report might need to be sent by Friday.'],
      'Для просьбы нужны ясность и срок. Смягчение здесь делает фразу неуверенной.')),
    fix('It would appear that probably the budget may possibly be insufficient.', 'It would appear that the budget is insufficient.',
      ['It appears that perhaps the budget may be insufficient.', 'The budget is insufficient, it would appear probably.'],
      'Одна пометка на утверждение: it would appear that. Остальные слова лишние (probably, may, possibly).'),
    pre(transform('Customers dislike the new layout.', 'tend', 'Customers', 'dislike the new layout.',
      ['tend to'],
      'Tend to — «обычно, как правило»: обобщение без категоричности.',
      { accept: ['[often|generally|usually] tend to', 'tend to [generally|often]'],
        traps: [{ answers: ['tend'], say: 'После tend нужно to.' }] })),
    transform('This result proves that the strategy works.', 'suggests', 'This', 'the strategy works.',
      ['result suggests that', 'result suggests'],
      'Prove — слишком сильно для одного результата. Suggest that — «указывает на то, что».',
      { accept: ['[strongly|clearly|] suggests [that|]', 'result [strongly|clearly|] suggests [that|]'],
        traps: [{ answers: ['result suggest [that|]'], say: 'This result — это it: нужна -s.' }] }),
    wordform('Your proposal is, ___, the strongest of the three.', 'ARGUE', ['arguably'],
      'Arguably — «можно утверждать, что»: мнение, которое можно обосновать.',
      { sentenceRu: 'Ваше предложение, пожалуй, самое сильное из трёх.',
        near: [{ answers: ['unarguably', 'inarguably'], say: 'Это «бесспорно», а на экране «пожалуй».' }],
        traps: [{ answers: ['arguable'], say: 'Здесь нужно наречие.' }] }),
    pre(choose('Вы пишете коллеге замечание к черновику: текст слишком длинный. Какой вариант уместнее?', 'The draft seems a bit long; we might shorten the second section.',
      ['The draft is too long. Cut it.', 'The draft would perhaps seem possibly a bit long to some people, maybe.'],
      'Критику стоит смягчить одной-двумя пометками (seems, might) и предложить действие. Грубый вариант отталкивает, нагромождение звучит неуверенно.')),
  ]);

  // ---------- 5. Связки и логика ----------
  lesson('adv-connectors', 'Связки и логика', 'whereas, albeit, nonetheless, hence, given that, in light of', [
    read(`<p><b>Контраст и уступка.</b> <b>Whereas / while</b> противопоставляют два факта; <b>although / though</b> вводят придаточное; <b>albeit</b> — «хотя и» перед прилагательным или короткой фразой; <b>despite / in spite of</b> — перед существительным или -ing.</p>
${ex('Sales are strong in Europe, <b>whereas</b> they remain weak in Asia.', 'It was a useful, <b>albeit</b> expensive, workshop.', '<b>Despite</b> working overtime, we missed the deadline.')}
<p><b>However, nonetheless, nevertheless, therefore, hence</b> соединяют предложения, а не части одного предложения (исключение — <i>hence</i> перед существительным: <i>…, hence the cuts</i>). Две части нельзя склеить запятой: <i class="en">The plan is realistic, however it needs more funding</i> — ошибка.</p>
${ex('The plan is realistic; <b>however</b>, it needs more funding.', 'The plan is realistic. <b>However</b>, it needs more funding.', 'The plan, <b>however</b>, needs more funding.', '*The plan is realistic, however it needs more funding.')}`),
    pre(cloze('Our sales are strong in Europe, ___ they remain weak in Asia.', ['whereas', 'while'],
      'Whereas / while противопоставляют два факта внутри одного предложения.',
      { accept: ['whilst'],
        also: [{ answers: ['but', 'though', 'although', 'yet'], say: 'Верно. Формальнее два факта сопоставляют через whereas.' }],
        traps: [{ answers: ['however'], say: 'However не соединяет две части предложения запятой.' }] })),
    pre(fix('The plan is realistic, however it needs more funding.', 'The plan is realistic; however, it needs more funding.',
      ['The plan is realistic, however, it needs more funding.', 'The plan is realistic however, it needs more funding.'],
      'However — не союз. Между двумя предложениями ставим точку или точку с запятой, после however — запятая.')),
    cloze('It was a useful, ___ expensive, workshop.', ['albeit', 'though', 'although'],
      'Albeit («хотя и») ставят перед прилагательным или короткой фразой, выделяя её запятыми.',
      { accept: ['if'],
        also: [{ answers: ['but', 'yet'], say: 'Верно. Формальный вариант из урока — albeit.' }],
        traps: [{ answers: ['despite'], say: 'После despite нужно существительное, а не прилагательное.' }] }),
    pre(transform('The tool is useful, but it is difficult to learn.', 'albeit', 'The tool is', 'to learn.',
      ['useful, albeit difficult'],
      'Albeit + прилагательное: useful, albeit difficult to learn.',
      { accept: ['useful albeit [quite|rather|somewhat|] [difficult|hard]', 'very useful albeit [difficult|hard]'],
        near: [{ answers: ['useful, [though|although|but|if] [difficult|hard]'], say: 'Верно по-английски, но нужно слово ALBEIT.' }],
        traps: [{ answers: ['useful, albeit it is difficult'], say: 'После albeit не ставят подлежащее с глаголом.' }] })),
    transform('Although we worked overtime, we missed the deadline.', 'despite', '', 'overtime, we missed the deadline.',
      ['despite working', 'despite our working', 'despite having worked'],
      'Despite требует существительного или -ing: Despite working overtime.',
      { accept: ['despite the fact that we [worked|had worked]', 'despite us [working|having worked]'],
        near: [{ answers: ['in spite of [working|our working|having worked]', 'in spite of the fact that we worked'], say: 'Верно по-английски, но нужно слово DESPITE.' }],
        traps: [{ answers: ['despite we [worked|had worked]'], say: 'После despite не ставят сразу подлежащее с глаголом.' }, { answers: ['despite of working'], say: 'После despite нет of.' }] }),
    read(`<p><b>Причина и условие.</b> <b>Given that</b> — «учитывая, что» (факт известен), <b>in light of</b> — «в свете» (новая информация; дальше существительное), <b>hence</b> — «отсюда», <b>therefore / as a result</b> — следствие, <b>provided (that)</b> — «при условии, что».</p>
${ex('<b>Given that</b> the figures are final, we can publish the report.', '<b>In light of</b> the new regulations, we have updated all our contracts.', 'The budget is limited, <b>hence</b> the cuts.', 'You may use the budget <b>provided that</b> you get written approval first.')}
<p>После придаточной части с given that или provided that союзы so и but не нужны: <i class="en">Given that the figures are final, so we can publish</i> — ошибка.</p>`),
    pre(choose('Выберите связку: “___ the new regulations, we have updated all our contracts.”', 'In light of',
      ['Provided that', 'Albeit', 'Whereas'],
       'Дальше стоит только существительное (the new regulations), значит нужен предлог: in light of — «ввиду, с учётом». Provided that и whereas вводят целое предложение, albeit не подходит по смыслу.')),
    cloze('You may use the budget ___ you get written approval first.', ['provided', 'providing', 'if'],
      'Provided (that) — условие: «при условии, что». Допустим и простой if.',
      { sentenceRu: 'Вы можете использовать бюджет при условии, что сначала получите письменное согласование.', accept: ['assuming'],
        near: [{ answers: ['once', 'when', 'after'], say: 'По-английски верно, но это о времени, а на экране «при условии, что».' }],
        traps: [{ answers: ['unless'], say: 'Unless значит «если не»: смысл получится обратный.' }] }),
    fix('Given that the figures are final, so we can publish the report.', 'Given that the figures are final, we can publish the report.',
      ['Given that the figures are final, but we can publish the report.', 'Given that the figures are final and so we can publish the report.'],
      'Given that уже связывает части, so лишнее. Но нельзя заменить его на but: смысл не противопоставляет.'),
    pre(transform('Because of the new regulations, we revised the contract.', 'light', '', 'the new regulations, we revised the contract.',
      ['in light of', 'in the light of'],
      'In light of + существительное — «в свете, ввиду»: формально и точно.',
      { near: [{ answers: ['in view of'], say: 'Верно по-английски, но нужно слово LIGHT.' }],
        traps: [{ answers: ['on light of', 'in a light of', 'in light'], say: 'Проверьте предлоги в выражении: их два, по краям слова light.' }] })),
    arrange('Расставьте предложения абзаца по порядку',
      ['Our new software is faster than the old one.', 'However, it is also harder to learn.', 'Hence the training sessions planned for next month.', 'Provided that everyone attends, the team should be productive by June.'],
      'Сначала утверждение, потом However с оговоркой, затем hence — вывод из неё (тренинги), и условие provided that, которое относится к тренингам.'),
    choose('Какое предложение пунктуационно верно?', 'The proposal, however, ignores the cost.',
      ['The proposal, however; ignores the cost.', 'The proposal, however ignores the cost.', 'The proposal; however ignores the cost.'],
      'Внутри предложения however выделяется запятыми с двух сторон. Точка с запятой (или точка) нужна перед however, который начинает новое предложение. Без запятых внутри фразы его иногда пишут, особенно британцы, но в деловом тексте лучше выделять.'),
  ]);

  buildAdvanced2(h, lesson, { pre, ex, transform, cloze, wordform });
  return L;
}
