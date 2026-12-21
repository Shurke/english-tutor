// Прослушивание серии: одно предложение — одна utterance (iOS обрывает длинные). Без DOM, speechSynthesis передаётся снаружи.

export const RATES = [0.8, 0.95, 1.1];
const FEMALE = ['Samantha', 'Ava', 'Allison', 'Susan', 'Zoe', 'Joelle', 'Nicky'];
const MALE = ['Aaron', 'Daniel', 'Evan', 'Tom', 'Nathan', 'Alex', 'Fred'];

/** Голоса { joan, rusk }: рассказчица en-US (женский, если есть), Раск — другой мужской, иначе тот же ниже тоном. */
export function pickStoryVoices(list) {
  const en = list.filter((v) => /^en[-_]/i.test(v.lang));
  if (!en.length) return null;
  const rank = (names) => (v) => {
    const i = names.findIndex((n) => v.name.includes(n));
    return (/^en[-_]us/i.test(v.lang) ? 0 : 100) + (i < 0 ? 50 : i) + (v.localService ? 0 : 0.5);
  };
  const best = (pool, names) => [...pool].sort((a, b) => rank(names)(a) - rank(names)(b))[0];
  const joan = best(en, FEMALE);
  const men = en.filter((v) => v !== joan && MALE.some((n) => new RegExp(`\\b${n}\\b`).test(v.name)));
  const rusk = men.length ? best(men, MALE) : null;
  return { joan: { voice: joan, pitch: 1 }, rusk: rusk ? { voice: rusk, pitch: 1 } : { voice: joan, pitch: 0.75 } };
}

/**
 * Плеер. items() → [{ text, role: 'joan'|'rusk' }] (читается заново: после письма предложений становится больше).
 * onChange({ state: 'idle'|'playing'|'paused', i }) — для подсветки и кнопок.
 */
export function createPlayer({ synth, Utterance, voices, items, onChange = () => {}, rate = RATES[1] }) {
  let state = 'idle', i = 0, speed = rate, token = 0;
  const emit = () => onChange({ state, i });

  function say() {
    const list = items(), it = list[i];
    if (!it) return stop();
    const mine = ++token;
    const u = new Utterance(it.text);
    const v = voices()?.[it.role] ?? voices()?.joan;
    u.lang = v?.voice?.lang || 'en-US';
    if (v?.voice) u.voice = v.voice;
    u.pitch = v?.pitch ?? 1;
    u.rate = speed;
    const next = () => { if (mine === token && state === 'playing') { i++; say(); } };
    u.onend = next;
    u.onerror = (e) => { if (e?.error !== 'interrupted' && e?.error !== 'canceled') next(); };
    emit();
    synth.speak(u);
  }
  /** Оборвать текущую utterance так, чтобы её onend уже ничего не двигал. */
  const cut = () => { token++; synth.cancel(); };

  function play(from = i) { cut(); i = Math.max(0, from); state = 'playing'; say(); }
  // пауза через cancel: pause()/resume() в iOS ненадёжны, продолжаем с начала того же предложения
  function pause() { if (state !== 'playing') return; cut(); state = 'paused'; emit(); }
  function resume() { if (state === 'paused') play(i); }
  function back() { if (state === 'idle') return; const paused = state === 'paused'; play(i - 1); if (paused) pause(); }
  function stop() { if (state === 'idle') return; cut(); state = 'idle'; i = 0; emit(); }
  function setRate(r) { speed = r; if (state === 'playing') play(i); }

  return { play, pause, resume, back, stop, setRate, get state() { return state; }, get index() { return i; }, get rate() { return speed; } };
}
