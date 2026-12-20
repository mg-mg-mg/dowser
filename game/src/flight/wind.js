export function sampleRidgeWind(state) {
  const { plane: { x, y, z }, t, weather: { wx0, wz0, gust, phase } } = state;
  const wx = wx0 + gust * Math.sin(0.53 * t + phase);
  const wz = wz0 + gust * Math.sin(0.37 * t + 2 * phase);
  const ridgeHeight = sampleTerrainHeight(x, z);
  const distance = Math.abs(z - 680);
  const lift = distance < 260 && x < 760 && y < ridgeHeight
    ? 1.5 * Math.cos(Math.PI / 2 * distance / 260) * Math.min(1, (ridgeHeight - y) / 60)
    : 0;
  const k = Math.max(0, Math.min(1, (y - ridgeHeight) / 25));
  return { wx: wx * k, wz: wz * k, windY: lift * k };
}

import { sampleTerrainHeight } from '../world/terrain.js';
