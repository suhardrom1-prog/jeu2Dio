import { WORLD, BIOMES, BIOME_GATES, POWERS, DIFFICULTIES, radiusFromMass, SHOT, ESSENCE_FOOD, TENTACLE, TURBO } from '../shared/constants.js';
import { biomeAt, randomPointInBiome, randomSpawnPoint, biomeByArea, randomEssenceBiome } from './map.js';
import * as P from './powers.js';
import { BotManager } from './bots.js';

const FOOD_TARGET = 5100;
const ESSENCE_TARGET = 210;
const TICK_MS = 33;
const SNAP_MS = 50;
const MASS_CAP = 25000;
const EAT_RATIO = 1.25;

let nextId = 1;
const uid = () => nextId++;

export class Game {
  constructor() {
    this.players = new Map();
    this.food = new Map();
    this.essences = new Map();
    this.corpses = new Map();
    this.projectiles = new Map();
    this.pendingChoices = new Map();
    this.events = [];
    this.paused = false;
    this.time = 0;
    this.botManager = new BotManager(this);
    for (let i = 0; i < FOOD_TARGET; i++) this.spawnFood();
    for (let i = 0; i < ESSENCE_TARGET; i++) this.spawnEssence();
  }

  pushEvent(e) {
    this.events.push(e);
  }

  spawnFood(forceBiome) {
    const b = forceBiome || biomeByArea();
    const id = uid();
    this.food.set(id, {
      id, x: 0, y: 0, r: 4 + Math.random() * 3.5,
      color: b.foodColor, value: b.foodValue, biome: b.id,
      phase: Math.random() * Math.PI * 2,
    });
    const p = randomPointInBiome(b);
    Object.assign(this.food.get(id), p);
  }

  spawnEssence() {
    const biome = randomEssenceBiome();
    const powerId = biome.essence;
    const potency = (BIOME_GATES[biome.id] || 0) >= 700 ? 2 : 1;
    const id = uid();
    const p = randomPointInBiome(biome);
    this.essences.set(id, {
      id, ...p, power: powerId, potency, biome: biome.id,
      phase: Math.random() * Math.PI * 2,
    });
  }

  addPlayer(name, difficulty, isBot = false) {
    const spawn = randomSpawnPoint();
    const p = {
      id: uid(), name: (name || 'Organisme').slice(0, 16), isBot,
      x: spawn.x, y: spawn.y, vx: 0, vy: 0,
      mass: 60, hue: Math.floor(Math.random() * 360),
      aim: { x: spawn.x, y: spawn.y },
      dashRequested: false, dashCd: 0, fireHeld: false, fireCd: 0,
      tent: null, tentHeld: false, tentCd: 0,
      shieldCd: 0, poison: 0, alive: true, respawnAt: 0, unlockedGates: {},
      grazeAt: 0, spikesEvtAt: 0, venomEvtAt: 0,
      powers: {}, seed: Math.random() * 100,
      eyeAngle: 0, peakMass: 60, joinedAt: this.time, kills: 0,
      hintShot: false, hintTent: false, hintMax: false,
    };
    P.ensurePowerState(p);
    this.players.set(p.id, p);
    if (isBot) this.botManager.register(p);
    return p;
  }

  removePlayer(id) {
    this.players.delete(id);
    this.pendingChoices.delete(id);
    this.botManager.unregister(id);
  }

  offerChoice(p, powerId, options) {
    this.pendingChoices.set(p.id, {
      power: powerId,
      options: options.map((m) => ({ id: m.id, name: m.name, desc: m.desc })),
      expires: this.time + 8,
    });
  }

  choose(p, powerId, modId) {
    const pending = this.pendingChoices.get(p.id);
    if (!pending || pending.power !== powerId) return;
    const pw = p.powers[powerId];
    const def = POWERS[powerId];
    const mod = def.modifiers.find((m) => m.id === modId);
    if (mod && pw && !pw.mods.includes(mod.id)) pw.mods.push(mod.id);
    this.pendingChoices.delete(p.id);
    this.pushEvent({ type: 'mod', id: p.id, power: powerId, mod: modId, x: p.x, y: p.y });
  }

  respawn(p) {
    const spawn = randomSpawnPoint();
    p.x = spawn.x; p.y = spawn.y; p.vx = 0; p.vy = 0;
    p.mass = 60; p.alive = true; p.poison = 0; p.dashCd = 0; p.shieldCd = 0;
    p.fireCd = 0; p.fireHeld = false;
    p.tent = null; p.tentHeld = false; p.tentCd = 0;
    p.turboUntil = 0; p.turboCd = 0;
    p.grazeAt = 0; p.spikesEvtAt = 0; p.venomEvtAt = 0;
    p.peakMass = 60; p.joinedAt = this.time; p.kills = 0;
    p.hintShot = false; p.hintTent = false; p.hintMax = false;
    for (const id of Object.keys(POWERS)) {
      p.powers[id] = { count: 0, tier: 0, mods: [] };
    }
    this.pendingChoices.delete(p.id);
  }

  maxReachable(p) {
    let maxR = WORLD.radius - 60;
    for (let i = BIOMES.length - 1; i >= 1; i--) {
      const b = BIOMES[i];
      const gate = BIOME_GATES[b.id] || 0;
      if (p.mass < gate && !p.unlockedGates[b.id]) maxR = Math.min(maxR, b.inner * WORLD.radius - 25);
    }
    return Math.max(200, maxR);
  }

  nextGate(mass) {
    let best = Infinity;
    for (const b of BIOMES) {
      const gate = BIOME_GATES[b.id] || 0;
      if (mass < gate && gate < best) best = gate;
    }
    return best === Infinity ? 0 : best;
  }

  baseSpeed(p) {
    const r = radiusFromMass(p.mass);
    return 190 * Math.pow(18 / r, 0.18) * P.turboSpeedMult(p, this.time);
  }

  requestTurbo(p) {
    const tier = P.tierOf(p, 'turbo');
    if (tier === 0 || (p.turboCd && p.turboCd > this.time)) return;
    const pw = p.powers.turbo;
    const dur = TURBO.dur + TURBO.durPerTier * tier;
    p.turboUntil = this.time + dur;
    p.turboCd = this.time + P.turboCd(p);
    this.pushEvent({ type: 'turbo', id: p.id, x: p.x, y: p.y, hue: p.hue });
  }

  tick(dt) {
    if (this.paused) return;
    this.time += dt;
    const organisms = [...this.players.values()].filter((p) => p.alive);

    for (const p of organisms) {
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.shieldCd = Math.max(0, p.shieldCd - dt);
      p.fireCd = Math.max(0, p.fireCd - dt);
      p.tentCd = Math.max(0, p.tentCd - dt);
      const r = radiusFromMass(p.mass);
      const speed = this.baseSpeed(p);

      const growing = p.tent && p.tent.state === 'grow';
      let dx = p.aim.x - p.x, dy = p.aim.y - p.y;
      const d = Math.hypot(dx, dy);
      if (growing) {
        p.vx -= p.vx * Math.min(1, 10 * dt);
        p.vy -= p.vy * Math.min(1, 10 * dt);
      } else if (d > 4) {
        dx /= d; dy /= d;
        const desiredVx = dx * speed, desiredVy = dy * speed;
        const k = 1 - Math.exp(-6 * dt);
        p.vx += (desiredVx - p.vx) * k;
        p.vy += (desiredVy - p.vy) * k;
      } else {
        const k = 1 - Math.exp(-6 * dt);
        p.vx -= p.vx * k; p.vy -= p.vy * k;
      }

      p.dashRequested = false;

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const dist = Math.hypot(p.x, p.y);
      for (let i = 1; i < BIOMES.length; i++) {
        const gate = BIOME_GATES[BIOMES[i].id] || 0;
        if (gate > 0 && p.mass >= gate && !p.unlockedGates[BIOMES[i].id]) {
          p.unlockedGates[BIOMES[i].id] = true;
          this.pushEvent({ type: 'unlock', id: p.id, x: p.x, y: p.y, zone: BIOMES[i].name });
        }
      }
      const maxReach = this.maxReachable(p);
      if (dist > maxReach) {
        const s = maxReach / dist;
        p.x *= s; p.y *= s;
        p.vx *= 0.3; p.vy *= 0.3;
        if (!p.gateMsgAt || this.time - p.gateMsgAt > 1.5) {
          p.gateMsgAt = this.time;
          if (p.isBot && p.ai) p.ai.decideTimer = 0;
          this.pushEvent({
            type: 'gate', id: p.id, x: p.x, y: p.y,
            req: this.nextGate(p.mass),
          });
        }
      }
      const maxDist = WORLD.radius - r * 0.5;
      if (dist > maxDist) {
        const s = maxDist / dist;
        p.x *= s; p.y *= s;
        p.vx *= 0.4; p.vy *= 0.4;
      }

      p.eyeAngle = d > 4 ? Math.atan2(dy, dx) : p.eyeAngle;

      p.mass -= p.mass * 0.0015 * dt;
      p.mass = Math.max(50, Math.min(MASS_CAP, p.mass));
      p.mass += P.regenPerSec(p) * dt;
      if (p.poison > 0) {
        p.mass -= p.poison * 4.5 * dt;
        p.poison = Math.max(0, p.poison - 0.35 * dt);
        p.mass = Math.max(50, p.mass);
        if (p.mass <= 52 && p.poison > 0) p.poison = 0;
      }
      p.peakMass = Math.max(p.peakMass, p.mass);
      if (!p.isBot) {
        if (!p.hintShot && p.mass >= SHOT.minMass) {
          p.hintShot = true;
          this.pushEvent({ type: 'hint', id: p.id, key: 'tir' });
        }
        if (!p.hintTent && p.mass >= TENTACLE.unlockMass) {
          p.hintTent = true;
          this.pushEvent({ type: 'hint', id: p.id, key: 'tent' });
        }
        if (!p.hintMax && p.peakMass >= MASS_CAP - 5) {
          p.hintMax = true;
          this.pushEvent({ type: 'hint', id: p.id, key: 'max' });
        }
      }
    }

    for (const p of organisms) {
      if (p.fireHeld && p.fireCd <= 0 && p.mass >= SHOT.minMass) {
        this.fireShot(p, p.eyeAngle, {});
      }
    }
    this.updateTentacles(organisms, dt);
    this.updateProjectiles(organisms, dt);

    this.applyMagnets(organisms);
    this.eatFood(organisms);
    this.eatEssences(organisms);
    this.absorbCorpses(organisms, dt);
    this.resolveOrganisms(organisms, dt);
    this.botManager.update(dt);

    while (this.food.size < FOOD_TARGET && Math.random() < 0.75) this.spawnFood();
    while (this.essences.size < ESSENCE_TARGET && Math.random() < 0.45) this.spawnEssence();

    for (const [pid, pending] of this.pendingChoices) {
      if (this.time > pending.expires) {
        const p = this.players.get(pid);
        const def = POWERS[pending.power];
        const mod = pending.options[Math.floor(Math.random() * pending.options.length)];
        if (p) this.choose(p, pending.power, mod.id);
        else this.pendingChoices.delete(pid);
      }
    }

    this.botManager.maintain();
  }

  applyMagnets(organisms) {
    for (const p of organisms) {
      const mr = P.magnetRadius(p);
      if (!mr) continue;
      const r = radiusFromMass(p.mass);
      const pullR = mr + r;
      const pullSpeed = 230 + 35 * P.tierOf(p, 'aimant');
      const pull2 = pullR * pullR;
      const stop2 = (r * 0.6) * (r * 0.6);
      for (const f of this.food.values()) {
        const dx = p.x - f.x, dy = p.y - f.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > pull2 || d2 < stop2) continue;
        const d = Math.sqrt(d2);
        const k = Math.min(1, (pullSpeed * 0.016) / d);
        f.x += dx * k;
        f.y += dy * k;
      }
      for (const e of this.essences.values()) {
        const dx = p.x - e.x, dy = p.y - e.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > pull2 || d2 < stop2) continue;
        const d = Math.sqrt(d2);
        const k = Math.min(1, (pullSpeed * 0.010) / d);
        e.x += dx * k;
        e.y += dy * k;
      }
    }
  }

  eatFood(organisms) {
    for (const p of organisms) {
      const r = radiusFromMass(p.mass);
      for (const f of this.food.values()) {
        const dx = f.x - p.x, dy = f.y - p.y;
        if (dx * dx + dy * dy < (r + f.r) * (r + f.r)) {
          this.food.delete(f.id);
          const gain = f.value * (P.hasMod(p, 'aimant', 'compression') ? 1.5 : 1);
          p.mass = Math.min(MASS_CAP, p.mass + gain);
          this.pushEvent({ type: 'eat', id: p.id, x: f.x, y: f.y, color: f.color });
        }
      }
    }
  }

  eatEssences(organisms) {
    for (const p of organisms) {
      const r = radiusFromMass(p.mass);
      for (const e of this.essences.values()) {
        const dx = e.x - p.x, dy = e.y - p.y;
        if (dx * dx + dy * dy < (r * 1.3 + 12) * (r * 1.3 + 12)) {
          this.essences.delete(e.id);
          const foodGain = ESSENCE_FOOD[e.power] || 0;
          if (foodGain > 0) {
            p.mass = Math.min(MASS_CAP, p.mass + foodGain);
            this.pushEvent({ type: 'eat', id: p.id, x: e.x, y: e.y, color: biomeAt(e.x, e.y).foodColor });
          }
          P.addProgress(p, e.power, e.potency, this, p);
          this.pushEvent({
            type: 'essence', id: p.id, power: e.power, potency: e.potency,
            x: e.x, y: e.y, tier: p.powers[e.power].tier,
          });
        }
      }
    }
  }

  fireShot(p, angle, opts = {}) {
    const cost = opts.cost ?? Math.max(SHOT.minCost, p.mass * SHOT.costPct);
    const cd = opts.cd ?? SHOT.cd;
    const dmgMult = opts.dmgMult ?? Math.min(10, SHOT.dmgMult + 0.0025 * p.mass);
    const speed = opts.speed ?? SHOT.speed;
    p.mass -= cost;
    p.fireCd = cd;
    const r = radiusFromMass(p.mass);
    const id = uid();
    this.projectiles.set(id, {
      id, owner: p.id, hue: p.hue,
      x: p.x + Math.cos(angle) * (r + 10),
      y: p.y + Math.sin(angle) * (r + 10),
      vx: Math.cos(angle) * speed + p.vx * 0.3,
      vy: Math.sin(angle) * speed + p.vy * 0.3,
      mass: cost, dmgMult, born: this.time,
    });
    const s = this.projectiles.get(id);
    this.pushEvent({ type: 'shot', id: p.id, x: s.x, y: s.y, hue: p.hue });
  }

  tentRange(p) {
    return TENTACLE.baseRange + TENTACLE.rangePerSqrt * Math.sqrt(p.mass);
  }

  breakTentacle(p, reason, emit = true) {
    if (!p.tent) return;
    const t = p.tent;
    let x = t.tipX, y = t.tipY;
    if (t.state === 'attached') {
      const target = this.players.get(t.targetId);
      if (target) { x = target.x; y = target.y; }
    }
    p.tent = null;
    p.tentCd = TENTACLE.cd;
    if (emit) this.pushEvent({ type: 'tentBreak', id: p.id, x, y, hue: p.hue, reason });
  }

  updateTentacles(organisms, dt) {
    for (const p of organisms) {
      if (p.tent) {
        const t = p.tent;
        if (t.state === 'grow') {
          if (!p.tentHeld) {
            this.breakTentacle(p, 'cancel');
            continue;
          }
          const dx = p.aim.x - p.x, dy = p.aim.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          t.dirX = dx / d; t.dirY = dy / d;
          t.len = Math.min(this.tentRange(p), t.len + TENTACLE.speed * dt);
          t.tipX = p.x + t.dirX * t.len;
          t.tipY = p.y + t.dirY * t.len;
          for (const q of organisms) {
            if (q === p) continue;
            const rr = radiusFromMass(q.mass);
            const dx2 = q.x - t.tipX, dy2 = q.y - t.tipY;
            if (dx2 * dx2 + dy2 * dy2 <= rr * rr) {
              t.state = 'attached';
              t.targetId = q.id;
              t.drainAt = 0;
              this.pushEvent({ type: 'tentAttach', id: p.id, targetId: q.id, x: q.x, y: q.y, hue: p.hue });
              break;
            }
          }
        } else {
          const target = this.players.get(t.targetId);
          if (!target || !target.alive) {
            this.breakTentacle(p, 'gone');
            continue;
          }
          if (Math.hypot(p.x - target.x, p.y - target.y) > this.tentRange(p)) {
            this.breakTentacle(p, 'far');
            continue;
          }
          const rate = TENTACLE.drainRate + target.mass * TENTACLE.drainMassPct;
          const drained = Math.min(target.mass - 50, rate * dt);
          if (drained > 0) {
            target.mass -= drained;
            p.mass = Math.min(MASS_CAP, p.mass + drained * TENTACLE.drainPct);
            p.peakMass = Math.max(p.peakMass, p.mass);
            if (this.time - (t.drainAt || 0) > 0.3) {
              t.drainAt = this.time;
              this.pushEvent({
                type: 'tentDrain', id: p.id, targetId: target.id,
                x: target.x, y: target.y, dmg: Math.round(drained),
              });
            }
            if (target.mass <= 50.5) {
              this.finalizeKill(p, target);
              this.breakTentacle(p, 'kill', false);
              continue;
            }
          }
        }
      } else if (p.tentHeld && p.tentCd <= 0 && p.mass >= TENTACLE.unlockMass) {
        p.tent = { state: 'grow', len: 8, tipX: p.x, tipY: p.y, dirX: 0, dirY: 0, targetId: null };
        this.pushEvent({ type: 'tentStart', id: p.id, x: p.x, y: p.y, hue: p.hue });
      }
    }
  }

  updateProjectiles(organisms, dt) {
    for (const s of this.projectiles.values()) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 0.4 * dt;
      s.vy *= 1 - 0.4 * dt;
      if (this.time - s.born >= SHOT.life || Math.hypot(s.x, s.y) > WORLD.radius - 20) {
        this.shatterShot(s);
        continue;
      }
      const owner = this.players.get(s.owner);
      if (owner && !owner.isBot) {
        let best = null, bestD = 620;
        const sp = Math.hypot(s.vx, s.vy) || 1;
        for (const p of organisms) {
          if (p.id === s.owner || !p.alive) continue;
          const dx = p.x - s.x, dy = p.y - s.y;
          const d = Math.hypot(dx, dy) || 1;
          if ((dx * s.vx + dy * s.vy) / (d * sp) < 0.82) continue;
          if (d < bestD) { best = { x: dx / d, y: dy / d }; bestD = d; }
        }
        if (best) {
          const speed = Math.hypot(s.vx, s.vy);
          const curA = Math.atan2(s.vy, s.vx);
          const tgtA = Math.atan2(best.y, best.x);
          let da = tgtA - curA;
          while (da > Math.PI) da -= 2 * Math.PI;
          while (da < -Math.PI) da += 2 * Math.PI;
          const turn = Math.max(-2.2 * dt, Math.min(2.2 * dt, da));
          const na = curA + turn;
          s.vx = Math.cos(na) * speed;
          s.vy = Math.sin(na) * speed;
        }
      }
      for (const p of organisms) {
        if (p.id === s.owner || !p.alive) continue;
        const rr = radiusFromMass(p.mass) + 7;
        const dx = p.x - s.x, dy = p.y - s.y;
        if (dx * dx + dy * dy > rr * rr) continue;
        const dmg = s.mass * s.dmgMult;
        this.pushEvent({ type: 'shotHit', id: p.id, ownerId: s.owner, x: s.x, y: s.y, hue: s.hue, dmg: Math.round(dmg) });
        this.projectiles.delete(s.id);
        if (owner && p.mass - dmg <= 55) {
          this.finalizeKill(owner, p);
        } else {
          p.mass = Math.max(55, p.mass - dmg);
        }
        break;
      }
    }
  }

  shatterShot(s) {
    this.projectiles.delete(s.id);
    const n = Math.max(2, Math.min(6, Math.round(s.mass / 6)));
    const value = Math.max(2, Math.round((s.mass * 0.7) / n));
    const biome = biomeAt(s.x, s.y);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * 40;
      const id = uid();
      this.food.set(id, {
        id, x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d,
        r: 4 + Math.random() * 3, color: biome.foodColor,
        value, biome: biome.id, phase: Math.random() * Math.PI * 2,
      });
    }
  }

  contactDrain(killer, victim, dt, gentle = false) {
    if (!gentle && P.hasMod(victim, 'regen', 'carapace') && victim.shieldCd <= 0) {
      victim.mass = Math.max(50, victim.mass * 0.35);
      victim.shieldCd = 20;
      const a = Math.atan2(victim.y - killer.y, victim.x - killer.x);
      killer.vx += Math.cos(a) * 500; killer.vy += Math.sin(a) * 500;
      this.pushEvent({ type: 'shield', id: victim.id, x: victim.x, y: victim.y });
      return;
    }
    const rate = gentle ? 14 + victim.mass * 0.1 : 40 + victim.mass * 0.5;
    const drained = Math.min(victim.mass - 50, rate * dt);
    if (drained > 0) {
      victim.mass -= drained;
      let gain = drained * 0.65;
      killer.mass = Math.min(MASS_CAP, killer.mass + gain);
      const refl = P.reflect(victim);
      if (refl > 0) {
        killer.mass = Math.max(50, killer.mass - drained * refl);
        if (!victim.spikesEvtAt || this.time - victim.spikesEvtAt > 0.5) {
          victim.spikesEvtAt = this.time;
          this.pushEvent({ type: 'spikes', id: victim.id, killerId: killer.id, x: victim.x, y: victim.y, hue: victim.hue });
        }
      }
      if (P.hasMod(victim, 'epines', 'venin')) {
        killer.poison += (1 + P.tierOf(victim, 'epines') * 0.5) * dt;
        if (!victim.venomEvtAt || this.time - victim.venomEvtAt > 1.2) {
          victim.venomEvtAt = this.time;
          this.pushEvent({ type: 'venom', id: killer.id, x: victim.x, y: victim.y });
        }
      }
    }
    if (!victim.grazeAt || this.time - victim.grazeAt > 0.35) {
      victim.grazeAt = this.time;
      this.pushEvent({ type: 'graze', id: victim.id, killerId: killer.id, x: victim.x, y: victim.y, hue: victim.hue });
    }
    if (victim.mass <= 50.5) this.finalizeKill(killer, victim);
  }

  spawnCorpse(victim) {
    const id = uid();
    this.corpses.set(id, {
      id, x: victim.x, y: victim.y, hue: victim.hue, seed: victim.seed,
      name: victim.name, mass: victim.mass,
      r: radiusFromMass(victim.mass) * 0.9,
      born: this.time, absorbAt: 0,
    });
  }

  absorbCorpses(organisms, dt) {
    for (const c of this.corpses.values()) {
      if (this.time - c.born > 90) {
        this.corpses.delete(c.id);
        continue;
      }
      for (const p of organisms) {
        if (c.mass <= 1) break;
        const r = radiusFromMass(p.mass);
        const dx = p.x - c.x, dy = p.y - c.y;
        const reach = r + c.r;
        if (dx * dx + dy * dy > reach * reach) continue;
        const rate = 10 + c.mass * 0.06;
        const drained = Math.min(c.mass, rate * dt);
        c.mass -= drained;
        p.mass = Math.min(MASS_CAP, p.mass + drained);
        if (this.time - c.absorbAt > 0.22) {
          c.absorbAt = this.time;
          this.pushEvent({
            type: 'absorb', id: p.id, corpseId: c.id,
            x: c.x, y: c.y, hue: c.hue, mass: Math.round(c.mass),
          });
        }
      }
      if (c.mass <= 1) {
        this.corpses.delete(c.id);
      } else {
        c.r = radiusFromMass(c.mass) * 0.9;
      }
    }
  }

  finalizeKill(killer, victim) {
    killer.kills += 1;
    const loot = victim.mass;
    this.spawnCorpse(victim);
    victim.alive = false;
    victim.survivedAt = this.time;
    victim.respawnAt = this.time + (victim.isBot ? 25 : 0);
    this.pushEvent({
      type: 'kill', killerId: killer.id, victimId: victim.id,
      killerName: killer.name, victimName: victim.name, x: victim.x, y: victim.y,
      hue: victim.hue, size: radiusFromMass(victim.mass),
      mass: Math.round(victim.mass), loot: Math.round(loot),
    });
  }

  resolveOrganisms(organisms, dt) {
    for (let i = 0; i < organisms.length; i++) {
      for (let j = i + 1; j < organisms.length; j++) {
        const a = organisms[i], b = organisms[j];
        const ra = radiusFromMass(a.mass), rb = radiusFromMass(b.mass);
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minD = ra + rb;
        if (dist >= minD) continue;

        if (a.mass > b.mass * EAT_RATIO) {
          this.contactDrain(a, b, dt);
        } else if (b.mass > a.mass * EAT_RATIO) {
          this.contactDrain(b, a, dt);
        } else if (a.mass * 1.06 < b.mass || b.mass * 1.06 < a.mass) {
          const big = a.mass >= b.mass ? a : b;
          const small = a.mass >= b.mass ? b : a;
          this.contactDrain(big, small, dt, true);
        } else {
          const overlap = (minD - dist) / 2;
          const nx = dx / dist, ny = dy / dist;
          a.x -= nx * overlap * 0.6; a.y -= ny * overlap * 0.6;
          b.x += nx * overlap * 0.6; b.y += ny * overlap * 0.6;
          const push = 140 * 0.5;
          a.vx -= nx * push; a.vy -= ny * push;
          b.vx += nx * push; b.vy += ny * push;
        }
      }
    }
  }

  leaderboard() {
    const list = [...this.players.values()]
      .filter((p) => p.alive)
      .map((p) => ({ id: p.id, name: p.name, mass: Math.round(p.mass), tierSum: P.tierSum(p), isBot: p.isBot }))
      .sort((a, b) => b.mass - a.mass)
      .slice(0, 8);
    return list;
  }

  visibleList(me) {
    const list = [];
    const FAR = 2400;
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      const isMe = p.id === me.id;
      const dx = p.x - me.x, dy = p.y - me.y;
      if (!isMe && dx * dx + dy * dy > FAR * FAR) {
        list.push({ id: p.id, x: Math.round(p.x), y: Math.round(p.y), far: true });
        continue;
      }
      const orbs = [];
      for (const powerId of Object.keys(POWERS)) {
        const pw = p.powers[powerId];
        if (pw && pw.tier > 0) orbs.push({ id: powerId, tier: pw.tier });
      }
      const tent = p.tent ? {
        st: p.tent.state === 'grow' ? 0 : 1,
        tx: Math.round(p.tent.tipX), ty: Math.round(p.tent.tipY),
        tgt: p.tent.state === 'attached' ? p.tent.targetId : undefined,
      } : undefined;
      list.push({
        id: p.id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx), vy: Math.round(p.vy),
        r: Math.round(radiusFromMass(p.mass) * 10) / 10,
        hue: p.hue, name: p.name, mass: Math.round(p.mass),
        eye: Math.round(p.eyeAngle * 100) / 100,
        kills: p.kills, turbo: this.time < (p.turboUntil || 0),
        orbs, poison: p.poison > 0, seed: p.seed, isBot: p.isBot, tent,
      });
    }
    return list;
  }

  snapshotFor(me, client) {
    const inRange = (e, range) => {
      const dx = e.x - me.x, dy = e.y - me.y;
      return dx * dx + dy * dy < range * range;
    };
    const VIEW = 1800;
    const food = [];
    for (const f of this.food.values()) {
      if (inRange(f, VIEW)) food.push({ id: f.id, x: Math.round(f.x), y: Math.round(f.y), r: f.r, color: f.color });
    }
    const essences = [];
    for (const e of this.essences.values()) {
      if (inRange(e, VIEW + 400)) essences.push({ id: e.id, x: Math.round(e.x), y: Math.round(e.y), power: e.power, potency: e.potency });
    }
    const shots = [];
    for (const s of this.projectiles.values()) {
      if (inRange(s, VIEW)) shots.push({ id: s.id, x: Math.round(s.x), y: Math.round(s.y), r: Math.round((6 + Math.sqrt(s.mass)) * 10) / 10, hue: s.hue });
    }
    const corpses = [];
    for (const c of this.corpses.values()) {
      if (inRange(c, VIEW + 600)) corpses.push({
        id: c.id, x: Math.round(c.x), y: Math.round(c.y),
        r: Math.round(c.r * 10) / 10, hue: c.hue, seed: c.seed,
        mass: Math.round(c.mass),
      });
    }
    const pending = this.pendingChoices.get(me.id) || null;
    return {
      t: this.time,
      you: {
        id: me.id, x: me.x, y: me.y, vx: me.vx, vy: me.vy,
        r: Math.round(radiusFromMass(me.mass) * 10) / 10,
        mass: Math.round(me.mass), hue: me.hue, alive: me.alive,
        dashCd: me.dashCd, shieldCd: me.shieldCd, poison: Math.round(me.poison * 10) / 10,
        turboCd: Math.max(0, Math.round(((me.turboCd || 0) - this.time) * 10) / 10),
        kills: me.kills, peak: Math.round(me.peakMass),
        survived: Math.round(me.alive ? this.time - me.joinedAt : me.survivedAt - me.joinedAt || 0),
        orbs: Object.keys(POWERS).map((id) => ({ id, ...me.powers[id] })),
        seed: me.seed,
        tent: me.tent ? {
          st: me.tent.state === 'grow' ? 0 : 1,
          tx: Math.round(me.tent.tipX), ty: Math.round(me.tent.tipY),
          tgt: me.tent.state === 'attached' ? me.tent.targetId : undefined,
          range: Math.round(this.tentRange(me)),
        } : null,
      },
      players: this.visibleList(me),
      food, essences, shots, corpses,
      events: client.unsentEvents.splice(0, client.unsentEvents.length),
      leaderboard: this.leaderboard(),
      pending,
      counts: { players: [...this.players.values()].filter((p) => p.alive).length },
    };
  }
}

export { TICK_MS, SNAP_MS, DIFFICULTIES, FOOD_TARGET };
