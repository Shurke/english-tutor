// Озвучка через speechSynthesis (встроенные голоса iPhone работают без сети). Если голосов нет — кнопки скрываются.
let voices = [];
const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
const refresh = () => { try { voices = synth.getVoices(); } catch { voices = []; } };
if (synth) { refresh(); synth.addEventListener?.('voiceschanged', refresh); }

export const canSpeak = () => !!synth && typeof SpeechSynthesisUtterance !== 'undefined';

/** Лучший английский голос: сначала en-GB, потом en-US, потом любой en; локальные (офлайн) раньше сетевых. */
export function pickVoice(list = voices, prefer = ['en-GB', 'en-US']) {
  const en = list.filter((v) => /^en[-_]/i.test(v.lang));
  const rank = (v) => {
    const i = prefer.findIndex((p) => v.lang.replace('_', '-').toLowerCase() === p.toLowerCase());
    return (i < 0 ? prefer.length : i) * 2 + (v.localService ? 0 : 1);
  };
  return en.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** Есть ли на устройстве английский голос (без него диктант невозможен). */
export const hasEnglishVoice = () => {
  if (!canSpeak()) return false;
  if (!voices.length) refresh(); // список может появиться и без voiceschanged
  return !!pickVoice();
};

/**
 * Следить за голосом, пока anchor на экране; экран при этом уже нарисован и голоса не ждёт.
 * onChange(true) — голос есть; сначала без него onChange(null) («ещё не знаем»), через wait мс — onChange(false).
 */
export function watchVoice(anchor, onChange, wait = 1500) {
  if (hasEnglishVoice()) return onChange(true);
  onChange(null);
  const since = Date.now();
  let told = false;
  const tick = () => {
    if (!anchor.isConnected) return;
    if (hasEnglishVoice()) return onChange(true);
    if (!told && Date.now() - since >= wait) { told = true; onChange(false); }
    setTimeout(tick, 200);
  };
  setTimeout(tick, 200);
}

/** Озвучить текст; rate — скорость (по умолчанию 0.92, «медленнее» — ниже). */
/** Словарные сокращения голос читает по буквам («с б»): произносим их словами. */
export const spoken = (text) => String(text).replace(/\bsb\/sth\b/g, 'somebody or something').replace(/\bsb\b/g, 'somebody').replace(/\bsth\b/g, 'something');

export function speak(text, rate = 0.92) {
  if (!canSpeak()) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(spoken(text));
  const v = pickVoice();
  u.lang = v?.lang || 'en-GB';
  if (v) u.voice = v;
  u.rate = rate;
  synth.speak(u);
}
