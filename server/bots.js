import { POWERS, DIFFICULTIES, WORLD, BIOMES, BIOME_GATES, radiusFromMass, tierFromCount } from '../shared/constants.js';
import { biomeAt, randomPointInBiome } from './map.js';
import * as P from './powers.js';

const BOT_NAMES = ['Myxo', 'Zwap', 'Kloro', 'Blorp', 'Nibbla', 'Gloop', 'Vex', 'Munchy', 'Spor', 'Wiggle', 'Ooze', 'Fungo', 'Slurp', 'Plank', 'Mitzy', 'Bubule', 'Krill', 'Amo', 'Nova', 'Pyxo', 'Glout', 'Zubi', 'Vorax', 'Cili'];

const BOSS = {
  name: 'LÉVIATHAN',
  mass: 6000,
  cap: 9000,
  hue: 355,
  firstAt: 20,
  respawnDelay: 60,
  diff: { label: 'Boss', react: 0.35, aggro: 1, predict: 0.9, dodge: 0.15, scale: 1.5 },
};



function accessibleHome(bot) {
  const home = bot.ai.homeBiome;
  if (bot.mass >= (BIOME_GATES[home.id] || 0)) return home;
  return biomeAt(bot.x, bot.y);
}

function clampGoal(bot, goal) {
  const home = bot.ai.homeBiome;
  const rIn = home.inner * WORLD.radius + 60;
  const rOut = home.outer * WORLD.radius - 60;
  const d = Math.hypot(goal.x, goal.y) || 1;
  const c = Math.max(rIn, Math.min(rOut, d));
  const s = c / d;
  goal.x *= s;
  goal.y *= s;
  return goal;
}

export class BotManager {
  constructor(game) {
    this.game = game;
    this.difficulty = 'normal';
    this.desired = 25;
    this.trickleTimer = 0;
    this.bossNextAt = BOSS.firstAt;
  }

  register(bot) {
    bot.ai = {
      diff: DIFFICULTIES[this.difficulty],
      state: 'farm',
      targetId: null,
      goal: { x: bot.x, y: bot.y },
      decideTimer: Math.random() * 1,
      homeBiome: (bot.ai && bot.ai.homeBiome) || this.pickHomeBiome(),
      power: null,
    };
    bot.ai.power = bot.ai.homeBiome.essence || null;
  }

  zoneMassCap(bot) {
    const home = bot.ai.homeBiome;
    const i = BIOMES.indexOf(home);
    const next = BIOMES[i + 1];
    if (!next) return 7000;
    const gate = BIOME_GATES[next.id];
    if (!gate) return 7000;
    return Math.round(gate * 1.4);
  }

  pickHomeBiome() {
    const counts = new Array(BIOMES.length).fill(0);
    for (const p of this.game.players.values()) {
      if (p.isBot && p.ai && p.alive) counts[BIOMES.indexOf(p.ai.homeBiome)]++;
    }
    let best = 0;
    for (let i = 1; i < counts.length; i++) {
      if (counts[i] < counts[best] || (counts[i] === counts[best] && Math.random() < 0.5)) best = i;
    }
    return BIOMES[best];
  }

  unregister(id) {}

  setDifficulty(d) {
    if (!DIFFICULTIES[d]) return;
    this.difficulty = d;
    for (const bot of this.game.players.values()) {
      if (bot.isBot && bot.ai) bot.ai.diff = DIFFICULTIES[d];
    }
  }

  strongestHuman() {
    let best = null;
    for (const p of this.game.players.values()) {
      if (!p.isBot && p.alive && (!best || p.mass > best.mass)) best = p;
    }
    return best;
  }

  spawnBoss() {
    const boss = this.game.addPlayer(BOSS.name, null, true);
    boss.isBoss = true;
    boss.hue = BOSS.hue;
    this.register(boss);
    boss.ai.homeBiome = BIOMES[BIOMES.length - 1];
    boss.ai.power = null;
    boss.ai.diff = BOSS.diff;
    this.placeInHome(boss);
    boss.mass = BOSS.mass;
    boss.peakMass = BOSS.mass;
    return boss;
  }

  ensureBoss() {
    let boss = null;
    for (const p of this.game.players.values()) {
      if (p.isBoss) { boss = p; break; }
    }
    if (boss) {
      if (!boss.alive) {
        if (this.game.time >= boss.respawnAt + (BOSS.respawnDelay - 25)) {
          this.game.respawn(boss);
          this.register(boss);
          boss.ai.homeBiome = BIOMES[BIOMES.length - 1];
          boss.ai.power = null;
          boss.ai.diff = BOSS.diff;
          this.placeInHome(boss);
          boss.mass = BOSS.mass;
          boss.peakMass = BOSS.mass;
        }
      } else if (boss.mass > BOSS.cap) {
        boss.mass = BOSS.cap;
      }
      return;
    }
    if (this.game.time >= this.bossNextAt) this.spawnBoss();
  }

  maintain() {
    this.ensureBoss();
    const alive = [...this.game.players.values()].filter((p) => p.isBot && !p.isBoss && p.alive);
    const dead = [...this.game.players.values()].filter((p) => p.isBot && !p.isBoss && !p.alive);
    for (const bot of dead) {
      if (this.game.time >= bot.respawnAt && alive.length + dead.length <= this.desired) {
        const kept = Object.fromEntries(
          Object.entries(bot.powers).map(([k, v]) => [k, Math.floor(v.count * 0.12)])
        );
        this.game.respawn(bot);
        for (const id of Object.keys(kept)) bot.powers[id].count = kept[id];
        this.recomputeTiers(bot);
        this.register(bot);
        this.placeInHome(bot);
      }
    }
    if (alive.length + dead.length < this.desired && Math.random() < 0.05) {
      this.spawnBot();
    }
  }

  recomputeTiers(bot) {
    for (const id of Object.keys(POWERS)) {
      const pw = bot.powers[id];
      pw.tier = tierFromCount(POWERS[id].tiers, pw.count);
    }
  }

  placeInHome(bot) {
    const home = bot.ai.homeBiome;
    const gate = BIOME_GATES[home.id] || 0;
    const spot = randomPointInBiome(home);
    bot.x = spot.x;
    bot.y = spot.y;
    bot.vx = 0; bot.vy = 0;
    bot.mass = Math.max(60, gate);
    bot.aim.x = spot.x; bot.aim.y = spot.y;
    bot.ai.goal = { x: spot.x, y: spot.y };
  }

  spawnBot() {
    const used = new Set([...this.game.players.values()].map((p) => p.name));
    const pool = BOT_NAMES.filter((n) => !used.has(n));
    const name = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'Bot-' + Math.floor(Math.random() * 999);
    const bot = this.game.addPlayer(name, null, true);
    this.placeInHome(bot);
    return bot;
  }

  update(dt) {
    const game = this.game;
    const human = this.strongestHuman();
    const playerTierSum = human ? P.tierSum(human) : 4;
    const targetTierSum = Math.min(28, (2 + playerTierSum * 0.7) * (human ? DIFFICULTIES[this.difficulty].scale : 1));

    this.trickleTimer -= dt;
    if (this.trickleTimer <= 0) {
      this.trickleTimer = 0.8;
      for (const bot of game.players.values()) {
        if (!bot.isBot || !bot.alive || !bot.ai || bot.isBoss) continue;
        const refMass = human ? human.mass : 300;
        const targetMass = refMass * (0.45 + 0.3 * bot.ai.diff.scale) * (0.7 + Math.random() * 0.6);
        const minZone = Math.max(60, BIOME_GATES[bot.ai.homeBiome.id] || 0);
        const cap = Math.max(minZone, Math.min(this.zoneMassCap(bot), targetMass));
        if (bot.mass > cap) bot.mass = cap;
        if (P.tierSum(bot) < targetTierSum && Math.random() < 0.6) {
          if (bot.ai.power && bot.mass <= cap) P.addProgress(bot, bot.ai.power, 1, null, bot);
        }
        if (bot.mass < Math.min(targetMass, cap) * 0.6 && Math.random() < 0.5) {
          bot.mass = Math.min(targetMass, cap, bot.mass + 30);
        }
        const current = biomeAt(bot.x, bot.y);
        if (current.id !== bot.ai.homeBiome.id && Math.random() < 0.35) {
          bot.ai.goal = clampGoal(bot, randomPointInBiome(bot.ai.homeBiome));
          bot.ai.state = 'farm';
        }
      }
    }

    const organisms = [...game.players.values()].filter((p) => p.alive);
    for (const bot of game.players.values()) {
      if (!bot.isBot || !bot.alive || !bot.ai) continue;
      const ai = bot.ai;
      ai.decideTimer -= dt;

      if (ai.state === 'hunt' && ai.targetId) {
        const prey = game.players.get(ai.targetId);
        if (!prey || !prey.alive || bot.mass < prey.mass * 1.08) {
          ai.state = 'farm'; ai.targetId = null;
        } else if (biomeAt(prey.x, prey.y).id !== bot.ai.homeBiome.id) {
          ai.state = 'farm'; ai.targetId = null;
        } else {
          const d = Math.hypot(prey.x - bot.x, prey.y - bot.y);
          const t = (d / this.baseSpeed(bot)) * ai.diff.predict;
          bot.aim.x = prey.x + prey.vx * t;
          bot.aim.y = prey.y + prey.vy * t;
          if (d > 240 && d < 820 && bot.fireCd <= 0 && Math.random() < ai.diff.aggro * 0.6) {
            const ang = Math.atan2(prey.y - bot.y, prey.x - bot.x) + (Math.random() - 0.5) * 0.45;
            this.game.fireShot(bot, ang, {
              cost: Math.max(10, bot.mass * 0.02),
              cd: 2.8 + Math.random() * 1.6,
              dmgMult: 1.4,
              speed: 620,
            });
          }
        }
      }

      if (ai.decideTimer <= 0) {
        ai.decideTimer = ai.diff.react * (0.7 + Math.random() * 0.6);
        this.decide(bot, organisms);
      }

      if (ai.state === 'farm' || ai.state === 'flee') {
        const d = Math.hypot(ai.goal.x - bot.x, ai.goal.y - bot.y);
        if (d < 60) this.pickFarmGoal(bot);
        else {
          bot.aim.x = ai.goal.x; bot.aim.y = ai.goal.y;
        }
      }
    }
  }

  baseSpeed(p) {
    const r = radiusFromMass(p.mass);
    return 190 * Math.pow(18 / r, 0.18);
  }

  decide(bot, organisms) {
    const ai = bot.ai;
    const vision = 500 + 500 * ai.diff.dodge;
    let threat = null, threatD = Infinity;
    let prey = null, preyD = Infinity;

    for (const other of organisms) {
      if (other === bot) continue;
      if (biomeAt(other.x, other.y).id !== ai.homeBiome.id) continue;
      if (other.isBot && ai.diff.aggro < 0.4 && Math.random() < 0.5) continue;
      const d = Math.hypot(other.x - bot.x, other.y - bot.y);
      if (d > vision) continue;
      if (other.mass > bot.mass * 1.5 && d < threatD) { threat = other; threatD = d; }
      if (bot.mass > other.mass * 1.08 && d < preyD) { prey = other; preyD = d; }
    }

    if (threat && threatD < vision * 0.5 && Math.random() < 0.08 + ai.diff.dodge * 0.15) {
      ai.state = 'flee';
      const a = Math.atan2(bot.y - threat.y, bot.x - threat.x) + (Math.random() - 0.5) * 0.8;
      const fleeDist = 500;
      ai.goal.x = bot.x + Math.cos(a) * fleeDist;
      ai.goal.y = bot.y + Math.sin(a) * fleeDist;
      clampGoal(bot, ai.goal);
      const dist = Math.hypot(ai.goal.x, ai.goal.y);
      if (dist > WORLD.radius - 120) {
        ai.goal.x *= (WORLD.radius - 200) / dist;
        ai.goal.y *= (WORLD.radius - 200) / dist;
      }
      return;
    }

    if (prey && Math.random() < ai.diff.aggro) {
      ai.state = 'hunt';
      ai.targetId = prey.id;
      return;
    }

    this.pickFarmGoal(bot);
    ai.state = 'farm';
  }

  pickFarmGoal(bot) {
    const ai = bot.ai;
    const game = this.game;
    const home = accessibleHome(bot);

    if (Math.random() < 0.65) {
      let best = null, bestD = 2400;
      for (const e of game.essences.values()) {
        const b = biomeAt(e.x, e.y);
        if (b.id !== home.id) continue;
        const d = Math.hypot(e.x - bot.x, e.y - bot.y);
        if (d < bestD) { best = e; bestD = d; }
      }
      if (best) {
        ai.goal = { x: best.x, y: best.y };
        return;
      }
      ai.goal = clampGoal(bot, randomPointInBiome(home));
      return;
    }

    let bestEssence = null, bestD = 1100;
    for (const e of game.essences.values()) {
      const d = Math.hypot(e.x - bot.x, e.y - bot.y);
      const preferred = e.power === biomeAt(bot.x, bot.y).essence ? 0.6 : 1;
      if (d * preferred < bestD) { bestEssence = e; bestD = d * preferred; }
    }
    if (bestEssence && Math.random() < 0.75) {
      ai.goal = clampGoal(bot, { x: bestEssence.x, y: bestEssence.y });
      return;
    }
    let bestFood = null, bestFD = 700;
    for (const f of game.food.values()) {
      const d = Math.hypot(f.x - bot.x, f.y - bot.y);
      if (d < bestFD) { bestFood = f; bestFD = d; }
    }
    if (bestFood) {
      ai.goal = clampGoal(bot, { x: bestFood.x, y: bestFood.y });
    } else {
      const p = randomPointInBiome(biomeAt(bot.x, bot.y));
      ai.goal = clampGoal(bot, p);
    }
    ai.state = 'farm';
  }
}
