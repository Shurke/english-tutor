// Состояние раздела на главном. Неначатый — только объём, без полоски; начатый — статус и полоска; пройденный — «Завершено».
// Возвращает { text, bar }: bar = null или { seen, learned } в долях от 0 до 1.
import { plural } from './dom.js';
import * as P from './progress.js';

const lessonsWord = (n) => plural(n, 'урок', 'урока', 'уроков');
const full = { text: 'Завершено', bar: { seen: 1, learned: 1 } };

/** Разделы из карточек («Слова», «Идиомы»): st — из srs.stats, unit — три формы слова для объёма. */
export function cardSection({ total: seen, learned }, total, unit) {
  if (!seen) return { text: `${total} ${plural(total, ...unit)}`, bar: null };
  if (learned >= total) return full;
  return { text: `Выучено ${learned} из ${total}`, bar: { seen: seen / total, learned: learned / total } };
}

/**
 * Разделы из уроков. resumeId — урок, открытый на середине.
 * cards — карточки раздела вне уроков, если есть: { seen, total, unit } (например, разговорные фразы).
 */
export function lessonSection(progress, module, resumeId, cards = null) {
  const { done, total } = P.moduleStats(progress, module.lessons.map((l) => l.id));
  if (done === total) return full;
  const started = done > 0 || module.lessons.some((l) => l.id === resumeId) || cards?.seen > 0;
  if (!started) {
    const volume = `${total} ${lessonsWord(total)}`;
    return { text: cards ? `${volume} · ${cards.total} ${plural(cards.total, ...cards.unit)}` : volume, bar: null };
  }
  // «из 1 урока», «из 8 уроков»
  return { text: `В процессе · ${done} из ${total} ${plural(total, 'урока', 'уроков', 'уроков')}`, bar: { seen: done / total, learned: done / total } };
}
