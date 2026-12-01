// Synthesized sound effects with the Web Audio API (no audio files needed).
let ctx = null, master = null, noise = null;
let volume = 0.6;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function setVolume(v) {
  volume = v;
  if (master) master.gain.value = v;
}

function env(gain, t, a, peak, dur) {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function noiseBurst({ freq = 1000, q = 1, type = 'lowpass', dur = 0.2, vol = 0.5, delay = 0, rate = 1 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, 0.003, vol, dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}

function tone({ freq = 440, to = null, type = 'sine', dur = 0.15, vol = 0.3, delay = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  env(g, t, 0.005, vol, dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

const distVol = d => Math.max(0.05, 1 - d / 70);

const SHOTS = {
  rifle:    { freq: 2200, dur: 0.12, vol: 0.55, thump: 120 },
  shotgun:  { freq: 1200, dur: 0.35, vol: 0.9,  thump: 70 },
  sniper:   { freq: 2600, dur: 0.5,  vol: 0.95, thump: 60 },
  smg:      { freq: 2800, dur: 0.08, vol: 0.4,  thump: 160 },
  dmr:      { freq: 2400, dur: 0.22, vol: 0.7,  thump: 100 },
  pistol:   { freq: 3000, dur: 0.1,  vol: 0.45, thump: 180 },
  launcher: { freq: 600,  dur: 0.4,  vol: 0.6,  thump: 50 },
};

export function playShot(key, dist = 0) {
  const s = SHOTS[key] || SHOTS.rifle;
  const v = distVol(dist) * s.vol;
  noiseBurst({ freq: s.freq * (dist > 30 ? 0.5 : 1), dur: s.dur, vol: v });
  tone({ freq: s.thump * 2, to: s.thump * 0.5, type: 'triangle', dur: s.dur * 0.8, vol: v * 0.6 });
}

export function playExplosion(dist = 0) {
  const v = distVol(dist * 0.6);
  noiseBurst({ freq: 500, dur: 0.9, vol: v, rate: 0.6 });
  tone({ freq: 90, to: 30, type: 'sine', dur: 0.7, vol: v * 0.9 });
}

export function playHit(head) {
  tone({ freq: head ? 1500 : 1100, type: 'square', dur: 0.06, vol: 0.12 });
}

export function playKill() {
  tone({ freq: 700, to: 1400, type: 'triangle', dur: 0.18, vol: 0.25 });
  tone({ freq: 1400, type: 'sine', dur: 0.2, vol: 0.15, delay: 0.1 });
}

export function playHurt() {
  noiseBurst({ freq: 400, dur: 0.15, vol: 0.4 });
  tone({ freq: 220, to: 110, type: 'sawtooth', dur: 0.15, vol: 0.12 });
}

export function playSquish(dist = 0) {
  const v = distVol(dist);
  noiseBurst({ freq: 300, q: 3, type: 'bandpass', dur: 0.35, vol: v * 0.8, rate: 0.5 });
  tone({ freq: 160, to: 60, type: 'sine', dur: 0.3, vol: v * 0.5 });
}

export function playReload() {
  noiseBurst({ freq: 3000, q: 5, type: 'bandpass', dur: 0.05, vol: 0.3 });
  noiseBurst({ freq: 2500, q: 5, type: 'bandpass', dur: 0.06, vol: 0.3, delay: 0.35 });
}

export function playEmpty() { tone({ freq: 900, type: 'square', dur: 0.03, vol: 0.1 }); }
export function playPickup() { tone({ freq: 600, to: 1200, type: 'sine', dur: 0.15, vol: 0.25 }); }
export function playSwitch() { noiseBurst({ freq: 2000, q: 4, type: 'bandpass', dur: 0.06, vol: 0.25 }); }
export function playJump() { tone({ freq: 200, to: 300, type: 'sine', dur: 0.08, vol: 0.06 }); }
export function playThrow() { noiseBurst({ freq: 800, q: 2, type: 'bandpass', dur: 0.15, vol: 0.3 }); }
export function playMelee() { noiseBurst({ freq: 1500, q: 1, type: 'highpass', dur: 0.12, vol: 0.3 }); }
export function playStreak() {
  [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.18, vol: 0.2, delay: i * 0.09 }));
}
export function playChat() { tone({ freq: 880, type: 'sine', dur: 0.06, vol: 0.08 }); }
