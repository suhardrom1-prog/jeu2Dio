export class Effects {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.hitmarkers = [];
    this.texts = [];
    this.fragments = [];
    this.spirals = [];
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.timeScale = 1;
    this.slowmoTimer = 0;
    this.flash = 0;
    this.flashColor = '#ffffff';
    this.fxScale = 1;
  }

  setFxScale(s) {
    this.fxScale = s;
  }

  burst(x, y, color, count = 14, speed = 220, size = 3.5, life = 0.6) {
    const n = Math.max(1, Math.round(count * this.fxScale));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.8), maxLife: life,
        size: size * (0.5 + Math.random()), color, drag: 3.2,
      });
    }
  }

  ring(x, y, color, maxR = 120, life = 0.5, width = 4) {
    this.rings.push({ x, y, r: 8, maxR, life, maxLife: life, color, width });
  }

  hitmarker(x, y) {
    this.hitmarkers.push({ x, y, life: 0.3, maxLife: 0.3 });
  }

  text(x, y, str, color = '#ffffff', size = 16) {
    this.texts.push({ x, y, str, color, size, life: 2.4, maxLife: 2.4, vy: -34 });
  }

  fragments(x, y, r, hue, count = 10) {
    const n = Math.max(1, Math.round(count * this.fxScale));
    for (let i = 0; i < n; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const v = 160 + Math.random() * 260;
      this.fragments.push({
        x: x + Math.cos(a) * r * 0.7, y: y + Math.sin(a) * r * 0.7,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 8,
        r: r * (0.18 + Math.random() * 0.2),
        hue, life: 0.9 * (0.7 + Math.random() * 0.6), maxLife: 0.9,
      });
    }
  }

  spiral(x, y, color, targetFn, onDone) {
    this.spirals.push({ x, y, sx: x, sy: y, color, targetFn, onDone, a: Math.random() * Math.PI * 2, t: 0, dur: 0.7 });
  }

  addShake(m) { this.shake = Math.min(28, this.shake + m); }

  slowmo(dur = 0.16) { this.slowmoTimer = Math.max(this.slowmoTimer, dur); }

  doFlash(color, strength = 0.35) { this.flash = Math.max(this.flash, strength); this.flashColor = color; }

  update(dt) {
    this.slowmoTimer = Math.max(0, this.slowmoTimer - dt);
    const target = this.slowmoTimer > 0 ? 0.28 : 1;
    this.timeScale += (target - this.timeScale) * Math.min(1, dt * 14);

    this.shake *= Math.pow(0.001, dt);
    if (this.shake < 0.15) this.shake = 0;
    this.shakeX = (Math.random() - 0.5) * this.shake * 2;
    this.shakeY = (Math.random() - 0.5) * this.shake * 2;
    this.flash = Math.max(0, this.flash - dt * 1.8);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const k = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * (1 - Math.pow(1 - k, 3));
    }

    for (let i = this.hitmarkers.length - 1; i >= 0; i--) {
      const h = this.hitmarkers[i];
      h.life -= dt;
      if (h.life <= 0) this.hitmarkers.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) { this.texts.splice(i, 1); continue; }
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2 * dt);
    }

    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const f = this.fragments[i];
      f.life -= dt;
      if (f.life <= 0) { this.fragments.splice(i, 1); continue; }
      const d = Math.exp(-2.2 * dt);
      f.vx *= d; f.vy *= d;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.rot += f.vr * dt;
    }

    for (let i = this.spirals.length - 1; i >= 0; i--) {
      const s = this.spirals[i];
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      const target = s.targetFn();
      const ease = 1 - Math.pow(1 - k, 3);
      const dist = Math.hypot(target.x - s.sx, target.y - s.sy);
      const spiralR = (1 - ease) * Math.max(26, dist * 0.3);
      s.a += dt * 13;
      s.x = s.sx + (target.x - s.sx) * ease + Math.cos(s.a) * spiralR;
      s.y = s.sy + (target.y - s.sy) * ease + Math.sin(s.a) * spiralR;
      if (k >= 1) {
        this.spirals.splice(i, 1);
        if (s.onDone) s.onDone(target.x, target.y, s.color);
      }
    }
  }
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
