// «Продвинутая грамматика и стиль», уроки 6–10. Формат и помощники — в advanced.js.

export function buildAdvanced2(h, lesson, { pre, ex, transform, cloze, wordform }) {
  const { read, choose, fix, arrange } = h;

  // ---------- 6. Эллипсис и замены ----------
  lesson('adv-ellipsis', 'Эллипсис и замены', 'so, not, do so, one(s), that of, those of', [
    read(`<p>Чтобы не повторять уже сказанное, английский заменяет слова короткими словами.</p>
<p><b>so / not</b> заменяют целое предложение после think, believe, expect, hope, suppose, be afraid. Отрицание: <i>I hope not</i>, <i>I’m afraid not</i>, а с think, believe, expect чаще <i>I don’t think so</i>. <b>If so / If not</b> — «если да / если нет».</p>
${ex('“Is the report ready?” “I believe <b>so</b>.”', '“Will the price go up?” “I hope <b>not</b>.”', 'Let me know if you can attend. If <b>not</b>, we will reschedule.')}
<p><b>do so</b> — формальная замена глагола с дополнением, которое уже названо. Только для действий, не для состояний.</p>
${ex('If you need to cancel the order, please <b>do so</b> before noon.', 'Anyone wishing to apply should <b>do so</b> by Friday.')}`),
    pre(cloze('“Is the report ready?” “I believe ___; Anna sent it an hour ago.”', ['so'],
      'После believe, think, expect, hope целое предложение заменяет so. Здесь ответ положительный, поэтому so, а не not.')),
    cloze('“Will the price go up?” “I hope ___; we can’t afford it.”', ['not'],
      'Отрицательный ответ после hope — I hope not. Конструкция I don’t hope so так не говорится.'),
    pre(transform('If you need to cancel the order, please cancel it before noon.', 'so', 'If you need to cancel the order, please', 'before noon.',
      ['do so'],
      'Do so заменяет глагол с дополнением (cancel it) и звучит формальнее, чем повтор.')),
    choose('Выберите форму: «The committee was asked to review the plan, and it ___ in March.»', 'did so',
      ['did it so', 'was done so', 'so did'],
      'Did so = reviewed the plan. Варианты did it so и was done so так не строятся, а so did меняет порядок слов и смысл («тоже сделал»).'),
    pre(fix('Will the budget be cut? I hope no.', 'Will the budget be cut? I hope not.',
      ['Will the budget be cut? I hope not so.', 'Will the budget be cut? I don’t hope so.'],
      'Отрицательный ответ после hope — только hope not. Hope no, hope not so и don’t hope so не говорят.')),
    read(`<p><b>one / ones</b> заменяют исчисляемое существительное, обычно после прилагательного или the: <i>the new template and the old one; the red folders and the blue ones</i>. Перед of-фразой one не ставят: нужны <b>that of</b> (единственное число) и <b>those of</b> (множественное).</p>
${ex('We reviewed two offers and chose the cheaper <b>one</b>.', 'Our delivery times are shorter than <b>those of</b> our competitors.', 'The climate in Lisbon is milder than <b>that of</b> Prague.', '*The salary in Germany is higher than the one of Poland.')}
<p>Вместо повтора существительного в сравнении используйте <i>that / those</i>, а не <i>the one of / the ones of</i>.</p>`),
    pre(cloze('Our delivery times are shorter than ___ of our competitors.', ['those'],
      'Delivery times — множественное число, поэтому those of.')),
    cloze('The climate in Lisbon is milder than ___ of Prague.', ['that'],
      'The climate — единственное число, поэтому that of.'),
    pre(choose('Выберите слово: «We reviewed two offers and chose the cheaper ___.»', 'one',
      ['ones', 'that', 'it'],
      'Заменяем исчисляемое существительное offer: the cheaper one. Ones — для множественного числа; that и it после прилагательного не ставятся.')),
    transform('Our costs are higher than the costs of our rivals.', 'those', 'Our costs are higher than', 'our rivals.',
      ['those of'],
      'Costs во множественном числе заменяется на those; затем of-фраза.'),
    transform('The new model is faster than the old model.', 'one', 'The new model is faster than', '',
      ['the old one', 'the older one'],
      'Чтобы не повторять model, ставим one после прилагательного.'),
    fix('The salary in Germany is higher than the one of Poland.', 'The salary in Germany is higher than that of Poland.',
      ['The salary in Germany is higher than those of Poland.', 'The salary in Germany is higher than one of Poland.'],
      'Salary — единственное число и стоит с of-фразой: that of Poland. The one of так не говорят.'),
  ]);

  // ---------- 7. Сослагательное и формальные конструкции ----------
  lesson('adv-subjunctive', 'Сослагательное и формальные конструкции', 'I suggest that he be…, It is essential that…, were it not for…', [
    read(`<p>После глаголов, выражающих пожелание или требование (<i>suggest, recommend, insist, demand, propose, require, request</i>), и после <i>It is essential / vital / important / necessary that</i> в придаточном стоит <b>голая форма глагола</b> — без -s и без времени. Это сослагательное наклонение (subjunctive); в американском английском оно живее, чем в британском (где часто пишут <i>should be</i>).</p>
${ex('I suggest that he <b>be</b> present at the meeting.', 'It is essential that every invoice <b>be</b> approved before payment.', 'The manager insisted that everyone <b>attend</b> the training.', 'We recommend that the team <b>not</b> use the old template.')}
<p>Отрицание — <i>not</i> перед глаголом, без do. Ошибка: <i class="en">I suggest that he is present</i> и <i class="en">requires that the payment will be made</i>.</p>`),
    pre(cloze('I suggest that he ___ present at the meeting.', ['be'],
      'После suggest в придаточном нужна форма be (не is, не should be в этом пропуске).')),
    cloze('It is essential that every invoice ___ approved before payment.', ['be'],
      'После It is essential that — тот же сослагательный be.'),
    transform('The manager said everyone must attend the training session.', 'insisted', 'The manager', 'the training session.',
      ['insisted that everyone attend', 'insisted that everyone should attend'],
      'После insist в придаточном — голая форма: that everyone attend (не attends).'),
    pre(fix('The contract requires that the payment is made within 30 days.', 'The contract requires that the payment be made within 30 days.',
      ['The contract requires that the payment will be made within 30 days.', 'The contract requires that the payment would be made within 30 days.'],
      'После require, как и после suggest, нужна форма be: that the payment be made. Will и would не используются.')),
    cloze('We recommend that the team ___ use the old template.', ['not', 'never'],
      'В сослагательном наклонении отрицание — not (или never) перед глаголом, без do.'),
    read(`<p><b>Were</b> вместо was — в нереальных условиях: <i>If I were you, I would send the proposal today.</i></p>
<p>В формальном письме условие часто строят без if, с инверсией:</p>
${ex('<b>Were it not for</b> the delay, we would be finished by now. (= If it weren’t for…)', '<b>Should you</b> need further information, please contact me. (= If you should need…)', '<b>Had we known</b> about the problem, we would have acted. (= If we had known…)')}
<p>В Were it not for порядок слов жёсткий: <i>Were it not for</i> + существительное. Ошибки: <i class="en">Was it not for</i>, <i class="en">Were not it for</i>.</p>`),
    pre(cloze('If I ___ you, I would send the proposal today.', ['were'],
      'Нереальное условие: If I were you. Was в такой формальной фразе не используется.')),
    transform('If it weren’t for your help, we would miss the deadline.', 'were', '', 'for your help, we would miss the deadline.',
      ['were it not'],
      'Условие без if: Were it not for + существительное.'),
    pre(transform('If you need further information, please contact me.', 'should', '', 'need further information, please contact me.',
      ['should you'],
      'Should you need… — формальная замена if you need.')),
    choose('Какая фраза построена по правилам сослагательного наклонения?', 'It is important that she not miss the deadline.',
      ['It is important that she will not miss the deadline.', 'It is important that she not to miss the deadline.'],
      'Сослагательное отрицание: that she not miss. Will not miss и not to miss здесь не работают.'),
    fix('Were it not the delay, we would be finished by now.', 'Were it not for the delay, we would be finished by now.',
      ['Was it not for the delay, we would be finished by now.', 'Were not it for the delay, we would be finished by now.'],
      'Устойчивое: Were it not for + существительное. Порядок Were it not и предлог for менять нельзя.'),
    pre(transform('It is necessary for the invoice to be signed by the director.', 'that', 'It is necessary', 'signed by the director.',
      ['that the invoice be', 'that the invoice should be'],
      'После It is necessary that — сослагательное be (или should be).')),
  ]);

  // ---------- 8. Выделение и порядок информации ----------
  lesson('adv-emphasis', 'Выделение и порядок информации', 'It was only when… that…, Key to…, известное → новое', [
    read(`<p>Урок «Акцент» в «Порядке слов» дал базу: <i>It was the client who…</i>, <i>What we need is…</i>. Здесь — то, что нужно в серьёзном тексте.</p>
${ex('<b>What we should do is</b> reduce our costs. (развёрнутый what-cleft)', 'More time is <b>what</b> we need. (обратный порядок)', '<b>All</b> we need is more time. (= только это)', '<b>It was only when</b> I checked the logs <b>that</b> I noticed the error.', '<b>The reason why</b> we were late is that the supplier shipped the parts late.')}
<p>Вынос вперёд с глаголом be: <i>Key to success is clear communication. Among the risks is a lack of testing. Particularly worrying are the figures for Q3.</i> Глагол согласуется с тем, что стоит после него.</p>`),
    pre(transform('We should reduce our costs.', 'what', '', 'reduce our costs.',
      ['what we should do is', 'what we should do is to'],
      'Wh-cleft: What we should do is (to) reduce our costs. После is инфинитив бывает с to и без.')),
    pre(cloze('More time is ___ we need.', ['what', 'all'],
      'Обратный порядок: X is what we need. All тоже подходит: More time is all we need.')),
    transform('I noticed the error only after I checked the logs.', 'only', 'It was', 'checked the logs that I noticed the error.',
      ['only when I', 'only after I'],
      'It was only when / after … that …: выделяем момент, когда узнали об ошибке.'),
    pre(choose('Как сказать: «Ключ к нашему успеху — чёткая коммуникация»?', 'Key to our success is clear communication.',
      ['Key to our success are clear communication.', 'Key to our success it is clear communication.', 'Key our success is to clear communication.'],
      'Key to + существительное выносится вперёд, затем is и подлежащее. Communication в единственном числе, поэтому is.')),
    transform('One of the risks is a lack of backup.', 'among', '', 'is a lack of backup.',
      ['among the risks'],
      'Among the risks is… — вынос вперёд, глагол is согласуется с a lack of backup.'),
    read(`<p><b>Известное → новое.</b> Читатель легче понимает предложение, которое начинается с известного и заканчивается новой информацией. Самое важное и новое ставьте в конец, где оно получает ударение.</p>
${ex('We introduced a new expense policy in January. <b>The policy</b> has already cut travel costs <b>by 15%</b>.', '*We introduced a new expense policy in January. A 15% drop in travel costs has already been delivered by the policy.')}
<p>Если известное неудобно делать подлежащим, помогает пассив: <i>The report was sent to Legal by Anna</i>, когда в предыдущем предложении речь шла о report. И в конце предложения лучше не оставлять мелкие слова: заканчивайте тем, что хотите запомнить.</p>`),
    pre(choose('We introduced a new expense policy in January. Какое следующее предложение лучше: начинается с известного, а новое стоит в конце?', 'The policy has already cut travel costs by 15%.',
      ['Travel costs have already dropped by 15% thanks to the policy.', 'By 15% have travel costs already been cut by the policy.'],
      'Начинаем с известного (The policy) и заканчиваем новым (cut travel costs by 15%). В других вариантах новое стоит в начале, а известное — в конце, либо слова искусственно переставлены.')),
    transform('We were late because the supplier shipped the parts too late.', 'reason', 'The', 'is that the supplier shipped the parts too late.',
      ['reason for our delay', 'reason for the delay', 'reason we were late', 'reason why we were late'],
      'The reason (why) … is that … — типичная схема объяснения причины.'),
    pre(cloze('It was not ___ the client called that we realized the problem.', ['until'],
      'It was not until … that … — «только когда». Иначе можно сказать: Only when…')),
    fix('It is the delivery date what worries us most.', 'It is the delivery date that worries us most.',
      ['It is the delivery date who worries us most.', 'What worries us most it is the delivery date.'],
      'В cleft-предложении после выделенной части — that (или who о людях). What так не используется.'),
    cloze('Equally important ___ the quality of the data.', ['is'],
      'Вынос вперёд: глагол is согласуется с the quality (единственное число).'),
    transform('The figures for Q3 are particularly worrying.', 'particularly', '', 'are the figures for Q3.',
      ['particularly worrying'],
      'Вынос прилагательного с наречием вперёд: Particularly worrying are the figures for Q3.'),
  ]);

  // ---------- 9. Будущее в прошлом и формальное будущее ----------
  lesson('adv-future', 'Будущее в прошлом и формальное будущее', 'was going to, would, be to, be due to, be about to', [
    read(`<p><b>Будущее в прошлом</b> — взгляд из прошлого вперёд. <b>Was / were going to</b> — был план (часто он не сбылся); <b>would</b> — что случилось позже в рассказе; <b>was about to</b> — вот-вот; <b>was to</b> — запланировано официально.</p>
${ex('We <b>were going to</b> launch in May, but the regulator asked us to wait.', 'Anna joined the company in 2015. Five years later she <b>would become</b> head of sales.', 'I <b>was about to</b> send the report when the server crashed.', 'The meeting <b>was to</b> take place on Monday.')}
<p>Was going to ≈ «собирались», would — рассказ о последствиях, не о планах: <i class="en">She joined in 2015 and she was going to become the head of sales five years later</i> звучит как намерение.</p>`),
    pre(transform('We planned to launch in May, but the regulator asked us to wait.', 'going', 'We', 'launch in May, but the regulator asked us to wait.',
      ['were going to'],
      'Был план, который не сбылся: were going to + инфинитив.')),
    choose('Выберите форму: «Anna joined the company in 2015. Five years later she ___ head of sales.»', 'would become',
      ['will become', 'is becoming', 'would became'],
      'Взгляд из прошлого (2015) на то, что случилось позже: would + инфинитив.'),
    pre(transform('Just as I was ready to send the report, the server crashed.', 'about', 'Just as', 'send the report, the server crashed.',
      ['I was about to'],
      'Was about to — «вот-вот»: действие почти началось.')),
    fix('The train was due arrive at 9:00, but it was late.', 'The train was due to arrive at 9:00, but it was late.',
      ['The train was due arriving at 9:00, but it was late.', 'The train was due for arrive at 9:00, but it was late.'],
      'Be due to + инфинитив — «по расписанию».'),
    cloze('The two companies are on the ___ of signing a deal.', ['verge', 'brink'],
      'On the verge / brink of + -ing — «на грани, вот-вот».'),
    read(`<p><b>Формальное будущее</b> встречается в новостях, инструкциях и официальных письмах.</p>
${ex('The CEO <b>is to</b> announce the results on Monday. (так решено)', 'All visitors <b>are to</b> report to reception. (распоряжение)', 'The final report <b>is due to</b> be published next week. (по плану)', 'We <b>are about to</b> release the update. (вот-вот)', 'The two firms <b>are on the verge of</b> signing a deal. (на грани)')}
<p><b>be to</b> — по договорённости или как приказ; <b>be due to</b> — по расписанию; <b>be about to</b> — очень скоро; <b>be on the verge of</b> — на грани (важного или опасного события). В разговоре чаще <i>is going to</i> и <i>will</i>.</p>`),
    pre(transform('The final report is expected to be published next week.', 'due', 'The final report is', 'published next week.',
      ['due to be'],
      'Запланировано по графику: is due to be published.')),
    pre(choose('Какое предложение звучит как официальное распоряжение?', 'All staff are to complete the training by June 30.',
      ['All staff are about to complete the training by June 30.', 'All staff were due the training by June 30.', 'All staff are on the verge of completing the training by June 30.'],
      'Be to + инфинитив — распоряжение или официальный план. Остальные варианты не подходят по смыслу или грамматике.')),
    pre(transform('The company almost went bankrupt last year.', 'verge', 'The company was', 'bankruptcy last year.',
      ['on the verge of'],
      'On the verge of + существительное или -ing — «на грани».')),
    transform('Under the original plan, Maria would lead the project.', 'was', 'Under the original plan, Maria', 'lead the project.',
      ['was to', 'was going to'],
      'Согласно плану: was to (формально) или was going to.'),
    cloze('Sorry, I can’t talk now. I am ___ to join a call.', ['about', 'due'],
      'About to — вот-вот; due to — по расписанию.'),
    choose('Как сказать, что компания почти подписала контракт, но клиент отказался?', 'We were on the verge of signing the contract when the client withdrew.',
      ['We were to signing the contract when the client withdrew.', 'We were due sign the contract when the client withdrew.', 'We were on verge to sign the contract when the client withdrew.'],
      'On the verge of + -ing, с артиклем the. Остальные варианты ошибочны.'),
  ]);

  // ---------- 10. Абзац и текст ----------
  lesson('adv-paragraph', 'Абзац и текст', 'Тема абзаца, связность, порядок предложений', [
    read(`<p><b>Абзац — одна мысль.</b> Первое предложение называет тему и главный вывод (topic sentence), следующие — причины, примеры, цифры, последнее — вывод или переход. Для делового письма это правило важнее красоты: читатель должен понять суть, прочитав только первые строки.</p>
<p><b>Связность между предложениями</b> создают: повтор ключевого слова или местоимение (<i>the database … it</i>), слово-обобщение (<i>This delay, This decision</i>), связки (<i>As a result, However, For example, First / Second</i>) и порядок «известное → новое».</p>
${ex('Our sales team has outgrown the current customer database. <b>It</b> was designed for fifty accounts, and we now manage more than four hundred. <b>As a result</b>, reports take hours to generate.')}`),
    pre(arrange('Расставьте предложения абзаца по порядку',
      ['Our sales team has outgrown the current customer database.', 'It was designed for fifty accounts, and we now manage more than four hundred.', 'As a result, reports take hours to generate and often contain errors.', 'We therefore recommend moving to a new system by the end of the quarter.'],
      'Тема (база устарела), причина (it was designed for fifty accounts), следствие (As a result), вывод (We therefore recommend).')),
    pre(choose('Четыре предложения образуют один абзац о дистанционной работе, но одно из них не по теме. Какое?', 'Our office is located near the central train station.',
      ['Remote work has changed how our teams collaborate.', 'Meetings are shorter and more focused than they used to be.', 'Written updates have replaced many status calls.'],
      'Абзац о том, как изменилась совместная работа. Адрес офиса к теме не относится.')),
    pre(choose('Выберите лучшее первое предложение абзаца. Продолжение: “Employees can choose their hours, work from home two days a week, and take extra leave during the holidays.”', 'Our new policy gives employees much more flexibility.',
      ['Employees can choose their hours.', 'Many companies have policies about working hours.', 'I am writing to tell you about something.'],
      'Первое предложение называет общую мысль, которую подтверждают детали. Employees can choose their hours — лишь одна из деталей, Many companies have… слишком общее, I am writing… ничего не сообщает.')),
    cloze('We moved the launch to June. ___ decision gave the team time to finish testing.', ['This', 'That', 'The'],
      'This decision — слово-обобщение, которое связывает предложение с предыдущим.'),
    pre(arrange('Расставьте предложения абзаца по порядку',
      ['The project is two weeks behind schedule.', 'There are two main reasons for this.', 'First, the supplier delivered the hardware late.', 'Second, we underestimated the time needed for testing.', 'We will therefore ask the client to extend the deadline to the end of June.'],
      'Тема (отставание), анонс причин (two main reasons), First, Second и вывод (therefore).')),
    read(`<p><b>Лишнее предложение.</b> В хорошем абзаце все предложения работают на тему. Если предложение не помогает основной мысли, уберите его, даже если оно интересное.</p>
<p><b>Начало абзаца.</b> Лучшее первое предложение: (1) обобщает то, что идёт дальше, (2) не повторяет деталь, (3) не пустое («I want to tell you about…»). Для деловых писем: сначала вывод или просьба, потом объяснение.</p>
${ex('<b>The new software has already saved several teams a lot of time.</b> For example, the Berlin team cut its report time from four hours to one.')}`),
    pre(choose('Пять предложений образуют один абзац о клиентском опросе, но одно из них не по теме. Какое?', 'The cafeteria menu will change in January.',
      ['Our customer survey produced three clear results.', 'Most customers want faster delivery.', 'Many customers also asked for better tracking of orders.', 'A third group wanted lower prices.'],
      'Абзац пересказывает результаты опроса. Меню столовой к теме не относится.')),
    choose('Выберите лучшее первое предложение абзаца. Продолжение: “For example, the Berlin team cut its report time from four hours to one, and the Madrid team no longer needs paper forms.”', 'The new software has already saved several teams a lot of time.',
      ['Software is a major part of modern business.', 'The Berlin team’s report time was four hours.', 'Please note the following.'],
      'Нужна мысль, которую подтверждают два примера. Software is a major part… слишком общее, фраза про Berlin — деталь, Please note… пустая.'),
    wordform('We lost three clients in a month. This ___ was a serious blow to the sales team.', 'LOSE', ['loss'],
      'Lose → loss. Существительное-обобщение связывает предложение с предыдущим.'),
    transform('The team missed the deadline. The reason was a late delivery.', 'because', 'The team missed the deadline', 'a late delivery.',
      ['because of'],
      'Два предложения объединяются через because of + существительное.'),
    cloze('For ___, the Berlin team cut its report time from four hours to one.', ['example', 'instance'],
      'For example / for instance вводит пример, подтверждающий тему абзаца.'),
    cloze('To ___ up, the project is on track and within budget.', ['sum', 'wrap'],
      'To sum up — «подводя итог»: вывод в конце абзаца.'),
  ]);
}
