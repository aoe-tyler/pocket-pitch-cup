// Sound made from nothing: a tiny WebAudio synth for the whistle, the thump of a
// kick, the tick of a wall bounce and the roar when a goal goes in. No audio files,
// and every call is safe before the first user gesture (it just stays silent).

let context = null;

function ensureContext() {
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
    return context;
  } catch {
    return null;
  }
}

/** A short tone with an exponential decay, the building block of every sound here. */
function tone(frequency, seconds, type, volume, slideTo) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

/** A burst of filtered noise: boot leather, a bounce, or a crowd letting go. */
function noiseBurst(seconds, volume, filterFrequency) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFrequency;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export const sound = {
  /** Call from any click or keypress so the browser lets later sounds play. */
  unlock() {
    ensureContext();
  },
  kick(power) {
    noiseBurst(0.08, 0.25 + power * 0.3, 300);
    tone(120, 0.09, 'sine', 0.25, 55);
  },
  bounce() {
    noiseBurst(0.05, 0.12, 700);
  },
  tackle() {
    noiseBurst(0.1, 0.2, 500);
  },
  whistle(times) {
    for (let i = 0; i < times; i += 1) {
      setTimeout(() => tone(2350, 0.16, 'square', 0.06, 2250), i * 220);
    }
  },
  goal() {
    noiseBurst(0.9, 0.5, 1000);
    tone(523, 0.35, 'triangle', 0.18);
    setTimeout(() => tone(659, 0.35, 'triangle', 0.18), 110);
    setTimeout(() => tone(784, 0.55, 'triangle', 0.2), 220);
  },
};
