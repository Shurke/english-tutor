// Единая точка записи ответа: срок карточки, модель ученика, «было неверно → стало верно» и журнал.
// Экраны зовут recordAnswer; что именно делать со сроком, каждый экран передаёт функцией apply.
import { getState, saveState, today } from './srs-store.js';
import * as S from './srs.js';
import * as L from './learner.js';
import { getLearner, saveLearner, appendLog, readLog, medianSec } from './learner-store.js';
import { kindsOf, cardKind, fullAnswer, RULE_KIND } from './mistakes.js';
import { getStep } from './lesson-cards.js';
import { getPractice } from './practice.js';
import { isExerciseId } from './card-id.js';
import { answerMark } from './answer-attempt.js';
import { HISTORY_KEY, loadHistory } from './store.js';

const MAX_SEC = 180;
let lastAt = 0;
/** Секунды на это задание: время от предыдущего ответа (с разбором), если перерыв был недолгим. */
function elapsed(sec) {
  const now = Date.now(), gap = lastAt ? Math.round((now - lastAt) / 1000) : 0;
  lastAt = now;
  return sec ?? (gap <= MAX_SEC ? gap : 0);
}

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const stepOf = (id) => {
  if (id.startsWith('b:')) { const b = getPractice(id); return b ? { step: b.step, lessonId: null } : null; }
  const x = id.startsWith('x:') ? getStep(id) : null;
  return x ? { step: x.step, lessonId: x.lesson.id } : null;
};

/** Один раз завести модель из накопленного: ошибки карточек и история проверок текста. */
export function ensureSeeded(learner = getLearner()) {
  if (L.seed(learner, { state: getState(), history: loadHistory(read(HISTORY_KEY)), today: today(), stepOf, dayOf: S.dayOf })) saveLearner(learner);
  return learner;
}

/** Верно не до конца: подсказка, синоним, «не та конструкция», опечатка, оспоренная оценка. Не ошибка. */
export const isWeak = (info = {}) => !!(info.hinted || info.synonym || info.near || info.typo || info.disputed);
/** Проверка не уверена, что это ошибка (info.unsure без info.kind): для модели ученика это не доказательство. */
export const isUnsure = (ok, info = {}) => !ok && !!info.unsure && !isWeak(info);

const meaningful = (s) => typeof s === 'string' && (s.match(/\p{L}/gu)?.length ?? 0) >= 2;

/** Правильный ответ и ответ ученика целыми предложениями, где это возможно. */
export function phrases(id, ex, step, info) {
  const given = info.given;
  if (step) return { right: fullAnswer(step), wrong: meaningful(given) ? fullAnswer(step, given) : null, ru: step.ru ?? step.hint ?? '' };
  const label = S.sourceOf(id)?.label(id);
  const answer = info.expected ?? ex?.correct ?? (ex?.type === 'choice' ? ex.options[ex.answer] : typeof ex?.answer === 'string' ? ex.answer : label?.text);
  const around = (word) => (ex?.sentence ? `${ex.sentence.before}${word}${ex.sentence.after}` : word);
  // в предложении стоит своя форма слова (allocated), а вариант ответа дан в начальной (allocate)
  return { right: answer ? around(ex?.sentence?.hit ?? answer) : null, wrong: meaningful(given) ? around(given.trim()) : null, ru: label?.sub ?? '' };
}

/**
 * Записать ответ.
 * ex — упражнение карточки, step — шаг урока (если есть), info — то, что передал экран упражнения
 * (given, expected, kind, hinted, synonym, near, typo, disputed — всё необязательно).
 * apply(state, { ok, weak, typed, lvAsked }) — что сделать со сроком карточки; без него срок не меняется.
 * late — верный ответ после лимита времени (ok = false): карточка ошибается, а вид ошибки и «перелом» не пишутся.
 * Неуверенная проверка (isUnsure) — модель так же не узнаёт ничего, а карточка только придёт завтра (S.defer, apply не зовётся);
 * в журнал — без стабильности, чтобы не калибровать по ней память.
 * Но тот же вопрос в другой день снова с неуверенным и уже другим ответом — уже открытый вид это учитывает (L.repeatUnsure).
 * info.noKind (обрывок, «не знаю»: js/answer-attempt.js) — обычная ошибка карточки и счёта, но модель, как при late, не узнаёт ничего.
 */
export function recordAnswer({ id, ex = null, step = null, lessonId = null, ok, info = {}, source = '', sec = null, apply = null, late = false }) {
  const t = today(), state = getState();
  const learner = ensureSeeded();
  const x = step ? { step, lessonId: lessonId ?? id.split(':')[1] } : ex?.step ? { step: ex.step, lessonId: lessonId ?? id.split(':')[1] } : stepOf(id);
  const level = S.levelOfExercise(ex, x?.step);
  const weak = isWeak(info), right = ok || weak;
  const unsure = isUnsure(ok, info);
  const skip = late || unsure || (!right && !!info.noKind); // модель ученика ничего не узнаёт

  const card = state.cards[id];
  const before = card ? { t: t - card.last, s: card.s ?? S.INTERVALS[card.box] } : { t: 0, s: 0 };
  let repeated = false;
  if (unsure) { // в колоде без карточки её заведёт сама колода в конце
    if (apply || card) {
      const again = S.markUnsure(S.defer(state, id, t), t, ex?.exIndex ?? 0, answerMark(info.given ?? ''));
      saveState();
      repeated = again;
    }
  } else if (apply) {
    apply(state, { ok: right, weak, typed: level >= 2, lvAsked: level });
    if (ex?.exIndex != null && state.cards[id]) state.cards[id].ex = ex.exIndex;
    saveState();
  }

  // виды карточки: упражнение — по уроку и ответу, карточка слова — по уровню; опечатку в слове называет проверка
  const own = x && !ex?.level;
  const kinds = own ? kindsOf(x.step, x.lessonId, right ? null : info.given, right ? {} : info)
    : !right && info.kind === 'spelling' ? ['spelling'] : [cardKind(id, level)];
  // info.also — засчитанный другой вариант: не против ученика, но и не доказательство, что конструкция освоена
  const other = !!info.also && right;
  if (!skip && !other) L.record(learner, { kinds, ok: right, weak, day: t }); // не уложился во время или проверка не уверена: это не про знание вида
  if (repeated) L.repeatUnsure(learner, { kinds, day: t });
  if (right && state.cards[id]?.u) { delete state.cards[id].u; saveState(); }
  L.serve(learner, id, t);

  // перелом: у слов и фраз — только набранное с клавиатуры, в предложениях — любой верный ответ без подсказок
  const exercise = isExerciseId(id);
  if (skip) { /* ни ошибки вида, ни перелома */ } else if (!right) {
    const p = phrases(id, ex, x?.step, info);
    if (p.wrong && p.right && p.wrong.trim().toLowerCase() !== p.right.trim().toLowerCase()) L.addMiss(learner, { id, ...p, day: t });
  } else if (!weak && !other && (exercise || level >= 2) && ex?.type !== 'recall') L.closeMiss(learner, id, t);

  const seconds = elapsed(sec);
  const log = [[t, id, right ? 1 : 0, before.t, weak || skip ? 0 : before.s, level, seconds, source]];
  appendLog(log);
  learner.sec = medianSec(readLog());
  saveLearner(learner);
}

/** Проверка своего текста (js/writecheck.js): найденные ошибки — тоже сведения об ученике. */
export function recordText(analysis) {
  const learner = ensureSeeded();
  for (const issue of analysis.issues) if (RULE_KIND[issue.rule]) L.record(learner, { kinds: [RULE_KIND[issue.rule]], ok: false, day: today(), spontaneous: true });
  saveLearner(learner);
}
