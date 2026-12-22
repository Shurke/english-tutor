// Причина ошибки по выравниванию ответа ученика с ближайшим верным: { kind, say?, sure? }.
// kind: article | preposition | order | form | spelling | missing | extra | word | key. say — одно предложение по-русски.
// Образец — один из многих верных ответов, поэтому «нужно / не нужен / пропущен / лишнее» говорим только в двух случаях:
// это правило самого английского, видное в ответе, или служебное слово (форма) не то, а всё вокруг совпало.
// Иначе говорим только правду об образце и помечаем sure: false — тренер такой вид не записывает. Без DOM.
import { IRREGULAR, formsOf } from './word-forms.js';

const ARTICLES = new Set(['a', 'an', 'the']);
const PREPS = new Set(['in', 'on', 'at', 'to', 'of', 'for', 'with', 'by', 'from', 'about', 'into', 'onto', 'over', 'under', 'between', 'through', 'during', 'until', 'since', 'within', 'without']);
const TIME_PREPS = new Set([...PREPS, 'before', 'after']);
const PARADIGMS = [['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being'], ['have', 'has', 'had', 'having'], ['do', 'does', 'did', 'done', 'doing'], ['go', 'goes', 'went', 'gone', 'going']];

let isWord = null;
/** Словарь для «это опечатка, а не другое слово»: fn(слово) → есть ли такое слово в наших данных (js/words.js). */
export const setLexicon = (fn) => { isWord = fn; };

export const sameLemma = (a, b) => PARADIGMS.some((p) => p.includes(a) && p.includes(b))
  || Object.entries(IRREGULAR).some(([base, fs]) => [base, ...fs].includes(a) && [base, ...fs].includes(b))
  || (a.length >= 3 && b.length >= 3 && (formsOf(a).includes(b) || formsOf(b).includes(a)));

// пары, которые путают: каждое — настоящее слово, поэтому это ошибка, а не опечатка
const CONFUSABLE = new Set(['advice', 'advise', 'affect', 'effect', 'accept', 'except', 'quite', 'quiet', 'though', 'through', 'thorough', 'principal', 'principle',
  'personal', 'personnel', 'complement', 'compliment', 'formally', 'formerly', 'device', 'devise', 'practice', 'practise', 'choose', 'chose', 'loose', 'lose',
  'adapt', 'adopt', 'insure', 'ensure', 'assure', 'precede', 'proceed', 'stationary', 'stationery', 'weather', 'whether', 'conscious', 'conscience', 'access', 'excess']);
// основы формы: report / reports, received / receives — одно слово в другом числе или времени
const stems = (w) => new Set([w, w.replace(/([^s])s$/, '$1'), w.replace(/es$/, ''), w.replace(/ie[sd]$/, 'y'), w.replace(/d$/, ''), w.replace(/ed$/, ''), w.replace(/ing$/, ''), w.replace(/ing$/, 'e')]);
/** Набранное само по себе слово (пара, другая форма, слово из наших данных): опечаткой его не считаем. */
export const isRealWord = (got, want) => CONFUSABLE.has(got) || [...stems(got)].some((s) => stems(want).has(s)) || sameLemma(got, want) || !!isWord?.(got);

// кроме -s и -d (их знает isRealWord) одной буквой отличаются степень сравнения и приставка a- (awaiting, amoral)
const couldBeGrammar = (got, want) => [[got, want], [want, got]].some(([x, y]) => (x === `${y}r` && y.endsWith('e') && !!isWord?.(y)) || x === `a${y}`);
/**
 * Можно ли простить «got» вместо «want» как опечатку: это не грамматика и не другое слово.
 * Составное слово сверяется по частям: каждая отличающаяся часть — по тем же правилам, что отдельное слово (от min букв).
 */
export function typoOk(got, want, min = 6) {
  const g = got.split('-'), w = want.split('-');
  if (g.length !== w.length) return got.replace(/-/g, '') === want.replace(/-/g, '') && want.length >= min;
  return w.every((part, i) => g[i] === part || (part.length >= min && oneEdit(g[i], part) && !couldBeGrammar(g[i], part) && !isRealWord(g[i], part)));
}

const oneEdit = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); // соседние буквы переставлены
};

const bare = (s) => String(s ?? '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const q = (s) => `«${s}»`;

const MODALS = new Set(['can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must']);
const SUBJECTS = new Set(['i', 'you', 'he', 'she', 'it', 'we', 'they', 'please', 'not']);
const UNCOUNTABLE = new Set(['information', 'advice', 'equipment', 'furniture', 'luggage', 'baggage', 'feedback', 'research', 'news', 'money', 'traffic', 'rain', 'progress', 'knowledge', 'software', 'homework', 'evidence', 'electricity', 'weather', 'accommodation']);
const AUXILIARY = new Set([...MODALS, 'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'do', 'does', 'did', 'have', 'has', 'had']);
const NUMBER = /^(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|few|several)$/;
const PERIOD = /^(minute|hour|day|week|month|year)s?$/;
const ASKING = /^(know|tell|ask|asked|wonder|sure|idea|confirm|check|say|said|decide|see|clear|unsure|question|doubt|explain)$/;
// формы, которые выбирает подлежащее
const AGREE = [['am', 'is', 'are'], ['was', 'were'], ['has', 'have'], ['do', 'does']];
const agreeing = (a, b) => AGREE.some((set) => set.includes(a) && set.includes(b)) || [a + 's', a + 'es', a.replace(/y$/, 'ies')].includes(b) || [b + 's', b + 'es', b.replace(/y$/, 'ies')].includes(a);
const BOUNDARY = /^(and|but|because|so|that|if|when|while|although|or)$/;
const BE_DO = new Set(['am', 'is', 'are', 'was', 'were', 'be', 'been', 'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would']);
// здесь верно и с артиклем, и без: in (the) hospital, in (the) future
const EITHER_ARTICLE = /^(hospital|school|university|college|prison|church|court|work|home|bed|town|class|future|office|night|summer|winter|spring|autumn|fall)$/;
// пары предлогов, которые на этом месте взаимозаменяемы: [предлоги, слово слева, слово справа]
const EITHER_PREP = [[['to', 'with'], /^(talk|talked|talking|speak|spoke|speaking)$/, null], [['on', 'at'], null, /^(weekend|weekends)$/], [['by', 'before'], null, null],
  [['until', 'till'], null, null], [['in', 'within'], null, null], [['in', 'at'], null, /^(hotel|office|restaurant|school|airport|station|bank|shop|store|cafe)$/],
  [['in', 'under'], null, /^warranty$/],
  [['for', 'over', 'in', 'during'], null, /^(last|past)$/], [['from', 'to', 'than'], /^different$/, null], [['about', 'of'], /^(think|thinking|thought|hear|heard|know|sure)$/, null],
  [['about', 'on'], /^(information|advice|feedback|report|presentation|details|update|comments|opinion|views|thoughts)$/, null]];
// формы одного местоимения: you / your, he / him — выбор виден по соседним словам
const PRONOUNS = [['i', 'me', 'my', 'mine'], ['you', 'your', 'yours'], ['he', 'him', 'his'], ['she', 'her', 'hers'], ['we', 'us', 'our', 'ours'], ['they', 'them', 'their', 'theirs'], ['it', 'its']];
/** Что сообщить тренеру о причине: вид — только доказанный; иначе unsure (с ловушкой ошибка и так названа уверенно). */
export const coachInfo = ({ diag, trap }) => (!diag ? {} : diag.sure !== false ? { kind: diag.kind } : trap ? {} : { unsure: true });
const PAST = new Set(Object.values(IRREGULAR).map((forms) => forms[0]));
export const ELSEWHERE = 'Не совпало с образцом. Сравните с ним свой вариант.';
// next week, last Friday, this month — без предлога (on this issue — другое дело)
const WHEN = /^(week|weekend|month|year|quarter|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening)$/;
// …и только когда это всё обстоятельство: last month's conference, this morning meeting — уже определение к существительному
const AFTER_TIME = /^(i|we|you|he|she|they|it|the|a|an|my|our|your|his|her|their|to|for|and|but|so|because|at|in|on|with|please|if|when|there)$/;
const noPrep = (prep, a, b, c) => /^(on|in|at)$/.test(prep) && /^(next|last|this)$/.test(a ?? '') && WHEN.test(b ?? '') && (c === undefined || AFTER_TIME.test(c));
/** correct → correctly, happy → happily. */
export const adverbOf = (adj, adv) => adv === `${adj}ly` || (adj.endsWith('y') && adv === `${adj.slice(0, -1)}ily`);

/**
 * Кусок образца как текст. Сокращение занимает несколько слов сверки («aren’t» — are, not), а написание несёт только первое (s):
 * сокращение показываем один раз, когда в куске все его слова, иначе — отдельные слова без сокращения.
 * ops — все расхождения по порядку, list — те, что вошли в кусок.
 */
export function fragment(ops, list) {
  const R = ops.filter((o) => o.a !== undefined), inside = new Set(list), out = [];
  for (let i = 0, j; i < R.length; i = j) {
    for (j = i + 1; j < R.length && R[j].s === '';) j++;
    const group = R.slice(i, j);
    if (group.every((o) => inside.has(o))) out.push(bare(group[0].s) || group[0].a);
    else out.push(...group.filter((o) => inside.has(o)).map((o) => (o.a === 'i' ? 'I' : o.a)));
  }
  return out.filter(Boolean).join(' ');
}

/**
 * n — результат nearest() из js/answer-check.js → { kind, say?, also?: { kind, say } }.
 * Каждое расхождение разбирается отдельно; объяснений не больше двух, главное — первое.
 * skip — слова ученика (индексы), о которых уже сказала ловушка шага; fits(слова) — принимается ли такой ответ;
 * typed(слова) — как ученик это набрал (регистр, сокращения): в кавычках показываем его запись;
 * used2(слова) — встречаются ли эти слова подряд в каком-нибудь принимаемом варианте задания.
 */
export function diagnose(step, n, keyMissing = false, skip = new Set(), fits = () => false, typed = (w) => w, used2 = () => false) {
  if (keyMissing) return { kind: 'key', say: `Нужно использовать слово ${q(step.key)} без изменений.` };
  const ops = n?.ops.filter((o) => o.op !== 'skip') ?? [];
  const bad = ops.filter((o) => o.op !== 'eq');
  if (!bad.length) return { kind: 'word' };
  const U = ops.filter((o) => o.u !== undefined), R = ops.filter((o) => o.a !== undefined);
  const user = U.map((o) => o.u), right = R.map((o) => o.a);
  if (user.length > 1 && user.join(' ') !== right.join(' ') && [...user].sort().join(' ') === [...right].sort().join(' ')) {
    let from = 0, to = right.length - 1;
    while (user[from] === right[from]) from++;
    while (user[to] === right[to]) to--;
    const piece = fragment(ops, R.slice(from, to + 1));
    const short = to - from + 1 < right.length && piece ? `: ${q(piece)}` : '';
    // переставленный целиком кусок (обстоятельство в начале или в конце) часто тоже верен
    const rotated = right.some((_, i) => i && [...right.slice(i), ...right.slice(0, i)].join(' ') === user.join(' '));
    const moved = user.slice(from, to + 1);
    // переставлены целые обстоятельства (at a conference / last month): их порядок свободен
    const circumstance = moved.some((w) => PREPS.has(w)) && moved.some((w) => WHEN.test(w) || w === 'last' || w === 'next');
    const adverb = moved.some((w) => /^(never|always|often|ever|already|just|also|usually|sometimes|still|yet)$/.test(w));
    // одно обстоятельство времени (yesterday, last week) стоит свободно: без него порядок слов тот же
    const untimed = (list) => list.filter((w, i) => !(/^(yesterday|today|tomorrow|tonight)$/.test(w) || (/^(last|next)$/.test(w) && WHEN.test(list[i + 1] ?? '')) || (/^(last|next)$/.test(list[i - 1] ?? '') && WHEN.test(w))));
    const timeOnly = untimed(user).length < user.length && untimed(user).join(' ') === untimed(right).join(' ');
    // still перед isn’t / hasn’t / doesn’t стоит правильно: «the problem still isn’t solved»
    const without = (list) => list.filter((w) => w !== 'still').join(' ');
    const beforeNot = user.some((w, i) => w === 'still' && AUXILIARY.has(user[i + 1]) && user[i + 2] === 'not');
    if (beforeNot && without(user) === without(right)) return { kind: 'order', say: `В образце порядок слов другой${short}.`, sure: false };
    return (rotated || circumstance || timeOnly) && !adverb ? { kind: 'order', say: `В образце порядок слов другой${short}.`, sure: false } : { kind: 'order', say: `Слова верные, порядок другой${short}.` };
  }
  // далеко от верного ответа (совпала меньше половины слов): причину не угадываем
  const eq = ops.length - bad.length;
  if (ops.length > 2 && eq * 2 < Math.max(user.length, right.length)) return { kind: 'word', say: ELSEWHERE, sure: false };

  // «who do what»: не «пропущено will», а «does» — если замена формы соседнего слова даёт принимаемый ответ
  if (bad.length === 1 && bad[0].op === 'del' && BE_DO.has(bad[0].a)) {
    const k = ops.slice(0, ops.indexOf(bad[0])).filter((o) => o.u !== undefined).length, got = user[k];
    const form = got && [...(PARADIGMS.find((p) => p.includes(got)) ?? formsOf(got)), `${got}s`, `${got}es`]
      .find((c) => c !== got && agreeing(got, c) && fits(user.map((u, j) => (j === k ? c : u))));
    if (form && !skip.has(k)) return { kind: 'form', say: `Нужна другая форма: ${q(form)}, а не ${q(typed(got))}.` };
  }

  const found = [], used = new Set();
  /** Объяснение о расхождениях list; каждое расхождение объясняется один раз. */
  const add = (rank, list, kind, say, sure = true) => {
    const hit = list.filter(Boolean);
    if (!hit.length || hit.some((o) => used.has(o) || (o.u !== undefined && skip.has(U.indexOf(o))))) return;
    hit.forEach((o) => used.add(o));
    found.push({ rank, at: ops.indexOf(hit[0]), kind, say, sure });
  };
  const word = (o) => fragment(ops, [o]);
  const badAt = (i) => U[i] && U[i].op !== 'eq' ? U[i] : null;
  const has = (list, ...seq) => list.some((_, i) => seq.every((w, k) => list[i + k] === w));

  // ---- обороты, в которых причина не вызывает сомнений ----
  for (let i = 0; i < user.length; i++) {
    const w = user[i], prev = user[i - 1], next = user[i + 1], o = badAt(i);
    const second = next === 'not' ? i + 2 : i + 1;
    if (MODALS.has(w) && MODALS.has(user[second]) && (o || badAt(second))) add(0, [o, badAt(second)], 'extra', `Два модальных глагола подряд не ставят: ${w} и ${user[second]}.`);
    if ((w === 'will' || w === 'would') && next === 'going' && (o || badAt(i + 1))) add(0, [o, badAt(i + 1)], 'form', `${w} going не говорят: перед going to нужен be (am, is, are going to).`);
    if (w === 'been' && o === null) {
      const near = user.slice(Math.max(0, i - 3), i);
      const aux = near.some((x) => /^(have|has|had)$/.test(x)) ? -1 : near.findIndex((x) => /^(do|does|did)$/.test(x));
      const at = Math.max(0, i - 3) + aux;
      if (aux >= 0 && badAt(at)) add(0, [badAt(at)], 'form', `Been идёт после have, а не после ${user[at]}: Have you been …`);
    }
    if (/^(do|does)$/.test(w) && next === 'not' && /..ing$/.test(user[i + 2] ?? '') && !/^(bring|sing|ring|king)$/.test(user[i + 2]) && o) add(0, [o], 'form', `Перед ${user[i + 2]} нужен be, а не ${w}: am / is / are not ${user[i + 2]}.`);
    // косвенный вопрос: asked when will I → asked when I would
    if (/^(what|when|where|why|how|which)$/.test(w) && /^(will|would|can|could|do|does|did|is|are|was|were)$/.test(next) && /^(i|you|he|she|it|we|they)$/.test(user[i + 2] ?? '')
      && user.slice(Math.max(0, i - 3), i).some((x) => ASKING.test(x))) {
      const moved = [badAt(i + 1), badAt(i + 2)].filter(Boolean);
      if (moved.length) add(0, moved, 'order', 'В косвенном вопросе порядок прямой: сначала подлежащее.');
    }
    if (w === 'to' && o && o.op === 'ins') {
      const head = SUBJECTS.has(prev) ? user[i - 2] : prev;
      if (MODALS.has(head)) add(0, [o], 'extra', `После ${head} глагол идёт без to.`);
      else if (/^(let|make|makes|made)$/.test(user[i - 2] ?? '')) add(0, [o], 'extra', `После ${user[i - 2]} глагол идёт без to: ${user[i - 2]} ${prev} …`);
      else if (user[i - 2] === 'to' && /(ly|^not|^ever|^never)$/.test(prev)) add(1, [o], 'extra', 'Второе «to» здесь лишнее.');
    }
    // let me to … — даже когда «to» совпало с другим оборотом (Allow me to)
    if (w === 'to' && !o && user[i - 2] === 'let' && badAt(i - 2)) add(0, [badAt(i - 2)], 'extra', `После let глагол идёт без to: let ${prev} …`);
    if (w === 'agree' && ['am', 'is', 'are'].includes(prev === 'not' ? user[i - 2] : prev) && !has(right, 'am', 'agree')) {
      add(0, [badAt(prev === 'not' ? i - 2 : i - 1), o, badAt(i - 1)].filter((x, k, l) => x && l.indexOf(x) === k), 'form', 'agree — глагол: I agree, I don’t agree — без am, is, are.');
    }
    if (/^(yourself|myself|himself|herself|ourselves|themselves)$/.test(w) && /^(feel|feels|felt)$/.test(prev) && o) add(0, [o], 'extra', `После ${prev} в значении «чувствовать себя» ${w} не нужно.`);
    if ((w === 'a' || w === 'an') && next === 'same' && o) add(0, [o], 'article', 'Перед same нужен артикль the.');
    if (w === 'will' && o) {
      const before = user.slice(Math.max(0, i - 5), i);
      const k = before.findLastIndex((x) => /^(if|when|before|until|unless)$/.test(x));
      // «When will you …?» — вопрос, а не придаточное
      const question = before[k] === 'when' && k === before.length - 1 && /\?\s*$/.test(step.answers?.[0] ?? '');
      if (k >= 0 && !question && !before.slice(0, k).some((x) => ASKING.test(x))) add(0, [o], 'form', `После ${before[k]} о будущем ставят настоящее время, без will.`);
    }
  }
  const neg = user.findIndex((w, i) => w === 'have' && user[i + 1] === 'not' && !/(ed|en|got|been)$/.test(user[i + 2] ?? 'got'));
  if (neg >= 0 && (has(right, 'do', 'not', 'have') || has(right, 'have', 'no'))) add(0, [badAt(neg), badAt(neg + 1), ...bad.filter((o) => o.a === 'do' || o.a === 'no')].filter((x, k, l) => x && l.indexOf(x) === k), 'form', 'Если have значит «иметь», haven’t без got здесь не говорят: don’t have, have no или haven’t got.');
  // длится до сих пор: Present Perfect и for
  const lasting = right.some((w, i) => w === 'for' && NUMBER.test(right[i + 1] ?? '') && PERIOD.test(right[i + 2] ?? ''));
  if (lasting) {
    if (has(right, 'have', 'been') && !user.includes('have') && !user.includes('has') && user.some((w) => /^(am|is|are|already|since)$/.test(w))) add(0, bad.filter((o) => o.a === 'have' || o.a === 'been'), 'form', 'Это длится до сих пор: нужен Present Perfect (have been …).');
    const forOp = bad.find((o) => o.a === 'for' && o.u !== 'for');
    if (forOp && user.includes('already')) add(0, [forOp, bad.find((o) => o.u === 'already')], 'preposition', 'Сколько времени что-то длится, говорят с for: for three days.');
  }

  const service = (w) => ARTICLES.has(w) || PREPS.has(w) || BE_DO.has(w) || w === 'not';

  // вспомогательный глагол и форма рядом (will be → is): поодиночке совет был бы неверным, называем всё место
  for (let i = 0, j; i < ops.length; i = j + 1) {
    for (j = i; j < ops.length && ops[j].op !== 'eq';) j++;
    const hunk = ops.slice(i, j);
    const pairs = hunk.some((x) => x.u && hunk.some((y) => y.a && sameLemma(x.u, y.a)));
    if (hunk.length < 2 || !pairs || !(hunk.filter((o) => AUXILIARY.has(o.u)).length > 1 || hunk.some((o) => o.op !== 'sub' && (AUXILIARY.has(o.u) || AUXILIARY.has(o.a))))) continue;
    const was = hunk.map((o) => o.u).filter(Boolean).join(' '), now = fragment(ops, hunk);
    if (was && now) add(4, hunk, 'form', `В образце здесь ${q(now)}, а у вас ${q(was)}.`, false);
  }

  /** Подлежащее у глагола на месте i то же, что в образце: иначе согласование с образцом ничего не говорит. */
  const sameSubject = (i) => {
    const edge = (o) => /[.,!?;:]$/.test(o.s ?? '') || BOUNDARY.test(o.a ?? '');
    let from = i;
    while (from > 0 && (!edge(ops[from - 1]) || (from === i && /^(who|that|which)$/.test(ops[from - 1].a ?? '')))) from--;
    const back = ops.slice(from, i);
    if (back.some((o) => o.op !== 'eq')) return false;
    // there is …, where are … — подлежащее стоит после глагола
    if (back.length && !/^(there|here|what|where|how|who)$/.test(back.at(-1).a)) return true;
    for (let j = i + 1; j < ops.length; j++) {
      if (ops[j].op !== 'eq') return false;
      if (edge(ops[j])) break;
    }
    return true;
  };

  // рядом заменено, добавлено или пропущено значащее слово — ученик строит фразу иначе, чем образец:
  // тогда про артикль, предлог и пропуск по этому образцу судить нельзя (если одна эта правка не делает ответ верным)
  const grammatical = (o) => o.op === 'eq' || service(o.u ?? o.a) && service(o.a ?? o.u) || (o.op === 'sub' && (sameLemma(o.u, o.a) || adverbOf(o.u, o.a) || oneEdit(o.u, o.a)));
  const otherwise = !ops.every(grammatical);

  // ---- расхождения по одному: уверенно — только служебное слово или форма в совпавшем окружении ----
  ops.forEach((o, i) => {
    if (o.op === 'eq' || used.has(o)) return;
    const prev = ops[i - 1], after = ops.slice(i + 1).find((x) => x.a !== undefined), next = after ? word(after) : '';
    const before = next ? ` перед ${next}` : '';
    const got = o.u, want = o.a, say = want === undefined ? '' : word(o).toLowerCase() === want ? want : word(o);
    const k = U.indexOf(o), at = user.length ? ops.slice(0, i).filter((x) => x.u !== undefined).length : 0;
    const left = prev?.a ?? '', follows = after?.a ?? '';
    const leftSame = !prev || prev.op === 'eq';
    const rightSame = !after || after.op === 'eq' || (after.op === 'sub' && sameLemma(after.u, after.a));
    // после and / but / or предлог и артикль повторяют и опускают свободно
    const joined = /^(and|but|or|than|nor)$/.test(left);
    const plural = (w) => /[^su']s$/.test(w) || /^(people|children|men|women)$/.test(w) || UNCOUNTABLE.has(w);
    /** Слова ученика, которые могли бы быть определяемым существительным: до трёх, до предлога или глагола. */
    const group = (from) => {
      const list = user.slice(from, from + 3), end = list.findIndex((w) => PREPS.has(w) || BE_DO.has(w) || ARTICLES.has(w));
      return end < 0 ? list : list.slice(0, end);
    };
    /** Какие ещё слова того же рода подошли бы на это место (когда остальной ответ верен). */
    const options = (set) => (k < 0 ? [] : [...set].filter((c) => fits(user.map((u, j) => (j === k ? c : u)))));
    const either = (list) => list.slice(0, 3).map(q).join(' или ');
    const swappable = (a, b) => EITHER_PREP.some(([set, l, r]) => set.includes(a) && set.includes(b) && (!l || l.test(left)) && (!r || r.test(follows)));
    const article = (x, noun) => !joined && rightSame && after && !EITHER_ARTICLE.test(noun) && !(x === 'the' && plural(noun));

    const fixed = () => fits(o.op === 'del' ? [...user.slice(0, at), want, ...user.slice(at)] : o.op === 'ins' ? user.filter((_, j) => j !== k) : user.map((u, j) => (j === k ? want : u)));
    const functional = ARTICLES.has(got ?? want) || PREPS.has(got ?? want) || o.op !== 'sub';
    if (functional && otherwise && !fixed()) return;
    // его же артикль или предлог с тем же словом принимается в другом варианте — значит, так сказать можно
    if (got !== undefined && (ARTICLES.has(got) || PREPS.has(got)) && user[k + 1]) {
      const tail = ARTICLES.has(user[k + 1]) || ARTICLES.has(got) ? user.slice(k, k + (ARTICLES.has(got) ? 2 : 3)) : user.slice(k, k + 2);
      if (used2(tail)) return;
    }

    if (o.op === 'del') {
      // превосходная степень после be обходится без the: the first weeks were hardest
      if (want === 'the' && /(est|^best|^worst|^most|^least)$/.test(follows) && /^(am|is|are|was|were|be|been)$/.test(left)) return;
      // перед множественным и неисчисляемым a / an не ставят: agree to lower rates, to get visas
      if (ARTICLES.has(want) && group(at).some(plural)) return;
      // All I want is sleep: после be здесь может стоять и существительное, и глагол без to
      if (want === 'to' && /^(is|was)$/.test(left) && ops.slice(0, i).some((x) => /^(all|what|thing)$/.test(x.a ?? ''))) return;
      if (ARTICLES.has(want)) { if (article(want, follows) && (want === 'the' || !plural(follows))) add(2, [o], 'article', `Пропущен артикль перед ${next}.`); }
      else if (want === 'to') { if (leftSame && rightSame && after && !/^(help|helps|helped|come|go)$/.test(left) && !/^(help|helps|helped)$/.test(ops[i - 2]?.a ?? '')) add(2, [o], 'missing', `Пропущено ${q('to')}${before}.`); }
      else if (PREPS.has(want)) { if (leftSame && rightSame && after && !joined) add(2, [o], 'preposition', `Пропущен предлог ${q(want)}${before}.`); }
      else if (BE_DO.has(want)) { if (leftSame && rightSame && after && follows !== 'got' && at > 0) add(3, [o], 'missing', `Пропущено ${q(say)}${before}.`); }
    } else if (o.op === 'ins') {
      const noun = user[k + 1] ?? '';
      // одно лишнее слово: если их несколько подряд, это другой оборот (in the morning, in the middle of)
      const alone = prev?.op !== 'ins' && ops[i + 1]?.op === 'eq' && !ARTICLES.has(ops[i + 1].a) && !PREPS.has(ops[i + 1].a);
      if (noPrep(got, noun, user[k + 2], user[k + 3])) add(1, [o], 'preposition', `Перед ${noun} предлог ${q(got)} не ставят.`);
      else if (ARTICLES.has(got)) {
        if (got !== 'the' && UNCOUNTABLE.has(noun)) add(1, [o], 'article', `${noun} — неисчисляемое, без ${got}.`);
        else if (alone && article(got, noun)) add(2, [o], 'article', `Артикль ${q(got)}${before} не нужен.`);
      } // for how long, at last month’s conference — так тоже говорят
      else if (PREPS.has(got) && user[k + 1] !== 'how' && !/^(last|next|this)$/.test(user[k + 1] ?? '')) { // For how long — верно
        // предлог в конце предложения относится к слову далеко впереди (Who did you talk to?): не судим
        if (alone && leftSame && after && !joined && !(got === 'to' && /^(help|helps|helped)$/.test(left))) add(3, [o], 'preposition', `Предлог ${q(typed(got))}${before} не нужен.`);
      }
    } else if (noPrep(got, user[k + 1], user[k + 2], user[k + 3])) add(1, [o], 'preposition', `Перед ${user[k + 1]} предлог ${q(got)} не ставят.`);
    else if (got === 'other' && want === 'another' && !plural(follows)) add(1, [o], 'form', 'Перед одним предметом — another, а не other.');
    else if (adverbOf(got, want)) { if (leftSame && !/^(safe|quick|slow|tight|clean|hard|late|direct)$/.test(got)) add(1, [o], 'form', `Здесь нужно наречие: ${say}, а не ${got}.`); }
    else if (/^(this|that)$/.test(got) && /^(these|those)$/.test(want)) { if (rightSame && plural(follows)) add(1, [o], 'form', `Перед множественным числом — ${got === 'this' ? 'these' : 'those'}, а не ${got}.`); }
    else if (UNCOUNTABLE.has(want) && got === `${want}s`) add(1, [o], 'form', `${want} — неисчисляемое, без -s.`);
    else if (PRONOUNS.some((set) => set.includes(got) && set.includes(want))) { if (leftSame && rightSame) add(2, [o], 'form', `Здесь нужна форма ${q(say)}, а не ${q(typed(got))}.`); }
    else if (ARTICLES.has(got) && ARTICLES.has(want) && /^(opportunity|chance|ability|option|right)$/.test(follows) && user[k + 2] === 'to') return; // the / an opportunity to — верно и так и так
    else if (ARTICLES.has(got) && ARTICLES.has(want)) { if (rightSame && after) add(2, [o], 'article', `Здесь артикль ${either(options(ARTICLES).length ? options(ARTICLES) : [want])}, а не ${q(got)}.`); }
    else if (PREPS.has(got) && PREPS.has(want)) { if (leftSame && rightSame && !swappable(got, want)) add(2, [o], 'preposition', `Здесь нужно ${either(options(TIME_PREPS).length ? options(TIME_PREPS) : [want])}, а не ${q(got)}.`); }
    else if (sameLemma(got, want)) {
      // «I like the way it is structured»: в придаточном настоящее верно, пока ничто в ответе не говорит о прошлом
      if (/^(is|are)$/.test(got) && /^(was|were)$/.test(want) && user.slice(0, k).some((w) => /^(that|how|way|what|why|where|if|whether|who|which)$/.test(w))
        && !user.some((w) => /^(yesterday|ago|last|was|were|did|had)$/.test(w) || /..ed$/.test(w) && user.indexOf(w) < k || PAST.has(w))) return;
      if (/ing$/.test(got) && /^(the|a|some|any|my|your|his|her|our|their)$/.test(user[k - 1] ?? '')) return; // the interviewing — существительное
      const number = got === `${want}s` || want === `${got}s` || got === `${want}es` || want === `${got}es`;
      // report / reports: число видно по словам вокруг, иначе оба верны по-английски
      const counted = /^(a|an|this|that|one|each|every)$/.test(left) ? !plural(want) : /^(these|those|many|few|several|two|three|four|five)$/.test(left);
      const agrees = /^(he|she|it)$/.test(left) || /^(he|she|it|i|you|we|they)$/.test(prev?.u ?? '');
      const loose = (/^(was|were)$/.test(got) && /^(was|were)$/.test(want)) || (/^(is|are|has|have)$/.test(got) && /^(team|staff|company|family|government|management|committee|police)$/.test(left));
      // «the forecast say there …»: у подлежащего в начале фразы, за которым идёт дополнение, это -s глагола, а не число
      const verb = !counted && (want === `${got}s` || want === `${got}es`) && /^(the|this|that|my|our|your|his|her|their)$/.test(ops[i - 2]?.a ?? '')
        && (i === 2 || /[.,!?;:]$/.test(ops[i - 3]?.s ?? '')) && /^(there|that|it|a|an|the|me|us|him|them|to)$/.test(follows);
      if (!leftSame || !rightSame || loose || (number && !counted && !agrees && !verb)) return;
      // «the team that makes»: that здесь не указательное слово, а «который» — число задаёт подлежащее
      if (agreeing(got, want) && !(number && counted && left !== 'that') && !sameSubject(i)) return;
      if (/ing$/.test(want) && (PREPS.has(left) || left === 'before' || left === 'after') && left !== 'to') add(1, [o], 'form', `После ${left} — форма на -ing: ${say}, а не ${got}.`);
      else { // другие формы того же слова, с которыми ответ тоже верен
        const fit = options(new Set(PARADIGMS.find((p) => p.includes(want)) ?? formsOf(want)));
        add(2, [o], 'form', `Нужна другая форма: ${fit.length > 1 ? either(fit) : q(say)}, а не ${q(typed(got))}.`);
      }
    } else if (isWord && oneEdit(got, want) && isWord(want) && typoOk(got, want, 4)) add(2, [o], 'spelling', `Опечатка в слове ${q(say)}.`);
  });

  // ---- всё остальное: только правда об образце ----
  const rest = [];
  // «нет X», когда X в образце есть (или «есть ещё Y», когда Y набрано), — противоречие: тогда не перечисляем
  let torn = false;
  for (let i = 0, j; i < ops.length; i = j + 1) {
    for (j = i; j < ops.length && ops[j].op !== 'eq' && !used.has(ops[j]);) j++;
    const hunk = ops.slice(i, j).filter((o) => o.u === undefined || !skip.has(U.indexOf(o)));
    if (!hunk.length) continue;
    torn ||= hunk.some((o) => (o.u !== undefined && !service(o.u) && right.includes(o.u)) || (o.a !== undefined && !service(o.a) && user.includes(o.a)));
    const was = hunk.map((o) => o.u).filter(Boolean).join(' '), now = fragment(ops, hunk);
    const after = ops.slice(j).find((x) => x.a !== undefined);
    const one = hunk.length === 1 ? hunk[0].u ?? hunk[0].a : '';
    const kind = ARTICLES.has(one) ? 'article' : PREPS.has(one) ? 'preposition' : hunk.every((o) => o.op === 'ins') ? 'extra' : hunk.every((o) => o.op === 'del') ? 'missing'
      : hunk.length === 1 && sameLemma(hunk[0].u, hunk[0].a) ? 'form' : 'word';
    const say = was && now ? `В образце здесь ${q(now)}, а у вас ${q(typed(was))}.` : was ? `В образце нет ${q(typed(was))}.` : `В образце есть ещё ${q(now)}${after ? ` перед ${word(after)}` : ''}.`;
    rest.push({ rank: 9, at: i, kind, say, sure: false });
  }

  const order = (x, y) => x.rank - y.rank || x.at - y.at;
  const sure = found.filter((f) => f.sure).sort(order), neutral = [...found.filter((f) => !f.sure), ...rest].sort((x, y) => x.at - y.at);
  // различий много — не перечисляем
  const list = [...sure, ...(!torn && sure.length + neutral.length <= 2 ? neutral : [])];
  if (!list.length) return { kind: 'word', say: ELSEWHERE, sure: false };
  const out = (f) => ({ kind: f.kind, say: f.say, ...(f.sure ? {} : { sure: false }) });
  const [first, second] = list;
  return { ...out(first), ...(second && second.say !== first.say ? { also: out(second) } : {}) };
}
