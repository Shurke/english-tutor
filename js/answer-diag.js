// Причина ошибки по выравниванию ответа ученика с ближайшим верным: { kind, say? }.
// kind: article | preposition | order | form | spelling | missing | extra | word | key. say — одно предложение по-русски;
// если причина не очевидна, say нет: лучше промолчать, чем объяснить неверно. Без DOM.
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
const ASKING = /^(know|tell|ask|asked|wonder|sure|idea)$/;
// next week, last Friday, this month — без предлога (on this issue — другое дело)
const WHEN = /^(week|weekend|month|year|quarter|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening)$/;
const noPrep = (prep, a, b) => /^(on|in|at)$/.test(prep) && /^(next|last|this)$/.test(a ?? '') && WHEN.test(b ?? '');
/** correct → correctly, happy → happily. */
export const adverbOf = (adj, adv) => adv === `${adj}ly` || (adj.endsWith('y') && adv === `${adj.slice(0, -1)}ily`);

/**
 * n — результат nearest() из js/answer-check.js → { kind, say?, also?: { kind, say } }.
 * Каждое расхождение разбирается отдельно; объяснений не больше двух, главное — первое.
 * skip — слова ученика (индексы), о которых уже сказала ловушка шага; fits(слова) — принимается ли такой ответ.
 */
export function diagnose(step, n, keyMissing = false, skip = new Set(), fits = () => false) {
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
    const piece = R.slice(from, to + 1).map((o) => bare(o.s)).filter(Boolean).join(' ');
    return { kind: 'order', say: to - from + 1 < right.length && piece ? `Слова верные, порядок другой: ${q(piece)}.` : 'Слова верные, порядок другой.' };
  }
  // далеко от верного ответа (совпала меньше половины слов): причину не угадываем
  const eq = ops.length - bad.length;
  if (ops.length > 2 && eq * 2 < Math.max(user.length, right.length)) return { kind: 'word' };

  const found = [], used = new Set();
  /** Объяснение о расхождениях list; каждое расхождение объясняется один раз. */
  const add = (rank, list, kind, say) => {
    const hit = list.filter(Boolean);
    if (!hit.length || hit.some((o) => used.has(o) || (o.u !== undefined && skip.has(U.indexOf(o))))) return;
    hit.forEach((o) => used.add(o));
    found.push({ rank, at: ops.indexOf(hit[0]), kind, say });
  };
  const word = (o) => bare(o.s) || o.a;
  const badAt = (i) => U[i] && U[i].op !== 'eq' ? U[i] : null;
  const has = (list, ...seq) => list.some((_, i) => seq.every((w, k) => list[i + k] === w));

  // ---- обороты, в которых причина не вызывает сомнений ----
  for (let i = 0; i < user.length; i++) {
    const w = user[i], prev = user[i - 1], next = user[i + 1], o = badAt(i);
    const second = next === 'not' ? i + 2 : i + 1;
    if (MODALS.has(w) && MODALS.has(user[second]) && (o || badAt(second))) add(0, [o, badAt(second)], 'extra', `Два модальных глагола подряд не ставят: ${w} и ${user[second]}.`);
    if ((w === 'will' || w === 'would') && next === 'going' && (o || badAt(i + 1))) add(0, [o, badAt(i + 1)], 'form', `${w} going не говорят: перед going to нужен be (am, is, are going to).`);
    if (w === 'been' && o === null) {
      const aux = user.slice(Math.max(0, i - 3), i).findIndex((x) => /^(do|does|did)$/.test(x));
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
      else if (user.slice(Math.max(0, i - 3), i).includes('to')) add(1, [o], 'extra', 'Второе «to» здесь лишнее.');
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
      if (k >= 0 && !before.slice(0, k).some((x) => ASKING.test(x))) add(0, [o], 'form', `После ${before[k]} о будущем ставят настоящее время, без will.`);
    }
  }
  const neg = user.findIndex((w, i) => w === 'have' && user[i + 1] === 'not' && !/(ed|en|got|been)$/.test(user[i + 2] ?? 'got'));
  if (neg >= 0 && (has(right, 'do', 'not', 'have') || has(right, 'have', 'no'))) add(0, [badAt(neg), badAt(neg + 1), ...bad.filter((o) => o.a === 'do' || o.a === 'no')].filter((x, k, l) => x && l.indexOf(x) === k), 'form', 'Если have значит «иметь», haven’t без got здесь не говорят: don’t have, have no или haven’t got.');
  // длится до сих пор: Present Perfect и for
  const lasting = right.some((w, i) => w === 'for' && NUMBER.test(right[i + 1] ?? '') && PERIOD.test(right[i + 2] ?? ''));
  if (lasting) {
    if (has(right, 'have', 'been') && !user.includes('have') && !user.includes('has')) add(0, bad.filter((o) => o.a === 'have' || o.a === 'been'), 'form', 'Это длится до сих пор: нужен Present Perfect (have been …).');
    const forOp = bad.find((o) => o.a === 'for' && o.u !== 'for');
    if (forOp) add(0, [forOp, bad.find((o) => o.u === 'already')], 'preposition', 'Сколько времени что-то длится, говорят с for: for three days.');
  }

  // вспомогательный глагол и форма рядом (will be → is): поодиночке совет был бы неверным, называем всё место
  for (let i = 0, j; i < ops.length; i = j + 1) {
    for (j = i; j < ops.length && ops[j].op !== 'eq';) j++;
    const hunk = ops.slice(i, j);
    const pairs = hunk.some((x) => x.u && hunk.some((y) => y.a && sameLemma(x.u, y.a)));
    if (hunk.length < 2 || !pairs || !(hunk.filter((o) => AUXILIARY.has(o.u)).length > 1 || hunk.some((o) => o.op !== 'sub' && (AUXILIARY.has(o.u) || AUXILIARY.has(o.a))))) continue;
    const was = hunk.map((o) => o.u).filter(Boolean).join(' '), now = hunk.filter((o) => o.a !== undefined).map(word).filter(Boolean).join(' ');
    if (was && now) add(1, hunk, 'form', `В этом варианте вместо ${q(was)} — ${q(now)}.`);
  }

  // ---- расхождения по одному ----
  ops.forEach((o, i) => {
    if (o.op === 'eq' || used.has(o)) return;
    const after = ops.slice(i + 1).find((x) => x.a !== undefined), next = after ? word(after) : '';
    const before = next ? ` перед ${next}` : '';
    const prevRight = ops.slice(0, i).findLast((x) => x.a !== undefined)?.a, prevUser = ops.slice(0, i).findLast((x) => x.u !== undefined)?.u;
    // служебное слово объясняем, только когда слово после него то же самое (иначе речь, возможно, о другой конструкции)
    const anchored = !after || after.op === 'eq' || (after.op === 'sub' && sameLemma(after.u, after.a));
    const k = U.indexOf(o);
    /** Какие ещё слова того же рода подошли бы на это место (когда остальной ответ верен). */
    const options = (set) => (k < 0 ? [] : [...set].filter((c) => fits(user.map((u, j) => (j === k ? c : u)))));
    const either = (list) => list.slice(0, 3).map(q).join(' или ');
    if (o.op === 'del') {
      if (ARTICLES.has(o.a)) { if (anchored) add(2, [o], 'article', next ? `Пропущен артикль перед ${next}.` : 'Пропущен артикль.'); }
      else if (o.a === 'to') add(2, [o], 'missing', `Пропущено ${q('to')}${before}.`);
      else if (PREPS.has(o.a)) add(2, [o], 'preposition', `Пропущен предлог ${q(o.a)}${before}.`);
      else add(4, [o], 'missing', `В этом варианте есть ещё ${q(word(o))}${before}.`);
    } else if (o.op === 'ins') {
      if (noPrep(o.u, user[k], user[k + 1] ?? '') || noPrep(o.u, user[k + 1], user[k + 2])) add(1, [o], 'preposition', `Перед ${next} предлог ${q(o.u)} не ставят.`);
      else if (ARTICLES.has(o.u)) { if (anchored) add(2, [o], 'article', `Артикль ${q(o.u)}${before} не нужен.`); }
      else if (PREPS.has(o.u) && o.u !== 'to') add(3, [o], 'preposition', `В этом варианте предлог ${q(o.u)}${before} не нужен.`);
      else add(5, [o], 'extra', `В этом варианте слово ${q(o.u)} лишнее.`);
    } else {
      const got = o.u, want = o.a, say = word(o).toLowerCase() === want ? want : word(o);
      if (noPrep(got, user[k + 1], user[k + 2])) add(1, [o], 'preposition', `Перед ${user[k + 1]} предлог ${q(got)} не ставят.`);
      else if (got === 'other' && want === 'another') add(1, [o], 'form', 'Перед одним предметом — another, а не other.');
      else if (adverbOf(got, want)) add(1, [o], 'form', `Здесь нужно наречие: ${say}, а не ${got}.`);
      else if (/^(this|that)$/.test(got) && /^(these|those)$/.test(want)) add(1, [o], 'form', `Перед множественным числом — ${got === 'this' ? 'these' : 'those'}, а не ${got}.`);
      else if (UNCOUNTABLE.has(want) && got === `${want}s`) add(1, [o], 'form', `${want} — неисчисляемое, без -s.`);
      else if (ARTICLES.has(got) && ARTICLES.has(want)) { if (anchored) add(2, [o], 'article', `Здесь артикль ${either(options(ARTICLES).length ? options(ARTICLES) : [want])}, а не ${q(got)}.`); }
      else if (PREPS.has(got) && PREPS.has(want)) { if (anchored) add(2, [o], 'preposition', `Здесь нужно ${either(options(TIME_PREPS).length ? options(TIME_PREPS) : [want])}, а не ${q(got)}.`); }
      else if (sameLemma(got, want)) {
        if (/ing$/.test(want) && prevRight === prevUser && (PREPS.has(prevRight) || prevRight === 'before' || prevRight === 'after') && prevRight !== 'to') add(1, [o], 'form', `После ${prevRight} — форма на -ing: ${say}, а не ${got}.`);
        else { // другие формы того же слова, с которыми ответ тоже верен
          const fit = options(new Set(PARADIGMS.find((p) => p.includes(want)) ?? formsOf(want)));
          add(2, [o], 'form', `Нужна другая форма: ${fit.length > 1 ? either(fit) : q(say)}, а не ${q(got)}.`);
        }
      } else if (isWord && want.length >= 4 && oneEdit(got, want) && isWord(want) && !isRealWord(got, want)) add(2, [o], 'spelling', `Опечатка в слове ${q(say)}.`);
    }
  });
  const list = found.filter((f) => f.say).sort((x, y) => x.rank - y.rank || x.at - y.at);
  // при многих расхождениях «лишнее» и «ещё есть» ничего не объясняют
  const useful = bad.length > 2 ? list.filter((f) => f.rank < 4) : list;
  if (!useful.length) return { kind: bad.length === 1 && bad[0].op === 'ins' ? 'extra' : 'word' };
  const [first, second] = useful;
  return { kind: first.kind, say: first.say, ...(second && second.say !== first.say ? { also: { kind: second.kind, say: second.say } } : {}) };
}
