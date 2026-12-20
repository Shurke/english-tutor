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
export const hasEnglishVoice = () => canSpeak() && !!pickVoice();

/** Озвучить текст; rate — скорость (по умолчанию 0.92, «медленнее» — ниже). */
export function speak(text, rate = 0.92) {
  if (!canSpeak()) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  u.lang = v?.lang || 'en-GB';
  if (v) u.voice = v;
  u.rate = rate;
  synth.speak(u);
}
