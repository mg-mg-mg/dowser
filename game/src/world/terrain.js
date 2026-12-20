export function sampleTerrainHeight(x, z) {
  const { waterLevel, lake, island, pond, ridge, hills, cliff, runway, village } = range;
  const e = ellipseDistance(x, z, lake);
  if (e < 0.94) {
    const ei = ellipseDistance(x, z, island);
    return waterLevel + island.height * (1 - smoothstep(0.45, 0.9, ei));
  }
  let h = waterLevel + 30 * smoothstep(0.94, 1.15, e);

  const xMask = smoothstep(ridge.x0 - 100, ridge.x0, x)
    * smoothstep(ridge.x1 + 100, ridge.x1, x);
  const saddle = 1 - ridge.saddleCut * gaussian(x - ridge.saddleX, ridge.saddleSigma);
  h += ridge.height * gaussian(z - ridge.z, ridge.sigma) * saddle
    * smoothstep(1.05, 1.35, e) * xMask;
  h += hills.height * gaussian(z - hills.z, hills.sigma) * smoothstep(1, 1.4, e);
  h += cliff.height * smoothstep(cliff.x0, cliff.x1, x);

  const valleyDistance = Math.hypot(Math.max(0, 720 - x, x - 1900), Math.max(0, Math.abs(z) - 200));
  h = lerp(h, 12, 1 - smoothstep(0, 220, valleyDistance));

  const ep = ellipseDistance(x, z, pond);
  if (ep < 0.94) return waterLevel;
  h = lerp(waterLevel, h, smoothstep(0.94, 1.30, ep));

  const d = Math.hypot(
    Math.max(0, runway.flatX0 - x, x - runway.flatX1),
    Math.max(0, Math.abs(z - runway.z) - runway.flatHalfWidth),
  );
  h = lerp(h, runway.y, 1 - smoothstep(0, runway.flatMargin, d));

  const dv = Math.hypot(x - village.x, z - village.z);
  h = lerp(h, village.height, 1 - smoothstep(village.flatRadius, village.blendRadius, dv));
  return Math.max(h, waterLevel);
}

import { createAshcrownRange } from './ashcrown.js';

const range = createAshcrownRange();

export function waterKindAt(x, z) {
  if (ellipseDistance(x, z, range.lake) < 0.94) {
    return ellipseDistance(x, z, range.island) < 0.9 ? null : 'lake';
  }
  if (ellipseDistance(x, z, range.pond) < 0.94) return 'pond';
  return null;
}

export function biomeAt(x, z, h) {
  const { lake, village } = range;
  const e = ellipseDistance(x, z, lake);
  if (e < 0.94 && h > 12.5 && ellipseDistance(x, z, range.island) < 1) {
    return cellNoise(x, z) > 0.45 ? 'forest' : 'meadow';
  }
  if (waterKindAt(x, z)) return 'water';
  if (Math.hypot(x - village.x, z - village.z) < village.blendRadius) return 'village';
  if (e < 1.06) return 'shore';
  if (h > 180) return 'snow';
  if (h > 130) return 'rock';

  const riseX = sampleTerrainHeight(x + 10, z) - sampleTerrainHeight(x - 10, z);
  const riseZ = sampleTerrainHeight(x, z + 10) - sampleTerrainHeight(x, z - 10);
  // A rise of 12 m over 20 m counts as steep.
  if (Math.hypot(riseX, riseZ) > 12) return 'rock';
  if (h >= 20 && h <= 170 && cellNoise(x, z) > 0.45) return 'forest';
  return 'meadow';
}

export function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function ellipseDistance(x, z, { x: ix, z: iz, cx = ix, cz = iz, rx, rz }) {
  return Math.hypot((x - cx) / rx, (z - cz) / rz);
}

function gaussian(offset, sigma) {
  return Math.exp(-((offset / sigma) ** 2));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function cellNoise(x, z) {
  const cellX = Math.floor(x / 20);
  const cellZ = Math.floor(z / 20);
  const hash = Math.imul(cellX, 374761393) ^ Math.imul(cellZ, 668265263);
  return (Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0) / 2 ** 32;
}
