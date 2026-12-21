// Нижнее меню: какие экраны корневые. Чистые функции без DOM.
export const TABS = ['home', 'course', 'practice', 'progress'];

/** Вкладка корневого экрана по адресу или null (урок, сценарий, карточки, тест и прочие внутренние экраны: меню скрыто). */
export function tabOf(hash) {
  const [, kind = '', id] = String(hash || '').split('/');
  if (kind === '' && !id) return 'home';
  if (kind === 'course' || kind === 'practice') return id ? null : kind;
  if (kind === 'progress') return id ? null : 'progress';
  return null;
}
