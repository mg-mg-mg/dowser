export function prepareShotState(shotName, seed = 19) {
  const sorties = createSixSorties();
  const def = sorties[shotName === 'result' ? 3 : 0];
  const refits = { fuelEff: 0, cooling: 0, plating: 0, nozzle: 0 };
  const plane = createPlaneState(def, refits);
  const fireZones = def.zones.map(zone => ({
    ...zone, burning: zone.intensity > 0.05, hits: 0, misses: 0, contained: false, lastResult: null,
  }));
  plane.fireZones = fireZones;
  const { village: { x, z } } = createAshcrownRange();
  const mission = {
    def, fireZones, village: { x, z, damage: 0 },
    objectives: def.objectives.map(objective => ({ ...objective, done: false })),
    timeLeft: def.timeLimit, timeLimit: def.timeLimit, streak: 0, bestStreak: 0, recentHits: [],
    stats: { drops: 0, hits: 0, misses: 0, perfects: 0, scoops: 0, pondScoop: false },
    landingAdvisory: null, failed: null,
  };
  const progress = { credits: 0, refits, selected: 0, records: sorties.map(() => ({})), medalsAll: [] };
  let rngSeed = seed >>> 0;
  const rng = () => {
    rngSeed = (Math.imul(rngSeed, 1664525) + 1013904223) >>> 0;
    return rngSeed / 2 ** 32;
  };
  const state = {
    tick: 0, t: 0, seed, rng, scene: 'board', paused: false, frozen: true,
    caption: '6 SORTIES', shot: shotName, interactive: false, plane,
    weather: createMountainWeather(def, seed),
    mission, progress, landing: null, outcome: null, sceneTime: 0, message: null,
  };

  if (shotName === 'board') {
    progress.selected = 2;
    progress.credits = 4;
    progress.medalsAll = ['first_alarm', 'clean_run', 'feather_landing'];
    progress.records[0] = { bestScore: 872, bestGrade: 'A', medals: [...progress.medalsAll] };
    progress.records[1] = { bestScore: 760, bestGrade: 'B', medals: ['first_alarm'] };
    return state;
  }

  mission.objectives[0].done = true;
  mission.stats.scoops = 72;
  state.scene = 'flight';
  if (shotName === 'cover') {
    mission.timeLeft = 161;
    state.caption = 'WATER AWAY';
    state.cameraFocal = 700;
    state.cameraYawOffset = 8;
    setCover(state, fireZones[0]);
  } else if (shotName === 'scoop') {
    mission.timeLeft = 200;
    state.caption = 'TANK FULL';
    Object.assign(plane, { x: 90, y: 13.6, z: 110, V: 47, psi: 108, throttle: 0.35,
      gear: 0, grounded: false, scooping: false, scoopSpray: 0.35, water: 1, fuel: 93.2, temp: 78 });
  } else if (shotName === 'result') {
    setResult(state);
  }
  state.t = plane.t = def.timeLimit - mission.timeLeft;
  state.tick = Math.round(state.t * 60);
  state.weather.timeOfDay = state.t;
  return state;
}

import { judgeWaterImpact } from '../fire/impact.js';
import { createPlaneState } from '../flight/aircraft.js';
import { judgeTouchdown } from '../flight/landing.js';
import { sampleRidgeWind } from '../flight/wind.js';
import { awardFlightMedals } from '../missions/medals.js';
import { evaluateObjectives } from '../missions/objectives.js';
import { createSixSorties } from '../missions/sorties.js';
import { createPineRunway } from '../world/airfield.js';
import { createAshcrownRange } from '../world/ashcrown.js';
import { createMountainWeather } from '../world/weather.js';

function setCover(state, zone) {
  const { plane, mission } = state;
  state.t = mission.timeLimit - mission.timeLeft;
  Object.assign(plane, { y: 100, V: 52, psi: 66, theta: -2, phi: 10, w: -1.9,
    throttle: 0.5, gear: 0, grounded: false, water: 0.5, fuel: 84.2, hull: 100, temp: 86 });
  const h = plane.y - 12;
  const t = Math.sqrt(2 * h / 9.81);
  const elapsed = 1.2;
  const heading = plane.psi * Math.PI / 180;
  const speed = plane.V * Math.cos(plane.theta * Math.PI / 180);
  const airX = speed * Math.sin(heading);
  const airZ = speed * Math.cos(heading);
  plane.x = zone.x - airX * (t - elapsed);
  plane.z = zone.z - airZ * (t - elapsed);
  const { wx, wz } = sampleRidgeWind(state);
  const gx = airX + wx;
  const gz = airZ + wz;
  plane.x = zone.x - gx * (t - elapsed);
  plane.z = zone.z - gz * (t - elapsed);
  plane.tankRelease.push({
    x0: plane.x - gx * elapsed, y0: plane.y, z0: plane.z - gz * elapsed,
    gx, gz, h, t, elapsed, q: 0.5, impactX: zone.x, impactZ: zone.z,
  });
  mission.stats.drops = 1;
}

function setResult(state) {
  const { plane, mission, progress } = state;
  const runway = createPineRunway();
  const contact = { x: 1250, z: 2.5, V: 78 / 1.94384, w: -1.8, phi: 1.5,
    theta: 1, psi: 92.5, gear: 1, stalled: false };
  Object.assign(plane, { x: contact.x, z: contact.z, psi: contact.psi, y: runway.y,
    grounded: true, touchdownLocked: true, gear: 1, water: 0, fuel: 62.5, hull: 100, temp: 70 });
  state.landing = { ...judgeTouchdown(contact, runway), fuel: plane.fuel };
  for (const zone of mission.fireZones) {
    const impact = judgeWaterImpact({ x: zone.x, z: zone.z, q: 0.5 }, zone, progress.refits);
    Object.assign(zone, { contained: impact.contained, hits: 1, lastResult: impact.result });
  }
  mission.village.damage = 18.8;
  Object.assign(mission.stats, { drops: 2, hits: 2, perfects: 2 });
  mission.streak = mission.bestStreak = 2;
  mission.recentHits.push(...mission.fireZones.map(zone => zone.id));
  mission.timeLeft = 96;
  const { score, grade, credits } = evaluateObjectives(state);
  state.scene = 'result';
  state.caption = `TOUCHDOWN · ${grade}`;
  state.outcome = { success: true, score, grade, credits, medals: [], failReason: null };
  state.outcome.medals = awardFlightMedals(state).map(medal => ({ ...medal }));
  const medalIds = state.outcome.medals.map(medal => medal.id);
  progress.records[mission.def.index] = { bestScore: score, bestGrade: grade, medals: medalIds };
  progress.credits = credits;
  progress.medalsAll = [...medalIds];
}
