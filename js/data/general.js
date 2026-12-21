// Модуль «Общий английский»: 12 уроков-ситуаций вне рабочих задач. Движок и типы шагов — js/lessons.js.
// В уроке: две теории, 8 упражнений и финальный шаг write (короткое сообщение, проверка js/writecheck.js без ИИ).
// Американский разговорный вариант. В choose и fix верный вариант ровно один: отвлекающие должны быть явно неверны
// (грамматика, калька, не тот смысл или регистр), а не «тоже можно, но чуть хуже».

const write = (ru, checklist, model) => ({ goal: 'write', ru, kind: 'chat', checklist, model });

export function buildGeneral({ read, order, choose, fix }) {
  const L = [];
  const lesson = (id, title, summary, steps) => L.push({ id, icon: String(L.length + 1), title, summary, steps });

  // ---------- 1 ----------
  lesson('g-smalltalk-start', 'Small talk: начать разговор', 'Погода, место, общий повод и безопасные темы', [
    read(`<p>Small talk — не пустая болтовня, а тёплое начало разговора, прежде чем перейти к делу. Начинайте с того, что у вас обоих <b>прямо сейчас перед глазами</b>: погода, место, событие, еда.</p>
<ul class="ex"><li class="good">Crazy weather today, huh?</li><li class="good">Have you been here before?</li><li class="good">How’s your week going?</li><li class="good">So, how do you know Sam?</li></ul>
<p>Хвостики <i>huh?</i> и <i>right?</i> превращают замечание в приглашение ответить.</p>`),
    read(`<p><b>Безопасные темы:</b> погода, выходные и отпуск, еда, город, поездки, сериалы, питомцы, общее мероприятие.</p>
<p><b>Лучше не начинать:</b> зарплата, политика, религия, возраст, вес и внешность, «почему у вас нет детей».</p>
<ul class="ex"><li class="good">Are you watching anything good these days?</li><li class="bad">How much do you make?</li><li class="bad">You look tired. Did you gain weight?</li></ul>`),
    choose('Вы вместе ждёте начала конференции. Что естественно сказать незнакомому человеку?', 'Pretty packed in here, huh?',
      ['How old are you?', 'So, how much do you make here?'],
      'Замечание о том, что вокруг, с хвостиком huh? — самый лёгкий старт. Вопросы о возрасте и зарплате неуместны.'),
    order('Как проходит твоя неделя?', ['How is your week going?'],
      'How is your week going? — стандартное начало. В речи обычно How’s.'),
    fix('How do you like here?', 'How do you like it here?',
      ['How you like it here?', 'How do you like here it?'],
      'Like требует дополнения: How do you like it here? Русское «Как вам здесь?» дополнения не имеет, отсюда ошибка.'),
    choose('Как спросить «Вы уже бывали здесь раньше?»', 'Have you been here before?',
      ['Did you be here before?', 'Are you been here before?'],
      'Опыт до настоящего момента — Present Perfect: have you been.'),
    fix('What a nice weather!', 'What nice weather!',
      ['What the nice weather!', 'What a nice weathers!'],
      'Weather неисчисляемое: без артикля a и без множественного числа.'),
    order('Ты смотришь сейчас что-нибудь хорошее?', ['Are you watching anything good these days?'],
      'These days — «сейчас, в последнее время». Anything в вопросе, прилагательное good стоит после него.'),
    choose('Какая тема безопасна для разговора с новым коллегой?', 'Any fun plans for the weekend?',
      ['So who did you vote for?', 'Why don’t you have kids yet?'],
      'Планы на выходные — классическая нейтральная тема. Политика и дети — личное.'),
    fix('How do you know about Maria?', 'How do you know Maria?',
      ['From where you know Maria?', 'How are you knowing Maria?'],
      '«Откуда вы знаете Марию?» (как знакомы) — How do you know Maria? Know about — «знать о чём-то», а know — глагол состояния, без -ing.'),
    write('Новый коллега Алекс только что присоединился к рабочему чату. Поприветствуйте, задайте один лёгкий вопрос (например, о выходных или первой неделе).',
      ['Есть тёплое приветствие с именем', 'Задан открытый лёгкий вопрос', 'Нет личных тем', 'Два-три коротких предложения'],
      'Hi Alex, welcome to the team! How’s your first week going so far? Let me know if you need anything.'),
  ]);

  // ---------- 2 ----------
  lesson('g-smalltalk-keep', 'Поддержать и закончить', 'Не отвечать односложно и вежливо уйти', [
    read(`<p>Ответ из одного слова (<i>Fine.</i> <i>Yes.</i>) звучит как «отстаньте». Рецепт: <b>ответ + деталь + вопрос</b>.</p>
<ul class="ex"><li class="bad">Yes, I did.</li><li class="good">Yeah, we went hiking. The views were amazing. Do you hike at all?</li></ul>
<p>Показывайте интерес: <i>Oh, nice!</i> · <i>No way!</i> · <i>That sounds fun.</i> · <i>How was it?</i> · <i>What did you think?</i></p>`),
    read(`<p>Уйти из разговора резко нельзя, нужна «мягкая посадка»: <b>сигнал + причина + тёплые слова</b>.</p>
<ul class="ex"><li class="good">Anyway, I should get back to work. It was great chatting with you!</li><li class="good">I’ll let you get back to it. See you around!</li><li class="bad">I have to go. Bye.</li></ul>
<p><i>Anyway</i> и <i>well</i> — сигнал «пора закругляться».</p>`),
    choose('Вас спросили: «How was your weekend?» Какой ответ поддержит разговор?', 'Really good, thanks. We visited my parents. How about yours?',
      ['Fine.', 'It was normal.'],
      'Оценка, деталь и встречный вопрос — разговор продолжается. Fine и It was normal обрывают его, а normal вместо «нормально» ещё и калька.'),
    order('Звучит здорово. Как всё прошло?', ['That sounds great, how did it go?'],
      'That sounds great — реакция, how did it go? — вопрос «как прошло».'),
    fix('It sounds interestingly.', 'That sounds interesting.',
      ['That sounds like interesting.', 'It hears interesting.'],
      'После sound идёт прилагательное, а не наречие. Like нужно только перед существительным: sounds like a plan.'),
    choose('Нужно вежливо закончить разговор. Что сказать?', 'Anyway, I should get going. It was nice talking to you!',
      ['I am tired of this conversation. Goodbye.', 'So, finish. Bye.'],
      'Anyway обозначает конец, I should get going — мягкая причина, а в конце тёплая фраза.'),
    order('Не буду тебя отвлекать от дел.', ['I will let you get back to it.'],
      'Дословно «позволю тебе вернуться к делу» — очень естественный способ уйти.'),
    fix('It was nice to talking with you.', 'It was nice talking with you.',
      ['It was nice talk with you.', 'It was nice to talked with you.'],
      'Либо It was nice talking with you, либо It was nice to talk with you. Смешивать нельзя.'),
    choose('Собеседник рассказывает, что недавно переехал. Какая реакция покажет интерес?', 'Oh, nice! How are you liking the new place?',
      ['Congratulations with moving!', 'I see. Anyway, bye.'],
      'Реакция плюс вопрос о новом месте. How are you liking…? — живой разговорный оборот.'),
    fix('I must to go now, see you.', 'I have to go now, see you.',
      ['I have go now, see you.', 'I must going now, see you.'],
      'После must — глагол без to. В разговоре об уходе естественнее I have to или I’ve got to go.'),
    write('Коллега написал в чат: «How was your vacation?» Ответьте не односложно: оценка, одна деталь и встречный вопрос.',
      ['Есть оценка (great, relaxing…)', 'Есть хотя бы одна деталь', 'Есть встречный вопрос', 'Тон дружелюбный и живой'],
      'It was great, thanks! We spent a week by the lake and did a lot of swimming. How about you, any trips coming up?'),
  ]);

  // ---------- 3 ----------
  lesson('g-weekend', 'Выходные, отпуск и планы', 'Что делали и что собираетесь', [
    read(`<p>О прошедших выходных — <b>Past Simple</b>, о планах — <b>be going to</b> и Present Continuous.</p>
<ul class="ex"><li class="good">We went to the beach on Saturday.</li><li class="good">I’m going to visit my sister.</li><li class="good">We’re flying to Lisbon next week.</li><li class="good">Not much, just chilled at home.</li></ul>
<p><i>Chill</i>, <i>take it easy</i> — «отдыхать, не напрягаться».</p>`),
    read(`<p>Русские кальки, которых нужно избегать:</p>
<ul class="ex"><li class="bad">On the weekend I rested on the nature.</li><li class="good">We spent the weekend outdoors.</li><li class="bad">I will go to the vacation.</li><li class="good">I’m going on vacation.</li></ul>
<p>Американцы говорят <i>on the weekend</i> и <i>vacation</i>; британцы — <i>at the weekend</i> и <i>holiday</i>.</p>`),
    fix('I’m going in vacation next week.', 'I’m going on vacation next week.',
      ['I’m going at vacation next week.', 'I’m going to the vacation next week.'],
      'Устойчивое выражение go on vacation.'),
    choose('«Что-нибудь интересное на выходных?» — планы на будущее.', 'Do you have any plans for the weekend?',
      ['Do you have some plans on weekend?', 'Are you have any plans for the weekend?'],
      'Plans for the weekend — вопрос о планах. Have в значении «иметь» не требует are.'),
    order('Мы весь выходной просто отдыхали дома.', ['We just chilled at home all weekend.', 'We just chilled all weekend at home.', 'All weekend we just chilled at home.'],
      'Just перед глаголом, all weekend — без предлога и артикля.'),
    fix('How was your weekend? — Good, we rested on the nature.', 'How was your weekend? — Good, we spent it outdoors.',
      ['How was your weekend? — Good, we rested in the nature.', 'How was your weekend? — Good, we relaxed on nature.'],
      '«На природе» — outdoors или in the countryside; on the nature — калька.'),
    choose('Что ответить на «Got any plans for the holidays?»', 'Yeah, we’re visiting my parents for a few days.',
      ['Yes, we visited my parents next week.', 'Yes, we will to visit my parents.'],
      'Договорённость на будущее — Present Continuous.'),
    order('Ты уже решил, куда поедешь в отпуск?', ['Have you decided where you are going for vacation?'],
      'В косвенном вопросе после where прямой порядок: where you are going.'),
    fix('We have been to Spain last summer.', 'We went to Spain last summer.',
      ['We have gone to Spain last summer.', 'We were go to Spain last summer.'],
      'С last summer — только Past Simple.'),
    choose('Как спросить о поездке, которая только что закончилась?', 'How was your trip?',
      ['How is your trip was?', 'How did your trip?'],
      'How was…? — стандартный вопрос о впечатлении.'),
    write('Друг из команды спросил: «Any plans for the weekend?» Ответьте, что собираетесь делать, и спросите о его планах.',
      ['Планы описаны в будущем времени', 'Нет калек rest on the nature и go to vacation', 'Есть встречный вопрос'],
      'Not much yet. I’m going to meet some friends on Saturday and take it easy on Sunday. How about you?'),
  ]);

  // ---------- 4 ----------
  lesson('g-colleagues', 'Кофе, обед и корпоратив', 'Представиться и поболтать с коллегами', [
    read(`<p>Представиться по-американски просто: имя, что делаете, рукопожатие, улыбка.</p>
<ul class="ex"><li class="good">Hi, I’m Ivan. I work on the data team.</li><li class="good">I don’t think we’ve met. I’m Olga.</li><li class="good">Nice to meet you.</li><li class="good">Nice seeing you again.</li></ul>
<p><i>Meet</i> — первая встреча, <i>see</i> — повторная.</p>`),
    read(`<p>Приглашения и предложения:</p>
<ul class="ex"><li class="good">Do you want to grab lunch?</li><li class="good">Want to get some coffee?</li><li class="good">We’re going out after work. You should come!</li><li class="good">I’d love to, but I can’t today. Rain check?</li></ul>
<p><i>Grab</i> — «перехватить», <i>rain check</i> — «давай в другой раз».</p>`),
    choose('Вы пришли в новую команду. Коллега незнаком. Как начать?', 'I don’t think we’ve met. I’m Ivan.',
      ['We don’t know each other, say your name.', 'Who are you?'],
      'I don’t think we’ve met — стандартный и вежливый заход.'),
    order('Очень приятно познакомиться.', ['It is really nice to meet you.'],
      'Первое знакомство — meet, а не see.'),
    fix('Nice to meet you again!', 'Nice to see you again!',
      ['Nice to see with you again!', 'Nice see you again!'],
      'При повторной встрече обычно говорят see: Nice to see you again. Meet — для первого знакомства.'),
    choose('Вы хотите позвать коллегу пообедать.', 'Do you want to grab lunch?',
      ['Do you want to grab a lunch with me to eat it?', 'You will eat with me.'],
      'Grab lunch — без артикля: естественно и ненавязчиво.'),
    order('Может, выпьем кофе после совещания?', ['Do you want to get coffee after the meeting?'],
      'Get coffee — неформально; after the meeting — после совещания.'),
    fix('I would love, but I can’t today.', 'I would love to, but I can’t today.',
      ['I would love to it, but I can’t today.', 'I loved to, but I can’t today.'],
      'После I’d love нужно to: глагол подразумевается.'),
    choose('Вы вынуждены отказаться, но хотите в другой раз.', 'I can’t today. Can I take a rain check?',
      ['I don’t want. Maybe never.', 'Sorry, I have no time for you.'],
      'Rain check — вежливое «перенесём».'),
    fix('What do you work?', 'What do you do?',
      ['What are you work?', 'Who do you work by?'],
      '«Кем вы работаете?» — What do you do? What do you work — калька.'),
    write('Позовите коллегу Дэна на обед сегодня. Коротко: приглашение, время и что можно отказаться.',
      ['Есть приглашение (grab, get)', 'Указано время', 'Фраза без давления (no worries if…)'],
      'Hey Dan, want to grab lunch around 12:30? No worries if you’re swamped, we can do it another day.'),
  ]);

  // ---------- 5 ----------
  lesson('g-wishes', 'Поздравления и соболезнования', 'Пожелания в радости и в беде', [
    read(`<p>Поздравляем коротко и тепло:</p>
<ul class="ex"><li class="good">Congratulations on your promotion!</li><li class="good">Congrats, you totally deserve it!</li><li class="good">Happy birthday! I hope you have a great one.</li><li class="good">Happy holidays! Enjoy your time off.</li></ul>
<p><i>Congratulations <b>on</b></i>, а не <i class="en">with</i>. <i>Congratulations</i> обычно не говорят на день рождения и в Новый год.</p>`),
    read(`<p>Когда случилась беда, не нужны бодрые фразы:</p>
<ul class="ex"><li class="good">I’m so sorry for your loss.</li><li class="good">I’m thinking of you. Please take all the time you need.</li><li class="good">Get well soon!</li><li class="good">I hope you feel better.</li><li class="bad">I compassionate you.</li></ul>
<p><i>I’m sorry</i> здесь — «мне жаль», а не извинение.</p>`),
    fix('Congratulations with your new job!', 'Congratulations on your new job!',
      ['Congratulations for your new job!', 'Congratulate you with your new job!'],
      'Congratulations on + повод.'),
    choose('У коллеги день рождения. Что написать?', 'Happy birthday! Hope you have a great one.',
      ['Congratulations with your birthday!', 'I congratulate you with the birthday.'],
      'В день рождения — Happy birthday.'),
    order('Ты это полностью заслужил.', ['You totally deserve it.'],
      'Deserve — «заслуживать», totally — разговорное усиление.'),
    choose('У коллеги умер близкий человек. Что написать?', 'I’m so sorry for your loss. I’m thinking of you.',
      ['That’s really bad luck. Cheer up!', 'No way! What happened exactly?'],
      'Сочувствие и поддержка; расспросы и бодрые призывы неуместны.'),
    fix('I hope you will get well soon to you.', 'I hope you get well soon.',
      ['I hope you are getting well soon to you.', 'I hope you to get well soon.'],
      'После hope о будущем обычно ставят настоящее: I hope you get well. To you не нужно: пожелание и так обращено к собеседнику.'),
    order('Бери столько времени, сколько нужно.', ['Please take all the time you need.'],
      'All the time you need — «всё нужное время».'),
    choose('Коллега выходит в отпуск на праздники. Что пожелать?', 'Have a great break, and happy holidays!',
      ['I wish you to have holidays.', 'Congratulations with the holidays!'],
      'Have a great… — обычная формула пожелания. I wish you to… звучит неестественно.'),
    fix('I wish you to have a nice weekend.', 'Have a nice weekend!',
      ['I wish you having a nice weekend.', 'I want you have a nice weekend.'],
      'Носители говорят Have a nice weekend!, а не I wish you to…'),
    write('Коллега Мария получила повышение. Поздравьте в рабочем чате: тепло и без лишней торжественности.',
      ['Congratulations on…', 'Одна личная фраза (deserve it, well earned)', 'Не слишком официально'],
      'Congratulations on your promotion, Maria! You totally deserve it. Looking forward to working with you in your new role.'),
  ]);

  // ---------- 6 ----------
  lesson('g-chat', 'Реакции в рабочих чатах', 'No worries, haha, sounds good', [
    read(`<p>В чате отвечают коротко, но дружелюбно.</p>
<ul class="ex"><li class="good">Sounds good!</li><li class="good">Got it, thanks.</li><li class="good">On it.</li><li class="good">No worries.</li><li class="good">My bad, fixing it now.</li><li class="good">Haha, that’s hilarious.</li></ul>
<p><i>Got it</i> — «понял», <i>on it</i> — «уже занимаюсь».</p>`),
    read(`<p>Точка в конце короткого ответа может звучать сухо: <i>Fine.</i> читается как «ладно, отстань». Восклицательный знак или эмодзи смягчают. На <i>thank you</i> отвечают <i>No problem</i>, <i>Anytime</i>, <i>You’re welcome</i>.</p>
<ul class="ex"><li class="good">Thanks so much! — Anytime!</li><li class="bad">Thanks so much! — Please.</li></ul>`),
    choose('Вам написали: «Thanks for the quick fix!» Ответьте.', 'Anytime! Glad I could help.',
      ['Please.', 'Not for what.'],
      'Anytime — «всегда пожалуйста». Please и not for what — кальки.'),
    fix('— Sorry I’m late. — Nothing terrible.', '— Sorry I’m late. — No worries.',
      ['— Sorry I’m late. — No matter it.', '— Sorry I’m late. — Nothing scary.'],
      '«Ничего страшного» — No worries.'),
    choose('Вас просят отправить файл, и вы уже начали. Что ответить?', 'On it!',
      ['I am on the file doing!', 'I do it already now!'],
      'On it — «уже делаю».'),
    order('Моя вина, сейчас всё исправлю.', ['My bad, I will fix it now.'],
      'My bad — лёгкое признание ошибки в неформальном чате.'),
    choose('Коллега предлагает встретиться в три. Вы согласны.', 'Sounds good, see you then!',
      ['It sounds well, see you then!', 'I am agree, see you then!'],
      'Sounds good — «подходит». I am agree — ошибка: agree — глагол.'),
    fix('I am agree with you.', 'I agree with you.',
      ['I am agreeing with you it.', 'I agree on you.'],
      'Agree — глагол, без am.'),
    choose('Коллега прислал смешную картинку. Отреагируйте.', 'Haha, that’s hilarious!',
      ['I am laughing about it very strongly.', 'This is a very funny joke of yours, thank you.'],
      'Коротко и живо. Длинные формальные фразы в чате звучат странно.'),
    order('Понял, спасибо, что предупредил.', ['Got it, thanks for the heads-up.'],
      'Heads-up — «предупреждение заранее».'),
    write('Вы на 15 минут опаздываете на созвон. Напишите в чат команды: коротко, извинитесь и предложите начать без вас.',
      ['Есть извинение (sorry, my bad)', 'Сказано, на сколько опоздаете', 'Коротко, без лишних формальностей'],
      'Sorry, running about 15 minutes late. Feel free to start without me, I’ll catch up.'),
  ]);

  // ---------- 7 ----------
  lesson('g-travel', 'Аэропорт, отель, такси', 'Регистрация, заселение, дорога', [
    read(`<p>В аэропорту и отеле вежливость — это <b>Could I…?</b>, <b>I’d like…</b>, <b>Is there…?</b></p>
<ul class="ex"><li class="good">Could I get a window seat?</li><li class="good">I’d like to check in, please.</li><li class="good">Is breakfast included?</li><li class="good">What time is check-out?</li></ul>`),
    read(`<p>Такси и дорога:</p>
<ul class="ex"><li class="good">Could you take me to this address, please?</li><li class="good">How long will it take?</li><li class="good">Can you drop me off here?</li><li class="good">Keep the change.</li></ul>
<p><i>Drop off</i> — высадить, <i>pick up</i> — забрать.</p>`),
    choose('Вы на стойке регистрации и хотите место у окна.', 'Could I get a window seat, please?',
      ['Give me a window place.', 'I want window chair.'],
      'Место в самолёте — seat, не place и не chair.'),
    order('Во сколько выезд из отеля?', ['What time is check-out?', 'What is check-out time?'],
      'Check-out — выезд, check-in — заезд.'),
    fix('Is the breakfast include?', 'Is breakfast included?',
      ['Is breakfast include it?', 'Does breakfast included?'],
      'Include в пассиве: is breakfast included. Артикль не нужен, речь о завтраке вообще.'),
    choose('Ваш чемодан не прилетел. Что сказать?', 'My suitcase didn’t arrive.',
      ['My baggages didn’t arrive.', 'I have lost my luggages.'],
      'Luggage и baggage неисчисляемые, без -s; didn’t arrive — просто и точно.'),
    order('Не могли бы вы отвезти меня по этому адресу?', ['Could you take me to this address?'],
      'Take someone to — «отвезти».'),
    fix('Can you drop me here off, please?', 'Can you drop me off here, please?',
      ['Can you drop off me here, please?', 'Can you drop me of here, please?'],
      'Местоимение стоит внутри фразового глагола: drop me off.'),
    choose('Как спросить, сколько ехать до аэропорта?', 'How long does it take to get to the airport?',
      ['How much time is going to the airport?', 'How long takes it to the airport?'],
      'How long does it take + to… — стандарт.'),
    fix('I have a reservation on the name Petrov.', 'I have a reservation under the name Petrov.',
      ['I have a reservation at the name Petrov.', 'I have a reservation by name Petrov.'],
      'Бронь «на имя» — under the name; in the name of тоже верно.'),
    write('Напишите хозяину отеля в мессенджере: вы приедете поздно, около полуночи, и спросите, как заселиться.',
      ['Есть приветствие', 'Указано время', 'Задан конкретный вопрос о заселении'],
      'Hi there, I have a reservation for tonight, but my flight lands late, so I’ll get in around midnight. How do I check in that late?'),
  ]);

  // ---------- 8 ----------
  lesson('g-dining', 'Ресторан и магазин', 'Заказ, счёт, возврат', [
    read(`<p>В ресторане:</p>
<ul class="ex"><li class="good">A table for two, please.</li><li class="good">I’ll have the salmon.</li><li class="good">Could we get the check, please?</li><li class="good">Is this dish spicy?</li></ul>
<p><i>Check</i> (AmE) — счёт, <i>bill</i> (BrE). Чаевые в США — 18–20%.</p>`),
    read(`<p>В магазине:</p>
<ul class="ex"><li class="good">I’m just looking, thanks.</li><li class="good">Do you have this in a smaller size?</li><li class="good">Can I try this on?</li><li class="good">I’d like to return this.</li></ul>`),
    choose('Официант спрашивает, что вы будете. Как ответить?', 'I’ll have the chicken, please.',
      ['I will to take the chicken.', 'Give me chicken.'],
      'I’ll have… — обычный способ сделать заказ.'),
    order('Можно нам счёт, пожалуйста?', ['Could we get the check, please?'],
      'Get the check — по-американски «получить счёт».'),
    fix('I’m just looking, thank.', 'I’m just looking, thanks.',
      ['I only look, thank you.', 'I just see, thanks.'],
      '«Спасибо» — thanks или thank you, но не thank. Вся фраза устойчивая: I’m just looking, thanks.'),
    choose('Вы хотите примерить куртку.', 'Can I try this on?',
      ['Can I measure this on me?', 'Can I try on it this?'],
      'Try on — «примерить». Местоимение ставят между try и on: try it on; try this on — так же.'),
    order('У вас есть это на размер меньше?', ['Do you have this in a smaller size?'],
      'In a smaller size — «в меньшем размере».'),
    fix('I want to give back this shoes.', 'I’d like to return these shoes.',
      ['I’d like to return this shoes.', 'I want to give these shoes back money.'],
      'Shoes — множественное: these. Вернуть покупку — return.'),
    choose('Официант спрашивает: «Is everything okay?» Всё нравится.', 'Yes, it’s great, thank you.',
      ['Yes, everything is normal.', 'Yes, okay is everything.'],
      '«Нормально» — не normal: говорят great, good, fine.'),
    fix('Can we get separated accounts?', 'Can we get separate checks?',
      ['Can we get separated checks?', 'Can we get separately check?'],
      'Раздельный счёт — separate checks.'),
    write('Напишите коллегам в чат: вы забронировали столик на ужин. Укажите время, место и попросите подтвердить.',
      ['Есть время и место', 'Просьба подтвердить', 'Коротко и дружелюбно'],
      'Hey all, I booked a table for six at 7 p.m. at the Italian place on Main Street. Can you let me know if you’re in?'),
  ]);

  // ---------- 9 ----------
  lesson('g-health', 'Врач и аптека', 'Объяснить, что болит', [
    read(`<p>Симптомы называют через <b>I have…</b> или <b>I’ve been…</b></p>
<ul class="ex"><li class="good">I have a headache.</li><li class="good">I have a sore throat.</li><li class="good">My back hurts.</li><li class="good">I’ve been feeling dizzy since yesterday.</li><li class="bad">I have a pain of head.</li></ul>`),
    read(`<p>В аптеке:</p>
<ul class="ex"><li class="good">Do you have anything for a cough?</li><li class="good">How often should I take this?</li><li class="good">Are there any side effects?</li><li class="good">I’m allergic to penicillin.</li></ul>
<p><i>Prescription</i> — рецепт на лекарство (не <i class="en">recipe</i>).</p>`),
    choose('Как сказать «у меня болит горло»?', 'I have a sore throat.',
      ['I have ill throat.', 'My throat is sick of pain.'],
      'Sore throat — устойчивое выражение.'),
    fix('I need a recipe from the doctor.', 'I need a prescription from the doctor.',
      ['I need a receipt from the doctor.', 'I need a recipe of the doctor.'],
      'Recipe — кулинарный рецепт, receipt — чек, prescription — медицинский рецепт.'),
    order('Как часто мне это принимать?', ['How often should I take this?'],
      'Лекарство принимают — take.'),
    choose('В аптеке спросить средство от кашля.', 'Do you have anything for a cough?',
      ['Do you have something against of cough?', 'Give me anything from cough.'],
      'Средство от — for: anything for a cough.'),
    fix('I am allergy to nuts.', 'I am allergic to nuts.',
      ['I have allergic on nuts.', 'I am allergic on nuts.'],
      'Allergic — прилагательное с предлогом to.'),
    order('Это болит уже три дня.', ['It has been hurting for three days.'],
      'Действие тянется до сих пор — Present Perfect Continuous с for.'),
    choose('Записаться к врачу по телефону.', 'I’d like to make an appointment, please.',
      ['I’d like to make a date with the doctor.', 'I want to write to the doctor on time.'],
      '«Записаться» — make an appointment. Date — свидание.'),
    fix('I feel myself bad.', 'I feel sick.',
      ['I feel myself sick.', 'I am feel bad.'],
      'Feel не требует myself.'),
    write('Напишите начальнику в чат, что заболели и не выйдете сегодня. Коротко, без подробностей болезни.',
      ['Сказано, что вы болеете', 'Сказано про сегодня и связь', 'Без лишних медицинских деталей'],
      'Hi Sarah, I’m feeling pretty sick today, so I’m going to take a sick day. I’ll check messages this afternoon if anything urgent comes up.'),
  ]);

  // ---------- 10 ----------
  lesson('g-home', 'Жильё и звонок в поддержку', 'Аренда, поломки, оператор', [
    read(`<p>Аренда:</p>
<ul class="ex"><li class="good">Is the apartment still available?</li><li class="good">How much is the rent?</li><li class="good">Are utilities included?</li><li class="good">Could I see it this week?</li></ul>
<p><i>Utilities</i> — коммунальные услуги, <i>deposit</i> — залог, <i>landlord</i> — арендодатель.</p>`),
    read(`<p>Поддержка по телефону:</p>
<ul class="ex"><li class="good">I’m calling about my internet connection.</li><li class="good">It keeps disconnecting.</li><li class="good">Could you say that again, please?</li><li class="good">Could I speak to a supervisor?</li></ul>
<p><i>It keeps + -ing</i> — «постоянно», раздражающая повторяющаяся поломка.</p>`),
    choose('Спросить, свободна ли квартира.', 'Is the apartment still available?',
      ['Is the apartment free until now?', 'Is the flat still not busy?'],
      'О жилье — available. Free значило бы «бесплатно».'),
    fix('Are utilities include in the price?', 'Are utilities included in the rent?',
      ['Do utilities included in the rent?', 'Are utilities include in the rent?'],
      'Пассив: are utilities included. Плата за жильё — rent.'),
    order('Мой интернет постоянно отключается.', ['My internet keeps disconnecting.'],
      'Keep + -ing — повторяющееся действие.'),
    choose('Вы не расслышали оператора.', 'Sorry, could you say that again, please?',
      ['What? Repeat!', 'Please repeat me again more.'],
      'Sorry, could you…? — вежливый переспрос.'),
    fix('I am calling because of my bill is wrong.', 'I’m calling because my bill is wrong.',
      ['I’m calling because of my bill wrong.', 'I’m calling due my bill is wrong.'],
      'Because + предложение; because of + существительное.'),
    order('Кран на кухне протекает.', ['The kitchen faucet is leaking.'],
      'Faucet (AmE) — кран, leak — протекать.'),
    choose('Вежливо попросить починить отопление у арендодателя.', 'Could you please send someone to fix the heating?',
      ['You must repair the heating, it is your duty.', 'Make the heating work, quickly.'],
      'Просьба с Could you please, без приказного тона.'),
    fix('Can I speak with a supervisor of you?', 'Could I speak to your supervisor?',
      ['Could I speak your supervisor?', 'Could I speak to the your supervisor?'],
      'Speak to someone; «ваш» — your.'),
    write('Напишите арендодателю: горячей воды нет со вчерашнего дня. Попросите прислать мастера.',
      ['Ясно описана проблема и с какого времени', 'Вежливая просьба', 'Указано, когда вы дома'],
      'Hi Mr. Carter, we haven’t had hot water since yesterday. Could you please send someone to take a look? I’ll be home after 4 p.m. today.'),
  ]);

  // ---------- 11 ----------
  lesson('g-connectors', 'Разговорные связки', 'To be honest, anyway, I mean, by the way', [
    read(`<p>Связки делают речь живой и дают время подумать.</p>
<ul class="ex"><li class="good"><b>To be honest</b>, I didn’t love it. — честно говоря</li><li class="good"><b>I mean</b>, it’s not perfect. — в смысле, то есть</li><li class="good"><b>By the way</b>, did you call Tom? — кстати (новая тема)</li><li class="good"><b>Anyway</b>, where were we? — ладно, вернёмся</li></ul>`),
    read(`<p>Ещё:</p>
<ul class="ex"><li class="good"><b>Actually</b>, I’m from Kazan. — вообще-то (поправка)</li><li class="good"><b>Basically</b>, we need more time. — по сути</li><li class="good">It was <b>kind of</b> weird. — вроде как, немного</li><li class="good"><b>You know</b>, it’s funny you ask. — знаешь, забавно, что ты спрашиваешь</li></ul>
<p><i>Actually</i> ≠ «актуально» (<i>relevant</i>, <i>current</i>).</p>`),
    choose('Вы меняете тему: «___, did you hear about Kate?»', 'By the way',
      ['At the end', 'On the way'],
      'By the way — «кстати». On the way — «по дороге».'),
    fix('Honestly say, I did not like the movie.', 'To be honest, I did not like the movie.',
      ['Honestly to say, I did not like the movie.', 'To say honest, I did not like the movie.'],
      'Устойчиво: to be honest (или honestly).'),
    order('Честно говоря, мне это не очень понравилось.', ['To be honest, I did not really like it.', 'To be honest, I really did not like it.'],
      'Not really смягчает отрицательное мнение.'),
    choose('Вы ошиблись в прошлой фразе и уточняете: «It’s on Friday. ___, Saturday.»', 'I mean',
      ['By the way', 'Anyway'],
      'I mean исправляет только что сказанное.'),
    choose('После отступления вы возвращаетесь к делу: «___, as I was saying…»', 'Anyway',
      ['At last', 'In the end'],
      'Anyway, as I was saying — вернуться к теме.'),
    fix('This question is very actual now.', 'This question is very relevant now.',
      ['This question is very actually now.', 'This question has a very actual now.'],
      'Actual значит «фактический», а не «актуальный».'),
    order('В общем, нам просто нужно больше времени.', ['Basically, we just need more time.'],
      'Basically — «по сути», в начале фразы.'),
    choose('Собеседник думает, что вы из Москвы, а вы из Казани.', 'Actually, I’m from Kazan.',
      ['In fact of it, I am from Kazan.', 'Really say, I am from Kazan.'],
      'Actually мягко поправляет собеседника.'),
    write('Друг прислал ссылку на сериал. Ответьте, что вам он не очень понравился, и смените тему на выходные: используйте to be honest и by the way.',
      ['Есть to be honest или I mean', 'Есть by the way перед новой темой', 'Мнение смягчено (not really, kind of)'],
      'Thanks for the link! To be honest, I didn’t really get into it. By the way, are you free this weekend?'),
  ]);

  // ---------- 12 ----------
  lesson('g-culture', 'Культурные нюансы', 'How are you, not bad, прямота', [
    read(`<p><b>How are you?</b> — чаще всего приветствие, а не вопрос о самочувствии. Отвечают коротко: <i>Good, thanks, and you?</i> Рассказывать о проблемах незнакомому не принято.</p>
<p>Преуменьшение: <b>not bad</b> — хорошо, <b>not too shabby</b> — очень неплохо, <b>quite good</b> в британской речи — сдержанная похвала «неплохо», а в американской — ближе к «очень хорошо».</p>`),
    read(`<p>Прямота. Русское «Нет, это неправильно» по-английски звучит резко. Смягчают: <i>I see your point, but…</i> · <i>I’m not so sure about that.</i> · <i>That’s one way to look at it.</i></p>
<p>Избегайте: <i>You’re wrong</i>, <i>Obviously</i>, критики внешности, жалоб в ответ на <i>How are you?</i></p>
<ul class="ex"><li class="good">That could work, but have we considered the cost?</li><li class="bad">You are wrong, this is a bad idea.</li></ul>`),
    choose('В коридоре коллега на ходу бросает: «Hey, how are you?»', 'Good, thanks! How about you?',
      ['Well, my back has been hurting for a week and I slept badly.', 'Why do you ask?'],
      'Это приветствие: коротко и встречный вопрос.'),
    choose('Американский коллега попробовал ваш пирог и говорит: «Not bad!» Что это значит?', 'They liked it.',
      ['They didn’t like it.', 'They don’t care about food.'],
      'Not bad — сдержанная похвала: «неплохо», то есть хорошо.'),
    fix('You are wrong. This will not work.', 'I see your point, but I’m not sure this will work.',
      ['You are not right. This will not work.', 'No, you are mistaken. This will not work.'],
      'Сначала признаём мысль собеседника, потом мягко выражаем сомнение.'),
    order('Я не совсем уверен в этом.', ['I am not so sure about that.'],
      'Мягкий способ не согласиться.'),
    choose('Вас спросили мнение об идее, которая вам не нравится.', 'That’s one way to look at it. Could we also try another option?',
      ['It is a stupid idea.', 'No. Obviously not.'],
      'Вместо оценки — нейтральная фраза и предложение другого варианта.'),
    fix('How are you? — My affairs are normal, thank you.', 'How are you? — I’m good, thanks. You?',
      ['How are you? — I am having good, thanks. You?', 'How are you? — Yes, I am.'],
      'Отвечаем на приветствие коротко: I’m good, thanks. You?'),
    order('Это могло бы сработать, но как насчёт стоимости?', ['That could work, but what about the cost?'],
      'Could вместо will смягчает оценку, а what about превращает возражение в вопрос.'),
    choose('Как вежливо отказаться от идеи друга сходить куда-то вечером?', 'That sounds fun, but I think I’ll pass tonight.',
      ['No, I don’t want it.', 'It is not interesting for me.'],
      'I’ll pass — мягкий отказ, перед ним что-то позитивное.'),
    write('Коллега предложил провести праздник в караоке, а вам это не нравится. Ответьте вежливо, не прямым «нет», и предложите альтернативу.',
      ['Начинается с чего-то позитивного', 'Отказ смягчён', 'Есть альтернатива'],
      'That sounds fun! I’m not much of a singer, though. Would dinner work too? I’d love to hang out either way.'),
  ]);

  return L;
}
