export function applyThermalDamage(plane, fireZones, perf, dt) {
  let fireHeat = 0;
  for (const zone of fireZones) {
    if (zone.intensity > 0.05 && Math.hypot(zone.x - plane.x, zone.z - plane.z) <= 220) {
      fireHeat = Math.max(fireHeat, 18 * zone.intensity);
    }
  }
  const heatGain = 5 + 20 * plane.throttle - 0.10 * Math.max(0, plane.V - 45) + fireHeat;
  const tau = 20 / perf.coolingFactor;
  const dTemp = (heatGain * 0.2465 - (plane.temp - 20) / tau) * dt;
  plane.temp = Math.max(20, Math.min(140, plane.temp + dTemp));
  const overheat = plane.temp > 105;
  if (overheat) plane.hull = Math.max(0, plane.hull - 4 * dt);
  return { temp: plane.temp, overheat, fireHeat };
}

import { sampleTerrainHeight } from '../world/terrain.js';
