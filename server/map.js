import { WORLD, BIOMES } from '../shared/constants.js';

export function biomeAt(x, y) {
  const d = Math.hypot(x, y) / WORLD.radius;
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    const b = BIOMES[i];
    if (d >= b.inner && d < b.outer) return b;
  }
  return BIOMES[0];
}

export function randomPointInBiome(biome, rand = Math.random) {
  const margin = 90;
  const rIn = Math.max(biome.inner * WORLD.radius + margin, 40);
  const rOut = Math.max(biome.outer * WORLD.radius - margin, rIn + 10);
  const r = Math.sqrt(rIn * rIn + rand() * (rOut * rOut - rIn * rIn));
  const a = rand() * Math.PI * 2;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

export function randomSpawnPoint(rand = Math.random) {
  return randomPointInBiome(BIOMES[0], rand);
}

export function biomeByArea(rand = Math.random) {
  const weights = BIOMES.map((b) => {
    const area = b.outer * b.outer - b.inner * b.inner;
    return b.id === 'berceau' ? area * 1.15 : area;
  });
  const total = weights.reduce((s, w) => s + w, 0);
  let roll = rand() * total;
  for (let i = 0; i < BIOMES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return BIOMES[i];
  }
  return BIOMES[BIOMES.length - 1];
}

export function randomEssenceBiome(rand = Math.random) {
  const pool = [BIOMES[1], BIOMES[2], BIOMES[3], BIOMES[4]];
  return pool[Math.floor(rand() * pool.length)];
}
