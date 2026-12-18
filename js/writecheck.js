// Офлайн-проверка письменного текста: набор правил (регулярки и функции) с пояснением по-русски.
// Чистый модуль без DOM — его проверяет test/letters.js. Каждое правило:
//   id, level ('error' — ошибка, 'style' — стиль, 'tip' — совет), title (коротко, для «частых ошибок»),
//   kinds (необязательно: к каким текстам применяется — 'letter' письмо, 'chat' сообщение в чате),
//   run(text, ctx) → [{ start, end, found, message, fix }].
// Правила стараются не срабатывать на нормальном тексте: лучше пропустить спорный случай, чем ругать верное.
// Без lookbehind в регулярках (старые iOS Safari их не знают): префикс захватывается группой 1 и отбрасывается (opts.prefix).

export const LEVELS = { error: 'Ошибка', style: 'Стиль', tip: 'Совет' };

const cap = (found, s) => (/^[A-Z]/.test(found) ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Правило-регулярка. message — строка или функция (found, m) → строка; opts.fix(found, m) → предложение. */
function rx(id, level, title, re, message, opts = {}) {
  return {
    id, level, title, kinds: opts.kinds,
    run(text) {
      const out = [];
      const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
      for (const m of text.matchAll(g)) {
        if (opts.skip && opts.skip(m, text)) continue;
        const start = m.index + (opts.prefix ? m[1].length : 0);
        const end = m.index + m[0].length;
        const found = text.slice(start, end);
        out.push({
          start, end, found,
          message: typeof message === 'function' ? message(found, m) : message,
          fix: opts.fix ? opts.fix(found, m) : null,
        });
      }
      return out;
    },
  };
}

const UNC = 'information|advice|feedback|equipment|software|knowledge|furniture|luggage|homework';
const DAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const PLURAL_FIX = {
  informations: 'information', advices: 'advice', feedbacks: 'feedback', equipments: 'equipment', softwares: 'software',
  knowledges: 'knowledge', furnitures: 'furniture', luggages: 'luggage', homeworks: 'homework', datas: 'data', newses: 'news',
};
const SPELL = {
  recieve: 'receive', recieved: 'received', recieving: 'receiving', seperate: 'separate', seperated: 'separated', seperately: 'separately',
  definately: 'definitely', occured: 'occurred', occuring: 'occurring', untill: 'until', adress: 'address', adresses: 'addresses',
  begining: 'beginning', accomodate: 'accommodate', accomodation: 'accommodation', goverment: 'government', relevent: 'relevant',
  writting: 'writing', sucessful: 'successful', succesful: 'successful', beleive: 'believe', beleived: 'believed', tommorow: 'tomorrow',
  tomorow: 'tomorrow', wich: 'which', thier: 'their', truely: 'truly', wierd: 'weird', calender: 'calendar', neccessary: 'necessary',
  necesary: 'necessary', febuary: 'February', alot: 'a lot',
};
const AFTER = '(?=\\s*(?:[.,;:!?)]|$)|\\s+(?:for|to|that|which|is|was|are|were|can|with|on|from|as|by|at|in|about)\\b)';
const WH = new Set(['what', 'where', 'when', 'why', 'how', 'which', 'who', 'whom', 'whose']);
const SUBJ = new Set(['it', 'this', 'that', 'we', 'you', 'they', 'he', 'she', 'i', 'these', 'those']);
const ALLOWED_CAPS = new Set('ASAP FYI EOD HTML HTTP HTTPS JSON PDF CSV XML API SQL USA EU UK VAT KPI CEO CFO CTO HR IT PR QA UI UX URL USB VPN SEO ROI B2B B2C FAQ NDA SLA GDPR SEPA NASA NATO SWIFT IBAN EMEA APAC UNESCO COVID'.split(' '));
const SHOUT = new Set(['URGENT', 'IMPORTANT', 'PLEASE', 'NOW', 'IMMEDIATELY', 'ATTENTION', 'MUST', 'NEVER', 'ALWAYS', 'WARNING', 'CRITICAL', 'REQUIRED', 'MANDATORY', 'TODAY', 'NOTE', 'READ', 'STOP', 'ANSWER', 'HELP']);
const ABBR = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|approx|cf|no|fig|dept|inc|ltd|co|mr|mrs|ms|dr|prof|st|a\.m|p\.m|am|pm)$/i;

const wordCount = (s) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
export const countWords = wordCount;

/** Предложения с позициями: [{ start, end, text }] (без пробелов по краям). */
export function sentences(text) {
  const out = [];
  for (const m of text.matchAll(/[^.!?\n]+(?:[.!?]+|$)/g)) {
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const t = raw.trim();
    if (t) out.push({ start: m.index + lead, end: m.index + lead + t.length, text: t });
  }
  return out;
}

/** Письмо или сообщение в чате: по длине и числу строк. */
export function detectKind(text) {
  const lines = text.split('\n').filter((l) => l.trim()).length;
  return wordCount(text) >= 45 || lines >= 3 ? 'letter' : 'chat';
}

const GREETING = /^(?:dear|hi|hello|hey|good\s+(?:morning|afternoon|evening|day)|greetings|to whom it may concern|team|all)\b/i;
const SIGNOFF = /\b(?:regards|best|thanks|thank you|sincerely|cheers|yours|best wishes|take care|speak soon|talk soon|many thanks|warmly|respectfully|with thanks|see you)\b/i;

export const RULES = [
  // ---------- ошибки: лексика и грамматика ----------
  rx('plural-uncountable', 'error', 'Неисчисляемое слово во множественном числе',
    /\b(informations|advices|feedbacks|equipments|softwares|knowledges|furnitures|luggages|homeworks|datas|newses)\b/i,
    (f) => `«${f}» — неисчисляемое слово, множественного числа нет. Говорят ${PLURAL_FIX[f.toLowerCase()]}.`,
    { fix: (f) => cap(f, PLURAL_FIX[f.toLowerCase()]) }),
  rx('a-uncountable', 'error', 'Артикль a/an с неисчисляемым словом',
    new RegExp(`\\b(a|an)\\s+(${UNC})\\b${AFTER}`, 'im'),
    'Слова information, advice, feedback, equipment, software и т. п. считать нельзя, артикля a/an перед ними не бывает. Скажите some feedback или a piece of advice.',
    { fix: (f, m) => `some ${m[2]}` }),
  rx('uncountable-verb', 'error', 'Неисчисляемое слово и глагол are/were',
    new RegExp(`\\b(${UNC}|research)\\s+(are|were)\\b`, 'i'),
    'Неисчисляемое слово согласуется с единственным числом: information is, feedback was.',
    {
      // «Which software are you using?» — верно: are относится к you
      skip: (m, t) => /^\s+(?:you|we|they|i|there|these|those)\b/i.test(t.slice(m.index + m[0].length)),
      fix: (f, m) => `${m[1]} ${m[2].toLowerCase() === 'are' ? 'is' : 'was'}`,
    }),
  rx('many-uncountable', 'error', 'many/few с неисчисляемым словом',
    new RegExp(`\\b(many|few|several)\\s+(${UNC})\\b${AFTER}`, 'i'),
    'С неисчисляемыми словами нужны much, a lot of, some, little — но не many/few/several.',
    { fix: (f, m) => `a lot of ${m[2]}` }),
  rx('much-countable', 'error', 'much со счётными словами',
    /\bmuch\s+(people|colleagues|clients|customers|emails|meetings|questions|problems|mistakes|errors|documents|files|tasks|projects)\b/i,
    'Исчисляемые слова во множественном числе идут с many или a lot of: many people, many emails.',
    { fix: (f, m) => `many ${m[1]}` }),
  rx('people-is', 'error', 'people is',
    /\bpeople\s+is\b/i, 'People — множественное число: people are, people were.', { fix: () => 'people are' }),
  rx('discuss-about', 'error', 'discuss about',
    /\bdiscuss(?:es|ed|ing)?\s+about\b/i,
    'Глагол discuss сам требует прямого дополнения, предлог about не нужен: discuss the plan.',
    { fix: (f) => f.replace(/\s+about$/i, '') }),
  rx('explain-me', 'error', 'explain me',
    /\b[Ee]xplain(?:s|ed|ing)?\s+(me|him|us|you)\b/,
    'После explain человека вводят через to: explain to me. Или без человека: explain how it works.',
    { fix: (f, m) => f.replace(/\s+\S+$/, ` to ${m[1]}`) }),
  rx('tell-to', 'error', 'tell to me',
    /\b(?:tell|tells|telling|told)\s+to\s+(me|him|her|us|them|you)\b/i,
    'После tell человек идёт без to: tell me, told him. (Предлог нужен в say to me.)',
    { fix: (f, m) => f.replace(/\s+to\s+\S+$/i, ` ${m[1]}`) }),
  rx('depend-from', 'error', 'depend from/of',
    /\bdepend(?:s|ed|ing)?\s+(?:from|of)\b/i, 'Зависеть — depend on: it depends on the budget.',
    { fix: (f) => f.replace(/\s+(?:from|of)$/i, ' on') }),
  rx('according-to-me', 'error', 'according to me',
    /\baccording\s+to\s+(?:me|my\s+opinion)\b/i,
    '«По-моему» — in my opinion или I think. According to относится к чужому источнику: according to the report.',
    { fix: () => 'in my opinion' }),
  rx('on-my-opinion', 'error', 'on/by my opinion',
    /\b(?:on|by|at)\s+my\s+opinion\b/i, 'Правильно: in my opinion.', { fix: () => 'in my opinion' }),
  rx('i-very-like', 'error', 'I very like',
    /\bI\s+very\s+(like|love|want|enjoy|hate|appreciate|need)\b/i,
    'Very не стоит перед глаголом. Скажите I really like… или I like… very much.',
    { fix: (f, m) => `I really ${m[1]}` }),
  rx('do-mistake', 'error', 'do a mistake',
    /\b(?:I|we|you|they|he|she|who)\s+(?:often\s+|always\s+|sometimes\s+|just\s+|probably\s+|also\s+)?(?:do|did|does|done|have\s+done|had\s+done|am\s+doing|are\s+doing)\s+(?:a\s+|an\s+|some\s+|many\s+|few\s+|a\s+few\s+|several\s+|two\s+|three\s+|big\s+|serious\s+|small\s+)*(?:mistakes?|errors?)\b(?=\s*(?:[.,;:!?)]|$)|\s+(?:in|on|when|while|and|but|because|as|with|too|again|often|sometimes|so|that|like|from|at|by|for)\b)/i,
    'Ошибки «совершают»: make a mistake (не do a mistake).'),
  rx('since-period', 'error', 'since + период',
    /\bsince\s+(?:\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|several|a\s+few|a\s+couple\s+of)\s+(?:years?|months?|weeks?|days?|hours?)\b(?!\s+ago)/i,
    'Since — с какого момента (since 2022, since Monday). Если называете срок, нужен for: for two years.',
    { fix: (f) => f.replace(/^since/i, 'for') }),
  rx('am-agree', 'error', 'I am agree',
    /\b(?:i\s+am|i['’]m|we\s+are|we['’]re|they\s+are|they['’]re|he\s+is|she\s+is|he['’]s|she['’]s)\s+agree(?:d)?\b/i,
    'Agree — глагол, вспомогательного am/is/are не нужно: I agree.',
    { fix: (f) => { const w = f.split(/\s+/)[0].replace(/['’].*$/, ''); return `${w} ${/^(?:he|she)$/i.test(w) ? 'agrees' : 'agree'}`; } }),
  {
    id: 'question-order', level: 'error', title: 'Порядок слов в вопросе',
    run(text) {
      const out = [];
      for (const s of sentences(text)) {
        if (!s.text.endsWith('?')) continue;
        // вопросительное слово может стоять после запятой: «Hi Anna, how it works?»
        const cuts = [0];
        for (const c of s.text.matchAll(/,\s*/g)) cuts.push(c.index + c[0].length);
        for (const cut of cuts) {
          const part = s.text.slice(cut).replace(/\?+$/, '').trim();
          const w = part.split(/\s+/);
          if (w.length < 3 || w.length > 12) continue;
          if (WH.has(w[0].toLowerCase()) && SUBJ.has(w[1].toLowerCase())) {
            out.push({
              start: s.start + cut, end: s.end, found: s.text.slice(cut),
              message: 'В вопросе после вопросительного слова идёт вспомогательный глагол, а потом подлежащее: How does it work? What do you think? (Прямой порядок «How it works» — только в косвенном вопросе: I know how it works.)',
              fix: null,
            });
            break;
          }
        }
      }
      return out;
    },
  },
  rx('indirect-question', 'error', 'Прямой порядок в косвенном вопросе',
    /\b(?:tell\s+me|let\s+me\s+know|wonder|know|explain|understand|ask|show\s+me|sure|idea)\s+(how|where|when|why)\s+(?:does|do|did|can|will|should|would|is|are)\s+(?:it|this|that|he|she|we|you|they|I)\b/i,
    'В косвенном вопросе порядок слов прямой, без вспомогательного глагола впереди: Could you tell me how it works? (а не how does it work).'),
  rx('on-the-meeting', 'error', 'on the meeting',
    /\b(?:was|were|is|are|be|been|am|present|said|mentioned|agreed|discuss(?:ed)?|talk(?:ed)?|speak|spoke|decide[d]?|see|saw)(?:\s+(?:it|this|that|everything|more|about|them|something))?\s+on\s+the\s+(?:meeting|workshop|conference)\b/i,
    'На встрече — at the meeting или in the meeting. On the meeting значит «о встрече как о теме».',
    { fix: (f) => f.replace(/\bon\s+the\b/i, 'at the') }),
  rx('time-prep', 'error', 'Предлог времени (at/on/in)',
    new RegExp(`\\b(?:at|in)\\s+(?:${DAYS})s?\\b(?!['’]s)|\\b(?:in|on|at)\\s+next\\s+(?:week|month|year|weekend)\\b|\\b(?:on|in)\\s+\\d{1,2}(?::\\d{2})?\\s*(?:o['’]clock|a\\.?m\\.?|p\\.?m\\.?)(?=\\W|$)`, 'i'),
    'Дни недели — on Monday; «на следующей неделе» — просто next week, без предлога; точное время — at 10 o’clock, at 3 p.m.',
    { fix: (f) => (/next/i.test(f) ? f.replace(/^(?:in|on|at)\s+/i, '') : /^(?:on|in)\s+\d/i.test(f) ? f.replace(/^\S+/, 'at') : f.replace(/^\S+/, 'on')) }),
  rx('in-attachment', 'error', 'in attachment',
    /\bin\s+attachment\b/i, 'По-английски письмо «с вложением»: attached, in the attachment или Please find attached.',
    { fix: () => 'attached' }),
  rx('in-the-end-of', 'error', 'in the end of',
    /\bin\s+the\s+end\s+of\b/i, 'In the end значит «в итоге». «В конце чего-то» — at the end of: at the end of the week.',
    { fix: () => 'at the end of' }),
  rx('regarding-to', 'error', 'regarding to',
    /\bregarding\s+to\b/i, 'Regarding — предлог сам по себе: regarding the invoice. Или with regard to.', { fix: () => 'regarding' }),
  rx('suggest-to', 'error', 'suggest to do',
    /\bsuggest(?:s|ed)?\s+to\s+(?:do|use|send|go|meet|try|change|move|check|add|remove|review|call|schedule|have|take|make|start|wait|postpone)\b/i,
    'После suggest нет to + инфинитив. Скажите I suggest moving… или I suggest that we move…'),
  rx('looking-forward-to', 'error', 'look forward to + инфинитив',
    /\blook(?:s|ing)?\s+forward\s+to\s+(?:hear|see|meet|receive|read|get|talk|speak|discuss|cooperate|collaborate)\b/i,
    'В look forward to это предлог, после него нужна форма на -ing: I look forward to hearing from you.'),
  rx('could-you-to', 'error', 'Could you please to…',
    /\b(?:could|would|can|will)\s+you\s+(?:please\s+)?to\s+[a-z]+/i,
    'После could/would/can/will глагол идёт без to: Could you please send…',
    { fix: (f) => f.replace(/\s+to\s+/i, ' ') }),
  rx('let-make-to', 'error', 'let/make + to',
    /\b(?:let|lets)\s+(?:me|us|him|her|them)\s+to\s+[a-z]+|\bmakes?\s+(?:me|us|him|her|them|you)\s+to\s+[a-z]+/i,
    'После let/make + человек глагол идёт без to: let me know, it makes me think.',
    { fix: (f) => f.replace(/\s+to\s+/i, ' ') }),
  rx('wait-your', 'error', 'wait your answer',
    /\bwait(?:s|ed|ing)?\s+(?:your\s+(?:answer|reply|response|feedback|decision|confirmation|email|message)|the\s+answer|an\s+answer)\b/i,
    'Ждать — wait for: I am waiting for your reply.', { fix: (f) => f.replace(/^(wait\w*)\s+/i, '$1 for ') }),
  rx('working-since', 'error', 'am working since…',
    /\b(?:i\s+am|i['’]m|we\s+are|we['’]re|he\s+is|she\s+is|they\s+are|they['’]re)\s+(?:working|living|studying|waiting|using|doing|managing|leading|dealing|running|supporting)\b[^.!?\n]{0,40}\bsince\s+(?:\d+|last|yesterday|then|the\s+(?:beginning|start)|january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday)\b/i,
    'Действие, которое началось в прошлом и продолжается, — Present Perfect Continuous: I have been working here since 2019.'),
  rx('then-than', 'error', 'then вместо than',
    /\b(?:more|less|better|worse|bigger|faster|higher|lower|rather|smaller|longer|shorter|easier)\s+then\b(?!\s*(?:[,.;:!?]|$))/i,
    'В сравнении нужно than (а не then): better than, later than.', { fix: (f) => f.replace(/then$/i, 'than') }),
  rx('its-its', 'error', 'its вместо it’s',
    /\bits\s+(?:a|an|not|been|too|important|possible|okay|ok)\b/i, 'Если имеется в виду «это есть», нужно it’s (it is): it’s a good plan.',
    { fix: (f) => f.replace(/^its/i, 'it’s') }),
  rx('your-welcome', 'error', 'your welcome',
    /\byour\s+welcome(?=\s*(?:[.!,]|$))/i, '«Пожалуйста» — you’re welcome (you are). Your — это «ваш».', { fix: () => 'you’re welcome' }),
  rx('misspelling', 'error', 'Опечатка',
    new RegExp(`\\b(${Object.keys(SPELL).join('|')})\\b`, 'i'),
    (f) => `Опечатка: правильно ${SPELL[f.toLowerCase()]}.`, { fix: (f) => cap(f, SPELL[f.toLowerCase()]) }),
  rx('repeated-word', 'error', 'Повтор слова',
    /\b([A-Za-z]+)\s+\1\b/i, 'Слово повторено два раза подряд — похоже на опечатку.',
    { skip: (m) => /^(?:that|had|no|so|bye|ha|very|yes)$/i.test(m[1]), fix: (f, m) => m[1] }),

  // ---------- ошибки: оформление ----------
  rx('lowercase-i', 'error', 'Местоимение i со строчной',
    /(^|[^\w.(/#@'’-])(i)(?=['’](?:m|d|ll|ve)\b|\s+[a-z]+\b)/, 'Местоимение I («я») всегда пишется с заглавной буквы.',
    { prefix: true, fix: (f) => f.replace(/^i/, 'I') }),
  rx('space-before-punct', 'error', 'Пробел перед запятой или точкой',
    /[A-Za-z0-9)"'’][ \t]+([,.;:!?])(?![.\w)(])(?=\s|$)/, 'Перед запятой, точкой и другими знаками пробел не ставится.',
    { fix: (f) => f.replace(/[ \t]+/, '') }),
  rx('no-space-after-punct', 'error', 'Нет пробела после знака',
    /,(?=[A-Za-z])|[a-z]\.(?=[A-Z][a-z])/,
    'После запятой и точки нужен пробел.',
    {
      skip: (m, t) => {
        let a = m.index, b = m.index + 1;
        while (a > 0 && !/\s/.test(t[a - 1])) a--;
        while (b < t.length && !/\s/.test(t[b])) b++;
        const token = t.slice(a, b);
        return /[@/\\_=\d]/.test(token) || /(?:^|[^A-Za-z])[A-Za-z]\./.test(token.slice(0, m.index - a + 1));
      },
    }),
  rx('lowercase-sentence', 'style', 'Предложение со строчной буквы',
    /([.!?]\s+)([a-z])/, 'Новое предложение начинается с заглавной буквы.',
    {
      prefix: true,
      skip: (m, t) => {
        const before = t.slice(0, m.index + m[1].trimEnd().length);
        return before.endsWith('..') || ABBR.test(before.slice(0, -1)) || /\b[A-Za-z]\.$/.test(before) || /(?:^|\s)\d+[.)]$/.test(before);
      },
      fix: (f) => f.toUpperCase(),
    }),
  rx('double-space', 'style', 'Двойной пробел',
    /(\S)( {2,})(?=\S)/, 'Лишний пробел: между словами достаточно одного.', { prefix: true, fix: () => ' ' }),

  // ---------- стиль: тон и клише ----------
  rx('dear-sirs', 'style', 'Dear Sirs',
    /\bDear\s+Sirs?\b(?!\s+(?:or|and)\s+Madams?)/i,
    'Dear Sirs устарело и обращено только к мужчинам. Лучше Dear Sir or Madam, Dear team или, если знаете имя, Dear Ms Lee.',
    { fix: () => 'Dear Sir or Madam' }),
  rx('do-the-needful', 'style', 'Please do the needful',
    /\b(?:please\s+)?do\s+the\s+needful\b/i,
    'Это клише из индийского делового английского; носители его не понимают или считают странным. Напишите прямо, что нужно сделать: Could you please send the signed form?'),
  rx('kindly-revert', 'style', 'kindly revert',
    /\b(?:kindly|please)\s+revert\b(?!\s+(?:the|this|that|these|those|it|my|your|our|any|all|to\s+(?:the|a|an|its|previous)\b))|\brevert\s+back\b|\brevert\s+to\s+(?:me|us|you)\b/i,
    'Revert значит «вернуть прежнее состояние». «Ответьте мне» по-английски — get back to me, reply, let me know.',
    { skip: (m, t) => /^\s+to\s+(?:the|a|an)\s+(?:previous|original|old|earlier|last)/i.test(t.slice(m.index + m[0].length)), fix: () => 'get back to me' }),
  rx('hope-fine', 'style', 'Hope you are fine',
    /\bhope\s+(?:you(?:['’]re|\s+are)|u\s+r)\s+fine\b/i,
    'Fine звучит как «живы-здоровы». Принято I hope you are well или I hope you are doing well.',
    { fix: () => 'I hope you are well' }),
  rx('i-want', 'style', 'I want (слишком прямо)',
    /\bI\s+want\s+(?:you\s+to|that\s+you|your|us\s+to|them\s+to|him\s+to|her\s+to|it\s+(?:done|ready|sent|finished|fixed)|to\s+(?:know|get|receive|order|buy))\b/,
    'I want звучит как требование. Смягчите: I would like…, Could you…, I was hoping to…',
    { fix: () => 'I would like' }),
  rx('passive-formal', 'style', 'Канцелярский пассив',
    /\bit\s+(?:is|was|has\s+been|have\s+been|will\s+be)\s+(?:hereby\s+|kindly\s+)?(?:requested|advised)\s+(?:that|to)\b|\bplease\s+be\s+informed\s+that\b|\byou\s+are\s+(?:kindly\s+)?requested\s+to\b/i,
    'Так пишут в официальных циркулярах. В письме человеку лучше активный залог: Could you please… / I would like to let you know that…'),
  {
    id: 'wordy', level: 'style', title: 'Громоздкая формулировка',
    run(text) {
      const MAP = [
        [/\bdue to the fact that\b/gi, 'because', 'Громоздко. Проще: because.'],
        [/\bwith regards to\b/gi, 'with regard to / regarding', 'Устойчивое выражение — with regard to (без s) или просто regarding.'],
        [/\bat this point in time\b/gi, 'now', 'Громоздко. Проще: now или at this point.'],
        [/\bin the event that\b/gi, 'if', 'Громоздко. Проще: if.'],
      ];
      const out = [];
      for (const [re, fix, message] of MAP) {
        for (const m of text.matchAll(re)) {
          out.push({ start: m.index, end: m.index + m[0].length, found: m[0], fix, message });
        }
      }
      return out;
    },
  },
  rx('multi-punct', 'style', 'Несколько !!! или ???',
    /!{2,}|\?{2,}|\?!|!\?/, 'Один знак ! или ? достаточно; несколько подряд читаются как крик или раздражение.',
    { fix: (f) => f.charAt(0) }),
  {
    id: 'all-caps', level: 'style', title: 'ЗАГЛАВНЫЕ БУКВЫ',
    run(text) {
      const out = [];
      for (const m of text.matchAll(/\b[A-Z]{3,}(?:\s+[A-Z]{2,})*\b/g)) {
        const ws = m[0].split(/\s+/);
        if (ws.every((w) => ALLOWED_CAPS.has(w))) continue;
        if (ws.length === 1 && !SHOUT.has(ws[0])) continue; // одиночная аббревиатура — не крик
        out.push({ start: m.index, end: m.index + m[0].length, found: m[0], fix: m[0].charAt(0) + m[0].slice(1).toLowerCase(),
          message: 'Слова заглавными буквами в письме читаются как крик. Выделите мысль словами (important, urgent) или жирным.' });
      }
      return out;
    },
  },
  rx('chat-shorthand', 'style', 'Сокращения из чата в письме',
    /\b(?:pls|plz|thx|thnx|gonna|wanna|gotta|btw|lol|idk|tbh)\b/i,
    'В письме пишите полностью: please, thanks, going to, by the way.', { kinds: ['letter'] }),
  {
    id: 'long-sentence', level: 'style', title: 'Слишком длинное предложение',
    run(text) {
      return sentences(text).filter((s) => wordCount(s.text) > 35).map((s) => ({
        start: s.start, end: s.end, found: s.text, fix: null,
        message: `В предложении ${wordCount(s.text)} слов — читателю трудно удержать мысль. Разбейте на два-три предложения (до 25 слов).`,
      }));
    },
  },
  {
    id: 'no-greeting', level: 'style', title: 'Нет приветствия', kinds: ['letter'],
    run(text) {
      const t = text.trimStart();
      if (!t) return [];
      const lead = text.length - t.length;
      const rows = t.split('\n');
      let at = 0;
      if (/^subject:/i.test(rows[0]) && rows.length > 1) at = 1; // вставили письмо вместе с темой
      while (at < rows.length - 1 && !rows[at].trim()) at++;
      const first = rows[at];
      if (GREETING.test(first.trim())) return [];
      const off = rows.slice(0, at).reduce((n, r) => n + r.length + 1, 0) + (first.length - first.trimStart().length);
      return [{ start: lead + off, end: lead + off + first.trim().length, found: first.trim(), fix: 'Hi Anna, / Dear Mr Lee,',
        message: 'В письме нужно приветствие в первой строке: Hi Anna, / Hello team, / Dear Mr Lee,' }];
    },
  },
  {
    id: 'no-signoff', level: 'style', title: 'Нет подписи или прощания', kinds: ['letter'],
    run(text) {
      const t = text.trimEnd();
      if (!t) return [];
      const lines = t.split('\n').filter((l) => l.trim());
      if (lines.slice(-3).some((l) => SIGNOFF.test(l))) return [];
      const last = lines[lines.length - 1];
      return [{ start: t.length - last.trimEnd().length, end: t.length, found: last.trim(), fix: 'Best regards,\nAnna',
        message: 'В конце письма нужны вежливое прощание и ваше имя: Best regards, / Thanks, / Kind regards, и имя на следующей строке.' }];
    },
  },

  // ---------- советы ----------
  rx('weekend', 'tip', 'at/on the weekend',
    /\b(?:on|at)\s+the\s+weekend\b/i,
    'Не ошибка: в американском английском on the weekend, в британском at the weekend. Выберите один вариант и держитесь его.'),
  rx('as-per-last', 'tip', 'As per my last email',
    /\bas\s+per\s+(?:my|our|the)\s+(?:last|previous|earlier)\s+(?:email|message|mail)\b|\bper\s+my\s+(?:last|previous)\s+(?:email|message)\b/i,
    'Фраза звучит как упрёк («я же уже писал»). Мягче: As I mentioned in my email on Tuesday… или Just following up on my earlier message.'),
  rx('asap', 'tip', 'ASAP без срока',
    /\bASAP\b|\bas\s+soon\s+as\s+possible\b/i,
    'ASAP давит и ничего не уточняет. Лучше назвать срок: by Thursday, by the end of the day.'),
  {
    id: 'many-exclamations', level: 'tip', title: 'Много восклицательных знаков', kinds: ['letter'],
    run(text) {
      const idx = [...text.matchAll(/!/g)].map((m) => m.index);
      if (idx.length < 3) return [];
      return [{ start: idx[2], end: idx[2] + 1, found: '!', fix: null,
        message: 'Больше двух восклицательных знаков в деловом письме — многовато. Оставьте один на всё письмо, например в благодарности.' }];
    },
  },
  {
    id: 'many-i', level: 'tip', title: 'Много предложений на I',
    run(text) {
      const ss = sentences(text);
      const withI = ss.filter((s) => /^I\b/.test(s.text));
      if (ss.length < 4 || withI.length < 3 || withI.length / ss.length < 0.6) return [];
      return [{ start: withI[0].start, end: withI[0].end, found: withI[0].text, fix: null,
        message: `${withI.length} предложения из ${ss.length} начинаются с I. Начните с адресата или темы: Your report helped us… / The deadline is…` }];
    },
  },
  {
    id: 'long-letter', level: 'tip', title: 'Длинное письмо', kinds: ['letter'],
    run(text) {
      const n = wordCount(text);
      if (n <= 250) return [];
      return [{ start: 0, end: Math.min(text.length, 40), found: text.slice(0, 40), fix: null,
        message: `В письме ${n} слов. Деловое письмо читают за полминуты: вынесите главное в первые две строки, детали — списком.` }];
    },
  },
];

export const RULE_INFO = Object.fromEntries(RULES.map((r) => [r.id, { id: r.id, level: r.level, title: r.title }]));

/** Разбор текста: { kind, words, issues }. Замечания отсортированы по месту в тексте. */
export function analyze(text, { kind } = {}) {
  const t = String(text ?? '');
  const k = kind === 'letter' || kind === 'chat' ? kind : detectKind(t);
  const issues = [];
  if (t.trim()) {
    for (const r of RULES) {
      if (r.kinds && !r.kinds.includes(k)) continue;
      for (const it of r.run(t, { kind: k })) issues.push({ rule: r.id, level: r.level, title: r.title, ...it });
    }
  }
  const rank = { error: 0, style: 1, tip: 2 };
  issues.sort((a, b) => a.start - b.start || rank[a.level] - rank[b.level]);
  return { kind: k, words: wordCount(t), issues };
}

/** Сколько замечаний каждого уровня. */
export const countByLevel = (issues) => issues.reduce((acc, i) => { acc[i.level]++; return acc; }, { error: 0, style: 0, tip: 0 });

/** Текст, нарезанный на куски для подсветки: [{ text, issue }]; пересекающиеся замечания подсвечиваются по первому. */
export function segments(text, issues) {
  const out = [];
  let pos = 0;
  issues.forEach((issue, index) => {
    if (issue.start < pos || issue.end <= issue.start) return;
    if (issue.start > pos) out.push({ text: text.slice(pos, issue.start), issue: null });
    out.push({ text: text.slice(issue.start, issue.end), issue, index });
    pos = issue.end;
  });
  if (pos < text.length) out.push({ text: text.slice(pos), issue: null });
  return out;
}
