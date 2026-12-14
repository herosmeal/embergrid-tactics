// Tiny WebAudio synth — no assets, no network.
let ctx = null;
function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(f, t0, dur, type = 'sine', vol = 0.12, slide = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  select: () => tone(660, 0, 0.07, 'triangle', 0.06),
  move: () => { tone(300, 0, 0.09, 'triangle', 0.07, 120); },
  hit: () => { tone(160, 0, 0.16, 'sawtooth', 0.14, -90); tone(90, 0, 0.2, 'square', 0.08, -40); },
  crit: () => { tone(880, 0, 0.12, 'square', 0.1, 440); tone(140, 0.02, 0.22, 'sawtooth', 0.16, -80); },
  heal: () => { tone(523, 0, 0.18, 'sine', 0.1); tone(784, 0.1, 0.24, 'sine', 0.1); },
  fire: () => { tone(220, 0, 0.35, 'sawtooth', 0.13, -160); tone(1100, 0, 0.15, 'triangle', 0.06, -700); },
  shield: () => tone(392, 0, 0.2, 'triangle', 0.1, 130),
  death: () => tone(320, 0, 0.4, 'triangle', 0.12, -240),
  turn: () => { tone(440, 0, 0.1, 'triangle', 0.07); tone(587, 0.09, 0.14, 'triangle', 0.07); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle', 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.34, 'triangle', 0.11)),
};
