import { WORLD, BIOMES, BIOME_GATES, POWERS, TIERS, radiusFromMass } from '../../shared/constants.js';
import { mulberry32 } from './effects.js';

let decor = null;
let GFX = 'normal';
const shotTrails = new Map();
const GATE_RINGS = Object.entries(BIOME_GATES)
  .map(([bid, gate]) => ({ gate, b: BIOMES.find((x) => x.id === bid) }))
  .filter((g) => g.b);

export function setGfx(g) {
  GFX = g === 'perf' || g === 'ultra' ? g : 'normal';
}

function gfxMul() {
  return GFX === 'perf' ? 0 : GFX === 'ultra' ? 1.6 : 1;
}

function buildDecor() {
  decor = [];
  const rand = mulberry32(1337);
  for (const b of BIOMES) {
    const area = (b.outer - b.inner) * WORLD.radius;
    const count = b.inner === 0 ? 26 : Math.floor(area / 26);
    for (let i = 0; i < count; i++) {
      const rIn = b.inner * WORLD.radius + 60;
      const rOut = b.outer * WORLD.radius - 60;
      const r = Math.sqrt(rIn * rIn + rand() * (rOut * rOut - rIn * rIn));
      const a = rand() * Math.PI * 2;
      decor.push({
        type: b.id, x: Math.cos(a) * r, y: Math.sin(a) * r,
        s: 20 + rand() * 70, seed: rand() * 100, biome: b,
      });
    }
  }
}

function drawBackground(ctx, cam, zoom, t, youMass = 0) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.fillStyle = '#04050b';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2 + cam.shakeX, h / 2 + cam.shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);

  ctx.beginPath();
  ctx.arc(0, 0, WORLD.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#080a14';
  ctx.fill();

  for (let i = BIOMES.length - 1; i >= 0; i--) {
    const b = BIOMES[i];
    const rIn = b.inner * WORLD.radius;
    const rOut = b.outer * WORLD.radius;
    ctx.beginPath();
    if (b.inner === 0) {
      ctx.arc(0, 0, rOut, 0, Math.PI * 2);
    } else {
      ctx.arc(0, 0, rOut, 0, Math.PI * 2);
      ctx.arc(0, 0, rIn, 0, Math.PI * 2, true);
    }
    ctx.fillStyle = b.bg + 'cc';
    ctx.fill();

    if (b.inner > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, rIn, 0, Math.PI * 2);
      ctx.strokeStyle = b.accent + '55';
      ctx.lineWidth = 3 / zoom;
      ctx.stroke();
    }
  }

  const gridStep = 300;
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1 / zoom;
  const viewL = cam.x - w / 2 / zoom, viewR = cam.x + w / 2 / zoom;
  const viewT = cam.y - h / 2 / zoom, viewB = cam.y + h / 2 / zoom;
  ctx.beginPath();
  for (let x = Math.floor(viewL / gridStep) * gridStep; x < viewR; x += gridStep) {
    ctx.moveTo(x, Math.max(viewT, -WORLD.radius));
    ctx.lineTo(x, Math.min(viewB, WORLD.radius));
  }
  for (let y = Math.floor(viewT / gridStep) * gridStep; y < viewB; y += gridStep) {
    ctx.moveTo(Math.max(viewL, -WORLD.radius), y);
    ctx.lineTo(Math.min(viewR, WORLD.radius), y);
  }
  ctx.stroke();

  if (!decor) buildDecor();
  for (const d of decor) {
    if (d.x < viewL - 150 || d.x > viewR + 150 || d.y < viewT - 150 || d.y > viewB + 150) continue;
    drawDecor(ctx, d, t, zoom);
  }

  for (const { gate, b } of GATE_RINGS) {
    if (b.inner === 0) continue;
    const rr = b.inner * WORLD.radius;
    const locked = youMass < gate;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    if (locked) {
      ctx.setLineDash([10 / zoom, 7 / zoom]);
      ctx.lineDashOffset = -t * 22 / zoom;
      ctx.strokeStyle = 'rgba(255,110,135,0.85)';
      ctx.lineWidth = 7 / zoom;
      ctx.shadowColor = 'rgba(255,90,120,0.9)';
      ctx.shadowBlur = 22 * gfxMul();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rr - 9 / zoom, 0, Math.PI * 2);
      ctx.setLineDash([26 / zoom, 18 / zoom]);
      ctx.lineDashOffset = t * 30 / zoom;
      ctx.strokeStyle = 'rgba(255,150,170,0.45)';
      ctx.lineWidth = 3 / zoom;
      ctx.shadowBlur = 12 * gfxMul();
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else {
      ctx.setLineDash([18 / zoom, 14 / zoom]);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 3 / zoom;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const ly = -rr;
    if (ly > viewT - 80 && ly < viewB + 80) {
      const fs = Math.max(13, 16 / zoom);
      ctx.font = `700 ${fs}px 'Segoe UI', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = locked ? 'rgba(255,120,140,0.95)' : 'rgba(255,255,255,0.45)';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 5 * gfxMul();
      ctx.fillText(`🔒 ${gate}`, 0, ly + 22 / zoom);
      ctx.shadowBlur = 0;
    }
  }

  ctx.beginPath();
  ctx.arc(0, 0, WORLD.radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(140,160,255,0.5)';
  ctx.lineWidth = 8 / zoom;
  ctx.shadowColor = 'rgba(120,140,255,0.8)';
  ctx.shadowBlur = 30 * gfxMul();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawDecor(ctx, d, t, zoom) {
  const b = d.biome;
  if (d.type === 'recif') {
    ctx.fillStyle = b.accent + '2e';
    for (let i = 0; i < 3; i++) {
      const a = d.seed + i * 2.1;
      ctx.beginPath();
      ctx.arc(d.x + Math.cos(a) * d.s * 0.4, d.y + Math.sin(a) * d.s * 0.4, d.s * (0.5 + 0.2 * i), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (d.type === 'fosse') {
    const pulse = 0.6 + 0.4 * Math.sin(t * 1.5 + d.seed * 3);
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.s * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,122,69,${0.1 * pulse})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.s * 0.3 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,180,90,${0.2 * pulse})`;
    ctx.fill();
  } else if (d.type === 'glacier') {
    ctx.strokeStyle = 'rgba(160,220,255,0.14)';
    ctx.lineWidth = 2.5 / zoom;
    ctx.beginPath();
    const seg = 4;
    let px = d.x, py = d.y;
    ctx.moveTo(px, py);
    for (let i = 0; i < seg; i++) {
      px += Math.cos(d.seed + i * 1.7) * d.s * 0.6;
      py += Math.sin(d.seed * 2 + i * 2.3) * d.s * 0.6;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (d.type === 'berceau') {
    const a = t * 0.4 + d.seed * 6;
    const rr = d.s + Math.sin(t + d.seed * 5) * 14;
    ctx.beginPath();
    ctx.arc(d.x + Math.cos(a) * 20, d.y + Math.sin(a) * 20, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,120,230,0.5)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,92,225,0.35)';
    ctx.fill();
  } else if (d.type === 'bordure') {
    ctx.fillStyle = 'rgba(143,227,107,0.09)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.s * 0.8, d.s * 0.35, d.seed, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawOrganism(ctx, e, t, zoom, isMe, youMass = 0) {
  const r = e.r;
  const drawAlpha = 1;

  ctx.save();
  ctx.translate(e.x, e.y);

  if (!isMe && youMass) {
    let ring = null;
    if (e.mass > youMass * 1.25) ring = 'rgba(255,70,90,0.6)';
    else if (youMass > e.mass * 1.25) ring = 'rgba(120,255,160,0.4)';
    if (ring) {
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 12 / zoom, 0, Math.PI * 2);
      ctx.setLineDash([7 / zoom, 6 / zoom]);
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2.5 / zoom;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  const sp = Math.hypot(e.vx || 0, e.vy || 0);
  const dir = Math.atan2(e.vy || 0, e.vx || 1);
  const stretch = Math.min(0.16, sp / 2400);
  ctx.rotate(dir);
  ctx.scale(1 + stretch, 1 - stretch * 0.8);
  ctx.rotate(-dir);

  if (e.turbo && sp > 40 && GFX !== 'perf') {
    ctx.save();
    ctx.rotate(dir);
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * r * 0.38;
      const ln = r * (0.8 + 0.3 * Math.sin(t * 12 + i * 2));
      ctx.beginPath();
      ctx.moveTo(-r * 0.6 - ln, off);
      ctx.lineTo(-r * 0.6, off);
      ctx.strokeStyle = 'rgba(176,107,255,0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  const hue = e.hue;
  const wobble = (a) =>
    0.055 * Math.sin(3 * a + e.seed * 7 + t * 2.2) +
    0.032 * Math.sin(7 * a - e.seed * 3 - t * 3.4);

  ctx.globalAlpha = drawAlpha;

  ctx.beginPath();
  const N = GFX === 'perf' ? 20 : GFX === 'ultra' ? 48 : 32;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = r * (1 + wobble(a));
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, `hsla(${hue},90%,74%,0.95)`);
  g.addColorStop(0.65, `hsla(${hue},80%,56%,0.6)`);
  g.addColorStop(1, `hsla(${hue},85%,46%,0.4)`);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.shadowColor = `hsl(${hue},90%,60%)`;
  ctx.shadowBlur = Math.min(16, r * 0.28) * gfxMul();
  ctx.strokeStyle = `hsla(${hue},95%,72%,0.95)`;
  ctx.lineWidth = Math.max(1.5, r * 0.055);
  ctx.stroke();
  ctx.shadowBlur = 0;

  const ciliaN = GFX === 'perf' ? 0 : GFX === 'ultra' ? Math.min(40, Math.floor(r / 2.5) + 12) : Math.min(28, Math.floor(r / 3) + 8);
  if (ciliaN > 0) {
    ctx.strokeStyle = `hsla(${hue},90%,70%,0.55)`;
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath();
    for (let i = 0; i < ciliaN; i++) {
      const a = (i / ciliaN) * Math.PI * 2;
      const base = r * (1 + wobble(a));
      const wig = Math.sin(a * 5 - t * 6 + e.seed) * r * 0.09;
      const len = r * 0.13 + 2;
      ctx.moveTo(Math.cos(a) * base, Math.sin(a) * base);
      ctx.lineTo(Math.cos(a) * (base + len) + Math.cos(a + 1.57) * wig, Math.sin(a) * (base + len) + Math.sin(a + 1.57) * wig);
    }
    ctx.stroke();
  }

  const f = 3 + sp / 70;
  const pulse = 1 + 0.12 * Math.sin(t * f + e.seed);
  const nr = r * 0.36 * pulse;
  const ng = ctx.createRadialGradient(0, 0, nr * 0.1, 0, 0, nr);
  ng.addColorStop(0, `hsla(${hue},95%,88%,0.98)`);
  ng.addColorStop(0.6, `hsla(${hue},90%,62%,0.85)`);
  ng.addColorStop(1, `hsla(${hue},85%,50%,0.1)`);
  ctx.beginPath();
  ctx.arc(0, 0, nr, 0, Math.PI * 2);
  ctx.fillStyle = ng;
  ctx.fill();

  const ea = e.eye || 0;
  const ex = Math.cos(ea) * r * 0.34, ey = Math.sin(ea) * r * 0.34;
  const er = r * 0.19;
  const blink = Math.abs(Math.sin(t * 0.7 + e.seed * 9)) > 0.985 ? 0.12 : 1;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.scale(1, blink);
  ctx.beginPath();
  ctx.arc(0, 0, er, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(Math.cos(ea) * er * 0.35, Math.sin(ea) * er * 0.35, er * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0d18';
  ctx.fill();
  ctx.restore();

  if (e.poison) {
    for (let i = 0; i < 3; i++) {
      const a = t * 2.4 + i * 2.1 + e.seed;
      const pr = r * (0.75 + 0.2 * Math.sin(t * 3 + i));
      ctx.beginPath();
      ctx.arc(Math.cos(a) * pr, Math.sin(a) * pr, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120,255,120,0.75)';
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;

  const orbs = isMe ? [] : (e.orbs || []);
  orbs.forEach((orb, idx) => {
    const def = POWERS[orb.id];
    if (!def) return;
    const oa = t * 0.9 + idx * (Math.PI * 2 / Math.max(1, orbs.length)) + e.seed;
    const orbR = r * 1.35 + 9 + orb.tier * 2.5;
    const size = 3.5 + orb.tier * 1.4;
    const ox = Math.cos(oa) * orbR, oy = Math.sin(oa) * orbR;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = size * 2.4 * gfxMul();
    ctx.beginPath();
    ctx.arc(ox, oy, size, 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.globalAlpha = Math.max(0.5, drawAlpha);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (orb.tier >= 2) {
      ctx.beginPath();
      ctx.arc(ox, oy, size + 3.5, 0, Math.PI * 2 * (orb.tier / 5));
      ctx.strokeStyle = def.color;
      ctx.globalAlpha = 0.6 * drawAlpha;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });

  const fs = Math.max(11, 13 / zoom);
  ctx.font = `600 ${fs}px 'Segoe UI', sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4 * gfxMul();
  ctx.fillText(e.name, 0, r + 14 + fs * 0.4 + 14 / zoom);
  ctx.fillStyle = 'rgba(200,210,240,0.65)';
  ctx.font = `${fs * 0.82}px 'Segoe UI', sans-serif`;
  ctx.fillText(Math.round(e.mass), 0, r + 14 + fs * 0.4 + 14 / zoom + fs);
  ctx.shadowBlur = 0;

  ctx.restore();

  if (isMe) {
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 26 / zoom, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2 / zoom;
    ctx.stroke();
  }
}

function drawTentacle(ctx, x0, y0, x1, y1, hue, t, attached, bodyR = 40) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const nx = -dy / len, ny = dx / len;
  const ultra = GFX === 'ultra';
  const segs = GFX === 'perf' ? 8 : ultra ? 22 : 14;
  const base = Math.min(16, 5 + bodyR * 0.05);
  const ampMul = ultra ? 1.4 : 1;
  const wob = (f) => {
    const amp = Math.sin(f * Math.PI) * (5 + len * 0.015) * ampMul;
    return (Math.sin(t * 7 - f * 5) + (ultra ? 0.5 * Math.sin(t * 11 - f * 9) : 0)) * amp * f;
  };
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= segs; i++) {
    const f = i / segs;
    const px = x0 + dx * f;
    const py = y0 + dy * f;
    const off = wob(f);
    ctx.lineTo(px + nx * off, py + ny * off);
  }
  let stroke = `hsl(${hue}, 65%, 48%)`;
  if (ultra) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `hsl(${hue}, 70%, 30%)`);
    g.addColorStop(0.55, `hsl(${hue}, 70%, 46%)`);
    g.addColorStop(1, `hsl(${hue}, 85%, 62%)`);
    stroke = g;
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = base;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.9;
  ctx.stroke();
  ctx.strokeStyle = `hsl(${hue}, 75%, 66%)`;
  ctx.lineWidth = base * 0.45;
  ctx.globalAlpha = attached ? 1 : 0.7;
  ctx.stroke();
  if (ultra) {
    const suckN = Math.max(4, Math.floor(len / 34));
    for (let i = 1; i <= suckN; i++) {
      const f = i / (suckN + 1);
      const px = x0 + dx * f;
      const py = y0 + dy * f;
      const off = wob(f);
      const side = i % 2 === 0 ? 1 : -1;
      const r = base * 0.22 * (1 + 0.25 * Math.sin(t * 6 + i * 1.7));
      ctx.beginPath();
      ctx.arc(px + nx * (off + side * base * 0.32), py + ny * (off + side * base * 0.32), r, 0, Math.PI * 2);
      ctx.fillStyle = `hsl(${hue}, 80%, ${Math.round(62 + 8 * Math.sin(t * 6 + i))}%)`;
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x1, y1, attached ? 5 + 1.6 * Math.sin(t * 9) : 4, 0, Math.PI * 2);
  ctx.fillStyle = `hsl(${hue}, 80%, 70%)`;
  ctx.fill();
}

export function drawWorld(ctx, state, cam, effects, t) {
  const zoom = cam.zoom;
  drawBackground(ctx, cam, zoom, t, state.you ? state.you.mass : 0);

  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.save();
  ctx.translate(w / 2 + cam.shakeX, h / 2 + cam.shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);

  const viewL = cam.x - w / 2 / zoom - 80, viewR = cam.x + w / 2 / zoom + 80;
  const viewT = cam.y - h / 2 / zoom - 80, viewB = cam.y + h / 2 / zoom + 80;

  for (const c of state.corpses.values()) {
    if (c.x < viewL - c.r || c.x > viewR + c.r || c.y < viewT - c.r || c.y > viewB + c.r) continue;
    const wob = Math.sin(t * 1.6 + c.id) * 0.03;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(wob);
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, c.r * 1.25, 0, Math.PI * 2);
    ctx.fillStyle = '#8a8f99';
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${c.hue}, 8%, 42%)`;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(18,22,28,0.7)';
    ctx.stroke();
    const er = c.r * 0.2;
    const eo = c.r * 0.38;
    ctx.strokeStyle = 'rgba(15,18,22,0.85)';
    ctx.lineWidth = Math.max(2, c.r * 0.06);
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * eo - er, -c.r * 0.12 - er);
      ctx.lineTo(sx * eo + er, -c.r * 0.12 + er);
      ctx.moveTo(sx * eo + er, -c.r * 0.12 - er);
      ctx.lineTo(sx * eo - er, -c.r * 0.12 + er);
      ctx.stroke();
    }
    if (GFX !== 'perf') {
      ctx.globalAlpha = 0.22 + 0.14 * Math.sin(t * 2.5 + c.id);
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 1.45, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(205,210,220,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  for (const f of state.food.values()) {
    if (f.x < viewL || f.x > viewR || f.y < viewT || f.y > viewB) continue;
    const bob = Math.sin(t * 2 + f.id % 10) * 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y + bob, f.r, 0, Math.PI * 2);
    ctx.fillStyle = f.color;
    ctx.fill();
    if (GFX !== 'perf') {
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(f.x, f.y + bob, f.r * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  for (const e of state.essences.values()) {
    if (e.x < viewL - 20 || e.x > viewR + 20 || e.y < viewT - 20 || e.y > viewB + 20) continue;
    const def = POWERS[e.power];
    if (!def) continue;
    const bob = Math.sin(t * 2.2 + e.id % 7) * 4;
    const pulse = 1 + 0.15 * Math.sin(t * 3.5 + e.id);
    const s = 11 * pulse * (e.potency > 1 ? 1.3 : 1);
    ctx.save();
    ctx.translate(e.x, e.y + bob);
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 18 * gfxMul();
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    if (GFX !== 'perf') {
      ctx.beginPath();
      ctx.arc(0, 0, s + 7, t * 1.4, t * 1.4 + Math.PI * 1.3);
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = `${s}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, 0, 1);
    ctx.textBaseline = 'alphabetic';

    if (e.power === 'aimant') {
      for (let i = 0; i < 3; i++) {
        const aa = t * 2.6 + i * 2.09;
        const rr2 = 16 - ((t * 26 + i * 9) % 10);
        ctx.beginPath();
        ctx.arc(Math.cos(aa) * rr2, Math.sin(aa) * rr2, 1.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,215,107,0.85)';
        ctx.fill();
      }
    } else if (e.power === 'turbo') {
      for (let i = 0; i < 3; i++) {
        const aa = t * 3.4 + i * 2.09;
        const rr2 = 15 - ((t * 32 + i * 9) % 12);
        ctx.beginPath();
        ctx.arc(Math.cos(aa) * rr2, Math.sin(aa) * rr2, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(200,150,255,0.85)';
        ctx.fill();
      }
    } else if (e.power === 'epines') {
      for (let i = 0; i < 6; i++) {
        const aa = (i / 6) * Math.PI * 2 + t * 0.8;
        const len2 = s + 5 + 2.5 * Math.sin(t * 4 + i);
        ctx.beginPath();
        ctx.moveTo(Math.cos(aa + 0.45) * (s + 1), Math.sin(aa + 0.45) * (s + 1));
        ctx.lineTo(Math.cos(aa) * len2, Math.sin(aa) * len2);
        ctx.lineTo(Math.cos(aa - 0.45) * (s + 1), Math.sin(aa - 0.45) * (s + 1));
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,138,61,0.9)';
        ctx.fill();
      }
    } else if (e.power === 'regen') {
      const ph = (t % 1.2) / 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, s + 3 + ph * 13, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(77,255,158,${(0.55 * (1 - ph)).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(77,255,158,0.9)';
      for (let i = 0; i < 2; i++) {
        const aa = t * 1.5 + i * Math.PI;
        ctx.beginPath();
        ctx.arc(Math.cos(aa) * (s + 7), Math.sin(aa) * (s + 7), 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  const seenShots = new Set();
  for (const s of state.shots || []) {
    seenShots.add(s.id);
    if (s.x < viewL - 40 || s.x > viewR + 40 || s.y < viewT - 40 || s.y > viewB + 40) continue;
    let trail = shotTrails.get(s.id);
    if (!trail) { trail = []; shotTrails.set(s.id, trail); }
    trail.push({ x: s.x, y: s.y });
    if (trail.length > 10) trail.shift();
    if (GFX === 'ultra' && trail.length > 1) {
      for (let i = 0; i < trail.length - 1; i++) {
        const k = (i + 1) / trail.length;
        ctx.globalAlpha = 0.3 * k;
        ctx.beginPath();
        ctx.arc(trail[i].x, trail[i].y, s.r * (0.3 + 0.6 * k), 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${s.hue},85%,72%)`;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const pulse = 1 + 0.18 * Math.sin(t * 11 + s.id);
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 1.7, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${s.hue},85%,65%)`;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * pulse, 0, Math.PI * 2);
    ctx.shadowColor = `hsl(${s.hue},85%,65%)`;
    ctx.shadowBlur = 14 * gfxMul();
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  for (const id of shotTrails.keys()) {
    if (!seenShots.has(id)) shotTrails.delete(id);
  }

  const list = [...state.players.values()].sort((a, b) => a.r - b.r);
  for (const p of list) {
    if (p.far || !p.tent) continue;
    if (p.x < viewL - (p.r || 40) || p.x > viewR + (p.r || 40) || p.y < viewT - (p.r || 40) || p.y > viewB + (p.r || 40)) continue;
    let tx = p.tent.tx, ty = p.tent.ty;
    if (p.tent.tgt !== undefined) {
      const tgt = state.players.get(p.tent.tgt);
      if (tgt) { tx = tgt.x; ty = tgt.y; }
    }
    drawTentacle(ctx, p.x, p.y, tx, ty, p.hue, t, p.tent.st === 1, p.r || 40);
  }
  for (const p of list) {
    if (p.far) continue;
    if (p.id !== state.youId && (p.x < viewL - (p.r || 40) || p.x > viewR + (p.r || 40) || p.y < viewT - (p.r || 40) || p.y > viewB + (p.r || 40))) continue;
    drawOrganism(ctx, p, t, zoom, p.id === state.youId, state.you ? state.you.mass : 0);
  }

  drawEffects(ctx, effects, zoom, t);
  ctx.restore();

  if (effects.flash > 0.01) {
    ctx.fillStyle = effects.flashColor;
    ctx.globalAlpha = effects.flash;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}

function drawEffects(ctx, effects, zoom, t) {
  for (const h of effects.hitmarkers || []) {
    const k = h.life / h.maxLife;
    const r0 = 6 + (1 - k) * 6;
    const r1 = 15 + (1 - k) * 10;
    ctx.globalAlpha = k;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 6 * gfxMul();
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(h.x + Math.cos(a) * r0, h.y + Math.sin(a) * r0);
      ctx.lineTo(h.x + Math.cos(a) * r1, h.y + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  for (const p of effects.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const f of effects.fragments) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.beginPath();
    ctx.arc(0, 0, f.r, 0, Math.PI * 1.2);
    ctx.strokeStyle = `hsl(${f.hue},85%,62%)`;
    ctx.lineWidth = f.r * 0.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  for (const r of effects.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width / zoom;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const s of effects.spirals) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 16 * gfxMul();
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  const fs = Math.max(12, 15 / zoom);
  ctx.textAlign = 'center';
  for (const tx of effects.texts) {
    const k = tx.life / tx.maxLife;
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.font = `700 ${tx.size * (fs / 15)}px 'Segoe UI', sans-serif`;
    ctx.fillStyle = tx.color;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 5 * gfxMul();
    ctx.fillText(tx.str, tx.x, tx.y);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

export function drawMinimap(ctx, state) {
  const size = ctx.canvas.width;
  const c = size / 2;
  const scale = (size / 2 - 6) / WORLD.radius;
  ctx.clearRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(c, c, WORLD.radius * scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,10,20,0.85)';
  ctx.fill();

  for (let i = BIOMES.length - 1; i >= 0; i--) {
    const b = BIOMES[i];
    ctx.beginPath();
    if (b.inner === 0) {
      ctx.arc(c, c, b.outer * WORLD.radius * scale, 0, Math.PI * 2);
    } else {
      ctx.arc(c, c, b.outer * WORLD.radius * scale, 0, Math.PI * 2);
      ctx.arc(c, c, b.inner * WORLD.radius * scale, 0, Math.PI * 2, true);
    }
    ctx.fillStyle = b.bg + 'aa';
    ctx.fill();
    ctx.strokeStyle = b.accent + '44';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(c, c, WORLD.radius * scale, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(140,160,255,0.6)';
  ctx.stroke();

  for (const { gate, b } of GATE_RINGS) {
    const rr = b.inner * WORLD.radius * scale;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.arc(c, c, rr, 0, Math.PI * 2);
    ctx.strokeStyle = (state.you && state.you.mass >= gate) ? 'rgba(255,255,255,0.22)' : 'rgba(255,90,110,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = 'rgba(255,70,90,0.9)';
  ctx.shadowColor = 'rgba(255,70,90,0.9)';
  ctx.shadowBlur = 4 * gfxMul();
  for (const pl of state.players.values()) {
    if (pl.id === state.youId || pl.alive === false) continue;
    ctx.beginPath();
    ctx.arc(c + pl.x * scale, c + pl.y * scale, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  const you = state.you;
  if (you && you.alive !== false) {
    ctx.beginPath();
    ctx.arc(c + you.x * scale, c + you.y * scale, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#4de3ff';
    ctx.shadowBlur = 8 * gfxMul();
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}
