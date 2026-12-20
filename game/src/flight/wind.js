export function sampleRidgeWind(state) {
  const { plane: { x, y, z }, t, weather: { wx0, wz0, gust, phase } } = state;
  const wx = wx0 + gust * Math.sin(0.53 * t + phase);
  const wz = wz0 + gust * Math.sin(0.37 * t + 2 * phase);
  const agl = y - sampleTerrainHeight(x, z);
  const k = Math.max(0, Math.min(1, agl / 25));
  const distance = Math.abs(z - ridge.z);
  const xMask = smoothstep(ridge.x0 - 100, ridge.x0, x)
    * smoothstep(ridge.x1 + 100, ridge.x1, x);
  const saddle = 1 - ridge.saddleCut * Math.exp(-(((x - ridge.saddleX) / ridge.saddleSigma) ** 2));
  const crest = (12 + 30 + ridge.height * saddle) * xMask;
  const lift = distance < 260 && x < 760 && agl > 0 && y < crest
    ? 1.5 * Math.cos(Math.PI / 2 * distance / 260) * Math.min(1, (crest - y) / 80) * k
    : 0;
  return { wx: wx * k, wz: wz * k, windY: lift };
}

import { createAshcrownRange } from '../world/ashcrown.js';
import { sampleTerrainHeight, smoothstep } from '../world/terrain.js';

const { ridge } = createAshcrownRange();
