export const WORLD = { radius: 9500 };

export const BIOMES = [
  { id: 'berceau', name: 'Le Berceau', inner: 0.0, outer: 0.22, bg: '#0d2b3d', accent: '#4de3ff', foodColor: '#9de8ff', foodValue: 3, essence: null },
  { id: 'recif', name: 'Récif de Corail', inner: 0.22, outer: 0.55, bg: '#0e2b28', accent: '#3ddbb8', foodColor: '#9df0dd', foodValue: 4, essence: 'turbo' },
  { id: 'fosse', name: 'Fosse Thermale', inner: 0.55, outer: 0.78, bg: '#33160d', accent: '#ff7a45', foodColor: '#ffb08a', foodValue: 6, essence: 'epines' },
  { id: 'glacier', name: 'Glacier Gelé', inner: 0.78, outer: 0.92, bg: '#0d2135', accent: '#7fd6ff', foodColor: '#bfeaff', foodValue: 8, essence: 'regen' },
  { id: 'courants', name: 'Les Courants', inner: 0.92, outer: 1.0, bg: '#2b2410', accent: '#ffd76b', foodColor: '#ffe9a8', foodValue: 12, essence: 'aimant' },
];

export const POWERS = {
  aimant: {
    name: 'Aimant', color: '#ffd76b', glyph: '◎', tiers: [1, 3, 6, 10, 15],
    modifiers: [
      { id: 'geant', name: 'Aimant géant', desc: 'Rayon d\'attraction nettement renforcé' },
      { id: 'compression', name: 'Compression', desc: 'La nourriture attirée vaut +50%' },
    ],
  },
  turbo: {
    name: 'Turbo', color: '#b06bff', glyph: '⚡', tiers: [1, 3, 6, 10, 15],
    modifiers: [
      { id: 'fusee', name: 'Fusée', desc: 'Accélération nettement renforcée' },
      { id: 'recharge', name: 'Recharge', desc: 'Récupération de Turbo accélérée' },
    ],
  },
  epines: {
    name: 'Épines', color: '#ff8a3d', glyph: '✳', tiers: [1, 3, 6, 10, 15],
    modifiers: [
      { id: 'barbeles', name: 'Barbelés', desc: 'Renvoi de dégâts renforcé' },
      { id: 'venin', name: 'Venin', desc: 'Contact : ton agresseur s\'empoisonne' },
    ],
  },
  regen: {
    name: 'Régénération', color: '#4dff9e', glyph: '✚', tiers: [1, 3, 6, 10, 15],
    modifiers: [
      { id: 'symbiose', name: 'Symbiose', desc: 'Régénération accélérée' },
      { id: 'carapace', name: 'Carapace', desc: 'Encaisse un coup fatal (20 s de recharge)' },
    ],
  },
};

export const TIERS = ['I', 'II', 'III', 'IV', 'V'];

export const BIOME_GATES = { recif: 350, fosse: 800, glacier: 1800, courants: 3500 };

export const SHOT = { minMass: 150, minCost: 7, cd: 0.45, speed: 700, life: 1.3, dmgMult: 2, costPct: 0.015 };

export const TENTACLE = {
  unlockMass: 700,
  speed: 950,
  baseRange: 500,
  rangePerSqrt: 4,
  drainRate: 8,
  drainMassPct: 0.3,
  drainPct: 0.8,
  cd: 1.5,
};

export const ESSENCE_FOOD = { turbo: 30, epines: 39, regen: 51, aimant: 66 };

export const TURBO = { speedMult: 0.15, baseMult: 1.6, dur: 2, durPerTier: 0.2, cd: 12, cdPerTier: 0.6, cdMin: 6 };

export const BIOME_MASS_CAP = { berceau: 250, recif: 600, fosse: 1400, glacier: 3000, courants: Infinity };

export const DIFFICULTIES = {
  facile: { label: 'Facile', react: 1.3, aggro: 0.25, predict: 0.0, dodge: 0.15, scale: 0.55 },
  normal: { label: 'Normal', react: 0.8, aggro: 0.45, predict: 0.35, dodge: 0.4, scale: 0.8 },
  difficile: { label: 'Difficile', react: 0.45, aggro: 0.65, predict: 0.6, dodge: 0.65, scale: 1.0 },
  cauchemar: { label: 'Cauchemar', react: 0.22, aggro: 0.85, predict: 0.85, dodge: 0.9, scale: 1.15 },
};

export function tierFromCount(tiers, count) {
  let tier = 0;
  for (let i = 0; i < tiers.length; i++) if (count >= tiers[i]) tier = i + 1;
  return tier;
}

export function radiusFromMass(mass) {
  return 14 + 1.9 * Math.sqrt(mass);
}
