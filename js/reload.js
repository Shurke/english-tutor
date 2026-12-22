// Модуль не загрузился. Обычная причина — страница открыта на прежней версии, а файлы пришли уже из новой:
// новый модуль просит у загруженного старого то, чего там нет. Перезагрузка берёт все файлы из одной версии.
// Не чаще раза в минуту, чтобы сломанный файл не дал цикла. Прогресс (localStorage) не трогается.
const KEY = 'english-tutor-reload'; // sessionStorage: когда перезагружали сами
const EVERY = 60_000;

/** Перезагрузить страницу на том же адресе, если это может помочь. true — перезагрузка началась. */
export function reloadOnce() {
  // без воркера и без сети страница после перезагрузки не откроется вовсе
  if (!navigator.serviceWorker?.controller && !navigator.onLine) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < EVERY) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { return false; } // отметку не поставить — не от чего отсчитывать
  location.reload();
  return true;
}

/**
 * import() после касания ученика: не вышло — перезагрузка, ошибка всё равно идёт вызвавшему (он пишет сообщение).
 * wanted — нужен ли ещё результат. Фоновый прогрев этим не пользуется.
 */
export const load = (importer, wanted = () => true) => importer().catch((e) => { if (wanted()) reloadOnce(); throw e; });

/** «Не удалось открыть…»: про связь — только когда сети нет. */
export const failText = (what) => (navigator.onLine ? `${what}.` : `${what}. Проверьте связь и попробуйте ещё раз.`);
