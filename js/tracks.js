// Три направления курса на главном экране и в «Прогрессе». Чистые данные и функции без DOM.
// Каждый модуль и инструмент стоит ровно в одном направлении; в «Инструментах» остаётся то, чего нет в направлениях.
import { MODULES } from './lessons.js';
import { SPHERES, PICK_ORDER, spheresOf } from './topics.js';
import { storyStatus } from './story-entry.js';

/** Куда ведёт строка «Повседневный английский» в «Базе». Сейчас это модуль «Общий английский»; агент everyday меняет только эту функцию. */
export const everydayHref = () => '#/m/general';

/**
 * type: 'module' (id модуля из lessons.js), 'link' (свой экран), 'sphere' (выбор сфер).
 * База: основа письменного и разговорного английского. Профессия: письма и работа. Продвинутый уровень: C1.
 */
export const TRACKS = [
  { id: 'base', title: 'База', rows: [
    { type: 'module', id: 'order' },
    { type: 'module', id: 'grammar' },
    { type: 'link', id: 'verbs', href: '#/irregular', title: 'Неправильные глаголы', sub: 'Карточки с повторением: три формы', icon: 'chat' },
    { type: 'module', id: 'general', title: 'Повседневный английский', href: everydayHref },
    { type: 'module', id: 'words' },
  ] },
  { id: 'work', title: 'Профессия', rows: [
    { type: 'module', id: 'letters' },
    { type: 'module', id: 'idioms' },
    { type: 'link', id: 'check', tool: 'check', href: '#/check', title: 'Проверить мой текст', sub: 'Ошибки и стиль в вашем письме', icon: 'edit' },
    { type: 'sphere', id: 'sphere', href: '#/spheres', title: 'Примеры к словам' },
  ] },
  { id: 'adv', title: 'Продвинутый уровень', rows: [
    { type: 'link', id: 'story', href: '#/story', title: 'История', get sub() { return storyStatus().text; }, icon: 'reading' },
    { type: 'module', id: 'advanced' },
    { type: 'module', id: 'reading' },
    { type: 'link', id: 'checkpoint', href: '#/checkpoint', title: 'Контрольная и путь к C1', sub: 'Раз в 28 дней: 15–20 минут', icon: 'check' },
  ] },
];

/** Направление модуля (для «Прогресса» и проверок). */
export const trackOfModule = (id) => TRACKS.find((t) => t.rows.some((r) => r.type === 'module' && r.id === id))?.id ?? null;

/** Модули направления в порядке строк. */
export const modulesOf = (trackId) => TRACKS.find((t) => t.id === trackId).rows.filter((r) => r.type === 'module').map((r) => MODULES.find((m) => m.id === r.id));

/** Значение строки «Примеры к словам» в «Профессии»: все отмеченные сферы (в порядке выбора на экране) или «нейтральные деловые». */
export function sphereLine(raw) {
  const on = spheresOf(raw);
  const names = PICK_ORDER.filter((id) => on.includes(id)).map((id) => SPHERES.find((s) => s.id === id).title);
  return names.length ? names.join(', ') : 'нейтральные деловые';
}

const FIRST_KEY = 'english-tutor-onboarded';
/** Первый запуск: нет ни пройденных уроков, ни карточек, ни занятий, и экран «Ваша сфера» ещё не показывали. */
export const isFirstRun = ({ lessons = 0, cards = 0, activeDays = 0, shown = false }) => !shown && !lessons && !cards && !activeDays;
export const markOnboarded = () => { try { localStorage.setItem(FIRST_KEY, '1'); } catch { /* без сохранения */ } };
export const wasOnboarded = () => { try { return localStorage.getItem(FIRST_KEY) === '1'; } catch { return false; } };
