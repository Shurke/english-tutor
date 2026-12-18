// Интерфейс и навигация. Пока один стартовый экран; уроки появятся отдельными модулями с данными.

// Прогресс ученика хранится в localStorage с этим префиксом.
export const STORAGE_PREFIX = 'english-tutor-';

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
