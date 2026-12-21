// Звук ручки: короткий штрих на верный и на неверный ответ. Только WebAudio, без файлов; любая ошибка молча игнорируется.
// Контекст создаётся при первом касании (iOS иначе не даёт звучать); озвучке слов звуки не мешают.
import { h } from './dom.js';
import { settingsWith } from './theme.js';

const KEY = 'english-tutor-settings';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const soundOn = () => { try { return JSON.parse(read())?.sounds !== false; } catch { return true; } };

let ctx = null, noise = null;
const wake = () => {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume()?.catch(() => {});
  } catch { /* без звука */ }
};
if (typeof window !== 'undefined') for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, wake, { capture: true, passive: true });

/** Отфильтрованный шум длиной dur с частотой фильтра от from до to. */
function scratch(dur, from, to, vol) {
  try {
    if (!ctx || !soundOn() || window.speechSynthesis?.speaking || window.speechSynthesis?.pending) return;
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = noise;
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(band).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + dur);
  } catch { /* без звука */ }
}
export const penRight = () => scratch(.12, 1600, 4200, .07);
export const penWrong = () => scratch(.07, 900, 600, .08);

export function soundSettingsCard() {
  const box = h('input', { type: 'checkbox', role: 'switch', id: 'sound-on', onchange: () => {
    try { localStorage.setItem(KEY, settingsWith(read(), { sounds: box.checked })); } catch { /* без сохранения */ }
  } });
  box.checked = soundOn();
  return h('div', { class: 'card' }, h('h3', { class: 'sec first' }, 'Звук'),
    h('label', { class: 'switch-row' }, box, h('span', {}, h('b', {}, 'Звуки ответов'), h('span', { class: 'sub' }, 'Тихий штрих ручки после ответа.'))));
}
