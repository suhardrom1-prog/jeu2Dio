import { POWERS, tierFromCount } from '../shared/constants.js';

export function tierOf(p, powerId) {
  const pw = p.powers[powerId];
  return pw ? pw.tier : 0;
}

export function magnetRadius(p) {
  const pw = p.powers.aimant;
  if (!pw || pw.tier === 0) return 0;
  let r = 60 + 28 * pw.tier;
  if (pw.mods.includes('geant')) r *= 1.35;
  return r;
}

export function camoAlpha(p) {
  const pw = p.powers.camouflage;
  if (!pw || pw.tier === 0) return 1;
  let a = 1 - 0.16 * pw.tier;
  if (pw.mods.includes('ombre')) a -= 0.1;
  return Math.max(0.3, a);
}

export function effectiveAlpha(p) {
  let a = camoAlpha(p);
  if (a < 0.6 && magnetRadius(p) > 0) a = 0.6;
  return a;
}

export function reflect(p) {
  const pw = p.powers.epines;
  if (!pw || pw.tier === 0) return 0;
  let r = 0.1 * pw.tier;
  if (pw.mods.includes('barbeles')) r += 0.06;
  return Math.min(0.85, r);
}

export function regenPerSec(p) {
  const pw = p.powers.regen;
  if (!pw || pw.tier === 0) return 0;
  let r = 1.5 * pw.tier;
  if (pw.mods.includes('symbiose')) r *= 1.7;
  return r;
}

export function hasMod(p, powerId, modId) {
  const pw = p.powers[powerId];
  return !!(pw && pw.mods.includes(modId));
}

export function tierSum(p) {
  let s = 0;
  for (const id of Object.keys(POWERS)) s += tierOf(p, id);
  return s;
}

export function ensurePowerState(p) {
  if (!p.powers) p.powers = {};
  for (const id of Object.keys(POWERS)) {
    if (!p.powers[id]) p.powers[id] = { count: 0, tier: 0, mods: [] };
  }
}

export function addProgress(p, powerId, amount, game, entity) {
  ensurePowerState(p);
  const pw = p.powers[powerId];
  const before = pw.tier;
  pw.count += amount;
  pw.tier = tierFromCount(POWERS[powerId].tiers, pw.count);
  if (pw.tier > before) {
    const def = POWERS[powerId];
    const available = def.modifiers.filter((m) => !pw.mods.includes(m.id));
    if (pw.tier >= 2 && available.length > 0) {
      if (entity && entity.isBot) {
        pw.mods.push(available[Math.floor(Math.random() * available.length)].id);
      } else if (game) {
        game.offerChoice(p, powerId, available);
      }
    }
    if (game && entity) {
      game.pushEvent({ type: 'tierup', id: entity.id, power: powerId, tier: pw.tier, x: entity.x, y: entity.y });
    }
  }
}
