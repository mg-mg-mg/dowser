export function releaseWaterCurtain(plane, wind, dt, command) {
  const active = plane.tankRelease ??= [];
  const impacts = [];
  let remaining = 0;
  for (const curtain of active) {
    curtain.elapsed += dt;
    if (curtain.elapsed >= curtain.t) {
      const { impactX: x, impactZ: z, q, t } = curtain;
      impacts.push({ x, z, q, t });
    } else {
      active[remaining++] = curtain;
    }
  }
  active.length = remaining;

  let released = null;
  let rejected = null;
  if (command) {
    const { x: impactX, z: impactZ, h, t, inWindow, gx, gz } = dropTrajectory(plane, wind);
    if (active.length > 0) rejected = 'ALREADY DROPPING';
    else if (!plane.grounded && plane.V < 43.7) rejected = 'LOW SPEED';
    else if (!inWindow || plane.stalled) rejected = 'OUT OF WINDOW';
    else if (plane.water < 0.25) rejected = 'NO WATER';
    else {
      const q = Math.min(plane.water, 0.5);
      plane.water -= q;
      active.push({
        x0: plane.x, y0: plane.y, z0: plane.z,
        gx, gz, h, t, elapsed: 0, q, impactX, impactZ,
      });
      released = { q, impactX, impactZ };
    }
  }
  return { released, rejected, impacts, active };
}

import { sampleTerrainHeight } from '../world/terrain.js';

export function predictDropPoint(plane, wind) {
  const { x, z, h, t, inWindow } = dropTrajectory(plane, wind);
  return { x, z, h, t, inWindow };
}

function dropTrajectory(plane, wind) {
  const h = plane.y - sampleTerrainHeight(plane.x, plane.z);
  const t = Math.sqrt(2 * Math.max(h, 0) / 9.81);
  const heading = plane.psi * Math.PI / 180;
  const speed = plane.V * Math.cos(plane.theta * Math.PI / 180);
  const gx = speed * Math.sin(heading) + wind.wx;
  const gz = speed * Math.cos(heading) + wind.wz;
  const inWindow = !plane.grounded && h >= 30 && h <= 90 && plane.V >= 43.7 && plane.V <= 64.3;
  return { x: plane.x + gx * t, z: plane.z + gz * t, h, t, inWindow, gx, gz };
}
