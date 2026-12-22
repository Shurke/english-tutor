// Ошибки, неверные в любом предложении: их можно назвать без сравнения с образцом. Без DOM.
// Каждое правило срабатывает только в однозначном месте; сомнительный случай пропускаем (test/slips.js прогоняет
// правила по всему верному английскому приложения — там не должно быть ни одного срабатывания).

// начальная форма | 3-е лицо берётся по правилам | прошедшее | третья форма (у правильных глаголов не пишем)
const STRONG = `arise arose arisen|awake awoke awoken|become became become|begin began begun|bite bit bitten|blow blew blown
break broke broken|bring brought|build built|buy bought|catch caught|choose chose chosen|come came come|deal dealt|dig dug
draw drew drawn|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen|feed fed|feel felt|fight fought|fly flew flown
forbid forbade forbidden|forget forgot forgotten|forgive forgave forgiven|freeze froze frozen|get got got|give gave given|go went gone
grow grew grown|hang hung|hear heard|hide hid hidden|hold held|keep kept|know knew known|lead led|lend lent|lose lost|make made
mean meant|meet met|pay paid|ride rode ridden|ring rang rung|rise rose risen|run ran run|say said|see saw seen|seek sought|sell sold
send sent|shake shook shaken|shoot shot|sing sang sung|sit sat|sleep slept|speak spoke spoken|spend spent|stand stood|steal stole stolen
swim swam swum|take took taken|teach taught|tear tore torn|tell told|think thought|throw threw thrown|understand understood
wake woke woken|wear wore worn|win won|write wrote written`;
const REGULAR = `accept achieve add approve book hire sign admit advise agree allow announce answer apologise apologize appear apply arrange arrive ask attend avoid
believe belong borrow call cancel carry change check clean close collect compare complain complete confirm consider contain continue
cook copy correct count cover create cross cry dance decide delay deliver depend describe destroy develop die disagree discover discuss
dislike enjoy enter examine exist expect explain fail fill finish fix follow happen hate help hope hurry imagine improve include
increase inform insist intend interview introduce invite join jump land laugh learn like listen live lock look love manage mention miss
move need notice offer open order organise organize own pack park pass perform phone plan play point prefer prepare present
prevent produce promise protect provide publish pull push rain reach realise realize receive recognise recognize recommend reduce
refuse remain remember remind remove rent repair repeat replace reply report request require rescheduled reserve resign respond rest
return revise save seem serve share sign smile sound start stay stop study succeed suffer suggest supply support suppose surprise
survive talk taste test thank touch train travel try turn use visit wait walk want warn wash watch wish wonder work worry`
  .split(/\s+/).filter((w) => w !== 'rescheduled');
const AUX_VERBS = { be: ['was', 'been'], have: ['had', 'had'], do: ['did', 'done'] };

const BASE = new Set(), PAST = new Map(), DONE = new Map(), THIRD = new Map();
const third = (w) => (w === 'have' ? 'has' : /(s|x|ch|sh|o)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`);
const DOUBLE = new Set(['stop', 'plan', 'admit', 'prefer', 'travel', 'cancel']);
const edForms = (w) => (/e$/.test(w) ? [`${w}d`] : /[^aeiou]y$/.test(w) ? [`${w.slice(0, -1)}ied`]
  : DOUBLE.has(w) ? [`${w}${w.slice(-1)}ed`, `${w}ed`] : [`${w}ed`]);
for (const line of STRONG.split(/[|\n]/)) {
  const [base, past, done = past] = line.trim().split(' ');
  BASE.add(base); PAST.set(past, base); DONE.set(done, base); THIRD.set(third(base), base);
}
for (const base of REGULAR) {
  BASE.add(base); THIRD.set(third(base), base);
  for (const f of edForms(base)) { PAST.set(f, base); DONE.set(f, base); }
}
for (const [base, [past, done]] of Object.entries(AUX_VERBS)) { BASE.add(base); PAST.set(past, base); DONE.set(done, base); }
THIRD.set('has', 'have'); THIRD.set('does', 'do'); PAST.set('were', 'be');

/** Форма не начальная: прошедшая, третья или с -s (слова вроде read, put, come совпадают с начальной — они не в счёт). */
const notBase = (w) => !BASE.has(w) && (PAST.has(w) || THIRD.has(w) || DONE.has(w));
const baseOf = (w) => PAST.get(w) ?? THIRD.get(w) ?? DONE.get(w);
// эти слова с -s / -ed чаще существительные или прилагательные: вне связки с подлежащим-местоимением не судим
const NOUNY = new Set(`answers asks calls changes checks cleans closes costs counts covers crosses dances delays estimates fails fills finishes
fixes follows helps hopes increases interviews jumps laughs likes lives locks looks loves moves needs notices offers opens orders owns
packs parks passes phones plans plays points presents promises rains reaches reduces remains rents repairs repeats replies reports
requests reserves rests returns saves serves shares signs smiles sounds starts stays stops supplies supports surprises talks tastes
tests thanks touches trains travels tries turns uses visits waits walks wants washes watches wishes works worries
breaks brings builds buys catches deals digs draws drinks drives falls feeds fights flies freezes gets gives hangs hides holds keeps
leads means meets pays rides rings rises runs sells shakes shoots sings sleeps spends stands steals swims takes tears throws wakes wears wins
left saw felt found rose fell ground wound lay bit dug shot spoke thought paid made sold lost cut led said broken given
closed complete correct open tired interested married used supposed reserved
cooks copies studies surveys
agreed planned required attached prepared advanced limited fixed finished`.split(/\s+/));

const set = (s) => new Set(s.split(' '));
const DO = set('do does did'), HAVE = set('have has had'), MODAL = set('can could will would shall should may might must');
const SUBJ = set('i you he she it we they'), OBJ = set('me him us them'), THIRD_SUBJ = set('he she it');
const DET = set('the a an my your his her its our their this that these those');
// между вспомогательным и глаголом
const MID = set('not ever never really actually also just even still always usually often sometimes definitely probably hardly');
const WH = set('what when where why how who which');
// после них идёт порядок вопроса
const FRONT = set('never seldom rarely little nor neither only hardly barely scarcely sooner');
const PLURALS = `applicants candidates meetings seats tables rooms interviews offices reasons problems questions messages emails letters
managers flats journeys receipts invoices people`.split(/\s+/);
const SINGULAR = `applicant candidate meeting seat room interview office reason problem question message email letter manager
week hour month receipt invoice person`.split(/\s+/);
const PLURAL = new Set(PLURALS), ONE = new Set(SINGULAR);
const COUNT = set('two three four five six seven eight nine ten twelve twenty thirty many several');
const PREP = set('at in on for to of from with by about after before until since during');
const MORE_ER = set('slower faster quicker better bigger easier cheaper older newer shorter harder higher lower smaller stronger happier safer');

const WRONG_PAST = {
  goed: 'went', keeped: 'kept', buyed: 'bought', teached: 'taught', thinked: 'thought', telled: 'told', sayed: 'said', taked: 'took',
  comed: 'came', bringed: 'brought', maked: 'made', knowed: 'knew', writed: 'wrote', speaked: 'spoke', catched: 'caught', choosed: 'chose',
  drived: 'drove', finded: 'found', getted: 'got', sended: 'sent', spended: 'spent', meeted: 'met', understanded: 'understood',
  gived: 'gave', holded: 'held', selled: 'sold', feeled: 'felt', runned: 'ran', eated: 'ate', drinked: 'drank', leaded: null,
};

const EXPAND = [[/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/\bshan't\b/g, 'shall not'],
  [/n't\b/g, ' not'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have'], [/'re\b/g, ' are'], [/'m\b/g, ' am']];

/** Части предложения между знаками препинания → [{ w: слово, i: номер набранного слова }]. */
function clauses(tokens) {
  const out = [[]];
  tokens.forEach((t, i) => {
    let s = t.toLowerCase().replace(/[’‘`´ʼ]/g, "'");
    for (const [re, to] of EXPAND) s = s.replace(re, to);
    for (const piece of s.split(/(?<=[.,!?;:…—–)])|(?=[(—–])|\s+/)) {
      const w = piece.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
      if (w) out.at(-1).push({ w, i });
      if (/[.,!?;:…—–()]$/.test(piece.replace(/["”»']+$/, ''))) out.push([]);
    }
  });
  return out.filter((c) => c.length);
}

const afterMid = (w, k) => { while (MID.has(w[k])) k++; return k; };
/** Начинается ли здесь вопрос или инверсия: начало части, вопросительное слово, never / seldom / only …. */
// FRONT только в начале части: «those who never did it knew» — не инверсия
const asking = (w, i) => i === 0 || WH.has(w[i - 1]) || (i <= 2 && FRONT.has(w[i - 1])) || /^(long|much|many|often|far|time|then|circumstances)$/.test(w[i - 1])
  || (w[0] === 'only' && i > 1) || (w[0] === 'not' && w[1] === 'only' && i === 2);
/** Подлежащее — местоимение в начале части или после союза, где это точно не дополнение. */
const subjectAt = (w, i) => i === 0 || /^(and|but|because|although|why|when|so)$/.test(w[i - 1]);

const BE = set('am is are was were');
const QUESTION_WORD = set('who whom where when why what how');

/** Прямой вопрос без порядка вопроса: «Why you are leaving?», «Why she not called?». w — всё предложение, оно с «?» и без запятых. */
function question(w, hit) {
  if (!QUESTION_WORD.has(w[0])) return;
  const s = w[0] === 'how' && w[1] === 'long' ? 2 : 1;
  const v = w[s + 1];
  if (!SUBJ.has(w[s]) || !/^(am|is|are|have|has|do|does|did|can|will|not)$/.test(v)) return;
  // «How you did it?» — разговорное, не судим; «What you have is enough?» — вопрос с придаточным-подлежащим
  if ((v === 'did' || v === 'do') && /^(how|what)$/.test(w[0])) return;
  if (w.slice(s + 2).some((x) => /^(is|are|was|were|does|do|can|will|would|has|matters|means)$/.test(x))) return;
  hit([s, s + 1], 'order', `В прямом вопросе глагол стоит перед подлежащим: ${w.slice(0, s).join(' ')} ${v === 'not' ? 'didn’t' : v} ${w[s] === 'i' ? 'I' : w[s]} …?`);
}

/** Ошибки одной части: [{ at: номера слов, kind, say }]. */
function scan(w, all) {
  const out = [];
  const hit = (at, kind, say) => out.push({ at, kind, say });
  // «если бы»: were при I / he / she / it и прошедшее после that здесь законны
  const unreal = all.some((x) => /^(if|wish|wished|though|suppose|imagine|unless|whether|rather|that|were|lest)$/.test(x));
  for (let i = 0; i < w.length; i++) {
    const a = w[i], b = w[i + 1], c = w[i + 2];

    // ---- do / does / did + не начальная форма ----
    if (DO.has(a)) {
      const neg = b === 'not';
      const form = (v) => `После ${a} — начальная форма: ${baseOf(v)}, а не ${v}.`;
      let k = afterMid(w, i + 1);
      // did not went
      if (neg && notBase(w[k]) && !(NOUNY.has(w[k]) && !PAST.has(w[k]))) hit([i, k], 'form', form(w[k]));
      // I did sent — только подлежащее в начале: «the work I did changed» верно
      else if (SUBJ.has(w[i - 1]) && i === 1 && notBase(w[k]) && !NOUNY.has(w[k]) && !THIRD.has(w[k])) hit([i, k], 'form', form(w[k]));
      // did she knew, did our guests complains
      if (asking(w, i)) {
        let s = i + 1;
        if (w[s] === 'not') s++;
        // «who did it knew the risks», «what did the damage was the flood»: после who / what судим только при I, he, she, we, they
        if (/^(who|what|which)$/.test(w[i - 1]) && !set('i he she we they').has(w[s])) { /* пропускаем */ } else if (SUBJ.has(w[s]) || OBJ.has(w[s])) {
          const v = afterMid(w, s + 1);
          if (notBase(w[v]) && !/^(left|found|felt|saw|rose|fell|ground|wound|lay)$/.test(w[v]) && !(OBJ.has(w[s]) && THIRD.has(w[v]))) hit([i, v], 'form', form(w[v]));
        } else if (DET.has(w[s])) {
          // подлежащее-группа: до двух слов перед глаголом, и глагол, который не спутать с существительным
          for (let v = s + 2; v <= s + 3 && v < w.length; v++) {
            if (DET.has(w[v - 1]) || SUBJ.has(w[v - 1]) || /^(who|that|which|not|of|in|on|at|to|for|with|and|or)$/.test(w[v - 1])) break;
            const x = afterMid(w, v);
            // дальше есть начальная форма — это и есть главный глагол: «does the report John wrote include it?»
            if (w.slice(x + 1).some((y) => BASE.has(y))) break;
            if (notBase(w[x]) && !NOUNY.has(w[x]) && !DONE.has(w[x])) { hit([i, x], 'form', form(w[x])); break; }
            if (notBase(w[x]) && THIRD.has(w[x]) && !NOUNY.has(w[x])) { hit([i, x], 'form', form(w[x])); break; }
          }
        }
      }
    }

    // ---- модальный + to / форма с -s, -ed, прошедшая ----
    if (MODAL.has(a)) {
      // «doing what we can helps», «all he can loses»: модальный без своего глагола
      const elliptic = w.slice(0, i).some((x) => /^(what|whatever|all|everything|anything|as)$/.test(x));
      const subject = !elliptic && (SUBJ.has(w[i - 1]) || (asking(w, i) && SUBJ.has(b)));
      if (subject) {
        const k = afterMid(w, SUBJ.has(w[i - 1]) ? i + 1 : i + 2);
        const v = w[k];
        if (v === 'to' && BASE.has(w[k + 1])) hit([i, k], 'extra', `После ${a} глагол идёт без to: ${a} ${w[k + 1]}.`);
        else if (notBase(v) && !/^(left|found|felt|saw|rose|fell|ground|wound|lay|works|needs)$/.test(v)) hit([i, k], 'form', `После ${a} — начальная форма: ${baseOf(v)}, а не ${v}.`);
      }
    }

    // ---- to + глагол с -s: только после глаголов, за которыми стоит инфинитив ----
    // после want существительного с to не бывает, поэтому там судим и works / plans
    if (a === 'to' && THIRD.has(b) && (/^(want|wants|wanted)$/.test(w[i - 1])
      || (!NOUNY.has(b) && /^(need|needs|needed|decide|decided|hope|hopes|hoped|try|tries|tried|have|has|had|going|used|able|allowed)$/.test(w[i - 1])))) {
      hit([i, i + 1], 'form', `После to — начальная форма: ${THIRD.get(b)}, а не ${b}.`);
    }

    // ---- have / has / had + начальная или прошедшая форма вместо третьей ----
    if (HAVE.has(a)) {
      const start = SUBJ.has(w[i - 1]) && subjectAt(w, i - 1);
      // had we land / have I saw: subject pronoun сразу после have в начале вопроса
      const inverted = asking(w, i) && set('i he she we they').has(b);
      if (start || inverted) {
        const k = afterMid(w, inverted ? i + 2 : i + 1);
        const v = w[k];
        if (PAST.has(v) && !DONE.has(v) && !BASE.has(v) && v !== 'rose') {
          const done = [...DONE].find(([, base]) => base === PAST.get(v))?.[0];
          if (done) hit([i, k], 'form', `После ${a} — третья форма: ${done}, а не ${v}.`);
        } else if (BASE.has(v) && !DONE.has(v) && !PAST.has(v) && !NOUNY.has(third(v)) && !/^(be|have|do|go)$/.test(v)) {
          const done = [...DONE].find(([, base]) => base === v)?.[0];
          if (done) hit([i, k], 'form', `После ${a} — третья форма: ${done}, а не ${v}.`);
        }
      }
    }

    // ---- there is + множественное ----
    if (a === 'there' && (b === 'is' || b === 'was')) {
      const k = c === 'not' ? i + 3 : i + 2;
      if (COUNT.has(w[k]) && w[k] !== 'many' && [w[k + 1], w[k + 2], w[k + 3]].some((x) => PLURAL.has(x))) {
        hit([i + 1, k], 'form', `Их несколько: there ${b === 'is' ? 'are' : 'were'}, а не there ${b}.`);
      }
    }

    // ---- a / an + множественное, two + единственное ----
    const ends = (k) => k >= w.length || PREP.has(w[k]);
    if (a === 'a' || a === 'an') {
      for (let k = i + 1; k <= i + 3 && k < w.length; k++) {
        if (/^(few|lot|couple|number|series|pair|good|great|hundred|thousand|week|day|month|year)$/.test(w[k])) break;
        if (PLURAL.has(w[k]) && w[k] !== 'people') { if (ends(k + 1)) hit([i, k], 'article', `С ${a} — только единственное число, а ${w[k]} — множественное.`); break; }
        if (PREP.has(w[k])) break;
      }
    }
    // «at ten interview with HR» — время на часах
    if (COUNT.has(a) && !/^(at|by|before|after|until|number|flight|room|unit|chapter|page|platform|gate|and|or|line|option|the|a|an)$/.test(w[i - 1])) {
      for (let k = i + 1; k <= i + 2 && k < w.length; k++) {
        if (ONE.has(w[k])) { if (ends(k + 1)) hit([i, k], 'form', `После ${a} — множественное число, а ${w[k]} — одно.`); break; }
        if (PREP.has(w[k]) || DET.has(w[k]) || w[k] === 'one') break;
      }
    }
    if (a === 'how' && b === 'much' && /^(people|applicants|candidates|interviews|emails|meetings|times|days|hours|weeks|years)$/.test(c)
      // «how much people earn», «how much emails stress him» — верно
      && /^(did|do|does|are|were|applied|came|responded|attended)$/.test(w[i + 3])) {
      hit([i + 1, i + 2], 'form', `${c} можно посчитать: how many, а не how much.`);
    }

    // ---- was / were при местоимении ----
    if (subjectAt(w, i) && !/^(of|than)$/.test(w[i - 1])) {
      const k = afterMid(w, i + 1);
      if (/^(they|we|you)$/.test(a) && w[k] === 'was') hit([i, k], 'form', `С ${a} — were, а не was.`);
      // «my wife and I were» — подлежащих двое
      if (/^(i|he|she|it)$/.test(a) && w[k] === 'were' && !unreal && w[i - 1] !== 'and') hit([i, k], 'form', `С ${a === 'i' ? 'I' : a} — was, а не were.`);
      // he arrive
      if (THIRD_SUBJ.has(a) && (i === 0 || /^(because|although|when)$/.test(w[i - 1]))) {
        const v = w[k];
        if (v === 'do' || (v === 'have' && w[k - 1] !== 'to')) hit([i, k], 'form', `С ${a} — ${third(v)}, а не ${v}.`);
        else if (BASE.has(v) && !PAST.has(v) && !DONE.has(v) && !/^(be|put|cut|let|read|hit|set|cost|shut|spread|quit|found|saw|lay|bear)$/.test(v)) {
          hit([i, k], 'form', `С ${a} в настоящем времени глагол получает -s: ${third(v)}.`);
        }
      }
    }

    // ---- двойное отрицание ----
    if (a === 'hardly' && b === 'never') hit([i, i + 1], 'form', 'Hardly уже отрицает: hardly ever, а не hardly never.');
    if (a === 'not' && b === 'hardly') hit([i, i + 1], 'extra', 'Hardly уже отрицает: второе not не нужно.');
    const nothing = (x) => x === 'nothing' || x === 'nobody';
    if ((a === 'not' && /^(there)$/.test(w[i - 2]) && /^(is|was|are|were)$/.test(w[i - 1]) && nothing(b))
      || (a === 'not' && DO.has(w[i - 1]) && /^(know|have|see|say|want|need|tell|get)$/.test(b) && nothing(c))) {
      const bad = nothing(b) ? b : c;
      hit([i, nothing(b) ? i + 1 : i + 2], 'form', `Два отрицания: с not говорят ${bad === 'nothing' ? 'anything' : 'anybody'}, а не ${bad}.`);
    }

    // ---- all what we need ----
    // «I told them all what I knew», «above all what matters» — верно: судим только в начале и после is / and / but
    if (a === 'all' && b === 'what' && SUBJ.has(c) && (i === 0 || /^(is|was|and|but|because|that's|it's|not)$/.test(w[i - 1]))) {
      hit([i, i + 1], 'extra', 'После all не ставят what: all we need или all that we need.');
    }

    // ---- despite he was tired ----
    const spite = a === 'despite' ? i + 1 : a === 'in' && b === 'spite' && c === 'of' ? i + 3 : 0;
    if (spite) {
      const s = w[spite], v = w[spite + 1];
      if (/^(it's|he's|she's)$/.test(s) || (SUBJ.has(s) && (BE.has(v) || /^(have|has|had|do|does|did|can|could|will|would)$/.test(v) || (PAST.has(v) && !BASE.has(v) && !NOUNY.has(v))))) {
        hit([i, spite], 'form', 'После despite и in spite of не ставят подлежащее с глаголом: although he was… или despite being….');
      }
    }

    // ---- did + второй вспомогательный или уже личная форма ----
    if (DO.has(a)) {
      // how many guests did have come
      if (b === 'have' && /^(been|come|gone|arrived)$/.test(c) && (w[i + 3] === undefined || PREP.has(w[i + 3]))) {
        hit([i, i + 1, i + 2], 'form', `${a} и have вместе с третьей формой не ставят: have ${c} или ${a} …, без have.`);
      }
      // he did paid the bill, she does is — только подлежащее-местоимение в самом начале: «all she does is» верно
      if (i === 1 && SUBJ.has(w[0])) {
        if (/^(is|are|was|were|has)$/.test(b)) hit([i, i + 1], 'form', `После ${a} не ставят ${b}: нужен глагол в начальной форме или только ${b}.`);
        else if (PAST.has(b) && !BASE.has(b) && (DET.has(c) || OBJ.has(c))) hit([i, i + 1], 'form', `После ${a} — начальная форма: ${PAST.get(b)}, а не ${b}.`);
      }
    }

    // ---- how does work this printer ----
    if ((a === 'how' || a === 'what') && DO.has(b) && /^(look|work|cost)$/.test(c) && /^(the|your|my|our|this)$/.test(w[i + 3])
      && w.length - i <= 6 && w.length > i + 4 && !w.slice(i + 4).some((x) => BASE.has(x))) {
      hit([i + 2, i + 3], 'order', `Сначала подлежащее, потом глагол: ${a} ${b} ${w.slice(i + 3).join(' ')} ${c}?`);
    }

    // ---- hardly ever don't ----
    // «saying never does not help» — never здесь не отрицает этот глагол: судим в начале части и после местоимения
    if ((a === 'hardly' || a === 'never' || a === 'nobody') && (i === 0 || SUBJ.has(w[i - 1]))) {
      const k = b === 'ever' ? i + 2 : i + 1;
      // «nobody doesn't like it» говорят
      if (DO.has(w[k]) && w[k + 1] === 'not' && !(a === 'nobody' && /^(like|love|want)$/.test(w[k + 2]))) {
        hit([i, k + 1], 'extra', `${a === 'hardly' ? 'Hardly' : a === 'never' ? 'Never' : 'Nobody'} уже отрицает: ${w[k]} not не нужно.`);
      }
    }

    // ---- I am really want ----
    if (SUBJ.has(a) && /^(am|is|are)$/.test(b) && /^(really|very)$/.test(c)) {
      const v = w[i + 3];
      // «he is very like his father» верно: like судим только перед to
      if (/^(want|need|know)$/.test(v) || (v === 'like' && w[i + 4] === 'to')) {
        hit([i + 1, i + 3], 'extra', `${v} — глагол, ${b} перед ним не нужен: ${a === 'i' ? 'I' : a} really ${a === 'he' || a === 'she' || a === 'it' ? third(v) : v}.`);
      }
    }

    // ---- прочее, что неверно всегда ----
    if (a === 'more' && MORE_ER.has(b) && (c === undefined || /^(than|so|that|please|and)$/.test(c))) {
      hit([i, i + 1], 'extra', `${b} — уже сравнительная степень: more не нужно.`);
    }
    if (WRONG_PAST[a]) hit([i], 'form', `Это неправильный глагол: ${WRONG_PAST[a]}, а не ${a}.`);
    if (a === 'despite' && b === 'of') hit([i, i + 1], 'preposition', 'После despite нет of: despite the rain или in spite of the rain.');
    if (a === 'in' && b === 'case' && c === 'if') hit([i, i + 2], 'extra', 'In case уже значит «на случай если»: if не нужно.');
    if (/^(discuss|discussed|discusses|discussing)$/.test(a) && b === 'about'
      // discussed about ten candidates — «около десяти»
      && !(COUNT.has(c) || /^(a|an|one|half|\d+)$/.test(c ?? ''))) hit([i, i + 1], 'preposition', 'Discuss берёт дополнение без about.');
  }
  return out;
}

/**
 * Ошибки в предложении pre + core + post, которые касаются набранного (core): [{ kind, say, words }], не больше двух.
 * pre и post — напечатанные начало и конец задания.
 */
export function slips(core, pre = '', post = '') {
  const split = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean);
  const before = split(pre), typed = split(core), tokens = [...before, ...typed, ...split(post)];
  const own = (i) => i >= before.length && i < before.length + typed.length;
  const parts = clauses(tokens);
  const all = parts.flat().map((x) => x.w);
  const out = [];
  const direct = parts.length === 1 && /\?["”»']*$/.test(tokens.at(-1) ?? '');
  for (const part of parts) {
    const w = part.map((x) => x.w), found = scan(w, all);
    if (direct) question(w, (at, kind, say) => found.push({ at, kind, say }));
    for (const f of found) {
      if (f.at.some((k) => own(part[k].i)) && !out.some((o) => o.say === f.say)) out.push({ kind: f.kind, say: f.say, words: f.at.map((k) => part[k].w) });
    }
  }
  return out.slice(0, 2);
}
