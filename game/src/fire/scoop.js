export function scoopLakeWater(plane, input, dt) {
  const kind = waterKindAt(plane.x, plane.z);
  const wasScooping = plane.scooping === true;
  const filling = scoopBlocker(plane, kind) === null;

  if (filling) {
    plane.water = Math.min(1, plane.water + dt / 1.2);
    // Snap away rounding error after a full scoop at fixed tick rates.
    if (1 - plane.water < 1e-12) plane.water = 1;
  }
  const full = filling && plane.water >= 1;
  const earlyBreak = (filling || wasScooping) && plane.water >= 0.5 && input.pitchGoal > 2;
  const ditch = !filling && kind !== null && plane.y <= 12.3;
  plane.scoopSpray = filling ? 0.45 : Math.max(0, (plane.scoopSpray ?? 0) - dt);
  plane.scooping = filling && !full && !earlyBreak;
  return { filling, full, earlyBreak, ditch, kind };
}

import { waterKindAt } from '../world/terrain.js';

export function scoopBlocker(plane, kind = waterKindAt(plane.x, plane.z)) {
  if (kind === null) return 'NOT OVER WATER';
  if (plane.grounded) return 'LIFT OFF';
  if (!(plane.water < 1)) return 'TANK FULL';
  if (!(plane.y - 12 <= 3)) return 'TOO HIGH';
  if (plane.stalled) return 'RECOVER FROM STALL';
  if (!(plane.V >= 41.2)) return 'TOO SLOW';
  if (!(plane.V <= 54)) return 'TOO FAST';
  if (!(Math.abs(plane.phi) <= 8)) return 'LEVEL WINGS';
  return null;
}
