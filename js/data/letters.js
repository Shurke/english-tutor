// Модуль «Письма»: 12 уроков-ситуаций. В каждом: теория (структура, уровни вежливости, типичные ошибки русскоязычных),
// 8 упражнений и финальный шаг write — ученик пишет письмо сам (проверка: js/writecheck.js, на звёзды не влияет).
// Шаг write: { goal: 'write', ru, kind: 'letter' | 'chat', checklist: [...], model }.
//  ru — ситуация по-русски (кому, зачем, что сказать), checklist — пункты самопроверки, model — образцовое письмо.
// Американский вариант английского. Помощники read/order/choose/fix приходят из lessons.js (там же перемешивание слов).

const write = (ru, checklist, model, kind = 'letter') => ({ goal: 'write', ru, kind, checklist, model });

export function buildLetters({ read, order, choose, fix }) {
  const L = [];

  // ---------- 1. Просьба ----------
  L.push({
    id: 'request', icon: '🙏', title: 'Просьба', summary: 'Could you…? вместо «пришли»',
    steps: [
      read(`<p>Письмо с просьбой держится на пяти частях: <b>обращение → повод (одно предложение) → сама просьба → срок и причина → благодарность и подпись</b>. Просьбу ставьте на видное место, а не прячьте в конец длинного абзаца.</p>
<ul class="ex"><li class="good">Hi Anna,</li><li class="good">I am preparing the Q3 budget and need the final headcount numbers.</li><li class="good">Could you send them to me by Thursday? The finance team needs them on Friday.</li><li class="good">Thanks for your help!</li></ul>
<p>Вежливость растёт вместе с длиной оборота:</p>
<ul class="ex"><li class="good">Can you send me the file? — чат, свои люди</li><li class="good">Could you send me the file? — обычное рабочее письмо</li><li class="good">Would you mind sending me the file? — мягче</li><li class="good">I would be grateful if you could send me the file. — формально: старшим по должности и внешним адресатам</li></ul>`),
      read(`<p>Русскоязычные чаще всего ошибаются здесь:</p>
<ul class="ex"><li class="bad">I want you to send me the file.</li><li class="good">Could you send me the file?</li><li class="bad">Please do the needful.</li><li class="good">Could you please send the signed form?</li><li class="bad">Could you please to send the contract?</li><li class="good">Could you please send the contract?</li><li class="bad">Explain me how it works.</li><li class="good">Could you explain how it works?</li></ul>
<p><b>I want</b> звучит как требование. <b>Please do the needful</b> — индийская канцелярская формула, американцы так не говорят и часто не понимают: назовите конкретное действие. После could/would глагол идёт без to. А <i>Please send me the report today</i> всё равно звучит жёстко: please не смягчает приказ, смягчает вопрос с could/would.</p>`),
      choose('Вы пишете коллеге из другого отдела, с которым общаетесь впервые. Какая просьба уместна?', 'Could you send me the figures by the end of the day?',
        ['Send me the figures today.', 'I want the figures today.'],
        'Could you… — вежливый вопрос и стандарт для рабочего письма. Приказ Send me… и I want… звучат грубо.'),
      fix('Could you please to send me the contract?', 'Could you please send me the contract?',
        ['Could you please sending me the contract?', 'Could you please sent me the contract?'],
        'После could, would, can, will глагол стоит в начальной форме без to.'),
      order('Не могли бы вы прислать мне последнюю версию отчёта?', ['Could you send me the latest version of the report?'],
        'Could you + глагол, потом кому (me), потом что (the latest version of the report).'),
      choose('Просьба к директору партнёрской компании. Какая фраза подходит больше всего?', 'I would be grateful if you could review the draft.',
        ['I want you to review the draft.', 'You must review the draft.', 'Review the draft, please!'],
        'I would be grateful if you could… — формальная и самая вежливая форма. Остальные варианты звучат как указание.'),
      fix('Please do the needful and send the invoice.', 'Could you please send the invoice?',
        ['Could you please do the needful about the invoice?', 'Please, you do the needful and send the invoice.'],
        'Do the needful — клише, непонятное многим носителям. Скажите прямо, что именно нужно сделать.'),
      order('Не могли бы вы ещё раз проверить цифры?', ['Would you mind checking the numbers again?'],
        'Would you mind + глагол с -ing: Would you mind checking… Это мягкая форма просьбы.'),
      choose('Какая просьба понятнее: в ней есть и срок, и причина?', 'Could you send the signed form by Friday? We would like to start on Monday.',
        ['Could you send the signed form till Friday? We would like to start on Monday.', 'Could you send the signed form sometime? We would like to start on Monday.'],
        'By Friday — «не позже пятницы» (срок). Till/until Friday значит «вплоть до пятницы»: что-то длится всё это время. Конкретный срок лучше, чем sometime.'),
      fix('I want to ask you to explain me how the tool works.', 'Could you explain how the tool works?',
        ['Could you explain me how the tool works?', 'I want that you explain how the tool works.'],
        'Explain me — калька: нужно explain to me или вообще без человека. I want to ask you — лишняя прямота: хватит Could you…'),
      write('Вы готовите квартальный бюджет. Напишите Анне из финансового отдела, с которой вы общаетесь нечасто: вам нужны итоговые цифры по зарплатам до четверга, потому что в пятницу вы сдаёте бюджет руководителю. Поздоровайтесь, объясните причину, вежливо попросите, поблагодарите, подпишитесь.',
        ['Есть приветствие по имени и подпись', 'Просьба сформулирована вопросом (Could you…?), без I want и без приказа', 'Назван срок (by Thursday) и причина', 'Нет клише do the needful и калек (explain me, to send)', 'Есть благодарность'],
        'Hi Anna,\n\nI am preparing the Q3 budget and need the final salary figures for my team.\n\nCould you send them to me by Thursday? I have to submit the budget to my manager on Friday.\n\nThank you for your help!\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 2. Напоминание и follow-up ----------
  L.push({
    id: 'followup', icon: '⏰', title: 'Напоминание и follow-up', summary: 'Напомнить, не надавив',
    steps: [
      read(`<p>Письмо-напоминание должно быть коротким и облегчать ответ. Структура: <b>ссылка на прошлое письмо → что нужно → удобный следующий шаг → срок</b>.</p>
<ul class="ex"><li class="good">Hi Tom, I wanted to follow up on the contract draft I sent on Monday.</li><li class="good">Could you let me know by Thursday whether the changes work for you?</li></ul>
<p>Первое напоминание — самое мягкое, с каждым следующим тон становится конкретнее:</p>
<ul class="ex"><li class="good">Just a quick reminder about… — первое, лёгкое</li><li class="good">I wanted to follow up on… — нейтральное, самое частое</li><li class="good">I haven’t heard back yet, so I wanted to check that my email reached you. — второе</li><li class="good">I am following up again on… Could you confirm by Friday? — третье, со сроком</li></ul>`),
      read(`<p>Чего избегать:</p>
<ul class="ex"><li class="bad">Reminding you about the deadline.</li><li class="good">Just a reminder that the deadline is tomorrow.</li><li class="bad">Kindly revert back with your feedback.</li><li class="good">Could you get back to me with your feedback?</li><li class="bad">As per my last email, you should have sent the file.</li><li class="good">I’m following up on my email from Tuesday about the file.</li><li class="bad">Why did you not answer my email?</li><li class="good">I haven’t heard back yet. Could you let me know where things stand?</li></ul>
<p><b>Revert</b> по-американски значит «вернуть(ся) к прежнему состоянию»; в смысле «ответить» это канцеляризм индийского английского. <b>As per my last email</b> читается как упрёк. Обвинять («вы не ответили») не нужно: достаточно мягко спросить о статусе.</p>`),
      choose('Прошла неделя без ответа на ваше письмо. Какое первое напоминание лучше?', 'Just a quick reminder about the contract draft I sent on Monday.',
        ['I am still waiting for your answer about the contract.', 'Why have you not answered my email about the contract?'],
        'Первое напоминание должно быть лёгким и нейтральным. Фразы «я всё ещё жду» и «почему вы не ответили» звучат как упрёк.'),
      fix('Kindly revert back with the feedback.', 'Could you let me know what you think?',
        ['Kindly revert me with the feedback.', 'Please revert back with a feedback.'],
        'Revert в значении «ответить» американцы не употребляют, а back при нём и вовсе лишнее. «Ответьте мне» — get back to me или let me know.'),
      order('Хотел напомнить о письме, которое отправил на прошлой неделе.', ['I wanted to follow up on my email from last week.'],
        'I wanted to follow up on… — самая частая рамка для напоминания. Прошедшее время (wanted) здесь делает фразу мягче.'),
      choose('Какая формулировка нейтральнее?', 'I’m following up on my email from Tuesday about the file.',
        ['As per my last email, I need the file.', 'Per my previous email, you should have sent the file.'],
        'As per my last email и per my previous email читаются как «я же вам уже писал». Нейтральная версия просто называет письмо.'),
      fix('Reminding you about the deadline tomorrow.', 'Just a reminder that the deadline is tomorrow.',
        ['I remind you about that the deadline is tomorrow.', 'Reminding to you that the deadline is tomorrow.'],
        'В письме нужно полное предложение: Just a reminder that… или I’m writing to remind you that…'),
      order('Не могли бы вы сообщить мне до завтра, подходит ли вам это?', ['Could you let me know by tomorrow whether this works?', 'Could you let me know whether this works by tomorrow?'],
        'Could you let me know + by + срок + whether… — удобный вопрос: на него можно ответить одним словом.'),
      choose('Второе напоминание, ответа всё нет. Что написать?', 'I haven’t heard back from you yet, so I wanted to check that my email reached you.',
        ['You did not reply to my email, so I write again.', 'Why you did not answer?'],
        'Версия с «проверить, дошло ли письмо» оставляет собеседнику возможность не терять лицо. Остальные звучат как обвинение и содержат ошибки.'),
      choose('После встречи вы отправляете краткое резюме. Что лучше?', 'Thank you for your time today. As discussed, I am sending the summary below.',
        ['After our meeting, I send you summary.', 'Thanks, after the meeting I am sending summary under.'],
        'Thank you for your time + As discussed — стандартное начало письма после встречи. В остальных вариантах нет артикля (the summary), вместо below стоит under, а фразы звучат не по-английски.'),
      write('Вы десять дней назад отправили клиенту коммерческое предложение, ответа нет. Напишите клиенту (Mr. Lee, вы с ним уже общались) второе напоминание: напомните о предложении, спросите, всё ли дошло и есть ли вопросы, предложите созвониться на этой неделе. Не давите и не упрекайте.',
        ['Есть приветствие (Dear Mr. Lee / Hello Mr. Lee) и подпись', 'Названо, о чём письмо (proposal, дата отправки)', 'Нет упрёка (as per my last email, why did you not…)', 'Предложен простой следующий шаг (call, дата)', 'Нет kindly revert и ALL CAPS'],
        'Dear Mr. Lee,\n\nI wanted to follow up on the proposal I sent you on the 5th. I haven’t heard back yet, so I wanted to check that it reached you.\n\nIf you have any questions, I would be happy to go through them on a short call this week. Would Thursday afternoon work for you?\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 3. Встреча ----------
  L.push({
    id: 'meeting', icon: '📅', title: 'Назначить или перенести встречу', summary: 'Время, предлоги, перенос',
    steps: [
      read(`<p>Письмо о встрече: <b>предложить время → варианты → попросить подтвердить</b>. Время лучше предлагать самому: так проще ответить.</p>
<ul class="ex"><li class="good">Would Tuesday at 10:00 suit you?</li><li class="good">Are you free on Wednesday afternoon?</li><li class="good">How about Thursday at 3 p.m.?</li><li class="good">Let me know what works best for you.</li></ul>
<p>Перенос: сначала извинение (кратко), потом новое время, потом «подойдёт ли».</p>
<ul class="ex"><li class="good">I’m afraid I have to reschedule our meeting. Would Friday at 2 p.m. work for you?</li><li class="good">Unfortunately, I can’t make it on Wednesday. Could we meet on Thursday instead?</li></ul>`),
      read(`<p>Предлоги и глаголы, на которых спотыкаются:</p>
<ul class="ex"><li class="bad">at Monday / in Monday</li><li class="good">on Monday</li><li class="bad">on 10 o’clock, in 3 p.m.</li><li class="good">at 10 o’clock, at 3 p.m.</li><li class="bad">in next week, on the next week</li><li class="good">next week (без предлога)</li><li class="bad">Let’s make a meeting.</li><li class="good">Let’s schedule / set up / arrange a meeting.</li><li class="bad">Can we move the meeting on Friday?</li><li class="good">Can we move the meeting to Friday?</li><li class="bad">I will be on the meeting.</li><li class="good">I will be at the meeting. / I will join the meeting.</li></ul>`),
      fix('Can we meet at Monday?', 'Can we meet on Monday?',
        ['Can we meet in Monday?', 'Can we meet the Monday?'],
        'С днями недели — on: on Monday, on Friday morning.'),
      choose('Вам нужно перенести встречу. Какой вариант вежливее всего?', 'I’m afraid I need to reschedule our meeting. Would Thursday at 2 p.m. work for you?',
        ['I cannot come, we must change time.', 'I want to move our meeting on Thursday.'],
        'I’m afraid + предложение нового времени вопросом — вежливо и конструктивно. В остальных вариантах нет смягчения и есть ошибки (change time, on Thursday).'),
      order('Подойдёт ли вам завтра в десять?', ['Would tomorrow at ten suit you?'],
        'Would + время + suit you? — это вежливый способ предложить время.'),
      fix('Let’s make a meeting next week.', 'Let’s schedule a meeting next week.',
        ['Let’s do a meeting next week.', 'Let’s make a meeting in next week.'],
        'Встречу не «делают» и не «создают» глаголом make: её назначают — schedule, set up, arrange. А перед next week предлог не нужен.'),
      fix('Could we move the meeting on Friday?', 'Could we move the meeting to Friday?',
        ['Could we move the meeting at Friday?', 'Could we move the meeting in Friday?'],
        'Перенести на другой день — move to. Направление «на» передаётся предлогом to; move the meeting on Friday читается как «встречу, которая стоит на пятницу».'),
      choose('Вас не устраивает предложенное время. Как ответить вежливо?', 'Unfortunately, I can’t make it on Wednesday. Would Thursday morning work instead?',
        ['Wednesday is bad for me. Choose another day.', 'I don’t can on Wednesday.'],
        'Unfortunately + I can’t make it + встречное предложение: коротко, ясно, не обидно. В остальных вариантах грубость и ошибка (don’t can).'),
      order('Я скоро пришлю вам приглашение в календарь.', ['I will send you a calendar invitation shortly.', 'I will shortly send you a calendar invitation.', 'Shortly I will send you a calendar invitation.'],
        'Порядок: I will send + кому (you) + что (a calendar invitation) + shortly.'),
      choose('Коллега предложил вторник в 10:00, и вы согласны. Какой ответ правильный?', 'Thanks, that works for me. See you on Tuesday at 10.',
        ['Ok, I will be on the meeting at Tuesday.', 'Agreed, I’m agree with Tuesday.'],
        'That works for me — естественное согласие. I will be on the meeting и I’m agree — типичные русские ошибки (at the meeting, I agree).'),
      write('Коллега Марк предложил встретиться в среду в 11:00, но вы в среду заняты. Напишите ему: поблагодарите за предложение, объясните, что среда не подходит, предложите два варианта (четверг утром и пятница днём), попросите выбрать и пообещайте прислать приглашение.',
        ['Приветствие и подпись', 'Среда отклонена вежливо (Unfortunately / I’m afraid…)', 'Два варианта времени, предлоги верные (on Thursday, at 10 a.m.)', 'Просьба выбрать (Let me know what works…)', 'Не использован make a meeting'],
        'Hi Mark,\n\nThanks for the suggestion. Unfortunately, I can’t make it on Wednesday because I have another meeting at that time.\n\nWould Thursday at 10 a.m. or Friday at 2 p.m. work for you? Let me know what suits you best, and I will send a calendar invitation.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 4. Извинение за задержку ----------
  L.push({
    id: 'delay', icon: '⌛', title: 'Извиниться за задержку', summary: 'Коротко, по делу, с новой датой',
    steps: [
      read(`<p>Хорошее извинение за задержку: <b>одно короткое «sorry» → (при желании) краткая причина → что вы делаете и к какому сроку → благодарность за терпение</b>. Лучше не извиняться пять раз и не оправдываться.</p>
<ul class="ex"><li class="good">Apologies for the delay in getting back to you.</li><li class="good">I was traveling last week and am catching up on my emails.</li><li class="good">I will send you the report by Wednesday morning.</li><li class="good">Thank you for your patience.</li></ul>
<p>Ориентир по уровню: <i>Sorry for the late reply.</i> (чат, коллеги) → <i>Apologies for the delay.</i> (стандарт) → <i>I apologize for the delay and for any inconvenience.</i> (формально, клиенту).</p>`),
      read(`<ul class="ex"><li class="bad">Sorry for the waiting. (калька; носитель скажет Sorry for the wait)</li><li class="good">Thank you for your patience. / Thank you for waiting.</li><li class="bad">I am extremely sorry!!! It is all my fault!!!</li><li class="good">Apologies for the delay.</li><li class="bad">I will do it as soon as possible.</li><li class="good">I will send it by Wednesday.</li><li class="bad">I was very busy and had no possibility to answer.</li><li class="good">I have been very busy and could not reply sooner.</li><li class="bad">Sorry for my late of answer.</li><li class="good">Sorry for the late reply.</li></ul>
<p>Русское «извините за ожидание» дословно не переводится. Часто естественнее вместо извинения поблагодарить за <b>терпение</b>. Вместо расплывчатого «как можно скорее» назовите дату: это и вежливее, и надёжнее. Калька «no possibility» — просто could not.</p>`),
      choose('Вы задержали ответ на неделю. Какой вариант лучше всего?', 'Apologies for the delay in getting back to you. I will send the report by Friday.',
        ['I am extremely sorry!!! I am a terrible employee!!!', 'Sorry for the waiting. I will do ASAP.'],
        'Короткое извинение и конкретный срок. Слишком эмоциональные извинения и ASAP вместо даты производят худшее впечатление.'),
      fix('Sorry for the waiting.', 'Thank you for your patience.',
        ['Thanks for waiting you.', 'Sorry for the waited time.'],
        'Sorry for the waiting — калька (у носителей Sorry for the wait). Естественнее поблагодарить: Thank you for your patience или Thank you for waiting.'),
      order('Приношу извинения за поздний ответ.', ['I apologize for the late reply.'],
        'I apologize for + the late reply. Предлог for, артикль the и reply (не answer).'),
      choose('Нужна короткая нейтральная причина задержки. Что подойдёт?', 'I was traveling last week and am now catching up on emails.',
        ['I had a lot of problems in my life and no time at all.', 'I was very busy and had no possibility to answer.'],
        'Причина должна быть краткой и нейтральной, без личных подробностей. No possibility — калька с русского.'),
      choose('Что убедительнее для клиента?', 'I will send you the numbers by Wednesday.',
        ['I will send you the numbers as soon as possible.', 'I will send you the numbers when I can.'],
        'Конкретная дата снимает неопределённость. As soon as possible ничего не обещает, when I can — звучит безответственно.'),
      fix('Sorry, I am late with my reply on your email.', 'Sorry, I am late with my reply to your email.',
        ['Sorry, I am late with my reply at your email.', 'Sorry, I am late with my reply for your email.'],
        'Ответ на что-то — reply to. Так же: answer to a question, response to a request.'),
      order('Благодарю вас за терпение и понимание.', ['Thank you for your patience and understanding.', 'Thank you for your understanding and patience.'],
        'Thank you for + существительное. Patience and understanding — устойчивая пара.'),
      choose('Отчёт ещё не готов. Как сообщить?', 'I’m sorry that the report is not ready yet. It will be with you by Wednesday morning.',
        ['The report is not ready. Wait, please.', 'I’m so sorry, I don’t know when the report will be ready.'],
        'Честно сказать «ещё не готов» и назвать срок. Wait, please — приказ, а «не знаю когда» не оставляет адресату ничего.'),
      write('Партнёр из другой компании неделю ждал от вас сводку по продажам за месяц. Напишите ему: извинитесь за задержку, назовите краткую причину (были в командировке), пообещайте прислать сводку в среду утром и поблагодарите за терпение.',
        ['Приветствие и подпись', 'Одно короткое извинение (Apologies for the delay)', 'Краткая причина без лишних подробностей', 'Конкретная дата вместо as soon as possible', 'Благодарность за терпение, а не sorry for the waiting'],
        'Hello Maria,\n\nApologies for the delay in getting back to you. I was traveling last week and am now catching up on my emails.\n\nI will send you the monthly sales summary by Wednesday morning.\n\nThank you for your patience.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 5. Вежливый отказ ----------
  L.push({
    id: 'decline', icon: '🚫', title: 'Вежливо отказать', summary: 'Нет — но без обиды',
    steps: [
      read(`<p>Вежливый отказ: <b>благодарность → ясное «нет» со смягчением → (по желанию) причина → альтернатива или «дверь открыта»</b>. Отказ должен быть понятным: если «нет» спрятано, человек будет ждать.</p>
<ul class="ex"><li class="good">Thank you for the invitation.</li><li class="good">Unfortunately, I won’t be able to attend.</li><li class="good">We don’t have the capacity to take on new projects this quarter.</li><li class="good">I would be happy to help next month if that works.</li></ul>
<p>Смягчители: <i>unfortunately, I’m afraid, I’m sorry, at the moment, this time</i>. Причину называйте по возможности нейтрально и коротко.</p>`),
      read(`<ul class="ex"><li class="bad">I would like to refuse your offer.</li><li class="good">Thank you for the offer, but I’m afraid I have to decline.</li><li class="bad">No, I can’t.</li><li class="good">I’m afraid I can’t this time.</li><li class="bad">It is impossible.</li><li class="good">Unfortunately, that is not possible at the moment.</li><li class="bad">I don’t have time for this.</li><li class="good">I don’t have the capacity for this right now.</li><li class="bad">We can’t to accept the proposal.</li><li class="good">We can’t accept the proposal.</li></ul>
<p>«Хотел бы отказаться» — калька: to refuse звучит резко, как «отвергнуть». Нейтральные глаголы — <b>decline</b> и <b>turn down</b>. А «у меня нет времени» лучше заменить на «нет ресурса»: capacity, bandwidth.</p>`),
      choose('Вас пригласили на конференцию, вы не сможете поехать. Что написать?', 'Thank you for the invitation. Unfortunately, I won’t be able to attend.',
        ['No, I will not come.', 'I refuse to come, I have other things.'],
        'Благодарность, смягчитель Unfortunately и ясный отказ. Остальные варианты грубы.'),
      fix('I would like to refuse your offer.', 'Thank you for your offer, but I’m afraid I have to decline.',
        ['I want to refuse your offer, sorry.', 'I refuse your offer, thank you.'],
        'Refuse звучит резко. Decline и turn down — нейтральные глаголы для вежливого отказа, а начало «Thank you…, but I’m afraid…» смягчает.'),
      order('К сожалению, мы не можем предоставить скидку.', ['Unfortunately, we are unable to offer a discount.'],
        'Unfortunately + запятая; are unable to + глагол — формальное «не можем».'),
      choose('Причина отказа. Какая формулировка лучше?', 'We don’t have the capacity to take on new projects this quarter.',
        ['We are too busy and we don’t want.', 'It is impossible.'],
        'Capacity — нейтральная и деловая причина, не обижающая адресата. Остальные грубые или пустые.'),
      fix('I am not able to joining the call tomorrow.', 'I’m not able to join the call tomorrow.',
        ['I’m not able for join the call tomorrow.', 'I’m not able that I join the call tomorrow.'],
        'После be able нужен to + глагол в начальной форме: able to join.'),
      choose('Вы не можете выполнить задачу сегодня. Как предложить альтернативу?', 'I can’t do it today, but I could send it tomorrow morning. Would that work?',
        ['I can’t do it today. Ask someone else.', 'Today no. Maybe tomorrow, I don’t know.'],
        'Отказ плюс конкретная альтернатива и вопрос. Остальные оставляют собеседника без решения.'),
      order('Спасибо, что подумали обо мне.', ['Thank you for thinking of me.'],
        'Thank you for + ing-форма: Thank you for thinking of me. Тёплая фраза для начала отказа.'),
      fix('Unfortunately, we can’t to accept the proposal.', 'Unfortunately, we can’t accept the proposal.',
        ['Unfortunately, we can’t accepting the proposal.', 'Unfortunately, we not can accept the proposal.'],
        'После can’t глагол без to. Отрицание образуется через can’t, а не not can.'),
      write('Поставщик прислал вам коммерческое предложение, но в этом квартале бюджета нет. Напишите ему: поблагодарите за предложение, вежливо откажитесь, коротко назовите причину и скажите, что готовы вернуться к разговору в следующем квартале.',
        ['Приветствие и подпись', 'Благодарность в начале', 'Отказ ясный, с Unfortunately / I’m afraid; нет refuse и I want', 'Причина нейтральная и короткая', 'Оставлена возможность продолжить (next quarter)'],
        'Dear Mr. Brown,\n\nThank you for sending us your proposal. We appreciate the time you took to prepare it.\n\nUnfortunately, we have no budget available for this kind of project this quarter, so we are unable to move forward at the moment. We would be glad to get back in touch next quarter if that suits you.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 6. Вежливое несогласие ----------
  L.push({
    id: 'disagree', icon: '⚖️', title: 'Вежливо не согласиться', summary: 'Возражать, не споря',
    steps: [
      read(`<p>Несогласие в деловом письме работает, когда вы <b>сначала признаёте точку зрения собеседника</b>, а потом называете свою заботу и предлагаете альтернативу. Спорить надо с идеей, а не с человеком.</p>
<ul class="ex"><li class="good">I see your point, but I have some concerns about the timeline.</li><li class="good">I understand where you’re coming from. However, I wonder whether we could start with a smaller pilot.</li><li class="good">I’m not sure I agree with that. In my view, the deadline is too tight.</li><li class="good">Have we considered a different approach?</li></ul>
<p>Смягчители: <i>I’m not sure, perhaps, might, a bit, I wonder whether</i>. Сильнее всего звучит вопрос или предложение, а не утверждение «вы неправы».</p>`),
      read(`<ul class="ex"><li class="bad">I am not agree with this plan.</li><li class="good">I don’t agree with this plan. / I’m not sure I agree with this plan.</li><li class="bad">According to me, the plan is risky.</li><li class="good">In my opinion, the plan is risky.</li><li class="bad">You are wrong about the numbers.</li><li class="good">I think there may be a mistake in the numbers. Could we double-check?</li><li class="bad">I am against this idea.</li><li class="good">I have some concerns about this idea.</li></ul>
<p><b>I agree</b> — глагол (не <i>am agree</i>). <b>According to</b> нужно, когда вы ссылаетесь на источник (<i>according to the report</i>), а своё мнение вводится словами in my opinion, I think. Прямое «вы неправы» заменяйте предположением о возможной ошибке.</p>`),
      choose('Вы не согласны с планом коллеги. Какая фраза лучше всего?', 'I see your point, but I have some concerns about the timeline.',
        ['You are wrong. The timeline is bad.', 'I am against your plan.'],
        'Признать точку зрения и назвать конкретное опасение — вежливый способ возражения. Остальное звучит как атака.'),
      fix('I am not agree with this plan.', 'I’m not sure I agree with this plan.',
        ['I am not agreed with this plan.', 'I not agree with this plan.'],
        'Agree — глагол: I agree, I don’t agree. Вспомогательный be здесь не нужен. I’m not sure I agree — мягче.'),
      order('Я понимаю вашу точку зрения, но у меня есть сомнения.', ['I see your point, but I have some concerns.'],
        'I see your point — запятая — but I have some concerns. Фраза-рамка для вежливого возражения.'),
      fix('According to me, the deadline is too tight.', 'In my opinion, the deadline is too tight.',
        ['On my opinion, the deadline is too tight.', 'By my opinion, the deadline is too tight.'],
        'Своё мнение вводят словами in my opinion или I think. According to относится к чужому источнику.'),
      choose('В числах коллеги ошибка. Как сказать об этом?', 'I think there may be a mistake in the numbers. Could we double-check?',
        ['You are wrong about the numbers.', 'The numbers are false.'],
        'Предположение («may be») и предложение проверить вместе не ставят человека в неловкое положение.'),
      order('А мы рассматривали другой подход?', ['Have we considered a different approach?'],
        'Have we considered… — вопрос в Present Perfect: мягкий способ предложить альтернативу.'),
      choose('Вы возражаете и предлагаете выход. Какой вариант лучший?', 'My concern is the timeline. Could we start with a smaller pilot?',
        ['I am against it, it will not work.', 'It is a bad idea, and also expensive.'],
        'Одно конкретное опасение плюс вопрос-предложение. Остальные варианты не оставляют места для диалога.'),
      choose('Вы возражаете руководителю. Какая формулировка уместна?', 'I’d like to offer a different perspective on this.',
        ['I categorically disagree with you.', 'Your idea is not good.'],
        'Offer a different perspective — деликатно, без оценки идеи. Categorically disagree слишком резко для письма руководителю.'),
      write('Коллега предлагает запустить новую функцию через две недели. Вы считаете, что это слишком рано: тестирование ещё не закончено. Напишите ответ: признайте плюсы идеи, назовите одно опасение, предложите вариант (запуск через четыре недели или пилот для небольшой группы), попросите мнения.',
        ['Приветствие и подпись', 'Сначала признана идея (I see your point / I understand)', 'Опасение названо конкретно, без you are wrong и I am against', 'Предложена альтернатива вопросом или предложением', 'Нет I am not agree и according to me'],
        'Hi Tom,\n\nThanks for the proposal. I see your point: an early launch would help us get feedback sooner.\n\nMy concern is that testing is not finished yet, so there is a risk of bugs on release day. Could we run a pilot with a small group of customers first and launch fully in four weeks?\n\nLet me know what you think.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 7. Обратная связь ----------
  L.push({
    id: 'feedback', icon: '💬', title: 'Обратная связь', summary: 'Дать и попросить отзыв',
    steps: [
      read(`<p>Конструктивный отзыв: <b>что хорошо (конкретно) → что улучшить (одно-два замечания с предложением) → готовность помочь</b>. Слова «good job» без уточнения ничего не говорят.</p>
<ul class="ex"><li class="good">The structure is clear, and the summary makes the key risks easy to see.</li><li class="good">One suggestion: it might be worth adding an example in section two.</li><li class="good">Happy to go through it together if that helps.</li></ul>
<p>Просьба об отзыве: <i>I would appreciate your feedback on the draft. / When you have a moment, could you take a look and let me know what you think?</i></p>`),
      read(`<p><b>Feedback — неисчисляемое слово</b>: нет множественного числа и нет артикля a. Как и <i>advice, information, equipment, software</i>.</p>
<ul class="ex"><li class="bad">Thank you for your feedbacks.</li><li class="good">Thank you for your feedback.</li><li class="bad">Could you give me a feedback?</li><li class="good">Could you give me some feedback?</li><li class="bad">I have some critics about the plan.</li><li class="good">I have a few comments on the plan.</li><li class="bad">You must add an example here.</li><li class="good">It might be worth adding an example here.</li></ul>
<p><b>Critic</b> — это человек (критик), а «критика» — <i>criticism</i>. В рабочих письмах чаще говорят <i>comments</i> и <i>suggestions</i>. Вместо must/should используйте it might be worth, consider, one option is.</p>`),
      fix('Could you give me a feedback on the draft?', 'Could you give me some feedback on the draft?',
        ['Could you give me feedbacks on the draft?', 'Could you give me a feedback about the draft?'],
        'Feedback неисчисляемое: some feedback или a piece of feedback. А вот «отзыв на что-то» — feedback on.'),
      choose('Вы даёте отзыв на отчёт коллеги. Какой вариант полезнее всего?', 'The structure is clear. One suggestion: add a short summary at the top, so readers see the main point first.',
        ['The report is bad. Rewrite it.', 'I have some critics.'],
        'Похвалить конкретное, дать одно замечание с предложением. «Bad» без пояснений не помогает, а critics — не «критика».'),
      order('Буду признателен за ваш отзыв о черновике.', ['I would appreciate your feedback on the draft.'],
        'I would appreciate + существительное: appreciate your feedback. Предлог on, артикль the.'),
      fix('I have some critic about the proposal.', 'I have a few comments on the proposal.',
        ['I have some critics on the proposal.', 'I have few comment on the proposal.'],
        'Critic — это человек. В деловом письме скажите comments или suggestions. А a few comments — «несколько замечаний».'),
      choose('Как мягко предложить правку?', 'It might be worth adding an example here.',
        ['You must add an example here.', 'Add an example, please!!!'],
        'It might be worth + ing смягчает совет. Must и несколько восклицательных знаков звучат как приказ.'),
      order('Спасибо за быструю проверку, это очень помогло.', ['Thanks for the quick review, it was very helpful.'],
        'Конкретная благодарность: за быструю проверку (the quick review) и польза (very helpful).'),
      choose('Как попросить отзыв на слайды?', 'When you have a moment, could you take a look at the slides and let me know what you think?',
        ['Look at my slides and say me your opinion.', 'I want your feedback on the slides today.'],
        'When you have a moment + could you — вежливая просьба с учётом занятости. Say me — калька (tell me), I want — слишком прямо.'),
      choose('Какая похвала полезнее коллеге?', 'Your summary made the key risks easy to see.',
        ['Good job.', 'Your work is nice.'],
        'Конкретная похвала показывает, что именно сработало и что стоит повторить.'),
      write('Коллега Ольга прислала вам черновик презентации для клиента. Напишите ей отзыв: отметьте одну сильную сторону (чёткая структура), дайте два замечания (слишком много текста на слайде 3, нет итогового слайда) в мягкой форме и предложите помочь.',
        ['Приветствие и подпись', 'Похвала конкретная, а не просто good job', 'Замечания мягкие (might be worth, consider), нет must и You should', 'Нет feedbacks, a feedback, critics', 'Предложена помощь'],
        'Hi Olga,\n\nThanks for sharing the draft. The structure is clear, and the opening slide sets up the story well.\n\nTwo suggestions: slide 3 has quite a lot of text, so it might be worth cutting it down to three key points. It would also help to finish with a short summary slide so the client remembers the main message.\n\nI am happy to go through it together tomorrow if that is useful.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 8. Эскалация ----------
  L.push({
    id: 'escalate', icon: '🚨', title: 'Эскалация проблемы', summary: 'Серьёзно, но по фактам',
    steps: [
      read(`<p>Эскалация убеждает, когда она <b>конкретна и спокойна</b>. Структура: <b>тема-строка с сутью → одна фраза-резюме → факты (даты, что уже сделано) → влияние → что нужно и к какому сроку → готовность обсудить</b>.</p>
<ul class="ex"><li class="good">Subject: Escalation: invoice 2041 is 30 days overdue</li><li class="good">I am writing to escalate an issue with invoice 2041, which is now 30 days overdue.</li><li class="good">I contacted your team on March 3 and March 10 but have not received a reply.</li><li class="good">Until we receive payment, we cannot continue deliveries. Could you advise on next steps by Friday?</li></ul>`),
      read(`<ul class="ex"><li class="bad">URGENT!!! PLEASE HELP</li><li class="good">Escalation: payment still not received (invoice 2041)</li><li class="bad">Nobody answers my emails since two weeks.</li><li class="good">I haven’t received a reply to my emails for two weeks.</li><li class="bad">I am very disappointed that nobody does anything.</li><li class="good">This is now blocking our release, so I would appreciate your help in resolving it.</li><li class="bad">I attach all informations about the problem.</li><li class="good">I have attached all the information about the issue.</li></ul>
<p>Эмоции («very disappointed», «nobody») снижают шансы на ответ. Описывайте факты и последствия. <b>Problem</b> звучит резче, чем <b>issue</b>; в рабочей переписке чаще пишут issue. Информация — <i>information</i>, без -s.</p>`),
      choose('Какая тема письма подойдёт для эскалации?', 'Escalation: payment still not received (invoice 2041, 30 days overdue)',
        ['URGENT!!! PLEASE HELP', 'Problem'],
        'Тема должна сразу объяснять суть и содержать идентификатор. Капслок и «Problem» ничего не сообщают.'),
      choose('Как лучше начать письмо?', 'I am writing to escalate an issue with invoice 2041, which is now 30 days overdue.',
        ['I am very disappointed and angry that nobody answers me.', 'I write you again because of problem.'],
        'Факт, номер, срок. Эмоции и ошибки (I write you, because of problem) не помогают.'),
      fix('Nobody answers my emails since two weeks.', 'I haven’t received a reply to my emails for two weeks.',
        ['Nobody answers my emails for two weeks.', 'I don’t receive a reply to my emails since two weeks.'],
        'Продолжающийся период — Present Perfect и for two weeks (since нужно с точкой отсчёта: since March 3).'),
      order('Эта проблема блокирует запуск.', ['This issue is blocking the launch.'],
        'Мешает прямо сейчас — Present Continuous: is blocking. Issue звучит нейтральнее, чем problem.'),
      choose('Как описать последствия и попросить о действии?', 'Without this fix, we cannot launch on the 15th. Could you advise on next steps by tomorrow?',
        ['Fix it immediately or we will have big problems.', 'Please do the needful urgently.'],
        'Последствие и просьба с конкретным сроком. Угрозы и клише do the needful не подходят.'),
      fix('I attach all informations about the issue.', 'I have attached all the information about the issue.',
        ['I attached all the informations about the issue.', 'I attach all information about issue.'],
        'Information — неисчисляемое, без -s. Файл уже в письме, поэтому I have attached; речь о конкретной информации — the information.'),
      order('Буду признателен за вашу помощь в решении этого вопроса.', ['I would appreciate your help in resolving this.'],
        'I would appreciate your help in + ing-форма: in resolving.'),
      choose('Как закончить эскалацию?', 'I would be happy to discuss this on a call if that is easier.',
        ['Answer me today.', 'I hope you will finally do something.'],
        'Готовность обсудить смягчает письмо, показывает, что вы за решение. Остальное — давление и упрёк.'),
      write('Поставщик уже три недели не присылает оборудование, которое должны были доставить 1 марта, а на три ваших письма ответа нет. Напишите руководителю (Ms. Green), чтобы эскалировать вопрос: опишите факты, последствия (запуск проекта задерживается) и что вам нужно от неё (контакт у поставщика и звонок до пятницы).',
        ['Приветствие и подпись', 'Первая фраза называет проблему и тему', 'Факты: даты, три письма, срок заказа', 'Последствия названы, эмоций нет, нет URGENT!!!', 'Чётко сказано, что нужно и к какому сроку'],
        'Dear Ms. Green,\n\nI am writing to escalate an issue with our order from Northline, which was due on March 1 and has still not arrived.\n\nI have sent three emails to their sales team, on March 5, 12 and 19, and have not received a reply. As a result, the start of the project is delayed by three weeks.\n\nCould you contact their management and help us get a confirmed delivery date? I would be grateful if we could speak by Friday.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 9. Уточнение ----------
  L.push({
    id: 'clarify', icon: '❓', title: 'Попросить уточнение', summary: 'Спросить, а не угадывать',
    steps: [
      read(`<p>Уточнять — это нормально, а гадать опаснее. Хороший вопрос: <b>показывает, что вы поняли, и называет, чего именно не хватает</b>.</p>
<ul class="ex"><li class="good">Just to make sure I understand: you need the figures by Friday, not Monday?</li><li class="good">Could you clarify what you mean by “final version”?</li><li class="good">Do you mean the Q1 report or the updated one?</li><li class="good">Could you give me a bit more detail on the budget?</li><li class="good">Could you confirm whether the deadline has changed?</li></ul>
<p>Вопрос «Что вы имеете в виду?» по-английски лучше смягчить: <i>Sorry, I’m not sure I follow.</i></p>`),
      read(`<p>Порядок слов в вопросах — главная ловушка:</p>
<ul class="ex"><li class="bad">What means this abbreviation?</li><li class="good">What does this abbreviation mean?</li><li class="bad">How it works?</li><li class="good">How does it work?</li><li class="bad">Could you tell me when is the report due?</li><li class="good">Could you tell me when the report is due?</li><li class="bad">Can you explain me what you mean?</li><li class="good">Could you explain what you mean?</li><li class="bad">Please let me know, the deadline changed or not?</li><li class="good">Please let me know whether the deadline has changed.</li></ul>
<p>В прямом вопросе нужен вспомогательный глагол (does, do, did). В косвенном («Could you tell me…») порядок прямой, как в обычном предложении, и вспомогательный глагол пропадает. Вопрос «да или нет» внутри предложения вводится словом <b>whether</b> (или if).</p>`),
      fix('What means this abbreviation?', 'What does this abbreviation mean?',
        ['What this abbreviation means?', 'What is meaning this abbreviation?'],
        'В вопросе нужен вспомогательный глагол does, а смысловой глагол mean остаётся в начальной форме.'),
      choose('Какой косвенный вопрос построен правильно?', 'Could you tell me when the report is due?',
        ['Could you tell me when is the report due?', 'Could you tell me when does the report due?'],
        'После Could you tell me порядок прямой: when the report is due. Вспомогательный глагол вперёд не выносится.'),
      order('Не могли бы вы подсказать, где хранятся файлы?', ['Could you tell me where the files are stored?'],
        'Косвенный вопрос: where + подлежащее + глагол (the files are stored).'),
      choose('Руководитель написал размыто. Как уточнить?', 'Just to make sure I understand: you need the figures by Friday, not Monday?',
        ['I understood you wrong?', 'What exactly do you want from me?'],
        'Just to make sure I understand + ваше понимание: так видно, что вы вникли, и вопрос оформлен вежливо.'),
      fix('Can you explain me what do you mean?', 'Could you explain what you mean?',
        ['Could you explain me what do you mean?', 'Could you explain what do you mean?'],
        'Explain me — калька (explain to me). В косвенном вопросе порядок прямой: what you mean, а не what do you mean.'),
      choose('Вы не знаете, изменился ли срок, и просите это уточнить. Какая фраза верна?', 'Please let me know whether the deadline has changed.',
        ['Please let me know that the deadline has changed.', 'Please let me know, the deadline changed or not?'],
        'Whether (или if) вводит вопрос «да или нет». That вводит готовое утверждение («сообщите, что срок изменился»), а в Please let me know, the deadline changed or not? нет слова, которое вводит вопрос.'),
      choose('Как сказать, что вы не поняли, и не обидеть автора?', 'Sorry, I’m not sure I follow. Could you give me a bit more detail on the budget?',
        ['I don’t understand you. Explain again.', 'Your email is unclear.'],
        'Не вина автора, а ваша неуверенность: I’m not sure I follow. Плюс конкретная просьба.'),
      order('Не могли бы вы дать мне чуть больше подробностей об этом?', ['Could you give me a bit more detail on this?'],
        'Could you give me + a bit more detail + on this. Detail здесь в единственном числе.'),
      write('Клиент написал вам: «Please update the dashboard soon». Непонятно, какой дашборд, какие данные и к какому сроку. Напишите ответ: поблагодарите, перескажите, как вы поняли запрос, и задайте три уточняющих вопроса (какой дашборд, какие данные, срок).',
        ['Приветствие и подпись', 'Есть пересказ понятого (Just to make sure I understand)', 'Три вопроса, косвенные с прямым порядком слов (could you tell me which dashboard…)', 'Нет explain me, how it works? и what means', 'Тон вежливый, без «ваше письмо непонятно»'],
        'Hi Sam,\n\nThanks for your message. Just to make sure I understand: you would like us to update the dashboard soon.\n\nCould you tell me which dashboard you mean, which data you would like us to add, and by when you need it? Once I have these details, I can give you a time estimate.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 10. Знакомство и представление ----------
  L.push({
    id: 'intro', icon: '🤝', title: 'Представиться и представить коллег', summary: 'Первое письмо и introductions',
    steps: [
      read(`<p>Первое письмо незнакомому человеку: <b>кто вы → почему пишете → что хотите</b>. Назовите общего знакомого или источник контакта, если он есть: это сразу повышает доверие.</p>
<ul class="ex"><li class="good">My name is Ivan Petrov, and I am a project manager at Northwind.</li><li class="good">I am writing because Anna from your team suggested I contact you.</li><li class="good">We are looking for a partner for the launch in Germany.</li></ul>
<p>Представить коллегу: <i>I’d like to introduce you to Maria, who leads our design team. Maria, this is Tom from Acme.</i> И добавить: <i>I’m copying her in so you can connect directly.</i></p>
<p>Обращение по степени формальности: <i>Dear Ms. Smith,</i> (формально) → <i>Hello Anna,</i> (нейтрально) → <i>Hi Anna,</i> (свои) → <i>Hi all,</i> (группа).</p>`),
      read(`<ul class="ex"><li class="bad">Let me present myself.</li><li class="good">Let me introduce myself.</li><li class="bad">I present you my colleague Maria.</li><li class="good">I’d like to introduce you to my colleague Maria.</li><li class="bad">I am working as manager in this company.</li><li class="good">I’m a manager at this company.</li><li class="bad">Hope you are fine.</li><li class="good">I hope you are doing well.</li><li class="bad">Dear Sirs,</li><li class="good">Dear Sir or Madam, / Dear Sales Team,</li></ul>
<p><b>Present</b> — «вручать, показывать»; людей знакомят словом <b>introduce</b>. <b>Hope you are fine</b> — калька с русского «надеюсь, у вас всё хорошо»: fine звучит как ответ о самочувствии; принято <i>I hope you are doing well</i>. <b>Dear Sirs</b> устарело и обращено только к мужчинам; если имени нет, пишите на команду: <i>Dear Sales Team</i>.</p>`),
      fix('Let me present myself.', 'Let me introduce myself.',
        ['Let me present me.', 'Let me to introduce myself.'],
        'Знакомят словом introduce. Present — «представлять на рассмотрение». После let глагол без to.'),
      choose('Вы пишете на общий адрес отдела продаж, имени получателя нет. Как обратиться?', 'Dear Sales Team,',
        ['Dear Sirs,', 'Hey guys,'],
        'Dear Sales Team — нейтрально и корректно. Dear Sirs устарело, а Hey guys слишком небрежно для первого письма.'),
      order('Я вхожу в команду финансового отдела.', ['I am part of the finance team.'],
        'I am part of + the finance team. Артикль the: команда конкретная.'),
      fix('I am working as manager in this company.', 'I’m a manager at this company.',
        ['I’m manager at this company.', 'I work as manager in this company.'],
        'Перед названием должности нужен артикль a: I’m a manager. И предлог at с компанией.'),
      choose('Как представить коллегу партнёру?', 'I’d like to introduce you to Maria, who leads our design team.',
        ['I present you Maria, she is the head of design team.', 'This is Maria. Maria is design.'],
        'Introduce you to + имя; дальше — пояснение с who. Present you — калька, а «head of design team» без артикля.'),
      fix('Hope you are fine.', 'I hope you are doing well.',
        ['I hope you are in well.', 'I hope you have well.'],
        'Принятая вежливая фраза — I hope you are doing well (или I hope you are well). Fine здесь не работает: это скорее ответ на «как дела?», а не пожелание.'),
      order('Я добавляю в копию коллегу, который вам поможет.', ['I am copying in my colleague, who will help you.'],
        'Copy in (или cc) — добавить в копию. Перед who нужна запятая: это добавочные сведения о коллеге.'),
      choose('Как объяснить, почему вы пишете незнакомому человеку?', 'I am writing because Anna from your team suggested I contact you.',
        ['I write you because your colleague told me.', 'I am writing to you because of your colleague Anna gave me your address.'],
        'Назвать, кто посоветовал, и использовать полное предложение. В остальных вариантах ошибки: I write you (нужно I’m writing to you) и because of перед целым предложением (нужно просто because).'),
      write('Вы руководите проектом в российской компании и пишете новому контакту в немецкой фирме (Ms. Weber). Вам дала её адрес Анна из той же фирмы. Представьтесь, объясните, почему пишете (ищете партнёра по логистике для запуска в Германии), попросите о 20-минутном созвоне на следующей неделе.',
        ['Приветствие по фамилии и подпись', 'Вы представились (должность, компания), без present myself', 'Названо, кто дал контакт', 'Понятно, чего вы хотите, и просьба конкретная (20 minutes, next week)', 'Нет Dear Sirs и Hope you are fine'],
        'Dear Ms. Weber,\n\nMy name is Ivan Petrov, and I am a project manager at Northwind. I am writing because Anna Keller from your team suggested I contact you.\n\nWe are preparing a product launch in Germany and are looking for a logistics partner. Would you have 20 minutes for a short call next week to discuss whether we could work together?\n\nI look forward to hearing from you.\n\nBest regards,\nIvan Petrov'),
    ],
  });

  // ---------- 11. Благодарность ----------
  L.push({
    id: 'thanks', icon: '🎉', title: 'Благодарность и завершение проекта', summary: 'Спасибо — конкретно',
    steps: [
      read(`<p>Хорошая благодарность <b>называет, за что именно</b> спасибо, и показывает результат. Итоговое письмо по проекту: <b>результат (цифры) → кого и за что благодарите → что дальше или чему научились → «рад поработать снова»</b>.</p>
<ul class="ex"><li class="good">Thank you for staying late on Thursday to fix the bug. It saved the release.</li><li class="good">We delivered the project on time and 5% under budget.</li><li class="good">It was a pleasure working with you.</li><li class="good">I look forward to working with you again.</li></ul>
<p>Ступени: <i>Thanks!</i> (чат) → <i>Thank you for your help.</i> (обычное) → <i>I really appreciate your support.</i> (тепло) → <i>I would like to express my sincere thanks…</i> (формально, редко).</p>`),
      read(`<ul class="ex"><li class="bad">Thank you for help me.</li><li class="good">Thank you for helping me.</li><li class="bad">I want to say you thanks for the support.</li><li class="good">I would like to thank you for your support.</li><li class="bad">Thanks for all.</li><li class="good">Thank you for everything. / Thank you for all your help.</li><li class="bad">I look forward to work with you.</li><li class="good">I look forward to working with you.</li><li class="bad">I appreciate you help.</li><li class="good">I appreciate your help.</li></ul>
<p>После <b>for</b> идёт существительное или форма на -ing: <i>thank you for helping</i>. В <b>look forward to</b> слово to — предлог, поэтому дальше -ing. Thank you for your attention — для конца доклада, а не письма.</p>`),
      fix('Thank you for help me with the report.', 'Thank you for helping me with the report.',
        ['Thank you for to help me with the report.', 'Thank you for you help me with the report.'],
        'После предлога for — форма на -ing: for helping.'),
      choose('Какая благодарность лучше?', 'Thank you for staying late on Thursday to fix the bug. It saved the release.',
        ['Thanks for all.', 'Thank you very very much for everything everything.'],
        'Конкретика (за что и какой результат) делает благодарность весомой. Общие слова и повторы звучат пусто.'),
      order('Мне было приятно работать с вами.', ['It was a pleasure working with you.'],
        'Устойчивая фраза: It was a pleasure working with you.'),
      choose('Как подвести итог проекта?', 'We delivered the project on time and 5% under budget. Thank you all for your hard work.',
        ['Finally, the project is finished. It was hard.', 'The project ended. All can go home.'],
        'Результат с цифрами и благодарность команде. В остальных вариантах нет ни результата, ни признания.'),
      fix('I want to say you thanks for the support.', 'I would like to thank you for your support.',
        ['I would like to thank to you for your support.', 'I would like to say thanks you for your support.'],
        'Thank — глагол с прямым дополнением: thank you. Say you thanks — калька.'),
      choose('Как закончить первую просьбу к малознакомому человеку?', 'I would be grateful for your help with this.',
        ['Do it, thanks.', 'Thanks in advance, I know you will do it.'],
        'I would be grateful… оставляет свободу выбора. Do it, thanks — приказ, а «I know you will do it» заранее считает согласие решённым (Thanks in advance вообще лучше приберечь для коллег).'),
      order('Благодарю всех за напряжённую работу над этим проектом.', ['Thank you all for your hard work on this project.'],
        'Thank you all for + существительное. Hard work — не hardworking.'),
      choose('Как выразить надежду на новое сотрудничество?', 'I look forward to working with you again.',
        ['I look forward to work with you again.', 'I look forward working with you again.'],
        'Look forward to + -ing. To здесь предлог: пропускать его нельзя, а после него идёт не инфинитив, а -ing.'),
      write('Проект по запуску нового сайта завершён: он готов на неделю раньше срока, расходы на 5% ниже бюджета. Напишите команде (Hi all): сообщите результат, поблагодарите трёх человек по имени за конкретный вклад (Anna — тестирование, Tom — дизайн, Maria — запуск) и выразите надежду поработать вместе снова.',
        ['Приветствие и подпись', 'В начале результат с цифрами', 'Благодарность конкретная: у каждого человека своя причина', 'Нет thank you for help me, thanks for all', 'Заканчивается I look forward to working with you again'],
        'Hi all,\n\nI am happy to share that the new website went live a week ahead of schedule, and we finished 5% under budget.\n\nA special thank you to Anna for her thorough testing, to Tom for the clean design, and to Maria for managing the launch so smoothly. Thank you all for your hard work on this project.\n\nI look forward to working with you again.\n\nBest regards,\nIvan'),
    ],
  });

  // ---------- 12. Чаты ----------
  L.push({
    id: 'chat', icon: '⚡', title: 'Сообщения в Slack и Teams', summary: 'Короче и проще письма',
    steps: [
      read(`<p>В рабочем чате принято писать <b>короче и проще</b>, чем в письме: без «Dear…», без «Kind regards», по одной мысли в сообщении. Главное правило: <b>вопрос или суть — в первом сообщении</b>. Одно «Hi» с ожиданием ответа раздражает: человек не знает, что вам нужно.</p>
<ul class="ex"><li class="good">Hi Anna, quick question: do you know where the Q3 report is saved?</li><li class="good">Can you take a look at this when you have a minute?</li><li class="good">FYI, the meeting has been moved to 3 p.m.</li><li class="good">Sounds good, thanks for the update.</li><li class="good">On it, I’ll send it by noon.</li></ul>`),
      read(`<p>Полезные короткие формулы: <i>Quick question —, Heads-up:, FYI, No worries, Got it, Will do, Sounds good, On it, Thanks!</i></p>
<ul class="ex"><li class="bad">Kindly be informed that the meeting is canceled.</li><li class="good">FYI, the meeting is canceled.</li><li class="bad">I would be most grateful if you would kindly review this at your earliest convenience.</li><li class="good">Can you take a look at this when you have a minute?</li><li class="bad">I will do the needful by noon.</li><li class="good">On it, I’ll send it by noon.</li><li class="bad">Hello. (и ждёте ответа)</li><li class="good">Hi! Quick question: …</li></ul>
<p>Но короткое не значит грубое: <i>Send the file</i> без смягчения звучит как приказ даже в чате. Добавьте <i>can you</i> или <i>could you</i>. И по-прежнему: после could/can — глагол без to, <i>explain me</i> — ошибка и в чате.</p>`),
      choose('Какое первое сообщение лучше всего?', 'Hi Anna, quick question: do you know where the Q3 report is saved?',
        ['Hello.', 'Dear Anna, I hope this message finds you well. I would like to ask you a question.'],
        'В чате вопрос стоит в первом сообщении. Одно «Hello» заставляет ждать, а письменная формальность не к месту.'),
      choose('Как попросить коллегу посмотреть документ?', 'Can you take a look at this when you have a minute?',
        ['I would be most grateful if you would kindly review this at your earliest convenience.', 'Look at this.'],
        'Короткая вежливая просьба. Слишком формальный вариант выглядит нелепо в чате, а Look at this — приказ.'),
      order('Отлично, спасибо, что держишь в курсе.', ['Sounds good, thanks for the update.'],
        'Короткая реакция в чате: Sounds good, thanks for the update.'),
      fix('Kindly be informed that the meeting is canceled.', 'FYI, the meeting is canceled.',
        ['FYI, the meeting are canceled.', 'FYI, the meeting is cancel.'],
        'В чате вместо «будьте проинформированы» пишут FYI или Heads-up. Meeting — единственное число: is canceled.'),
      choose('Коллега попросил прислать файл. Как ответить?', 'On it, I’ll send it by noon.',
        ['I will do the needful by noon.', 'Dear colleague, I confirm that I will send it.'],
        'On it — типичный ответ в чате. Do the needful и официальный тон не нужны.'),
      fix('Can you explain me how it works?', 'Can you explain how it works?',
        ['Can you explain me how does it work?', 'Can you explain to me how does it work?'],
        'Explain me — калька (explain to me или без адресата). Косвенный вопрос: how it works, без does.'),
      choose('Какое сообщение легче прочитать в чате?', 'The file is ready. Could you review it by 3 p.m.?',
        ['Hello, I hope that you are doing well and that your week is going nicely. I wanted to let you know that the file is ready and, additionally, I would like to ask whether it is possible that you might review it by 3 p.m.', 'Hi. File. Review. 3 p.m.'],
        'Коротко, но с полным смыслом и вежливой формой. Слишком длинный текст трудно читать, а телеграфный стиль звучит грубо.'),
      order('Не волнуйтесь, я этим займусь.', ['No worries, I will take care of it.'],
        'No worries — «ничего страшного, не волнуйтесь». I will take care of it — «займусь».'),
      write('Вам нужно, чтобы коллега Антон сегодня до 15:00 посмотрел ваш pull request (небольшая правка в расчёте скидок). Напишите ему сообщение в Slack: коротко, вежливо, с причиной и сроком. Без приветствия «Dear» и подписи.',
        ['Суть в первом же сообщении', 'Просьба вежливая (can/could you), без Review it', 'Есть срок (by 3 p.m.) и причина', 'Коротко: 2–3 предложения, без Dear и Kind regards', 'Есть Thanks'],
        'Hi Anton, quick favor: could you review my pull request today by 3 p.m.? It is a small fix in the discount calculation, and we want to release it this afternoon. Thanks!', 'chat'),
    ],
  });

  return L;
}
