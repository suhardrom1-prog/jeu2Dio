export const WORLD = { radius: 7600 };

export const BIOMES = [
  { id: 'noyau', name: 'Le Noyau', inner: 0.0, outer: 0.18, bg: '#2b0f33', accent: '#ff5ce1', foodColor: '#ff9df0', foodValue: 8, essence: 'any' },
  { id: 'glacier', name: 'Glacier Gelé', inner: 0.18, outer: 0.45, bg: '#0d2135', accent: '#7fd6ff', foodColor: '#bfeaff', foodValue: 2, essence: 'regen' },
  { id: 'fosse', name: 'Fosse Thermale', inner: 0.45, outer: 0.70, bg: '#33160d', accent: '#ff7a45', foodColor: '#ffb08a', foodValue: 2, essence: 'epines' },
  { id: 'recif', name: 'Récif de Corail', inner: 0.70, outer: 0.88, bg: '#0e2b28', accent: '#3ddbb8', foodColor: '#9df0dd', foodValue: 2, essence: 'camouflage' },
  { id: 'bordure', name: 'La Bordure', inner: 0.88, outer: 1.0, bg: '#132a10', accent: '#8fe36b', foodColor: '#c8f0a8', foodValue: 2, essence: 'aimant' },
];

export const POWERS = {
  aimant: {
    name: 'Aimant', color: '#ffd76b', glyph: '◎', tiers: [1, 3, 6, 10, 15],
    modifiers: [
      { id: 'geant', name: 'Aimant géant', desc: 'Rayon d\'attraction nettement renforcé' },
      { id: 'compression', name: 'Compression', desc: 'La nourriture attirée vaut +50%' },
    ],
  },
  camouflage: {
    name: 'Camouflage', color: '#b06bff', glyph: '◌', tiers: [1, 3, 6, 10, 15],
    modifiers: [
      { id: 'ombre', name: 'Ombre', desc: 'Invisibilité nettement renforcée' },
      { id: 'predateur', name: 'Prédateur', desc: 'Sortie de camouflage : +40% de masse volée' },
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

export const BIOME_GATES = { recif: 150, fosse: 350, glacier: 700, noyau: 1500 };

export const SHOT = { minMass: 70, minCost: 7, cd: 0.45, speed: 700, life: 1.3, dmgMult: 2, costPct: 0.015 };

export const BIOME_MASS_CAP = { bordure: 300, recif: 480, fosse: 1000, glacier: 2100, noyau: Infinity };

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
  return 14 + 1.25 * Math.sqrt(mass);
}
