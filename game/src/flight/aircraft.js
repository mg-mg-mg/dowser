export function stepAircraft(plane, input, wind, dt) {
  plane.throttle = plane.grounded && plane.touchdownLocked
    ? 0
    : clamp(plane.throttle + input.throttleDelta + (input.wheelStep || 0), 0, 1);

  // Fuel and cooling need the current refits before the heat update.
  const perf = computeLoadedPerformance(plane.water, plane.refits);
  if (plane.fuel > 0) {
    plane.fuel = Math.max(0, plane.fuel - (0.10 + 0.20 * plane.throttle) * perf.fuelFactor * dt);
  }
  const engineOn = plane.fuel > 0;
  plane.maxHull ??= perf.maxHull;
  applyThermalDamage(plane, plane.fireZones || [], perf, dt);
  if (!plane.grounded && plane.hull <= 0) {
    const crash = plane.hullFailed ? null : { reason: 'HULL FAILURE' };
    plane.hullFailed = true;
    return {
      touchdown: null, crash, stall: null,
      scoop: { filling: false, full: false, earlyBreak: false, ditch: false, kind: null },
      drop: { released: null, rejected: null, impacts: [], active: plane.tankRelease },
    };
  }
  const heatFactor = 1 - clamp((plane.temp - 105) / 30, 0, 1);

  const radians = Math.PI / 180;
  if (!plane.grounded) {
    const veqPower = engineOn ? perf.veq(plane.throttle, heatFactor) : 34 - 3 * plane.water;
    const scoopDrag = plane.scooping ? 3.1 : 0;
    const acceleration = (veqPower - plane.V) / 3.2 - 4.0 * Math.sin(plane.theta * radians)
      - 1.1 * (1 - Math.cos(plane.phi * radians)) - scoopDrag;
    plane.V = clamp(plane.V + acceleration * dt, 16, perf.vmax);
  }
  const stall = resolveStall(plane, perf, dt);

  plane.brake = input.brake ? 1 : 0;
  if (plane.grounded) {
    plane.phi = 0;
    plane.theta = moveToward(plane.theta, clamp(input.pitchGoal, 0, 12), 26 * dt);
    plane.psi += input.rudder * Math.min(12, 0.42 * plane.V) * dt;
  } else {
    plane.theta = moveToward(plane.theta, plane.stalled ? -6 : input.pitchGoal, 26 * dt);
    const bankLimit = plane.stalled ? 18 : 45;
    plane.phi = moveToward(plane.phi, clamp(input.bankGoal, -bankLimit, bankLimit), 78 * dt);
    const yawBank = clamp(plane.phi, -50, 50) * radians;
    plane.psi += 9.81 * Math.tan(yawBank) / Math.max(plane.V, 34) * perf.turnFactor * dt / radians;
  }

  const heading = plane.psi * radians;
  let overrun = false;
  if (plane.grounded) {
    const acceleration = 6.5 * plane.throttle - 0.025 * plane.V - 0.55 - 6.5 * plane.brake;
    plane.V = clamp(plane.V + acceleration * dt, 0, 66);
    plane.x += plane.V * Math.sin(heading) * dt;
    plane.z += plane.V * Math.cos(heading) * dt;
    plane.y = sampleTerrainHeight(plane.x, plane.z);
    if (!plane.touchdownLocked && !runway.isOnRunway(plane.x, plane.z)) overrun = true;
    if (!plane.touchdownLocked && plane.V >= 34 + 5 * plane.water && plane.theta >= 6 && plane.brake === 0) {
      plane.grounded = false;
      plane.y += 0.5;
      plane.w = 1.2;
    }
  } else {
    const pitch = plane.theta * radians;
    const bank = plane.phi * radians;
    const w = plane.V * Math.sin(pitch) - 2.4 * (1 - Math.cos(bank))
      - plane.water + wind.windY - (plane.stalled ? 6.5 : 0);
    plane.w = Math.min(w, perf.maxClimb);
    if (!engineOn) plane.w = Math.min(plane.w, -2.6);
    plane.y += plane.w * dt;
    const horizontalSpeed = plane.V * Math.cos(pitch);
    plane.x += (horizontalSpeed * Math.sin(heading) + wind.wx) * dt;
    plane.z += (horizontalSpeed * Math.cos(heading) + wind.wz) * dt;
  }

  let touchdown = null;
  let crash = overrun ? { reason: 'OVERRUN' } : null;
  const kind = plane.grounded ? null : waterKindAt(plane.x, plane.z);
  if (!plane.grounded && kind === null) {
    const ground = sampleTerrainHeight(plane.x, plane.z);
    if (plane.y <= ground) {
      const { x, z, V, w, phi, theta, psi, gear, stalled } = plane;
      const result = judgeTouchdown({ x, z, V, w, phi, theta, psi, gear, stalled }, runway);
      if (result.ok) {
        plane.grounded = true;
        plane.y = ground;
        plane.w = 0;
        plane.touchdownLocked = true;
        plane.throttle = 0;
        touchdown = result;
      } else {
        crash = { reason: result.reason };
      }
    }
  }

  const scoop = scoopLakeWater(plane, input, dt);
  if (kind !== null && plane.y <= 12.3) {
    if (scoop.filling || scoop.full || plane.scooping) plane.y = Math.max(plane.y, 12.05);
    else crash = { reason: 'DITCH' };
  }
  const drop = releaseWaterCurtain(plane, wind, dt, Boolean(input.drop));
  plane.t += dt;
  return { touchdown, crash, scoop, drop, stall };
}

import { computeLoadedPerformance } from './waterLoad.js';
import { resolveStall } from './stall.js';
import { judgeTouchdown } from './landing.js';
import { scoopLakeWater } from '../fire/scoop.js';
import { releaseWaterCurtain } from '../fire/drop.js';
import { applyThermalDamage } from '../fire/heat.js';
import { sampleTerrainHeight, waterKindAt } from '../world/terrain.js';
import { createPineRunway } from '../world/airfield.js';

export function createPlaneState(sortieDef, refits) {
  const { x, y, z, heading: psi, speed: V, water, fuel, grounded } = sortieDef.start;
  const { maxHull } = computeLoadedPerformance(water, refits);
  return {
    x, y, z, psi, V, water, fuel, grounded,
    hull: maxHull, maxHull, temp: 55, gear: 1, waterMax: 1,
    throttle: 0, brake: 0, theta: 0, phi: 0, w: 0, t: 0,
    stalled: false, stallWarn: false, scooping: false, scoopSpray: 0, touchdownLocked: false,
    refits: { ...refits }, tankRelease: [], fireZones: [],
  };
}

const runway = createPineRunway();

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function moveToward(value, goal, step) {
  return value + clamp(goal - value, -step, step);
}
