export function createPineRunway() {
  const { x0, x1, z, halfWidth, length, y } = createAshcrownRange().runway;

  function thresholdFor(x, z) {
    return Math.abs(x - x0) <= Math.abs(x - x1)
      ? { x: x0, z: 0, heading: 90, name: '09' }
      : { x: x1, z: 0, heading: 270, name: '27' };
  }

  return {
    x0, x1, z, halfWidth, length, y,
    name: 'PINE 09',
    isOnRunway(x, z) {
      return x >= x0 && x <= x1 && Math.abs(z) <= halfWidth;
    },
    thresholdFor,
    distanceToRunway(x, z) {
      return Math.hypot(Math.max(0, x0 - x, x - x1), z);
    },
    runwayLights() {
      const lights = [];
      let kind = 'cream';
      for (let x = x0; x <= x1; x += 22) {
        lights.push({ x, y: 13.5, z: -halfWidth, kind }, { x, y: 13.5, z: halfWidth, kind });
        kind = kind === 'cream' ? 'white' : 'cream';
      }
      for (const z of [-halfWidth, -halfWidth / 3, halfWidth / 3, halfWidth]) {
        lights.push({ x: x0, y: 13.5, z, kind: 'green' }, { x: x1, y: 13.5, z, kind: 'red' });
      }
      for (let x = 900; x >= 760; x -= 20) {
        for (const z of [0, -12, 12]) lights.push({ x, y: 13.5, z, kind: 'white' });
      }
      return lights;
    },
    papiLights() {
      return [-20, -14, 14, 20].map(z => ({ x: 930, y: 15, z }));
    },
    approachReport(plane) {
      const threshold = thresholdFor(plane.x, plane.z);
      const lateralZ = plane.z - threshold.z;
      const distance = Math.hypot(plane.x - threshold.x, lateralZ);
      const glideSlopeDeg = Math.atan2(plane.y - y, distance) * 180 / Math.PI;
      const onGlide = glideSlopeDeg >= 1.5 && glideSlopeDeg <= 5;
      return {
        threshold, distance, glideSlopeDeg, onGlide, lateralZ,
        glideOk: onGlide, centerlineMz: lateralZ, recommendedKt: 78,
      };
    },
  };
}

import { createAshcrownRange } from './ashcrown.js';
