export function scoopLakeWater(plane, input, dt) {
  const kind = waterKindAt(plane.x, plane.z);
  const wasScooping = plane.scooping === true;
  const filling = !plane.grounded && kind !== null && plane.y - 12 <= 3
    && plane.V >= 41.2 && plane.V <= 54 && Math.abs(plane.phi) <= 8
    && !plane.stalled && plane.water < 1;

  if (filling) {
    plane.water = Math.min(1, plane.water + dt / 1.2);
    // Snap away rounding error after a full scoop at fixed tick rates.
    if (1 - plane.water < 1e-12) plane.water = 1;
  }
  const full = filling && plane.water >= 1;
  const earlyBreak = (filling || wasScooping) && plane.water >= 0.5 && input.pitchGoal > 2;
  const ditch = !filling && kind !== null && plane.y <= 12.3;
  plane.scooping = filling && !full && !earlyBreak;
  return { filling, full, earlyBreak, ditch, kind };
}

import { waterKindAt } from '../world/terrain.js';
