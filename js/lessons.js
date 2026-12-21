// Данные уроков (без логики интерфейса). Типы шагов (goal):
//  read   — теория по-русски с примерами на английском, кнопка «Дальше». text — HTML:
//           <p>, <b>, <i>, <ul class="ex"> с <li class="good"> (верно) и <li class="bad"> (ошибка).
//  order  — собрать предложение из перемешанных слов нажатием; нажатие по собранному слову возвращает его.
//           ru — русский смысл, answers — все допустимые порядки (обычные предложения). Слова в банке (words) строятся
//           из answers[0] автоматически: со строчной буквы (кроме I и имён собственных), без конечного знака — он
//           показывается рядом с ответом (end). Первое слово собранного предложения становится заглавным само.
//           У всех answers тот же набор слов и тот же конечный знак.
//  choose — выбрать один правильный вариант из 2–4. text — задание, options — варианты, answer — индекс верного.
//  fix    — найти и исправить ошибку: bad — предложение с ошибкой, options — исправленные варианты, answer — индекс верного.
//  transform — перефразирование с ключевым словом: text — исходное предложение, key — слово (входит в каждый ответ без изменений),
//           before / after — слова вокруг поля, answers — допустимое содержимое поля (2–6 слов), note — пояснение по-русски.
//  cloze  — пропуск «___» без вариантов, ровно одно слово; answers — все допустимые слова.
//  wordform — словообразование: text с «___», base — слово заглавными, answers — допустимые формы.
//  translate — перевод с русского набором: ru, answers (2–4 допустимых), note. Опечатка в слове от 6 букв прощается.
//           Эти четыре — упражнения; проверка — js/answer-check.js, показ — js/typed-ui.js, данные — js/data/input-*.js.
//  upgrade — «Перепиши точнее»: переписать простое предложение точнее или официальнее. text, task, models (образцы), must (RegExp
//           с нужной конструкцией), checklist; ученик сам отмечает «Совпало по смыслу / Нет». Показ — js/upgrade-ui.js, данные — js/data/upgrade.js.
//  arrange — расставить 4–6 предложений абзаца по порядку нажатием по очереди. task — задание, sentences — предложения в верном
//           порядке (он один), items (перемешанные) строит помощник. Модуль «Продвинутая грамматика»: js/data/advanced*.js.
//           Любое упражнение этого модуля может быть помечено pre: true — это входная проверка урока (js/precheck.js).
//  write  — (модуль «Письма») написать текст самому: ru — ситуация, checklist — самопроверка, model — образец. На звёзды не влияет;
//           отрисовка — js/letters-ui.js, проверка текста — js/writecheck.js. Подробнее: js/data/letters.js.
// После ответа показываем explain (по-русски, почему так); при ошибке — ещё и правильный ответ.
// Ошибочные упражнения урока повторяются в конце (см. check.js).
// Помощники ниже собирают шаги и сами перемешивают слова и варианты (детерминированно: один и тот же порядок при каждом запуске).

import { tokensOf, checkOrder, checkArrange } from './check.js';
import { buildLetters } from './data/letters.js';
import { buildGrammar } from './data/grammar.js';
import { buildGeneral } from './data/general.js';
import INPUT_GRAMMAR from './data/input-grammar.js';
import INPUT_ORDER from './data/input-order.js';
import INPUT_TRANSLATE from './data/input-translate.js';
import { buildAdvanced } from './data/advanced.js';
import UPGRADE from './data/upgrade.js';

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

function shuffled(words, seed, isAnswer) {
  const a = words.slice();
  let h = hash(seed);
  for (let i = a.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  // не оставляем ни одного допустимого ответа «готовым»
  for (let t = 0; t < a.length && isAnswer(a); t++) a.push(a.shift());
  return a;
}

const read = (text) => ({ goal: 'read', text });
const order = (ru, answers, explain) => {
  const end = answers[0].match(/[.?!]$/)[0];
  return { goal: 'order', ru, answers, end, words: shuffled(tokensOf(answers[0]), ru, (w) => checkOrder({ answers }, w)), explain };
};
function withAnswer(goal, extra, right, wrong, explain) {
  const at = hash(right) % (wrong.length + 1);
  const options = wrong.slice();
  options.splice(at, 0, right);
  return { goal, ...extra, options, answer: at, explain };
}
const arrange = (task, sentences, explain) => ({ goal: 'arrange', task, sentences, items: shuffled(sentences, task + sentences[0], (a) => checkArrange({ sentences }, a)), explain });
const choose = (text, right, wrong, explain) => withAnswer('choose', { text }, right, wrong, explain);
const fix = (bad, right, wrong, explain) => withAnswer('fix', { bad }, right, wrong, explain);

export { read, order, choose, fix, arrange }; // помощники шагов нужны и «Повседневному английскому» (js/everyday.js)

const L = []; // уроки модуля «Порядок слов»

// ---------- 1. Базовый порядок и подлежащее ----------
L.push({
  id: 'basics', icon: '1', title: 'Порядок S–V–O и подлежащее',
  summary: 'Кто что делает, it и there is/are',
  steps: [
    read(`<p>В русском порядок слов свободный: «Отчёт отправил Иван» и «Иван отправил отчёт» значат одно и то же. В английском порядок — главный способ показать, кто что делает: <b>подлежащее → сказуемое → дополнение</b> (S–V–O).</p>
<ul class="ex"><li class="good">The client approved the budget.</li><li class="bad">Approved the budget the client.</li></ul>
<p>Если поменять подлежащее и дополнение, изменится смысл: <i>The client called the manager</i> ≠ <i>The manager called the client</i>.</p>`),
    order('Клиент подписал контракт.', ['The client signed the contract.'],
      'Сначала подлежащее (The client), потом глагол (signed), потом дополнение (the contract).'),
    choose('Как сказать: «Менеджер одобрил бюджет»?', 'The manager approved the budget.',
      ['Approved the manager the budget.', 'The budget approved the manager.'],
      'Подлежащее стоит перед глаголом, дополнение — после. В The budget approved the manager роли поменялись: получается, что бюджет «одобрил» менеджера.'),
    read(`<p>В английском предложении <b>всегда есть подлежащее</b> (кроме повелительных: <i>Send it today</i>), даже когда по-русски его нет: «Важно ответить сегодня», «Кажется, файл повреждён». Тогда ставим формальное <b>it</b>.</p>
<ul class="ex"><li class="good">It is important to reply today.</li><li class="good">It seems that the file is damaged.</li><li class="good">It takes two days to prepare the offer.</li><li class="bad">Is important to reply today.</li><li class="bad">Seems that the file is damaged.</li></ul>`),
    fix('Is important to reply to the client today.', 'It is important to reply to the client today.',
      ['There is important to reply to the client today.', 'It important is to reply to the client today.'],
      'Без подлежащего предложение не бывает. Формальное it открывает конструкцию It is + прилагательное + to-инфинитив. There тут не подходит: оно только сообщает, что что-то существует.'),
    choose('Как сказать: «Кажется, файл повреждён»?', 'It seems that the file is damaged.',
      ['Seems that the file is damaged.', 'There seems that the file is damaged.', 'It seems the file damaged.'],
      'Нужно подлежащее it, а внутри придаточного — глагол is: it seems (that) the file is damaged. Без is фраза разваливается.'),
    read(`<p>Русское «В письме есть ошибка» по-английски начинается с <b>there is / there are</b>: сначала сообщаем, что что-то существует, потом — где. Глагол согласуется с тем, что идёт после него. В разговоре можно услышать <i>there’s two</i>, но в письме так не пишут.</p>
<ul class="ex"><li class="good">There is a mistake in the email.</li><li class="good">There are two attachments.</li><li class="bad">In the email is a mistake.</li><li class="bad">There is two attachments.</li></ul>
<p>Допустим и порядок с обстоятельством впереди: <i>In the email there is a mistake.</i></p>`),
    choose('Как сказать: «В письме есть две ошибки»?', 'There are two mistakes in the email.',
      ['There is two mistakes in the email.', 'Are two mistakes in the email.', 'There have two mistakes in the email.'],
      'Две ошибки — множественное число, значит there are. Начинать предложение с Are нельзя: нужно there.'),
    order('В вашем отчёте есть несколько ошибок.',
      ['There are several mistakes in your report.', 'In your report there are several mistakes.'],
      'There are + то, что существует + где. Обстоятельство места можно вынести вперёд, но there остаётся перед глаголом.'),
    fix('Was a mistake in the report.', 'There was a mistake in the report.',
      ['Was there a mistake in the report.', 'There were a mistake in the report.'],
      'Нужны there и согласование с mistake (единственное число): there was. Вариант с Was there — это вопрос.'),
  ],
});

// ---------- 2. Дополнения и фразовые глаголы ----------
L.push({
  id: 'objects', icon: '2', title: 'Дополнения и фразовые глаголы',
  summary: 'give him the report, explain to, send it back',
  steps: [
    read(`<p>У глаголов give, send, show, offer, tell два дополнения — кому и что. Есть два порядка:</p>
<ul class="ex"><li class="good">I sent him the report.</li><li class="good">I sent the report to him.</li></ul>
<p>Если «что» — местоимение, говорим только с <b>to</b>: <i>I sent it to him</i>. <i class="en">Send to him it</i> — ошибка; <i>send him it</i> можно услышать в разговоре (чаще британском), но в письме пишите <i>send it to him</i>.</p>`),
    order('Я отправил ему отчёт.', ['I sent him the report.'],
      'Сначала «кому» (him), затем «что» (the report), без to. С to было бы: I sent the report to him.'),
    choose('Как сказать: «Отправьте это ему»?', 'Send it to him.',
      ['Send to him it.', 'Send it for him.', 'Send him to it.'],
      'Если «что» — местоимение (it), ставим его сразу после глагола, а «кому» — после to.'),
    read(`<p>Глаголы <b>explain, suggest, describe, say, mention, recommend</b> не принимают «кому» сразу после себя — нужен предлог <b>to</b>. Русская привычка «объяснить мне» даёт ошибку.</p>
<ul class="ex"><li class="good">Please explain the problem to me.</li><li class="good">She described the process to the team.</li><li class="bad">Please explain me the problem.</li></ul>
<p>А <b>discuss</b> и <b>mention</b> вообще не требуют предлога перед предметом разговора: <i>We discussed the plan</i> (не <i class="en">discussed about</i>).</p>`),
    choose('Как сказать: «Объясните мне, пожалуйста, проблему»?', 'Please explain the problem to me.',
      ['Please explain me the problem.', 'Please explain to me about the problem.', 'Please explain me about the problem.'],
      'Explain — «кому» только с to, а предмет объяснения идёт сразу после глагола, без about.'),
    fix('He suggested me to change the deadline.', 'He suggested that I change the deadline.',
      ['He suggested me that I change the deadline.', 'He suggested to me to change the deadline.'],
      'Suggest не берёт «кого» + инфинитив (suggested me to change — ошибка). Правильно: suggested that I (should) change или suggested changing the deadline. Если нужно «велел мне», это уже другой глагол: told me to change.'),
    read(`<p>Во фразовых глаголах (send back, fill in, write down, point out, look up) маленькое слово после глагола (частица) — часть его значения. Если дополнение — <b>местоимение</b>, оно встаёт <b>между</b> глаголом и частицей. Если существительное — возможны оба порядка.</p>
<ul class="ex"><li class="good">Please send it back.</li><li class="good">Please send the file back. / Please send back the file.</li><li class="bad">Please send back it.</li></ul>
<p>Есть и неразделяемые глаголы: <i>look into the issue</i>, <i>deal with it</i>, <i>follow up on the request</i> — дополнение всегда после частицы.</p>`),
    order('Пожалуйста, отправьте его обратно.', ['Please send it back.'],
      'Местоимение it встаёт между send и back.'),
    choose('Как сказать: «Пожалуйста, заполните её (форму)»?', 'Please fill it in.',
      ['Please fill in it.', 'Please in fill it.', 'Please it fill in.'],
      'Fill in — разделяемый фразовый глагол, местоимение it идёт между fill и in.'),
    fix('Please send back it to me by Friday.', 'Please send it back to me by Friday.',
      ['Please send back to me it by Friday.', 'Please send it me back by Friday.'],
      'Местоимение — между send и back; «кому» (to me) идёт дальше, затем срок.'),
    fix('We discussed about the new budget yesterday.', 'We discussed the new budget yesterday.',
      ['We discussed on the new budget yesterday.', 'We discussed of the new budget yesterday.'],
      'Discuss — переходный глагол: предмет обсуждения идёт сразу после него, без about.'),
  ],
});

// ---------- 3. Наречия ----------
L.push({
  id: 'adverbs', icon: '3', title: 'Наречия',
  summary: 'usually, never, already, still, very much',
  steps: [
    read(`<p>Наречия частотности (always, usually, often, sometimes, rarely, never — «как часто») обычно стоят <b>перед смысловым глаголом</b>, но <b>после be</b> и после первого вспомогательного.</p>
<ul class="ex"><li class="good">I usually reply within a day.</li><li class="good">She is always available.</li><li class="good">I have never seen this error.</li><li class="bad">I reply usually within a day.</li><li class="bad">I have seen never this error.</li></ul>`),
    order('Я обычно отвечаю в течение дня.', ['I usually reply within a day.', 'Usually I reply within a day.', 'Within a day I usually reply.', 'I reply within a day usually.'],
      'Usually — перед смысловым глаголом reply.'),
    order('Она всегда на связи.', ['She is always available.', 'She always is available.'],
      'С глаголом be наречие обычно стоит после него: is always. She always is available возможно, но только с сильным ударением на is.'),
    order('Я никогда не видел этой ошибки.', ['I have never seen this error.', 'I never have seen this error.', 'Never have I seen this error.'],
      'Наречие обычно ставим после первого вспомогательного: have never seen. I never have seen звучит подчёркнуто, а Never have I seen — торжественно, с инверсией.'),
    read(`<p>Наречия <b>also, only, already, still, just, even</b> занимают то же место: перед смысловым глаголом, после be и после первого вспомогательного. <b>Still</b> в отрицании стоит перед отрицательным вспомогательным.</p>
<ul class="ex"><li class="good">We have already finished the report.</li><li class="good">We are still waiting for your reply.</li><li class="good">We still have not received the invoice.</li><li class="good">I have just sent you an email.</li></ul>
<p>Не вставляйте наречие между глаголом и дополнением: <i class="en">finished already the report</i> — ошибка.</p>`),
    choose('Как сказать: «Мы всё ещё ждём вашего ответа»?', 'We are still waiting for your reply.',
      ['We are waiting still for your reply.', 'We are waiting your reply still.', 'We waiting still for your reply.'],
      'Still идёт после вспомогательного глагола are и перед смысловым waiting.'),
    fix('We have finished already the report.', 'We have already finished the report.',
      ['We have finished the already report.', 'We have yet finished the report.'],
      'Already ставим после have и перед finished; между глаголом и дополнением наречию не место.'),
    choose('Какое предложение составлено верно?', 'I have just sent you an email.',
      ['I have sent you just now an email.', 'Just I have sent you an email.', 'I have sent just an email you.'],
      'Just стоит после первого вспомогательного глагола have, перед смысловым sent.'),
    read(`<p>Несколько обстоятельств в конце предложения обычно идут в порядке <b>образ действия → место → время</b>. Время можно вынести и в начало.</p>
<ul class="ex"><li class="good">She presented the results clearly at the meeting yesterday.</li><li class="good">We will meet in Berlin on Monday.</li><li class="good">On Monday we will meet in Berlin.</li></ul>
<p><b>Very much</b> не стоит между глаголом и дополнением: <i>I enjoyed the call very much</i> или <i>I very much enjoyed the call</i>, но не <i class="en">I enjoyed very much the call</i>.</p>`),
    order('Мы встретимся в Берлине в понедельник.',
      ['We will meet in Berlin on Monday.', 'On Monday we will meet in Berlin.', 'We will meet on Monday in Berlin.', 'In Berlin we will meet on Monday.'],
      'Место (in Berlin) идёт перед временем (on Monday). Время можно поставить и в начало предложения.'),
    choose('Какое предложение составлено верно?', 'She presented the results clearly at the meeting yesterday.',
      ['She presented clearly the results at the meeting yesterday.', 'She presented the results at the meeting clearly yesterday.', 'She presented at the meeting yesterday clearly the results.'],
      'Дополнение стоит сразу после глагола, дальше — образ действия (clearly), место (at the meeting), время (yesterday).'),
    fix('I like very much your proposal.', 'I like your proposal very much.',
      ['I very like your proposal.', 'Very much I like your proposal.'],
      'Very much нельзя вставлять между глаголом и дополнением: ставим в конец (или перед глаголом: I very much like your proposal).'),
  ],
});

// ---------- 4. Вопросы и косвенные вопросы ----------
L.push({
  id: 'questions', icon: '4', title: 'Вопросы и косвенные вопросы',
  summary: 'Could you tell me where the file is?',
  steps: [
    read(`<p>В прямом вопросе вспомогательный глагол стоит перед подлежащим: <i>Where is the file? When did you send it?</i> Но в <b>косвенном вопросе</b> (после Could you tell me…, Do you know…, I wonder…) порядок обычный, как в утверждении, и <b>без do/does/did</b>.</p>
<ul class="ex"><li class="good">Could you tell me where the file is?</li><li class="good">Do you know when she sent it?</li><li class="bad">Could you tell me where is the file?</li><li class="bad">Do you know when did she send it?</li></ul>`),
    order('Не могли бы вы сказать, где находится файл?', ['Could you tell me where the file is?'],
      'После where — порядок утверждения: the file is, а не is the file.'),
    choose('Как вежливо спросить: «Вы знаете, когда они отправили счёт?»', 'Do you know when they sent the invoice?',
      ['Do you know when did they send the invoice?', 'Do you know when sent they the invoice?', 'Do you know did they send the invoice when?'],
      'Внутри косвенного вопроса нет did: when they sent. Время выражает сам глагол sent.'),
    fix('Could you tell me what is the deadline?', 'Could you tell me what the deadline is?',
      ['Could you tell me what the is deadline?', 'Could you tell me what does the deadline is?'],
      'В косвенном вопросе подлежащее (the deadline) стоит перед глаголом: what the deadline is.'),
    read(`<p>Если в вопросе нет вопросительного слова (да/нет), в косвенном вопросе нужны <b>if</b> или <b>whether</b>. Whether звучит формальнее; он обязателен после предлога и в сочетании <i>whether or not</i>.</p>
<ul class="ex"><li class="good">I wonder whether you have had time to review the draft.</li><li class="good">Please let me know if you need anything else.</li><li class="good">We are not sure whether or not we can meet the deadline.</li><li class="bad">I wonder have you had time to review the draft.</li></ul>`),
    order('Интересно, успели ли вы просмотреть черновик. (с whether)', ['I wonder whether you have had time to review the draft.'],
      'После whether порядок обычный: you have had, а не have you had.'),
    choose('Как сказать: «Не знаю, когда придёт посылка»?', 'I do not know when the parcel will arrive.',
      ['I do not know when will the parcel arrive.', 'I do not know when does the parcel arrive.', 'I do not know when the parcel arrives will.'],
      'Косвенный вопрос — порядок как в утверждении: when the parcel will arrive.'),
    fix('I would like to know if did you receive my message.', 'I would like to know if you received my message.',
      ['I would like to know did you receive my message.', 'I would like to know if received you my message.'],
      'После if идёт обычный порядок слов без did: if you received.'),
    order('Вы не знаете, кто отвечает за этот проект?', ['Do you know who is responsible for this project?'],
      'Если вопросительное слово само подлежащее (who), порядок не меняется: who is responsible.'),
    choose('Как спросить: «Кто отправил это письмо?»', 'Who sent this email?',
      ['Who did this email send?', 'Whom sent this email?', 'Who this email sent?'],
      'Когда who — подлежащее, did не нужен: Who sent…? Whom — это дополнение, оно в роли подлежащего не используется.'),
  ],
});

// ---------- 5. Инверсия в деловом стиле ----------
L.push({
  id: 'inversion', icon: '5', title: 'Инверсия в деловом стиле',
  summary: 'Should you have any questions…, Not only…',
  steps: [
    read(`<p>В формальных письмах встречается <b>инверсия</b>: вспомогательный глагол выходит перед подлежащим. Самая полезная модель — условие без if:</p>
<ul class="ex"><li class="good">Should you have any questions, please let me know.</li><li class="good">Should you require further information, please contact us.</li></ul>
<p>Это то же самое, что <i>If you have any questions…</i>, но звучит официальнее. Не злоупотребляйте: в переписке с коллегами достаточно обычного if.</p>`),
    order('Если у вас возникнут вопросы, свяжитесь со мной.', ['Should you have any questions, please contact me.'],
      'Should выносится вперёд вместо if: Should you have…'),
    choose('Дополните: «___ you need further information, please do not hesitate to contact us.»', 'Should',
      ['Would', 'Do', 'Must'],
      'Условие без if строится на Should + подлежащее + глагол. Do you need… — это вопрос.'),
    read(`<p>Инверсия появляется и после отрицательных и ограничительных слов в начале предложения: <b>Not only…, Never…, Rarely…, Only after…, Under no circumstances…, No sooner… than</b>. Вспомогательный глагол стоит перед подлежащим; если его нет, добавляем do/does/did.</p>
<ul class="ex"><li class="good">Not only have we delivered on time, but we have also saved money.</li><li class="good">Never have we received such a complaint.</li><li class="good">Only after the audit did we find the error.</li><li class="good">Rarely do we receive such positive feedback.</li><li class="good">Under no circumstances should you share your password.</li></ul>`),
    fix('Not only we have delivered on time, but also we have saved money.', 'Not only have we delivered on time, but we have also saved money.',
      ['Not only delivered we have on time, but we have also saved money.', 'Not only did we have delivered on time, but we have also saved money.'],
      'После Not only в начале предложения вспомогательный глагол идёт перед подлежащим: have we delivered. Вторая часть — обычный порядок, also встаёт после have.'),
    order('Мы никогда не получали такой жалобы.', ['Never have we received such a complaint.', 'We have never received such a complaint.', 'We never have received such a complaint.'],
      'Если never стоит в начале, вспомогательный have выходит перед подлежащим we. Без выноса порядок обычный: We have never received — нейтральнее.'),
    choose('Дополните: «Only after the audit ___ the error.»', 'did we find',
      ['we found', 'found we', 'we did find'],
      'После Only after в начале предложения нужна инверсия: did we find (глагол в начальной форме, прошедшее выражает did).'),
    order('Мы редко получаем такие положительные отзывы.', ['Rarely do we receive such positive feedback.', 'We rarely do receive such positive feedback.', 'We do rarely receive such positive feedback.'],
      'Rarely в начале требует инверсии, в настоящем времени добавляем do: Rarely do we receive. Варианты с do в середине (We rarely do receive) грамматичны, но звучат как возражение: «всё-таки получаем, хоть и редко».'),
    fix('Under no circumstances you should share your password.', 'Under no circumstances should you share your password.',
      ['Under no circumstances you should not share your password.', 'Under no circumstances should not you share your password.'],
      'После Under no circumstances — инверсия: should you. Отрицание уже содержится в no, второе not не нужно.'),
    choose('Какая фраза подходит для официального письма клиенту?', 'Should you require any further assistance, please let us know.',
      ['If you need help, ping me.', 'Need help? Shout.', 'Anything else, tell me.'],
      'Инверсия с Should — формальный деловой стиль. Остальные варианты — разговорные и для письма клиенту слишком небрежные.'),
  ],
});

// ---------- 6. Порядок прилагательных и enough ----------
L.push({
  id: 'adjectives', icon: '6', title: 'Порядок прилагательных и enough',
  summary: 'a large German company, good enough',
  steps: [
    read(`<p>Несколько прилагательных перед существительным стоят в определённом порядке: <b>мнение → размер → возраст → форма → цвет → происхождение → материал → назначение</b> + существительное.</p>
<ul class="ex"><li class="good">a lovely small old round brown Italian wooden coffee table</li><li class="good">an interesting new project</li><li class="good">a large German pharmaceutical company</li></ul>
<p>На практике больше трёх прилагательных подряд почти не бывает, но порядок между ними соблюдают.</p>`),
    choose('Дополните: «She works for a ___ company.»', 'large German pharmaceutical',
      ['German large pharmaceutical', 'pharmaceutical large German', 'large pharmaceutical German'],
      'Размер (large) → происхождение (German) → назначение (pharmaceutical).'),
    order('Это интересный новый проект.', ['It is an interesting new project.'],
      'Мнение (interesting) идёт раньше возраста (new).'),
    fix('She drives a German beautiful old car.', 'She drives a beautiful old German car.',
      ['She drives a beautiful German old car.', 'She drives an old beautiful German car.'],
      'Порядок: мнение (beautiful) → возраст (old) → происхождение (German) → существительное.'),
    order('Мы купили большой старый круглый деревянный стол.', ['We bought a large old round wooden table.'],
      'Размер → возраст → форма → материал: large old round wooden.'),
    read(`<p><b>Enough</b> («достаточно») ведёт себя по-разному: после прилагательного или наречия, но <b>перед существительным</b>.</p>
<ul class="ex"><li class="good">The offer is good enough.</li><li class="good">We do not have enough time to finish it today.</li><li class="bad">The offer is enough good.</li><li class="bad">We do not have enough of time.</li></ul>
<p>Дальше часто идёт to-инфинитив: <i>The draft is not good enough to send.</i></p>`),
    choose('Как сказать: «Предложение достаточно хорошее»?', 'The offer is good enough.',
      ['The offer is enough good.', 'The offer enough is good.', 'The offer is good as enough.'],
      'После прилагательного enough ставится сразу за ним: good enough.'),
    order('У нас недостаточно времени, чтобы закончить это сегодня.', ['We do not have enough time to finish it today.'],
      'Перед существительным enough стоит впереди: enough time.'),
    fix('The room is not enough big for the whole team.', 'The room is not big enough for the whole team.',
      ['The room is not big enough for whole the team.', 'The room not is big enough for the whole team.'],
      'С прилагательным enough идёт после него: big enough.'),
    choose('Дополните: «We do not have ___ to finish the report today.»', 'enough resources',
      ['resources enough', 'enough of resources', 'enough the resources'],
      'Перед существительным enough стоит впереди и без предлога: enough resources.'),
  ],
});

// ---------- 7. Придаточные ----------
L.push({
  id: 'clauses', icon: '7', title: 'Придаточные и косвенная речь',
  summary: 'who/which/that, He asked what I meant',
  steps: [
    read(`<p><b>Relative clauses</b> присоединяются словами <b>who</b> (люди), <b>which</b> (вещи), <b>that</b> (и то и другое, только без запятых). Русского «что» в роли «который» нет: <i class="en">the invoice what you sent</i> — ошибка.</p>
<ul class="ex"><li class="good">The colleague who sent the report is on leave.</li><li class="good">The invoice that you sent contains an error.</li><li class="good">Our new office, which is in Munich, opens in May.</li></ul>
<p>Если придаточное просто добавляет информацию, его выделяют запятыми и используют <b>which</b> (не that).</p>`),
    choose('Дополните: «The colleague ___ sent the report is on leave.»', 'who',
      ['which', 'what', 'whom'],
      'О человеке в роли подлежащего — who. Which — для вещей, what так не используется, whom нужен для дополнения.'),
    choose('Дополните: «Our new office, ___ is in Munich, opens in May.»', 'which',
      ['that', 'what', 'who'],
      'Придаточное в запятых — не определяющее, тут нужно which. That после запятой не ставится.'),
    fix('The invoice what you sent contains an error.', 'The invoice that you sent contains an error.',
      ['The invoice, that you sent, contains an error.', 'The invoice who you sent contains an error.'],
      'What не может связывать придаточное с существительным. Нужен that (или which), и в определяющем придаточном без запятых.'),
    fix('Our Berlin office, that opened last year, is already profitable.', 'Our Berlin office, which opened last year, is already profitable.',
      ['Our Berlin office, who opened last year, is already profitable.', 'Our Berlin office, what opened last year, is already profitable.'],
      'После запятой that не используется. Для вещи подходит which.'),
    read(`<p>В косвенной речи и косвенном вопросе порядок слов <b>прямой</b>, а времена обычно сдвигаются на шаг назад. Do/does/did исчезают.</p>
<ul class="ex"><li class="good">He asked what I meant.</li><li class="good">She said she would send the email tomorrow.</li><li class="good">The client asked whether we could send the invoice today.</li><li class="bad">He asked what did I mean.</li></ul>
<p>Say не требует «кому» сразу после себя (<i>said that…</i>); с «кому» используется tell: <i>told me that…</i>.</p>`),
    order('Он спросил, что я имел в виду.', ['He asked what I meant.'],
      'Порядок прямой: what I meant, без did.'),
    choose('Передайте косвенной речью: She asked, «Where is the contract?»', 'She asked where the contract was.',
      ['She asked where was the contract.', 'She asked where the contract were.'],
      'Порядок слов прямой (the contract was), глагол сдвигается в прошедшее.'),
    order('Она сказала, что отправит письмо завтра.', ['She said she would send the email tomorrow.'],
      'Будущее will в косвенной речи после said превращается в would.'),
    fix('He told that he would call me.', 'He told me that he would call.',
      ['He said me that he would call.', 'He told to me that he would call.'],
      'После tell обязательно нужно «кому» без предлога: told me that… (без «кому» — said that…).'),
    choose('Передайте косвенной речью: He asked, «Did you receive my email?»', 'He asked whether I had received his email.',
      ['He asked did I receive his email.', 'He asked that I had received his email.', 'He asked what I received his email.'],
      'Вопрос «да/нет» превращается в придаточное с whether (или if). Did you receive → I had received.'),
    order('Клиент спросил, можем ли мы отправить счёт сегодня.', ['The client asked whether we could send the invoice today.'],
      'Whether + прямой порядок. Can в косвенной речи превращается в could.'),
  ],
});

// ---------- 8. Акцент ----------
L.push({
  id: 'emphasis', icon: '8', title: 'Акцент: cleft и вынос в начало',
  summary: 'It was the client who…, What we need is…',
  steps: [
    read(`<p>Чтобы выделить главное, используют <b>cleft</b>-конструкции — «расщеплённые» предложения.</p>
<ul class="ex"><li class="good">It was the client who requested the change.</li><li class="good">It was in March that we signed the contract.</li><li class="good">What we need is more time.</li><li class="good">What surprised us was the price.</li></ul>
<p>Схема 1: <b>It is/was + выделяемая часть + who/that + остальное</b>. Схема 2: <b>What + подлежащее + глагол + is/was + выделяемое</b>.</p>`),
    order('Именно клиент запросил это изменение.', ['It was the client who requested this change.'],
      'It was + выделяемое (the client) + who + остальное.'),
    choose('Как выделить «в марте»: «Мы подписали контракт в марте»?', 'It was in March that we signed the contract.',
      ['It was March that we signed in the contract.', 'In March it was we signed the contract.', 'It was in March we the contract signed.'],
      'It was + выделяемое обстоятельство (in March) + that + остальное предложение в обычном порядке.'),
    order('Нам нужно больше времени. (начните с What)', ['What we need is more time.', 'More time is what we need.'],
      'What-конструкция: What + we need + is + то, что нужно. Можно и перевернуть: More time is what we need.'),
    choose('Дополните: «___ surprised us was the price.»', 'What',
      ['That', 'Which', 'It'],
      'What здесь значит «то, что»: What surprised us = то, что нас удивило.'),
    fix('It was the client what called us.', 'It was the client who called us.',
      ['It was the client which called us.', 'It was the client who he called us.'],
      'В cleft-конструкции вместо what ставят who (о людях) или that. What здесь не подходит.'),
    read(`<p>В деловых письмах важное иногда выносят в начало (часто с инверсией). Это короткие устойчивые обороты:</p>
<ul class="ex"><li class="good">Attached is our report.</li><li class="good">Attached you will find the contract.</li><li class="good">Of particular importance is the deadline.</li></ul>
<p>Пользуйтесь осторожно: две-три такие фразы на письмо уже заметны.</p>`),
    choose('Как естественно сказать в письме: «Во вложении — наш отчёт»?', 'Attached is our report.',
      ['Attached our report is.', 'Our attached is report.', 'Is attached our report.'],
      'Attached в начале, затем глагол is, затем то, что вложено: Attached is our report.'),
    order('Особенно важен срок.', ['Of particular importance is the deadline.', 'The deadline is of particular importance.'],
      'Фраза of particular importance выносится вперёд, глагол is идёт перед подлежащим the deadline.'),
    fix('It was yesterday what I received the complaint.', 'It was yesterday that I received the complaint.',
      ['It was yesterday which I received the complaint.', 'It yesterday was that I received the complaint.'],
      'Остальная часть cleft-предложения вводится словом that. What и which тут не работают: они не связывают придаточное с обстоятельством времени. It was yesterday when… тоже встречается, но that — самый надёжный вариант.'),
  ],
});

const LETTERS = buildLetters({ read, order, choose, fix }); // модуль «Письма»
const GRAMMAR = buildGrammar({ read, order, choose, fix }); // модуль «Грамматика»
const GENERAL = buildGeneral({ read, order, choose, fix }); // модуль «Общий английский»
const ADVANCED = buildAdvanced({ read, choose, fix, arrange }); // модуль «Продвинутая грамматика»

export const MODULES = [
  { id: 'order', title: 'Порядок слов', icon: '⇄', summary: 'Правильное построение предложений в письме', lessons: L },
  { id: 'letters', title: 'Письма', icon: '✉️', summary: 'Рабочие письма и чаты: 12 ситуаций, проверка своего текста', lessons: LETTERS },
  { id: 'grammar', title: 'Грамматика', icon: 'Gr', summary: 'Времена, артикли, предлоги и неправильные глаголы', lessons: GRAMMAR },
  { id: 'advanced', title: 'Продвинутая грамматика', icon: 'Adv', summary: 'Точность, регистр и связность текста: C1', lessons: ADVANCED },
  { id: 'words', title: 'Слова', icon: 'Aa', summary: 'Глаголы, существительные, прилагательные B2–C1 с повторением', lessons: [] /* колоды — js/words.js, экраны — js/words-ui.js */ },
  { id: 'idioms', title: 'Идиомы', icon: '“”', summary: 'Идиомы и фразовые глаголы деловой переписки: что уместно в письме', lessons: [] /* темы — js/idioms.js, экраны — js/idioms-ui.js */ },
  { id: 'reading', title: 'Чтение', icon: 'Rd', summary: 'Деловые тексты B2+ и C1: вопросы на скрытый смысл и резюме', lessons: [] /* тексты — js/reading.js, экраны — js/reading-ui.js */ },
  { id: 'general', title: 'Общий английский', icon: '☕', summary: 'Small talk, быт и поездки: 12 ситуаций и разговорные фразы', lessons: GENERAL },
];

// Шаги с вводом ответа (transform, cloze, wordform, translate) подклеиваются в КОНЕЦ уроков: старые номера шагов не сдвигаются
const INPUT = { ...INPUT_ORDER, ...INPUT_GRAMMAR, ...INPUT_TRANSLATE };
for (const m of MODULES) m.lessons = m.lessons.map((l) => (INPUT[l.id] ? { ...l, steps: [...l.steps, ...INPUT[l.id]] } : l));
// «Перепиши точнее» (upgrade): в конец уроков, в «Письмах» — перед write (он остаётся последним)
for (const m of MODULES) {
  m.lessons = m.lessons.map((l) => {
    const add = UPGRADE[l.id];
    if (!add) return l;
    const w = l.steps.findIndex((s) => s.goal === 'write');
    return { ...l, steps: w < 0 ? [...l.steps, ...add] : [...l.steps.slice(0, w), ...add, ...l.steps.slice(w)] };
  });
}

export const LESSONS = MODULES.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m.id })));
export const moduleById = (id) => MODULES.find((m) => m.id === id);
export const lessonById = (id) => LESSONS.find((l) => l.id === id);
