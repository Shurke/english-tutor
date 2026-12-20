// Режим «на время» в «Быстром занятии»: лимиты и оценка скорости ответа. Чистые функции без DOM, часы подставляются.
// Лимит — 10 секунд на ответ, для transform и translate — 20. Ответ в пределах лимита, но медленный (последние 30 %),
// засчитывается верным, но коробку не повышает. После лимита ответ можно дописать, но это ошибка.

export const LIMIT_MS = 10000;
export const LONG_LIMIT_MS = 20000;
export const SLOW_FROM = 0.7; // доля лимита, после которой верный ответ считается медленным

/** Лимит на задание в мс или null, если задание не на время (выбор в уроках, order, arrange, upgrade). */
export function limitFor(ex) {
  if (!ex) return null;
  if (ex.type === 'step') {
    const g = ex.step?.goal;
    if (g === 'transform' || g === 'translate') return LONG_LIMIT_MS;
    return g === 'cloze' || g === 'wordform' ? LIMIT_MS : null;
  }
  return LIMIT_MS; // карточки: choice, recall, type, forms
}

/** 'fast' | 'slow' | 'late' по затраченному времени. */
export function pace(elapsedMs, limitMs) {
  if (elapsedMs > limitMs) return 'late';
  return elapsedMs > limitMs * SLOW_FROM ? 'slow' : 'fast';
}

/**
 * Итог ответа: ok — засчитан ли верным (после лимита нет), promote — можно ли поднимать коробку (только быстрый верный).
 * Без лимита (limitMs = null) всё как обычно.
 */
export function judge(ok, elapsedMs, limitMs) {
  if (limitMs == null) return { ok, promote: ok, pace: null };
  const p = pace(elapsedMs, limitMs);
  return { ok: ok && p !== 'late', promote: ok && p === 'fast', pace: p };
}

/** Таймер с подставляемыми часами: now() → мс. Останавливается по stop(); elapsed() после остановки не меняется. */
export function makeTimer(limitMs, now = () => Date.now()) {
  const t0 = now();
  let end = null;
  return {
    limit: limitMs,
    elapsed: () => (end ?? now()) - t0,
    left: () => Math.max(0, limitMs - ((end ?? now()) - t0)),
    stopped: () => end !== null,
    stop() { if (end === null) end = now(); return end - t0; },
  };
}

const KEY = 'english-tutor-quick-timed';
/** Включён ли режим «на время» (хранится в настройках). */
export function timedOn() { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }
export function setTimed(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* без сохранения */ } }
