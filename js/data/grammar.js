// Уроки модуля «Грамматика». Формат шагов — в начале js/lessons.js; помощники read/order/choose/fix приходят оттуда.
// rv(id, шаг) помечает упражнение на повторение прошлого урока (Interleaving): поле review — id этого урока
// (в первом уроке повторяется модуль «Порядок слов»).

const rv = (review, step) => ({ ...step, review });
const ex = (...items) => `<ul class="ex">${items.map((s) => (s.startsWith('*') ? `<li class="bad">${s.slice(1)}</li>` : `<li class="good">${s}</li>`)).join('')}</ul>`;

export function buildGrammar({ read, order, choose, fix }) {
  const L = [];
  const lesson = (id, title, summary, steps) => L.push({ id, icon: String(L.length + 1), title, summary, steps });

  // ---------- 1. Present Perfect и Past Simple ----------
  lesson('gr-perfect', 'Present Perfect и Past Simple', 'have done или did, since и for, already и yet', [
    read(`<p><b>Past Simple</b> (did) — действие в законченном прошлом. Время названо или понятно: <i>yesterday, last week, in May, two days ago, when…?</i></p>
<p><b>Present Perfect</b> (have done) — важен результат сейчас или период ещё не кончился: <i>already, yet, just, ever, so far, this week</i>.</p>
${ex('I sent the report yesterday.', 'I have sent the report. (он уже у вас)', '*I have sent the report yesterday.')}
<p>В американском английском с <i>already, yet, just</i> часто берут и Past Simple: <i>Did you get my email yet?</i></p>
<p>Русское «отправил» подходит к обоим временам, поэтому смотрите на слова о времени.</p>`),
    choose('Выберите форму: «We ___ the contract last Friday.»', 'signed', ['have signed', 'have sign', 'are signing'],
      'Last Friday — законченное прошлое, поэтому только Past Simple.'),
    fix('I have received your email two hours ago.', 'I received your email two hours ago.',
      ['I have receive your email two hours ago.', 'I had been received your email two hours ago.'],
      'Ago всегда требует Past Simple.'),
    choose('Выберите форму: «___ the invoice yet?»', 'Have you received', ['Did you received', 'Do you receive', 'Are you received'],
      'Yet спрашивает о результате к этому моменту: Have you received…? В американском английском так же нормально Did you receive… yet?, а Did you received — ошибка: после did нужна первая форма.'),
    read(`<p>Действие началось в прошлом и длится до сих пор — по-русски настоящее время, по-английски <b>Present Perfect</b> (состояния) или <b>Present Perfect Continuous</b> (процессы). С work и live подходят обе формы.</p>
${ex('I have worked here for three years.', 'We have been waiting since Monday.', '*I work here for three years.', '*We are waiting since Monday.')}
<p><b>for</b> — сколько времени (for two weeks), <b>since</b> — с какого момента (since May).</p>`),
    fix('We are waiting for your reply since Monday.', 'We have been waiting for your reply since Monday.',
      ['We wait for your reply since Monday.', 'We have been waiting for your reply for Monday.'],
      'Ждём с понедельника до сих пор — Present Perfect Continuous. Since называет начальную точку.'),
    choose('Выберите форму: «I ___ this client since 2019.»', 'have known', ['know', 'am knowing', 'have been knowing'],
      'Know — глагол состояния, у него нет Continuous. Длится с 2019 года — Present Perfect.'),
    order('Мы ещё не получили подписанную копию.', ['We have not received the signed copy yet.', 'We have not yet received the signed copy.'],
      'Yet в отрицании стоит в конце или после not.'),
    order('Я уже обновил план проекта.', ['I have already updated the project plan.', 'I have updated the project plan already.', 'I already have updated the project plan.'],
      'Already — обычно после have; в конце предложения тоже возможно.'),
    rv('basics', fix('Is a problem with the new version.', 'There is a problem with the new version.',
      ['There is problem with the new version.', 'Has a problem with the new version.'],
      'Повторение: «есть проблема» — there is.')),
    rv('objects', choose('Как сказать: «Я объяснил клиенту задержку»?', 'I explained the delay to the client.',
      ['I explained the client the delay.', 'I explained to the client about the delay.', 'I explained about the delay the client.'],
      'Повторение: explain something to somebody.')),
    rv('adverbs', fix('I very appreciate your help.', 'I really appreciate your help.',
      ['I appreciate very your help.', 'I’m very appreciate your help.'],
      'Повторение: very не стоит перед глаголом. Естественно — I really appreciate your help.')),
  ]);

  // ---------- 2. Present Simple и Continuous ----------
  lesson('gr-present', 'Present Simple и Continuous', 'Обычно и сейчас, глаголы состояния', [
    read(`<p><b>Present Simple</b> — регулярные действия, факты, расписания. <b>Present Continuous</b> — то, что происходит сейчас или временно, в этот период.</p>
${ex('We release updates every month.', 'We are testing the new release this week.', '*We are release updates every month.')}
<p>Маркеры Simple: <i>usually, every week, on Fridays</i>. Маркеры Continuous: <i>now, currently, at the moment, this week</i>.</p>`),
    choose('Выберите форму: «She usually ___ the reports on Fridays.»', 'sends', ['is sending', 'send', 'is send'],
      'Usually и on Fridays — привычное действие: Present Simple, в 3-м лице с -s.'),
    fix('I work on the proposal right now, so I can’t join the call.', 'I am working on the proposal right now, so I can’t join the call.',
      ['I am work on the proposal right now, so I can’t join the call.', 'I working on the proposal right now, so I can’t join the call.'],
      'Right now — действие идёт в момент речи: Present Continuous.'),
    read(`<p><b>Stative verbs</b> (глаголы состояния) описывают состояние, а не процесс, и обычно не стоят в Continuous: <i>know, understand, need, want, believe, agree, mean, belong, contain, depend, seem, prefer</i>.</p>
${ex('I need the figures today.', 'I don’t understand this point.', '*I am needing the figures.', '*It is depending on the budget.')}
<p>Некоторые меняют значение: <i>I think it’s fine</i> (мнение), но <i>I’m thinking about your offer</i> (обдумываю).</p>`),
    fix('This account is not belonging to our team.', 'This account does not belong to our team.',
      ['This account not belong to our team.', 'This account is not belong to our team.'],
      'Belong — глагол состояния: Present Simple.'),
    choose('Выберите форму: «The attached file ___ all the figures.»', 'contains', ['is containing', 'contain', 'is contain'],
      'Contain — глагол состояния; file — единственное число.'),
    choose('Вы ещё обдумываете предложение. Как написать?', 'I am still thinking about your offer.',
      ['I still think your offer.', 'I still am think about your offer.', 'I am still think about your offer.'],
      'Think = «обдумывать» — это процесс, поэтому Continuous.'),
    order('Кто отвечает за этот проект?', ['Who is responsible for this project?'],
      'Вопрос к подлежащему: Who + глагол, без do.'),
    order('Мы сейчас проверяем ваш запрос.', ['We are currently reviewing your request.', 'We are reviewing your request currently.', 'Currently we are reviewing your request.', 'We currently are reviewing your request.'],
      'Currently обычно стоит после am/is/are.'),
    rv('gr-perfect', fix('The client has called this morning, and now it is already 5 p.m.', 'The client called this morning, and now it is already 5 p.m.',
      ['The client has call this morning, and now it is already 5 p.m.', 'The client is calling this morning, and now it is already 5 p.m.'],
      'Повторение: утро закончилось — this morning здесь уже в прошлом, нужен Past Simple.')),
    rv('gr-perfect', choose('Коллега до сих пор работает в компании. Спросите, как давно: «How long ___ for the company?»', 'have you been working', ['do you work', 'are you working', 'you are working'],
      'Повторение: How long… до сих пор — Present Perfect Continuous.')),
    rv('questions', fix('Could you tell me when is the next release?', 'Could you tell me when the next release is?',
      ['Could you tell me when does the next release?', 'Could you tell me when will be the next release?'],
      'Повторение: в косвенном вопросе прямой порядок слов.')),
  ]);

  // ---------- 3. Будущее ----------
  lesson('gr-future', 'Будущее время', 'will, going to, планы и сроки', [
    read(`<p><b>will</b> — решение в момент речи, обещание, прогноз. <b>be going to</b> — намерение, принятое заранее. <b>Present Continuous</b> — договорённость с конкретным временем.</p>
${ex('I’ll send it right away. (решил сейчас)', 'We are going to hire two developers. (план)', 'I am meeting the client at 3 tomorrow. (договорились)')}
<p>Расписания — Present Simple: <i>The webinar starts at 10.</i></p>`),
    choose('Коллега: «We still don’t have the figures.» Вы решаете помочь прямо сейчас:', 'I’ll send them to you right away.',
      ['I send them to you right away.', 'I’m going to sending them to you right away.', 'I will to send them to you right away.'],
      'Решение в момент речи и обещание — will.'),
    fix('I will meeting the supplier on Thursday at 2.', 'I am meeting the supplier on Thursday at 2.',
      ['I will to meet the supplier on Thursday at 2.', 'I meeting the supplier on Thursday at 2.'],
      'Договорённость с конкретным временем — Present Continuous. I will be meeting тоже было бы верно.'),
    read(`<p>В придаточных условия и времени после <b>if, when, as soon as, before, after, until, once</b> о будущем говорят настоящим временем: will туда обычно не ставят.</p>
${ex('I’ll call you when I get the answer.', 'Once we have approval, we’ll start.', '*I’ll call you when I will get the answer.')}
<p><b>Future Perfect</b> (will have done) — будет готово к сроку: <i>We will have finished testing by Friday.</i> <b>Future Continuous</b> — будет в процессе: <i>This time next week I’ll be flying to Berlin.</i></p>`),
    fix('I will let you know as soon as I will hear from them.', 'I will let you know as soon as I hear from them.',
      ['I let you know as soon as I will hear from them.', 'I will let you know as soon as I will have heard from them.'],
      'После as soon as — настоящее время.'),
    choose('Выберите форму: «By the end of March, we ___ the migration.»', 'will have completed', ['will completing', 'are complete', 'will be completed'],
      'By + срок в будущем — действие закончится к этому моменту: Future Perfect.'),
    choose('Выберите форму: «Please don’t deploy anything until we ___ the tests.»', 'finish', ['will finish', 'finishing', 'will have finished'],
      'После until — настоящее время.'),
    order('Мы собираемся пересмотреть бюджет.', ['We are going to review the budget.'],
      'Be going to + инфинитив — намерение.'),
    order('Я пришлю вам договор к пятнице.', ['I will send you the contract by Friday.', 'By Friday I will send you the contract.'],
      'Will — обещание; by Friday — не позднее пятницы.'),
    rv('gr-present', fix('We are needing your confirmation before we place the order.', 'We need your confirmation before we place the order.',
      ['We are need your confirmation before we place the order.', 'We needing your confirmation before we place the order.'],
      'Повторение: need — глагол состояния. И после before — настоящее время.')),
    rv('gr-perfect', choose('Выберите форму: «We ___ three candidates so far.»', 'have interviewed', ['interview', 'are interview', 'have interview'],
      'Повторение: so far — период до настоящего момента, Present Perfect.')),
    rv('gr-perfect', choose('Как спросить «Когда вы отправили счёт?»', 'When did you send the invoice?',
      ['When have you sent the invoice?', 'When did you sent the invoice?', 'When you sent the invoice?'],
      'Повторение: вопрос When…? о прошлом — Past Simple.')),
  ]);

  // ---------- 4. Past Perfect и согласование времён ----------
  lesson('gr-past-perfect', 'Past Perfect и согласование времён', 'Что было раньше, косвенная речь, say и tell', [
    read(`<p><b>Past Perfect</b> (had done) — действие произошло <b>раньше</b> другого прошедшего.</p>
${ex('When I joined the call, they had already made the decision.', 'When I joined the call, they made the decision. (решили после того, как я подключился)')}
<p>Если порядок ясен из before/after, часто хватает Past Simple.</p>`),
    choose('Встреча закончилась до вашего прихода: «By the time I arrived, the meeting ___.»', 'had ended', ['has ended', 'was end', 'had end'],
      'By the time + прошлое: раньше него — Past Perfect.'),
    fix('I couldn’t open the file because someone has deleted it.', 'I couldn’t open the file because someone had deleted it.',
      ['I couldn’t open the file because someone had delete it.', 'I couldn’t open the file because someone was deleted it.'],
      'Удалили раньше, чем вы пытались открыть: had deleted.'),
    read(`<p><b>Согласование времён</b>: после said, told, thought, knew в прошлом время в придаточном обычно сдвигается назад: am → was, have done → had done, will → would, can → could. Если сказанное всё ещё верно, сдвиг не обязателен: <i>She said the office is closed on Fridays.</i></p>
${ex('She said the report was ready.', 'He told me he would call.', '*He said me he would call.')}
<p><b>say</b> something (to somebody), <b>tell</b> somebody something: <i>He said that…</i>, но <i>He told me that…</i></p>`),
    fix('He said me that the invoice had been paid.', 'He told me that the invoice had been paid.',
      ['He said to me about that the invoice had been paid.', 'He told to me that the invoice had been paid.'],
      'Кому — без предлога только с tell: told me.'),
    choose('Клиент вчера писал: «I will confirm on Monday.» Как передать это?', 'The client said they would confirm on Monday.',
      ['The client told they would confirm on Monday.', 'The client said they would confirmed on Monday.', 'The client said me they would confirm on Monday.'],
      'Said без адресата; will → would.'),
    choose('Выберите форму: «I didn’t know that you ___ in Prague at the time.»', 'were working', ['are work', 'will work', 'have work'],
      'После didn’t know и at the time — прошедшее: you were working.'),
    order('Она сказала, что уже отправила файл.', ['She said she had already sent the file.', 'She said she had sent the file already.', 'She said she already had sent the file.'],
      'Отправила раньше, чем сказала: had sent.'),
    order('Он сказал мне, что занят.', ['He told me that he was busy.'],
      'Tell + кому + that…; am busy → was busy.'),
    rv('gr-future', fix('She told us she would call when she would land.', 'She told us she would call when she landed.',
      ['She told us she would call when she will land.', 'She said us she would call when she landed.'],
      'Повторение: после when не ставят would. Будущее из прошлого здесь — Past Simple: when she landed.')),
    rv('gr-present', choose('Выберите форму: «He said the price ___ on the order size.»', 'depended', ['was depending', 'is depend', 'depending'],
      'Повторение: depend — глагол состояния, без Continuous; время сдвинуто назад.')),
    rv('gr-perfect', fix('We have launched the product in 2023.', 'We launched the product in 2023.',
      ['We had launch the product in 2023.', 'We are launched the product in 2023.'],
      'Повторение: in 2023 — законченное прошлое, Past Simple.')),
  ]);

  // ---------- 5. Пассивный залог ----------
  lesson('gr-passive', 'Пассивный залог', 'is done, has been done, have something done', [
    read(`<p><b>Пассив</b> (страдательный залог) = be в нужном времени + третья форма глагола (done, sent, paid). Нужен, когда важно <b>что</b> сделано, а не кто, или когда не хочется называть виновника.</p>
${ex('The invoice is paid monthly.', 'The invoice was paid yesterday.', 'The invoice has been paid.', 'The invoice is being processed.', 'The invoice will be paid on Friday.', 'The invoice must be paid by Friday.')}
<p>Если исполнитель важен и известен, активный залог проще: <i>Our team fixed the bug.</i></p>`),
    choose('Выберите форму: «The contract ___ yesterday.»', 'was signed', ['has been signed', 'was sign', 'signed was'],
      'Yesterday — Past Simple; пассив: was + signed.'),
    fix('The new contract is reviewing by our lawyers now.', 'The new contract is being reviewed by our lawyers now.',
      ['The new contract is being review by our lawyers now.', 'The new contract reviews by our lawyers now.'],
      'Договор проверяют прямо сейчас: is being + третья форма.'),
    choose('Выберите форму: «The meeting ___ to Thursday. Please update your calendar.»', 'has been moved', ['was been moved', 'is been moved', 'has been move'],
      'Результат важен сейчас: has been + третья форма.'),
    fix('The report must to be sent by 5 p.m.', 'The report must be sent by 5 p.m.',
      ['The report must be send by 5 p.m.', 'The report must sent be by 5 p.m.'],
      'После модального глагола — be без to, затем третья форма.'),
    read(`<p><b>have something done</b> — это делает для вас кто-то другой, по вашей просьбе или заказу.</p>
${ex('We had the contract translated. (нам перевели)', 'I need to have my laptop repaired.', 'We translated the contract. (перевели сами)')}
<p>Порядок: have + что + третья форма.</p>`),
    choose('Юристы по вашей просьбе проверили договор. Как сказать?', 'We had the contract reviewed by our lawyers.',
      ['We had reviewed the contract by our lawyers.', 'We had the contract review by our lawyers.', 'We had the contract reviewing by our lawyers.'],
      'Have + объект + третья форма: had the contract reviewed.'),
    order('Ваш заказ будет отправлен на следующей неделе.', ['Your order will be shipped next week.', 'Next week your order will be shipped.'],
      'Will be + третья форма.'),
    order('Нам сообщили о задержке.', ['We were informed about the delay.'],
      'По-английски подлежащим может быть тот, кому сообщили: We were informed.'),
    rv('gr-past-perfect', choose('Выберите форму: «When we checked, the payment ___ already.»', 'had been made', ['has been made', 'had made', 'had been make'],
      'Повторение: раньше проверки — Past Perfect, в пассиве had been made.')),
    rv('gr-future', fix('We will publish the results after the audit will be completed.', 'We will publish the results after the audit has been completed.',
      ['We will publish the results after the audit will have been completed.', 'We will publish the results after the audit completed will be.'],
      'Повторение: после after о будущем — настоящее время, здесь has been completed.')),
    rv('gr-past-perfect', fix('She said me that the access had been restored.', 'She told me that the access had been restored.',
      ['She told to me that the access had been restored.', 'She said to me about that the access had been restored.'],
      'Повторение: tell somebody, say (to somebody).')),
  ]);

  // ---------- 6. Модальные и вежливость ----------
  lesson('gr-modals', 'Модальные глаголы и вежливость', 'could, would, might; must и have to; needn’t', [
    read(`<p>Повелительное наклонение может звучать как приказ даже с please. Мягче — вопрос с <b>could</b> или <b>would</b>.</p>
${ex('Could you send me the figures, please?', 'Would you mind checking this?', 'I would appreciate it if you could reply today.', '*Can you to send me the figures?')}
<p><b>might / may</b> — «возможно»: <i>The delivery might be late.</i> После must, should, could, may, might глагол идёт без to.</p>`),
    choose('Самая вежливая и правильная просьба к клиенту:', 'Could you please send us the signed form?',
      ['Send us the signed form.', 'You must send us the signed form.', 'Could you to send us the signed form?'],
      'Could you please…? — нейтральная вежливая просьба. После could нет to.'),
    fix('Would you mind to resend the link?', 'Would you mind resending the link?',
      ['Would you mind resend the link?', 'Would you mind that you resend the link?'],
      'После mind — форма на -ing.'),
    read(`<p><b>must / have to</b> — обязанность. <b>must not</b> — нельзя. <b>don’t have to / don’t need to</b> (в британском также <b>needn’t</b>) — не обязательно (можно, но не нужно).</p>
${ex('You must not share this password. (запрещено)', 'You don’t have to reply today. (не обязательно)', 'You needn’t print it. / You don’t need to print it.')}
<p><b>should</b> — совет: <i>You should back up the data.</i> У must нет прошедшего времени: говорят <b>had to</b>.</p>`),
    choose('Отвечать сегодня не обязательно. Как написать?', 'You don’t have to reply today.',
      ['You must not reply today.', 'You don’t must reply today.', 'You needn’t to reply today.'],
      'Don’t have to — нет необходимости. Must not — запрет. После needn’t нет to.'),
    choose('Это строго запрещено. Как написать?', 'You must not share your login details.',
      ['You don’t have to share your login details.', 'You needn’t share your login details.', 'You must not to share your login details.'],
      'Запрет — must not. Don’t have to и needn’t означают только «не обязательно».'),
    fix('Yesterday I must work late to finish the report.', 'Yesterday I had to work late to finish the report.',
      ['Yesterday I musted work late to finish the report.', 'Yesterday I had work late to finish the report.'],
      'Прошедшее от must в значении обязанности — had to.'),
    order('Не могли бы вы перенести встречу?', ['Could you move the meeting?'],
      'Could + подлежащее + инфинитив без to.'),
    order('Возможно, нам понадобится больше времени.', ['We might need more time.'],
      'Might + инфинитив без to — осторожное предположение.'),
    rv('gr-passive', fix('The form should be fill in before the interview.', 'The form should be filled in before the interview.',
      ['The form should filled in before the interview.', 'The form should be filling in before the interview.'],
      'Повторение: пассив с модальным — should be + третья форма.')),
    rv('gr-past-perfect', choose('Выберите форму: «He asked whether we ___ help him the following week.»', 'could', ['can to', 'will can', 'could to'],
      'Повторение: в косвенной речи can → could.')),
    rv('gr-present', fix('It is seeming that we might miss the deadline.', 'It seems that we might miss the deadline.',
      ['It seem that we might miss the deadline.', 'It is seem that we might miss the deadline.'],
      'Повторение: seem — глагол состояния, Present Simple.')),
  ]);

  // ---------- 7. Условные и I wish ----------
  lesson('gr-conditionals', 'Условные предложения и I wish', '0–3, смешанные, сожаления', [
    read(`<p>Типы условных предложений. <b>Нулевой</b>: всегда так — <i>If you click here, the file opens.</i><br><b>Первый</b>: реально в будущем — <i>If we get approval, we will start.</i><br><b>Второй</b>: маловероятно или воображаемо — <i>If we had a bigger budget, we would hire her.</i></p>
<p>В части с <b>if</b> обычно не ставят will и would (исключение — вежливые обороты: <i>if you would like…</i>).</p>
${ex('If they agree, we will sign on Monday.', '*If they will agree, we will sign on Monday.')}`),
    fix('If you will send the data today, we will prepare the report tomorrow.', 'If you send the data today, we will prepare the report tomorrow.',
      ['If you will send the data today, we prepare the report tomorrow.', 'If you are send the data today, we will prepare the report tomorrow.'],
      'Реальное условие: после if — Present Simple, в главной части will.'),
    choose('Времени нет, это только мечта: «If we ___ more time, we would test it properly.»', 'had', ['will have', 'would have', 'having'],
      'Второй тип: if + Past Simple, would + инфинитив.'),
    read(`<p><b>Третий</b> тип: прошлое, которое уже не изменить — if + had done, would have done.</p>
${ex('If we had known, we would have warned you.', '*If we would have known, we would have warned you.')}
<p><b>Смешанный</b>: причина в прошлом, результат сейчас — <i>If I had saved the file, I would not be rewriting it now.</i></p>
<p><b>I wish / If only</b>: о настоящем — Past (<i>I wish I knew</i>), о прошлом — Past Perfect (<i>I wish I had checked</i>).</p>`),
    fix('If you would have told me earlier, I would have helped.', 'If you had told me earlier, I would have helped.',
      ['If you have told me earlier, I would have helped.', 'If you had told me earlier, I would had helped.'],
      'Третий тип: if + had done, would have done.'),
    choose('Вы не сделали копию и мучаетесь сейчас: «If I had made a backup, I ___ this now.»', 'wouldn’t be doing', ['hadn’t do', 'won’t have done', 'wouldn’t had done'],
      'Смешанный тип: прошлое условие, результат сейчас — would + be doing.'),
    choose('Вы жалеете, что не проверили цифры:', 'I wish I had checked the figures.',
      ['I wish I would check the figures yesterday.', 'I wish I have checked the figures.', 'I wish I had check the figures.'],
      'Сожаление о прошлом: I wish + Past Perfect.'),
    order('Если у вас есть вопросы, напишите мне.', ['Please email me if you have any questions.', 'If you have any questions please email me.'],
      'Условие реальное: if + Present Simple, без will. Если начать с if-части, в письме после неё ставят запятую.'),
    order('Жаль, что я не знаю ответа.', ['I wish I knew the answer.'],
      'Сожаление о настоящем: I wish + Past Simple.'),
    rv('gr-modals', choose('Условие реальное, совет мягкий: «If the error appears again, you ___ restart the server.»', 'should', ['should to', 'ought', 'must to'],
      'Повторение: после модального — инфинитив без to; ought требует to.')),
    rv('gr-passive', fix('If the invoice had paid on time, we would not have charged a fee.', 'If the invoice had been paid on time, we would not have charged a fee.',
      ['If the invoice had been pay on time, we would not have charged a fee.', 'If the invoice would have been paid on time, we would not have charged a fee.'],
      'Повторение: счёт оплачивают — пассив had been paid.')),
    rv('gr-future', choose('Выберите форму: «I’ll forward the file as soon as I ___ it.»', 'receive', ['will receive', 'would receive', 'am receive'],
      'Повторение: после as soon as — настоящее время, как после if.')),
  ]);

  // ---------- 8. Артикли 1 ----------
  lesson('gr-articles', 'Артикли: a, an и the', 'Один из многих или тот самый', [
    read(`<p><b>a / an</b> — один из многих, упоминается впервые; только с исчисляемыми в единственном числе. <b>the</b> — понятно, какой именно.</p>
${ex('I have a question. The question is about the budget.', 'She is a project manager.', '*She is project manager.', '*I have question.')}
<p>Исчисляемое существительное в единственном числе не может стоять «голым»: нужен артикль, my, this и т. п.</p>`),
    fix('I have question about your proposal.', 'I have a question about your proposal.',
      ['I have a questions about your proposal.', 'I have an question about your proposal.'],
      'Question — исчисляемое, называем впервые: a question.'),
    fix('My colleague is engineer.', 'My colleague is an engineer.',
      ['My colleague is a engineer.', 'My colleague is engineers.'],
      'Профессия — с a/an; перед гласным звуком an.'),
    read(`<p><b>a или an</b> — по звуку, а не по букве: <i>a user, a European client, an hour, an MBA, an HR manager</i>.</p>
<p><b>the</b> — если предмет уже упоминался, уточнён или единственный: <i>the report you sent, the first option, the same day, the best price, the internet</i>.</p>
${ex('Could you send me the report we discussed?', 'This is the best offer we can make.', '*This is best offer we can make.')}`),
    choose('Выберите артикль: «The call will take about ___ hour.»', 'an', ['a', '— (без артикля)'],
      'H в hour не читается, слово начинается с гласного звука: an hour.'),
    choose('Выберите артикль: «We need ___ unique identifier for each order.»', 'a', ['an', '— (без артикля)'],
      'Unique начинается со звука [j] — согласного: a unique.'),
    fix('Please find attached invoice you asked for.', 'Please find attached the invoice you asked for.',
      ['Please find attached a invoice you asked for.', 'Please find the attached an invoice you asked for.'],
      'Тот самый счёт, который вы просили: the invoice.'),
    choose('Выберите артикли: «We hired ___ new designer. ___ designer starts on Monday.»', 'a … The', ['the … A', 'a … A', '— … The'],
      'Первое упоминание — a, второе — the.'),
    order('Это лучшее решение.', ['This is the best solution.'],
      'Превосходная степень — с the.'),
    order('Нам нужен новый поставщик.', ['We need a new supplier.'],
      'Один из многих, называем впервые: a new supplier.'),
    rv('gr-conditionals', fix('If we would have a discount code, we would use it.', 'If we had a discount code, we would use it.',
      ['If we will have a discount code, we would use it.', 'If we have had a discount code, we would use it.'],
      'Повторение: второй тип — после if прошедшее, без would.')),
    rv('gr-perfect', choose('Как спросить: «Вы когда-нибудь работали с этим инструментом?»', 'Have you ever used this tool?',
      ['Did you ever using this tool?', 'Do you ever used this tool?', 'Have you ever use this tool?'],
      'Повторение: опыт к настоящему моменту — Present Perfect.')),
    rv('gr-passive', choose('Выберите форму: «A new office ___ in Berlin next year.»', 'will be opened', ['will opened', 'will opening', 'is been opening'],
      'Повторение: will be + третья форма.')),
  ]);

  // ---------- 9. Артикли 2 ----------
  lesson('gr-zero-article', 'Артикли: когда не нужны', 'Общее, неисчисляемое, названия и устойчивые выражения', [
    read(`<p><b>Нулевой артикль</b>: множественное и неисчисляемые, когда говорим вообще.</p>
${ex('Customers expect fast replies.', 'Information is valuable.', 'The information you sent is useful. (конкретная)', '*The customers usually expect the fast replies. (о клиентах вообще)')}`),
    fix('We are looking for the ways to reduce costs.', 'We are looking for ways to reduce costs.',
      ['We are looking for a ways to reduce costs.', 'We are looking for the way to reducing costs.'],
      'Любые способы, не конкретные: множественное без артикля.'),
    choose('Выберите артикль: «Thank you for ___ information you sent yesterday.»', 'the', ['an', 'a'],
      'Конкретная информация (которую вы прислали) — the. Information неисчисляемое: a/an невозможны.'),
    read(`<p>Без артикля: <i>Monday, March, Germany, Berlin</i>, компании, языки; <i>at work, at home, by email, by phone, on time, in advance, at lunch, go to work</i>.</p>
<p>С <b>the</b>: <i>the UK, the US, the Netherlands, the EU</i>, <i>in the morning, at the end of, in the future</i>.</p>
<p>Номера без артикля: <i>Room 5, page 3, version 2</i>.</p>`),
    fix('I will send you the details by the email.', 'I will send you the details by email.',
      ['I will send you the details by an email.', 'I will send you the details by emails.'],
      'Способ связи после by — без артикля: by email.'),
    choose('Выберите артикль: «Our biggest client is based in ___ Netherlands.»', 'the', ['a', '— (без артикля)'],
      'Netherlands — множественное число в названии: the Netherlands.'),
    choose('Выберите правильное предложение:', 'Please see page 4 of the report.',
      ['Please see the page 4 of the report.', 'Please see a page 4 of the report.', 'Please see page 4 of report.'],
      'Номер страницы — без артикля; сам отчёт конкретный — the report.'),
    order('Спасибо заранее за помощь.', ['Thank you in advance for your help.', 'Thank you for your help in advance.'],
      'In advance — устойчивое выражение без артикля.'),
    order('Мы встретимся в конце месяца.', ['We will meet at the end of the month.', 'At the end of the month we will meet.'],
      'At the end of the month — с двумя the.'),
    rv('gr-articles', fix('She works as consultant for a large bank.', 'She works as a consultant for a large bank.',
      ['She works as the consultant for large bank.', 'She works as an consultant for a large bank.'],
      'Повторение: должность — одна из многих, a consultant.')),
    rv('gr-modals', choose('Заранее регистрироваться не нужно. Как написать?', 'You don’t need to register in advance.',
      ['You mustn’t register in advance.', 'You don’t need register in advance.', 'You needn’t to register in advance.'],
      'Повторение: don’t need to — не обязательно; mustn’t — запрещено.')),
    rv('gr-past-perfect', fix('He told that the server had been down.', 'He said that the server had been down.',
      ['He told to us that the server had been down.', 'He said us that the server had been down.'],
      'Повторение: без адресата — said.')),
  ]);

  // ---------- 10. Герундий и инфинитив ----------
  lesson('gr-gerund', 'Герундий и инфинитив', 'suggest doing, agree to do, look forward to doing', [
    read(`<p>После одних глаголов — форма на <b>-ing</b> (герундий): <i>suggest, avoid, consider, finish, mind, postpone, recommend, keep</i>. После других — <b>to + инфинитив</b>: <i>agree, decide, plan, hope, offer, promise, manage, expect, refuse</i>.</p>
${ex('I suggest postponing the launch.', 'They agreed to extend the deadline.', '*I suggest to postpone the launch.')}`),
    fix('I suggest to discuss this on Monday.', 'I suggest discussing this on Monday.',
      ['I suggest discuss this on Monday.', 'I suggest us to discuss this on Monday.'],
      'Suggest doing (или suggest that we discuss).'),
    choose('Выберите форму: «The vendor agreed ___ the price.»', 'to lower', ['lowering', 'lower', 'to lowering'],
      'Agree to do something — согласиться что-то сделать.'),
    read(`<p><b>to</b> бывает предлогом, тогда после него -ing: <i>look forward to, be used to, object to, in addition to</i>.</p>
${ex('I look forward to hearing from you.', '*I look forward to hear from you.')}
<p>Меняют смысл: <i>remember to call</i> (не забыть позвонить) и <i>remember calling</i> (помню, что звонил); <i>stop to check</i> (остановиться, чтобы проверить) и <i>stop checking</i> (перестать проверять).</p>`),
    fix('We look forward to meet you in Berlin.', 'We look forward to meeting you in Berlin.',
      ['We look forward meeting you in Berlin.', 'We look forward for meeting you in Berlin.'],
      'Look forward to — to здесь предлог, после него -ing.'),
    choose('Напомните коллеге не забыть приложить файл:', 'Please remember to attach the file.',
      ['Please remember attaching the file.', 'Please remember attach the file.', 'Please remember to attaching the file.'],
      'Remember to do — не забыть сделать. Remember doing — помнить о сделанном.'),
    choose('Выберите форму: «We have finished ___ the new module.»', 'testing', ['to test', 'test', 'to testing'],
      'Finish doing something — после finish форма на -ing.'),
    order('Мы решили отложить запуск.', ['We decided to postpone the launch.'],
      'Decide to do — после decide инфинитив с to.'),
    order('Мы рассматриваем переезд в новый офис.', ['We are considering moving to a new office.'],
      'Consider doing — после consider форма на -ing.'),
    rv('gr-zero-article', fix('We avoid sending the sensitive data by the email.', 'We avoid sending sensitive data by email.',
      ['We avoid to send sensitive data by email.', 'We avoid send sensitive data by the email.'],
      'Повторение: данные вообще и by email — без артиклей; avoid doing.')),
    rv('gr-conditionals', choose('Выберите форму: «If I ___ you, I would accept the offer.»', 'were', ['would be', 'will be', 'am'],
      'Повторение: If I were you — совет, второй тип.')),
    rv('gr-past-perfect', choose('Как сказать: «Он попросил нас подождать»?', 'He asked us to wait.',
      ['He asked us waiting.', 'He said us to wait.', 'He asked to us to wait.'],
      'Повторение: косвенная просьба — ask somebody to do.')),
  ]);

  // ---------- 11. Предлоги ----------
  lesson('gr-prepositions', 'Зависимые предлоги и предлоги времени', 'depend on, responsible for, at, on, in, by', [
    read(`<p>Предлог часто «приклеен» к слову и не совпадает с русским.</p>
${ex('depend on', 'responsible for', 'interested in', 'apply for a job, apply to a company', 'agree with a person, agree to a plan', 'the reason for, a solution to, an increase in', '*depend from, *discuss about')}`),
    fix('The price depends from the number of users.', 'The price depends on the number of users.',
      ['The price depends of the number of users.', 'The price is depend on the number of users.'],
      'Depend on: «зависеть от» — предлог on, а не from.'),
    choose('Выберите предлог: «Anna is responsible ___ the budget.»', 'for', ['of', 'on', 'from'],
      'Responsible for — «отвечать за».'),
    fix('We need to find a solution of this problem.', 'We need to find a solution to this problem.',
      ['We need to find a solution from this problem.', 'We need to find a solution at this problem.'],
      'A solution to (или for) a problem, но не of.'),
    read(`<p><b>at</b> — время на часах (at 3 p.m.), <b>on</b> — день и дата (on Monday, on May 5), <b>in</b> — месяц, год, отрезок (in May, in two days = через два дня).</p>
<p><b>by Friday</b> — не позднее пятницы; <b>until Friday</b> — всё это время до пятницы.</p>
${ex('Please send it by Friday.', 'I am away until Friday.', '*Please send it until Friday.')}`),
    fix('Please submit your expenses until the 25th.', 'Please submit your expenses by the 25th.',
      ['Please submit your expenses to the 25th.', 'Please submit your expenses until to the 25th.'],
      'Разовое действие к сроку — by. Until — для длящегося.'),
    choose('Выберите предлог: «The call is ___ Tuesday at 10.»', 'on', ['in', 'at', 'by'],
      'С днями недели — предлог on.'),
    choose('Обычное деловое письмо: «We are interested ___ your services.»', 'in', ['for', 'on', 'about'],
      'Interested in — «заинтересованы в».'),
    order('Это зависит от клиента.', ['It depends on the client.'],
      'Depend on: «зависеть от» — предлог on, а не from.'),
    order('Спасибо, что присоединились к нашей команде.', ['Thank you for joining our team.'],
      'Thank you for + -ing; join — без предлога to.'),
    rv('gr-gerund', fix('She is used to work with tight deadlines.', 'She is used to working with tight deadlines.',
      ['She is used work with tight deadlines.', 'She used to working with tight deadlines.'],
      'Повторение: be used to + -ing — «привычен к». Used to + инфинитив — «раньше делал».')),
    rv('gr-zero-article', choose('Выберите артикль: «We met ___ last Monday.»', '— (без артикля)', ['a', 'the'],
      'Повторение: перед last Monday артикль не нужен.')),
    rv('gr-modals', choose('Выберите глагол: «Could you ___ me a favor?»', 'do', ['make', 'give to', 'to do'],
      'Повторение пар make / do: do somebody a favor, do a job; make a decision, make a mistake.')),
  ]);

  // ---------- 12. Количество ----------
  lesson('gr-quantity', 'Исчисляемые и неисчисляемые', 'much и many, few и a few, information и advice', [
    read(`<p>Неисчисляемые в английском: <b>information, advice, feedback, equipment, software, research, news, work, evidence</b>. У них нет множественного числа и артикля a/an, глагол в единственном.</p>
${ex('The information is correct.', 'a piece of advice', '*informations, *an advice, *feedbacks')}`),
    fix('Thank you for your informations.', 'Thank you for your information.',
      ['Thank you for your informations about it all.', 'Thank you for an information.'],
      'Information не имеет множественного числа и a/an.'),
    fix('The software are up to date.', 'The software is up to date.',
      ['The softwares are up to date.', 'The software were up to date.'],
      'Software — неисчисляемое, глагол в единственном.'),
    read(`<p><b>many</b> — с исчисляемыми, <b>much</b> — с неисчисляемыми (чаще в вопросах и отрицаниях), <b>a lot of</b> — с любыми.</p>
<p><b>a few / a little</b> — немного, но есть. <b>few / little</b> — мало, почти нет.</p>
${ex('We have a few options. (есть из чего выбрать)', 'We have few options. (выбора почти нет)', 'There is little time left.')}`),
    choose('Выберите слово: «How ___ feedback have you received?»', 'much', ['many', 'few', 'a few'],
      'Feedback неисчисляемое: how much.'),
    choose('Почти никто не ответил, и это плохо: «Unfortunately, ___ people replied.»', 'few', ['a few', 'little', 'much'],
      'Few — почти никто. A few — несколько (нейтрально). Little и much — для неисчисляемых.'),
    choose('Немного времени есть, можно помочь: «I have ___ time this afternoon, so I can help.»', 'a little', ['little', 'a few', 'many'],
      'Time неисчисляемое; «немного, но есть» — a little.'),
    choose('Выберите глагол: «We ___ some research before the meeting.»', 'did', ['made', 'make a', 'worked'],
      'Пары make / do: do research, do business, do your best; make a decision, make progress.'),
    order('Мне нужен ваш совет.', ['I need your advice.'],
      'Advice — неисчисляемое, без a и без -s.'),
    order('У нас осталось не так много времени.', ['We do not have much time left.'],
      'Much с неисчисляемым в отрицании.'),
    rv('gr-prepositions', fix('I would like to apply on this position.', 'I would like to apply for this position.',
      ['I would like to apply at this position.', 'I would like apply for this position.'],
      'Повторение: apply for a position, apply to a company.')),
    rv('gr-gerund', choose('Выберите форму: «I recommend ___ an expert for advice.»', 'asking', ['to ask', 'ask', 'you to asking'],
      'Повторение: recommend doing.')),
    rv('gr-articles', fix('Could you give me an advice about the contract?', 'Could you give me some advice about the contract?',
      ['Could you give me a advice about the contract?', 'Could you give me some advices about the contract?'],
      'Повторение: a/an не ставят перед неисчисляемым — some advice.')),
  ]);

  return L;
}
