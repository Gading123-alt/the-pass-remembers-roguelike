// audio.js — procedural sound, no assets. Wind, steps, bell-metal, wolf
// howls and the storm, all synthesised with WebAudio. Starts on first key
// press (browser rules), M mutes. Silence is a valid setting, not a bug.

let ctx = null;
let master = null;
let muted = false;
let windGain = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startWind();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function startWind() {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 480;
  filter.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0.05;
  src.connect(filter).connect(windGain).connect(master);
  src.start();
  // Slow LFO on the filter: gusts.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 260;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
}

export function setStorm(on) {
  if (windGain) windGain.gain.linearRampToValueAtTime(on ? 0.22 : 0.05, ctx.currentTime + 2);
}

function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function noiseBurst(dur, vol, freq) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start();
}

export function isMuted() { return muted; }

export const sfx = {
  step: () => noiseBurst(0.05, 0.05, 700),
  scree: () => noiseBurst(0.16, 0.12, 2400),
  hit: () => { noiseBurst(0.09, 0.2, 1200); tone(140, 0.12, 'triangle', 0.18, 70); },
  hurt: () => tone(220, 0.22, 'sawtooth', 0.12, 110),
  pickup: () => { tone(660, 0.1, 'sine', 0.12); setTimeout(() => tone(990, 0.14, 'sine', 0.12), 70); },
  gear: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.14), i * 90)); },
  bell: () => { tone(1244, 1.1, 'sine', 0.1); tone(1866, 0.8, 'sine', 0.05); },
  howl: () => tone(420, 0.9, 'sine', 0.1, 720),
  fire: () => noiseBurst(0.5, 0.16, 900),
  quest: () => { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.15), i * 130)); },
  death: () => tone(330, 1.4, 'triangle', 0.16, 82),
  win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.15), i * 150)); },
};
