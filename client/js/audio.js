let ctx = null;
let master = null;

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ type = 'sine', from = 440, to = null, dur = 0.2, vol = 0.3, delay = 0 }) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  pop(pitch = 1) {
    tone({ type: 'triangle', from: 380 * pitch, to: 90, dur: 0.1, vol: 0.18 });
  },
  chime() {
    tone({ type: 'sine', from: 720, dur: 0.16, vol: 0.2 });
    tone({ type: 'sine', from: 1080, dur: 0.2, vol: 0.16, delay: 0.07 });
    tone({ type: 'sine', from: 1440, dur: 0.26, vol: 0.12, delay: 0.14 });
  },
  tier() {
    tone({ type: 'sawtooth', from: 300, to: 900, dur: 0.3, vol: 0.12 });
    tone({ type: 'sine', from: 600, to: 1800, dur: 0.35, vol: 0.1, delay: 0.05 });
  },
  boom() {
    tone({ type: 'sine', from: 160, to: 36, dur: 0.5, vol: 0.5 });
    tone({ type: 'sawtooth', from: 90, to: 28, dur: 0.45, vol: 0.25 });
  },
  crunch() {
    tone({ type: 'square', from: 120, to: 45, dur: 0.22, vol: 0.3 });
    tone({ type: 'sawtooth', from: 65, to: 22, dur: 0.4, vol: 0.32, delay: 0.03 });
    tone({ type: 'triangle', from: 300, to: 80, dur: 0.12, vol: 0.2, delay: 0.06 });
  },
  dash() {
    tone({ type: 'sawtooth', from: 200, to: 900, dur: 0.16, vol: 0.1 });
  },
  shield() {
    tone({ type: 'square', from: 500, to: 750, dur: 0.12, vol: 0.12 });
    tone({ type: 'sine', from: 900, to: 500, dur: 0.25, vol: 0.12, delay: 0.08 });
  },
  spikes() {
    tone({ type: 'square', from: 260, to: 120, dur: 0.12, vol: 0.14 });
  },
  death() {
    tone({ type: 'sine', from: 400, to: 60, dur: 0.8, vol: 0.3 });
    tone({ type: 'sawtooth', from: 200, to: 40, dur: 0.9, vol: 0.15, delay: 0.1 });
  },
};
