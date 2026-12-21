// Озвучка диалогов: две разные английские голосовые озвучки (speechSynthesis), обычная и медленная скорость.
// Если на устройстве только один английский голос, второго участника озвучиваем тем же голосом, но ниже тоном.
import { canSpeak, pickVoice } from './speak.js';

export const RATES = { normal: 0.95, slow: 0.65 };
const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;

/** Есть ли на устройстве английский голос: без него диалог на слух не проиграть. */
export const hasDialogAudio = () => canSpeak() && !!pickVoice(synth.getVoices());

/** Голоса участников A и B: разные голоса одного региона, лучше американские; локальные раньше сетевых. */
export function pickVoices(list = synth?.getVoices() ?? []) {
  const a = pickVoice(list, ['en-US', 'en-GB']);
  if (!a) return { A: { voice: null, pitch: 1 }, B: { voice: null, pitch: 1 } };
  const rest = list.filter((v) => /^en[-_]/i.test(v.lang) && v.name !== a.name);
  const b = pickVoice(rest, [a.lang.replace('_', '-'), 'en-US', 'en-GB']);
  return { A: { voice: a, pitch: 1.05 }, B: b ? { voice: b, pitch: 1 } : { voice: a, pitch: 0.7 } };
}

/**
 * Проиграть реплики подряд. lines — [[A|B, en, ru], …]. hooks: onLine(i) — реплика началась, onEnd() — всё сыграно или остановлено.
 * Возвращает stop().
 */
export function playDialog(lines, rate, { onLine, onEnd } = {}) {
  if (!canSpeak()) { onEnd?.(); return () => {}; }
  synth.cancel();
  const v = pickVoices();
  let over = false;
  const finish = () => { if (!over) { over = true; onEnd?.(); } };
  lines.forEach(([who, en], i) => {
    const u = new SpeechSynthesisUtterance(en);
    const { voice, pitch } = v[who] ?? v.A;
    u.lang = voice?.lang || 'en-US';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = pitch;
    u.onstart = () => { if (!over) onLine?.(i); };
    if (i === lines.length - 1) u.onend = finish;
    u.onerror = (e) => { if (e?.error !== 'interrupted' && e?.error !== 'canceled') finish(); };
    synth.speak(u);
  });
  return () => { if (!over) { synth.cancel(); finish(); } };
}
export const stopAudio = () => { try { synth?.cancel(); } catch { /* озвучки нет */ } };
