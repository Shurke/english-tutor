// Равенства написания: британское и американское, дефис для известных слов, числа 0–999, okay/OK. Чистый модуль без DOM.
// canon(слово) → массив канонических слов; так приводятся и ответ ученика, и эталон (js/answer-check.js, диктант).

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** Число 0–999 словами (массив слов) или null. */
export function numberWords(n) {
  if (!Number.isInteger(n) || n < 0 || n > 999) return null;
  if (n < 20) return [ONES[n]];
  if (n < 100) return n % 10 ? [TENS[Math.floor(n / 10)], ONES[n % 10]] : [TENS[n / 10]];
  const rest = n % 100;
  return [ONES[Math.floor(n / 100)], 'hundred', ...(rest ? numberWords(rest) : [])];
}

// слитно = через дефис = раздельно
const JOINABLE = ['email', 'online', 'offline', 'website', 'feedback', 'follow up', 'well being', 'co operate', 'co operation', 'co ordinate', 'co ordination',
  'work load', 'time frame', 'team work', 'health care', 'on boarding'];
// только через дефис = раздельно
const HYPHENATED = ['check in', 'check out', 'in depth', 'long term', 'short term', 'full time', 'part time', 'on site', 'up to date', 'decision making', 'face to face',
  'day to day', 'well known', 'so called', 'high level', 'real time', 'one to one', 'one on one', 'must have', 'sign off', 'kick off', 'trade off', 'drop off', 'pick up',
  'year end', 'e commerce', 'cost effective', 'open ended', 'last minute', 'third party', 'work life', 'self service', 'in house', 'large scale', 'small talk'];
const JOINED = new Map(JOINABLE.map((p) => [p.replace(/ /g, ''), p.split(' ')]));
const DASHED = new Set([...JOINABLE, ...HYPHENATED].map((p) => p.replace(/ /g, '-')));

// -ise → -ize только после этих сочетаний: advise, promise, surprise, exercise, rise, otherwise, expertise сюда не попадают
const ISE = /^(.{2,}(?:al|an|ar|as|er|es|gn|ic|il|im|in|it|og|ol|om|on|or|ot|ul|ut))is(e|es|ed|er|ers|ing|ation|ations|ational)$/;
const ISE_KEEP = /(promis|chemis|franchis|treatis|premis|demis)/;
const YSE = /^(anal|paral|catal)ys(e|ed|er|ers|ing)$/; // analyses — и множественное число от analysis, его не трогаем
const OUR = /^((?:un|dis|mis)?(?:col|fav|behavi|lab|neighb|hon|hum|flav|harb|rum|vap|endeav|vig|rig|od|parl|arm|sav|cand|ferv|splend|tum|clam))our(s|ed|ing|able|ably|ite|ites|al|ful|less|ly|er|ers|hood)?$/;
const RE = /^(cent|theat|met|lit|fib|calib|kilomet|centimet|millimet|spect|somb|meag|lust)re(s|d)?$/;
const LL = /^((?:un)?(?:travel|cancel|model|label|level|signal|fuel|counsel|dial|total|channel|panel|marvel|quarrel|tunnel|jewel))l(ed|ing|er|ers|or|ors|ery|ry)$/;
const PAIRS = {
  programme: 'program', programmes: 'programs', cheque: 'check', cheques: 'checks', catalogue: 'catalog', catalogues: 'catalogs', dialogue: 'dialog', dialogues: 'dialogs',
  analogue: 'analog', defence: 'defense', offence: 'offense', licence: 'license', licences: 'licenses', grey: 'gray', tyre: 'tire', tyres: 'tires', cosy: 'cozy',
  enrol: 'enroll', enrols: 'enrolls', enrolment: 'enrollment', fulfil: 'fulfill', fulfils: 'fulfills', fulfilment: 'fulfillment', skilful: 'skillful', instalment: 'installment',
  instalments: 'installments', judgement: 'judgment', judgements: 'judgments', ageing: 'aging', acknowledgement: 'acknowledgment', learnt: 'learned', whilst: 'while',
  amongst: 'among', towards: 'toward', jewellery: 'jewelry', aluminium: 'aluminum', sceptical: 'skeptical', manoeuvre: 'maneuver', aeroplane: 'airplane', mould: 'mold',
  enquiry: 'inquiry', enquiries: 'inquiries', enquire: 'inquire', enquired: 'inquired', okay: 'ok', practising: 'practicing',
};

function spelling(w) {
  if (PAIRS[w]) return PAIRS[w];
  let m;
  if ((m = w.match(OUR))) return `${m[1]}or${m[2] ?? ''}`;
  if ((m = w.match(RE))) return `${m[1]}er${m[2] === 'd' ? 'ed' : m[2] ?? ''}`;
  if ((m = w.match(LL))) return `${m[1]}${m[2]}`;
  if ((m = w.match(YSE))) return `${m[1]}yz${m[2]}`;
  if ((m = w.match(ISE)) && !ISE_KEEP.test(w)) return `${m[1]}iz${m[2]}`;
  return w;
}

/** Канонические слова для одного слова (строчного, без пунктуации). */
export function canon(word) {
  if (/^\d{1,3}$/.test(word)) return numberWords(Number(word));
  if (word.includes('-')) {
    const parts = word.split('-');
    const number = parts.every((p) => ONES.includes(p) || TENS.includes(p) || p === 'hundred');
    if (number || DASHED.has(word)) return parts.flatMap(canon);
    const whole = parts.join('');
    if (JOINED.has(whole)) return JOINED.get(whole);
    return [parts.map(spelling).join('-')];
  }
  const s = word.endsWith("'s") ? `${spelling(word.slice(0, -2))}'s` : spelling(word);
  return JOINED.get(s) ?? (s.endsWith('s') && JOINED.has(s.slice(0, -1)) ? [...JOINED.get(s.slice(0, -1)).slice(0, -1), `${JOINED.get(s.slice(0, -1)).at(-1)}s`] : [s]);
}
