// Original generative ambience built with the Web Audio API. No audio files.
// A soft open-voiced pad, slow breathing, a little air, and a quiet chime on
// interactions. Off until the viewer turns it on.

let ctx = null;
let master = null;
let voices = [];
let enabled = false;
const listeners = new Set();

const PROGRESSIONS = [
  [73.42, 110.0, 146.83, 185.0, 220.0, 329.63], // D  add9 colour
  [61.74, 92.5, 123.47, 185.0, 246.94, 277.18], // B minor, open
  [65.41, 98.0, 130.81, 164.81, 196.0, 293.66], // C  lydian lean
  [55.0, 82.41, 110.0, 138.59, 164.81, 246.94], // A  sus colour
  [82.41, 123.47, 164.81, 207.65, 246.94, 369.99], // E  bright
];

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1100;
  filter.Q.value = 0.4;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24;
  comp.ratio.value = 3;

  master.connect(filter).connect(comp).connect(ctx.destination);

  PROGRESSIONS[0].forEach((freq, i) => {
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    const base = i < 2 ? 0.05 : 0.032;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = i < 2 ? 'sine' : 'triangle';
    oscB.type = 'sine';
    oscA.frequency.value = freq;
    oscB.frequency.value = freq;
    oscB.detune.value = 6 + i;

    // Slow breathing on each voice, out of phase with the others.
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.frequency.value = 0.04 + i * 0.013;
    lfoDepth.gain.value = base * 0.6;
    lfo.connect(lfoDepth).connect(gain.gain);
    gain.gain.value = base;

    oscA.connect(gain);
    oscB.connect(gain);
    gain.connect(master);
    [oscA, oscB, lfo].forEach((o) => o.start());
    voices.push({ oscA, oscB });
  });

  // A breath of filtered air.
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.2;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 700;
  band.Q.value = 0.6;
  const air = ctx.createGain();
  air.gain.value = 0.05;
  noise.connect(band).connect(air).connect(master);
  noise.start();
  return true;
}

function notify() {
  listeners.forEach((fn) => fn(enabled));
}

export function onSoundChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const isSoundOn = () => enabled;

export async function setSound(on) {
  if (on && !ctx && !build()) return false;
  if (!ctx) return false;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  if (on) {
    await ctx.resume();
    master.gain.linearRampToValueAtTime(0.5, now + 2.8);
  } else {
    master.gain.linearRampToValueAtTime(0, now + 0.9);
    setTimeout(() => !enabled && ctx && ctx.suspend(), 1000);
  }
  enabled = on;
  notify();
  return true;
}

export function toggleSound() {
  return setSound(!enabled);
}

/** Drift the chord to a new colour for each scene. */
export function setScene(index) {
  if (!ctx || !enabled) return;
  const chord = PROGRESSIONS[((index % PROGRESSIONS.length) + PROGRESSIONS.length) % PROGRESSIONS.length];
  const t = ctx.currentTime;
  voices.forEach((v, i) => {
    v.oscA.frequency.setTargetAtTime(chord[i], t, 1.6);
    v.oscB.frequency.setTargetAtTime(chord[i], t, 1.9);
  });
}

/** A quiet glass chime for interactions. Silent when sound is off. */
export function chime(pitch = 1) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = 880 * pitch;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.05, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 1);
}
