import test from 'node:test';
import assert from 'node:assert/strict';
import { createPineRunway } from './game/src/world/airfield.js';
import { createMountainWeather } from './game/src/world/weather.js';
import { biomeAt, sampleTerrainHeight, waterKindAt } from './game/src/world/terrain.js';
import { computeLoadedPerformance } from './game/src/flight/waterLoad.js';
import { resolveStall } from './game/src/flight/stall.js';
import { createPlaneState, stepAircraft } from './game/src/flight/aircraft.js';
import { sampleRidgeWind } from './game/src/flight/wind.js';
import { judgeTouchdown } from './game/src/flight/landing.js';
import { scoopLakeWater } from './game/src/fire/scoop.js';
import { predictDropPoint, releaseWaterCurtain } from './game/src/fire/drop.js';
import { judgeWaterImpact } from './game/src/fire/impact.js';
import { advanceFireFronts } from './game/src/fire/spread.js';
import { applyThermalDamage } from './game/src/fire/heat.js';
import { createSixSorties } from './game/src/missions/sorties.js';
import { predictReturnFuel } from './game/src/missions/reserve.js';
import { evaluateObjectives } from './game/src/missions/objectives.js';
import { awardFlightMedals, MEDAL_CATALOG } from './game/src/missions/medals.js';
import { applyAircraftRefit } from './game/src/missions/refit.js';
import { prepareShotState } from './game/src/state/shots.js';
import { createGameState, runFirefightingSortie, startSortie } from './game/src/scenes/sortie.js';
import { createChaseCamera, projectWorldPoint, projectPolyline } from './game/src/art/projection.js';
import { drawPilotHUD } from './game/src/instruments/hud.js';

const dt = 1 / 60,
  knots = 1.94384,
  calm = { wx: 0, wz: 0, windY: 0 },
  neutral = { throttleDelta: 0, pitchGoal: 0, bankGoal: 0, rudder: 0, brake: false },
  sorties = createSixSorties(),
  runway = createPineRunway(),
  emptyPerformance = computeLoadedPerformance(0),
  windState = { plane: airborne({ y: 37 }), t: 0, weather: createMountainWeather(sorties[0], 19) },
  cleanContact = { x: 1100, z: 2, V: 78 / knots, w: -1.8, phi: 0, theta: 0, psi: 93, gear: 1, stalled: false },
  landingFailures = [
    ['OFF RUNWAY', { z: 24 }],
    ['GEAR UP', { gear: 0 }],
    ['STALL', { stalled: true }],
    ['SPEED', { V: 96 / knots }],
    ['SINK', { w: -3.6 }],
    ['BANK', { phi: -11 }],
    ['HEADING', { psi: 106 }],
  ],
  medalConditions = [
    ['first_alarm', state => { state.mission.fireZones[0].intensity = 0.051; }],
    ['clean_run', state => { state.mission.stats.misses = 1; }],
    ['feather_landing', state => { state.landing.sink = 1.51; }],
    ['fuel_saver', state => { state.plane.fuel = 36.99; }],
    ['undamaged', state => { state.plane.hull = 124; }],
    ['triple_strike', state => { state.mission.recentHits[1] = 'F6c'; }],
  ];

function near(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} within ${tolerance} of ${expected}`);
}

function airborne(overrides = {}) {
  return {
    ...createPlaneState(sorties[0]), x: 0, y: 500, z: 0,
    grounded: false, V: 50, throttle: 0.5, ...overrides,
  };
}

for (const [water, stall, climb, turn, speed] of [
  [0, 55, 10, 1, 78], [0.5, 64, 7, 0.875, 74.5], [1, 73, 4, 0.75, 71],
]) {
  test(`performance at water load ${water}`, () => {
    const { stallKt, stallMs, maxClimb, turnFactor, vmax } = computeLoadedPerformance(water);
    assert.deepEqual([stallKt, maxClimb, turnFactor, vmax], [stall, climb, turn, speed]);
    near(stallMs, stall / knots);
  });
}

test('empty cruise equilibrium is 53 m/s', () => {
  near(emptyPerformance.veq(0.5, 1), 53);
});

test('refit flags modify performance', () => {
  const { fuelFactor, coolingFactor, maxHull, dropRadiusBonus } =
    computeLoadedPerformance(0, { fuelEff: 1, cooling: 1, plating: 1, nozzle: 1 });
  assert.deepEqual({ fuelFactor, coolingFactor, maxHull, dropRadiusBonus },
    { fuelFactor: 0.9, coolingFactor: 1.25, maxHull: 125, dropRadiusBonus: 6 });
});

test('stall begins below Vs', () => {
  const plane = airborne({ V: emptyPerformance.stallMs - 0.01 });
  const result = resolveStall(plane, emptyPerformance, dt);
  assert.equal(result.stalled, true);
  assert.equal(plane.stalled, true);
  assert.equal(plane.stallWarn, true);
});

test('stall warning precedes stall and clears at Vs + 3', () => {
  const plane = airborne({ V: emptyPerformance.stallMs + 2.99 });
  const result = resolveStall(plane, emptyPerformance, dt);
  assert.equal(result.warning, true);
  assert.equal(result.stalled, false);
  plane.V = emptyPerformance.stallMs + 3;
  assert.equal(resolveStall(plane, emptyPerformance, dt).warning, false);
});

test('stall recovery requires both speed and low pitch', () => {
  const plane = airborne({ stalled: true, theta: 2.01, V: emptyPerformance.stallMs + 4 });
  assert.equal(resolveStall(plane, emptyPerformance, dt).stalled, true);
  plane.theta = 2;
  const recoverySpeed = emptyPerformance.stallMs + 0.14 * plane.theta + 3;
  plane.V = recoverySpeed - 0.01;
  assert.equal(resolveStall(plane, emptyPerformance, dt).stalled, true);
  plane.V = recoverySpeed;
  assert.equal(resolveStall(plane, emptyPerformance, dt).stalled, false);
});

test('bank raises stall speed', () => {
  const plane = airborne({ phi: 45 });
  const { vs } = resolveStall(plane, emptyPerformance, dt);
  near(vs, emptyPerformance.stallMs / Math.sqrt(Math.cos(Math.PI / 4)));
  assert.ok(vs > emptyPerformance.stallMs);
});

test('empty level flight settles near 53 m/s from above and below', () => {
  for (const V of [40, 66]) {
    const plane = airborne({ V });
    for (let tick = 0; tick < 600; tick++) {
      assert.equal(stepAircraft(plane, neutral, calm, dt).crash, null);
    }
    near(plane.V, 53, 0.6);
    near(plane.y, 500);
    near(plane.z, 0);
    near(plane.t, 10);
    assert.ok(plane.x > 400 && plane.x < 660);
    assert.equal(plane.stalled, false);
  }
});

test('full throttle respects the load-dependent airborne speed limit', () => {
  for (const [water, limit] of [[1, 71.05], [0.5, 74.55], [0, 78.05]]) {
    const plane = airborne({ throttle: 1, water });
    for (let tick = 0; tick < 12 * 60; tick++) {
      assert.equal(stepAircraft(plane, neutral, calm, dt).crash, null);
      assert.ok(plane.V <= limit, `${water} water load exceeded ${limit} m/s`);
    }
    if (water === 0) assert.ok(plane.V > 76);
  }
});

test('airborne hull failure emits one crash when overheating depletes hull', () => {
  const plane = airborne({ hull: 4 * dt, temp: 115 });
  assert.deepEqual(stepAircraft(plane, neutral, calm, dt).crash, { reason: 'HULL FAILURE' });
  assert.equal(plane.hull, 0);
  assert.equal(stepAircraft(plane, neutral, calm, dt).crash, null);
  assert.equal(stepAircraft(airborne({ hull: 0, grounded: true, x: 1100, z: 0 }), neutral, calm, dt).crash, null);
});

test('fuel exhaustion prevents climb even with nose-up input', () => {
  const plane = airborne({ fuel: 0, theta: 12, throttle: 1 });
  stepAircraft(plane, { ...neutral, pitchGoal: 12 }, calm, dt);
  assert.ok(plane.w <= -2.6);
  assert.ok(plane.y < 500);
});

test('higher throttle burns more fuel', () => {
  for (const throttle of [0, 0.5, 1]) {
    const plane = airborne({ throttle });
    stepAircraft(plane, neutral, calm, dt);
    near(plane.fuel, 100 - (0.10 + 0.20 * throttle) * dt);
  }
});

test('full throttle and nose-up input take off from PINE 09 and keep accelerating', () => {
  const plane = createPlaneState(sorties[0]);
  plane.throttle = 1;
  const input = { ...neutral, pitchGoal: 12 };
  let tick = 0;
  for (; tick < 600 && plane.grounded; tick++) {
    assert.equal(stepAircraft(plane, input, calm, dt).crash, null);
  }
  assert.equal(plane.grounded, false);
  near(plane.y, 12.5);
  near(plane.theta, 12);
  assert.ok(plane.w > 0 && plane.V >= 34);
  assert.ok(runway.isOnRunway(plane.x, plane.z));
  const liftoffSpeed = plane.V;
  for (; tick < 600; tick++) {
    assert.equal(stepAircraft(plane, input, calm, dt).crash, null);
  }
  assert.equal(plane.stalled, false);
  assert.ok(plane.V > liftoffSpeed);
  assert.ok(plane.temp > 55 && plane.temp < 105);
});

test('aircraft heats at high throttle and cools at low throttle', () => {
  const plane = airborne({ throttle: 1 });
  const initial = plane.temp;
  for (let tick = 0; tick < 60; tick++) stepAircraft(plane, neutral, calm, dt);
  const heated = plane.temp;
  assert.ok(heated > initial);
  for (let tick = 0; tick < 60; tick++) {
    stepAircraft(plane, { ...neutral, throttleDelta: -1 }, calm, dt);
  }
  assert.ok(plane.temp < heated);
});

test('ridge wind is deterministic for a fixed state', () => {
  assert.deepEqual(sampleRidgeWind(windState), sampleRidgeWind(structuredClone(windState)));
});

test('ridge lift is deterministic, local to the ridge and attenuated near the ground', () => {
  const state = { ...windState, plane: airborne({ x: 400, z: 550, y: 80 }) };
  const { x, z } = state.plane;
  const { windY } = sampleRidgeWind(state);
  assert.ok(windY > 0);
  assert.equal(sampleRidgeWind(state).windY, windY);
  state.plane.z = 0;
  assert.equal(sampleRidgeWind(state).windY, 0);
  state.plane.z = z;
  state.plane.y = sampleTerrainHeight(x, z) + 4;
  near(sampleRidgeWind(state).windY, windY * 4 / 25);
});

test('ground effect attenuates horizontal wind below 25 m AGL', () => {
  const high = sampleRidgeWind(windState);
  const low = sampleRidgeWind({ ...windState, plane: { ...windState.plane, y: 22 } });
  assert.notEqual(Math.hypot(high.wx, high.wz), 0);
  near(low.wx, 0.4 * high.wx);
  near(low.wz, 0.4 * high.wz);
});

test('gust changes both wind components over time', () => {
  const first = sampleRidgeWind(windState);
  const later = sampleRidgeWind({ ...windState, t: 5 });
  assert.notEqual(later.wx, first.wx);
  assert.notEqual(later.wz, first.wz);
});

for (const [reason, overrides] of [
  ['off water', { x: 1000 }],
  ['too high', { y: 15.01 }],
  ['too fast', { V: 54.01 }],
  ['too slow', { V: 41.19 }],
  ['bank exceeds 8 degrees', { phi: -8.01 }],
  ['stalled', { stalled: true }],
  ['grounded', { grounded: true }],
  ['full', { water: 1 }],
]) {
  test(`scoop rejects aircraft when ${reason}`, () => {
    const plane = airborne({ y: 14, ...overrides });
    const initial = plane.water;
    assert.equal(scoopLakeWater(plane, neutral, dt).filling, false);
    assert.equal(plane.water, initial);
    assert.equal(plane.scooping, false);
  });
}

test('1.2 seconds in the scoop window fills a tank', () => {
  const plane = airborne({ y: 14 });
  for (let tick = 0; tick < 71; tick++) {
    const scoop = scoopLakeWater(plane, neutral, dt);
    assert.equal(scoop.filling, true);
    assert.equal(scoop.full, false);
  }
  const scoop = scoopLakeWater(plane, neutral, dt);
  assert.equal(scoop.kind, 'lake');
  assert.equal(scoop.full, true);
  assert.equal(plane.water, 1);
  assert.equal(plane.scooping, false);
});

test('pulling up after half a scoop reports an early break', () => {
  const plane = airborne({ y: 14 });
  for (let tick = 0; tick < 36; tick++) scoopLakeWater(plane, neutral, dt);
  const result = scoopLakeWater(plane, { ...neutral, pitchGoal: 3 }, dt);
  assert.equal(result.earlyBreak, true);
  assert.equal(plane.scooping, false);
  near(plane.water, 0.5, 0.015);
});

test('scooping costs about six knots over 1.2 seconds of flight', () => {
  const plane = airborne({ y: 14, V: 53 });
  const cruise = airborne({ V: 53 });
  for (let tick = 0; tick < 72; tick++) {
    const events = stepAircraft(plane, neutral, calm, dt);
    assert.equal(events.crash, null);
    assert.equal(events.scoop.filling, true);
    stepAircraft(cruise, neutral, calm, dt);
  }
  assert.equal(plane.water, 1);
  near((cruise.V - plane.V) * knots, 6, 2);
});

test('water contact outside the scoop window ditches', () => {
  const plane = airborne({ y: 12.3, V: 40 });
  const { scoop, crash } = stepAircraft(plane, neutral, calm, dt);
  assert.equal(scoop.filling, false);
  assert.equal(scoop.ditch, true);
  assert.deepEqual(crash, { reason: 'DITCH' });
});

test('drop from 60 m AGL follows the ballistic travel time', () => {
  const plane = airborne({ x: -100, y: 72, water: 1 });
  const t = Math.sqrt(2 * 60 / 9.81);
  const { released } = releaseWaterCurtain(plane, calm, dt, true);
  near(released.impactX, plane.x + 50 * t);
  near(released.impactZ, plane.z);
  assert.deepEqual(releaseWaterCurtain(plane, calm, t - 0.01, false).impacts, []);
  const { impacts } = releaseWaterCurtain(plane, calm, 0.02, false);
  assert.equal(impacts.length, 1);
  near(impacts[0].x, plane.x + 50 * t);
  near(impacts[0].t, t);
});

test('drop prediction matches the actual curtain impact with wind and pitch', () => {
  const plane = airborne({ y: 72, theta: 4, psi: 35, water: 1 });
  const wind = { wx: 3, wz: -2, windY: 0 };
  const prediction = predictDropPoint(plane, wind);
  assert.equal(prediction.inWindow, true);
  releaseWaterCurtain(plane, wind, dt, true);
  const { impacts: [impact] } = releaseWaterCurtain(plane, wind, prediction.t, false);
  assert.deepEqual([impact.x, impact.z], [prediction.x, prediction.z]);
});

for (const [distance, expected, reduction, points] of [
  [18, 'PERFECT', 1, 700],
  [18.01, 'HIT', 0.25, 500],
  [40, 'HIT', 0.25, 500],
  [40.01, 'MISS', 0, 0],
]) {
  test(`impact at ${distance} m is ${expected}`, () => {
    const zone = { x: 0, z: 0, intensity: 0.5, burning: true };
    assert.deepEqual(judgeWaterImpact({ x: distance, z: 0, q: 0.5 }, zone, {}), {
      e: distance, result: expected, reduction, points, contained: expected === 'PERFECT',
    });
    assert.equal(zone.intensity, Math.max(0, 0.5 - reduction));
    assert.equal(zone.burning, expected !== 'PERFECT');
  });
}

test('a PERFECT drop contains a fire that has spread to full intensity for a night sortie', () => {
  const zone = { x: 1660, z: 290, intensity: 1, burning: true };
  const hit = judgeWaterImpact({ x: 1665, z: 295, q: 0.5 }, zone, {});
  assert.deepEqual([hit.result, hit.contained, zone.intensity, zone.burning], ['PERFECT', true, 0, false]);
  const partial = { x: 1660, z: 290, intensity: 1, burning: true };
  const graze = judgeWaterImpact({ x: 1660 + 30, z: 290, q: 0.5 }, partial, {});
  assert.deepEqual([graze.result, graze.contained, partial.intensity, partial.burning], ['HIT', false, 0.75, true]);
});

test('one release uses at most half a tank', () => {
  for (const water of [0.25, 0.4, 0.75, 1]) {
    const plane = airborne({ y: 72, water });
    const { released } = releaseWaterCurtain(plane, calm, dt, true);
    assert.equal(released.q, Math.min(water, 0.5));
    near(plane.water, water - released.q);
  }
});

test('a full tank allows two drops spaced by curtain travel time', () => {
  const plane = airborne({ y: 72, water: 1 });
  const { t } = predictDropPoint(plane, calm);
  assert.equal(releaseWaterCurtain(plane, calm, 0, true).released.q, 0.5);
  assert.equal(releaseWaterCurtain(plane, calm, 0, true).rejected, 'ALREADY DROPPING');
  const second = releaseWaterCurtain(plane, calm, t, true);
  assert.equal(second.impacts.length, 1);
  assert.equal(second.released.q, 0.5);
  assert.equal(plane.water, 0);
  assert.equal(releaseWaterCurtain(plane, calm, t, true).rejected, 'NO WATER');
});

test('clean touchdown matches the quality formula and has no hard landing', () => {
  const { ok, L, hard, crash, heading } = judgeTouchdown(cleanContact, runway);
  assert.equal(ok, true);
  assert.equal(hard, false);
  assert.equal(crash, false);
  assert.equal(heading, '09');
  near(L, 1 - 0.45 * (1.8 / 3.5) - 0.30 * (2 / 23) - 0.25 * (3 / 15));
});

for (const [index, [reason]] of landingFailures.entries()) {
  test(`landing reports ${reason} before later failures`, () => {
    const contact = Object.assign({}, cleanContact, ...landingFailures.slice(index).map(([, changes]) => changes));
    const result = judgeTouchdown(contact, runway);
    assert.equal(result.ok, false);
    assert.equal(result.reason, reason);
    assert.equal(result.crash, reason === 'OFF RUNWAY');
  });
}

test('touchdown above 2.6 m/s sink is hard', () => {
  assert.equal(judgeTouchdown({ ...cleanContact, w: -2.6 }, runway).hard, false);
  const hard = judgeTouchdown({ ...cleanContact, w: -2.61 }, runway);
  assert.equal(hard.hard, true);
  assert.equal(hard.ok, true);
});

for (const [name, edge, severe] of [
  ['sink', { w: -4.5 }, { w: -4.51 }],
  ['bank', { phi: -20 }, { phi: -20.01 }],
  ['heading', { psi: 120 }, { psi: 120.01 }],
]) {
  test(`severe landing ${name} triggers a crash`, () => {
    assert.equal(judgeTouchdown({ ...cleanContact, ...edge }, runway).crash, false);
    assert.equal(judgeTouchdown({ ...cleanContact, ...severe }, runway).crash, true);
  });
}

function front(intensity, x = 0, spreadPerSec = 0.015) {
  return { x, z: 0, intensity, spreadPerSec, burning: true };
}

test('fire intensity grows by its spread rate and caps at one', () => {
  const growing = front(0.5);
  const nearlyFull = front(0.99);
  advanceFireFronts({ fireZones: [growing, nearlyFull], village: { x: 0, z: 0, damage: 0 } }, 1);
  near(growing.intensity, 0.515);
  assert.equal(nearlyFull.intensity, 1);
});

test('fire below the containment threshold stops spreading', () => {
  const zone = front(0.049);
  advanceFireFronts({ fireZones: [zone], village: { x: 0, z: 0, damage: 0 } }, 2);
  assert.equal(zone.burning, false);
  assert.equal(zone.intensity, 0.049);
});

test('village damage comes only from nearby burning fronts', () => {
  const village = { x: 0, z: 0, damage: 10 };
  const fireZones = [front(0.5, 260), front(0.5, 261), front(0.049, 0)];
  near(advanceFireFronts({ fireZones, village }, 2), 10 + 6 * 0.015 * 2);
  near(village.damage, 10.18);
});

test('overheating removes four hull points per second', () => {
  const plane = airborne({ temp: 115, throttle: 1 });
  const result = applyThermalDamage(plane, [], emptyPerformance, 1);
  assert.equal(result.overheat, true);
  assert.equal(plane.hull, 96);
});

test('thermal damage uses the strongest nearby burning front', () => {
  const plane = airborne();
  const result = applyThermalDamage(plane, [front(0.5, 220), front(0.2), front(1, 221)], emptyPerformance, 1);
  near(result.fireHeat, 6);
  near(plane.temp, 58.30325);
});

test('cruise settles near 90 degrees and nearby fire pushes it into overheat', () => {
  const plane = airborne({ V: 53 });
  for (let tick = 0; tick < 200 * 60; tick++) applyThermalDamage(plane, [], emptyPerformance, dt);
  near(plane.temp, 90, 0.1);
  const fireZones = [front(0.5, 100)];
  for (let tick = 0; tick < 15 * 60; tick++) applyThermalDamage(plane, fireZones, emptyPerformance, dt);
  assert.ok(plane.temp > 105);
});

test('low throttle cools the plane away from fire', () => {
  const plane = airborne({ temp: 90, throttle: 0 });
  const result = applyThermalDamage(plane, [front(1, 221), front(0.05)], emptyPerformance, 1);
  assert.equal(result.fireHeat, 0);
  assert.ok(plane.temp < 90);
  assert.equal(plane.hull, plane.maxHull);
});

test('return fuel includes travel burn and the 12 percent buffer', () => {
  const estimate = predictReturnFuel({ plane: airborne({ x: 2270, fuel: 39 }) });
  const expected = 530 / 53 * (0.10 + 0.20 * 0.5) + 12;
  assert.equal(estimate.returnPct, Math.round(expected));
  near(estimate.rawReserve, 39 - expected);
});

for (const [fuel, advice] of [[26, 'DROP NOW'], [25.99, 'RESCOOP'], [19, 'RESCOOP'], [18.99, 'LOW FUEL']]) {
  test(`return advice at ${fuel}% fuel is ${advice}`, () => {
    const result = predictReturnFuel({ plane: airborne({ x: 450, fuel }) });
    assert.equal(result.advice, advice);
  });
}

test('fuel efficiency refit cuts return burn by ten percent', () => {
  const plane = airborne({ x: -80, fuel: 40 });
  const before = predictReturnFuel({ plane });
  const after = predictReturnFuel({ plane, progress: { refits: { fuelEff: 1 } } });
  near(after.rawReserve - before.rawReserve, (1060 / 53) * 0.20 * 0.1);
});

function sortieState(index) {
  const def = sorties[index];
  return {
    plane: airborne(),
    landing: null,
    mission: {
      def, objectives: def.objectives.map(objective => ({ ...objective, done: false })),
      fireZones: def.zones.map(zone => ({ ...zone, hits: 0, burning: true })),
      village: { x: 1520, z: 210, damage: 0 },
      timeLimit: def.timeLimit, timeLeft: def.timeLimit / 2, streak: 0,
      stats: { scoops: 0, drops: 0, misses: 0, pondScoop: false },
    },
  };
}

test('First Alarm awards each objective reward and scores a completed landing', () => {
  const state = sortieState(0);
  assert.equal(evaluateObjectives(state).earned, 0);
  Object.assign(state.plane, { y: 14, water: 0.5, scooping: true });
  state.mission.stats.scoops = 36;
  assert.equal(evaluateObjectives(state).earned, 200);
  state.mission.fireZones[0].intensity = 0.05;
  assert.equal(evaluateObjectives(state).earned, 700);
  Object.assign(state.plane, { grounded: true, V: 0, x: 1100, y: 12, water: 0, fuel: 60 });
  state.landing = { L: 0.8, fuel: 60 };
  assert.deepEqual(evaluateObjectives(state), {
    allDone: true, earned: 1300, maxReward: 1300, failed: null, score: 915, grade: 'A', credits: 9,
  });
});

test('Night Containment fails permanently above 30 percent village damage', () => {
  const state = sortieState(3);
  state.mission.village.damage = 30;
  assert.equal(evaluateObjectives(state).failed, null);
  state.mission.village.damage = 30.01;
  const result = evaluateObjectives(state);
  assert.equal(result.failed, 'VILLAGE LOST');
  assert.equal(result.grade, 'F');
  state.mission.village.damage = 0;
  assert.equal(evaluateObjectives(state).failed, 'VILLAGE LOST');
});

function flightScene(index, overrides) {
  const state = createGameState(19);
  startSortie(state, index);
  state.scene = 'flight';
  Object.assign(state.plane, airborne(overrides));
  return state;
}

function flightContext(radio = []) {
  const gradient = () => ({ addColorStop() {} });
  return new Proxy({
    createLinearGradient: gradient, createRadialGradient: gradient,
    measureText: text => ({ width: text.length * 10 }),
    fillText(text, x, y) { if (x === 29 && (y === 413 || y === 437)) radio.push(text); },
  }, { get: (target, key) => target[key] ?? (() => {}) });
}

for (const [sequence, expectedHits, done] of [
  [[0, 1, 2], ['F6a', 'F6b', 'F6c'], true],
  [[0, 1, null, 2, 2, 2], ['F6c', 'F6c', 'F6c'], false],
  [[0, 1, 1, 2], ['F6a', 'F6b', 'F6b', 'F6c'], false],
  [[0, 1, 2, null], [], false],
]) {
  test(`Last Stand checks the latest three hits for ${sequence.map(i => ['F6a', 'F6b', 'F6c'][i] ?? 'MISS').join(' → ')}`, () => {
    const state = flightScene(5);
    const ctx = flightContext();
    const { mission, plane } = state;
    for (const zone of mission.fireZones) zone.intensity = 1;
    for (const index of sequence) {
      const { x, z } = mission.fireZones[index] ?? { x: 0, z: 0 };
      plane.tankRelease.push({ elapsed: 1, t: 1, impactX: x + 20, impactZ: z, q: 0.5 });
      runFirefightingSortie(ctx, state, neutral, 0);
    }
    assert.equal(mission.objectives[0].done, done);
    assert.deepEqual(mission.recentHits, expectedHits);
    assert.equal(mission.streak, expectedHits.length);
  });
}

test('Last Stand treats missing recent hits as empty and rechecks the objective', () => {
  const state = sortieState(5);
  state.mission.streak = 3;
  state.mission.objectives[0].done = true;
  for (const zone of state.mission.fireZones) zone.hits = 1;
  assert.equal(evaluateObjectives(state).earned, 0);
});

test('Last Stand caps recent hits and ignores hits on a contained front', () => {
  const state = flightScene(5);
  const ctx = flightContext();
  const { mission, plane } = state;
  const [zone] = mission.fireZones;
  mission.recentHits = Array(8).fill('F6b');
  mission.streak = 8;
  for (let hit = 0; hit < 2; hit++) {
    plane.tankRelease.push({ elapsed: 1, t: 1, impactX: zone.x, impactZ: zone.z, q: 0.5 });
    runFirefightingSortie(ctx, state, neutral, 0);
  }
  assert.equal(zone.contained, true);
  assert.deepEqual(mission.recentHits, [...Array(7).fill('F6b'), zone.id]);
  assert.equal(mission.streak, 8);
});

for (const duringRollout of [false, true]) {
  test(`hull depletion ${duringRollout ? 'during rollout' : 'on hard touchdown'} fails the sortie`, () => {
    const state = flightScene(0, {
      x: 1100, y: runway.y + 0.01, V: 40, psi: 90, theta: -4.4, hull: duringRollout ? 16 : 15,
    });
    const ctx = flightContext();
    state.mission.objectives[0].done = state.mission.objectives[1].done = true;
    const progress = structuredClone(state.progress);
    runFirefightingSortie(ctx, state, { ...neutral, pitchGoal: -4.4 }, dt);
    assert.equal(state.landing?.hard, true);
    if (duringRollout) {
      assert.equal(state.scene, 'touchdown');
      assert.equal(state.plane.hull, 1);
      assert.equal(state.outcome, null);
      Object.assign(state.plane, { V: 1.05, hull: 4 * dt, temp: 115 });
      runFirefightingSortie(ctx, state, { ...neutral, brake: true }, dt);
      assert.ok(state.plane.V <= 1);
    }
    assert.equal(state.plane.hull, 0);
    assert.deepEqual(state.outcome, {
      success: false, failReason: 'HULL FAILURE', score: 0, grade: 'F', credits: 0, medals: [],
    });
    runFirefightingSortie(ctx, state, neutral, 1.2);
    assert.equal(state.scene, 'result');
    assert.deepEqual(state.progress, progress);
  });
}

test('SCOOP shows readiness or a blocker in the radio and expires after three seconds', () => {
  const radio = [];
  const ctx = flightContext(radio);
  const state = flightScene(0, { y: 14 });
  const click = { ...neutral, scoopHint: true };
  runFirefightingSortie(ctx, state, click, 0);
  assert.equal(radio.join(' '), 'SCOOP NOW — HOLD 80-105 KT AT 3 M');
  Object.assign(state.plane, { y: 100, V: 55 });
  radio.length = 0;
  runFirefightingSortie(ctx, state, click, 0);
  assert.equal(radio.join(' '), 'SCOOP: TOO HIGH');
  runFirefightingSortie(ctx, state, neutral, 2);
  assert.equal(state.message, 'SCOOP: TOO HIGH');
  runFirefightingSortie(ctx, state, neutral, 1);
  assert.equal(state.message, null);
});

for (const [index, limit] of [[3, 30], [5, 50]]) {
  test(`${sorties[index].name} shows landing guidance while the village is within its limit`, () => {
    const state = flightScene(index, { x: 900, y: 80 });
    const { mission } = state;
    for (const objective of mission.objectives) objective.done = !['village', 'land'].includes(objective.id);
    if (index === 5) mission.recentHits = mission.fireZones.map(({ id }) => id);
    mission.village.damage = limit;
    runFirefightingSortie(flightContext(), state, neutral, 0);
    assert.ok(mission.landingAdvisory);
    assert.equal(mission.objectives.find(({ id }) => id === 'village').done, false);
    mission.village.damage = limit + 0.01;
    runFirefightingSortie(flightContext(), state, neutral, 0);
    assert.equal(mission.landingAdvisory, null);
  });
}

function medalState() {
  const state = sortieState(5);
  Object.assign(state.plane, { x: 980, fuel: 37, hull: 125, maxHull: 125 });
  state.landing = { sink: 1.5 };
  state.outcome = { success: true };
  state.mission.fireZones[0].intensity = 0.05;
  state.mission.stats.drops = 1;
  state.mission.recentHits = ['F6a', 'F6b', 'F6c'];
  return state;
}

test('successful sortie can earn exactly the six catalog medals', () => {
  assert.deepEqual(MEDAL_CATALOG.map(medal => medal.id), medalConditions.map(([id]) => id));
  assert.deepEqual(awardFlightMedals(medalState()), MEDAL_CATALOG);
});

for (const [id, breakCondition] of medalConditions) {
  test(`${id} medal requires its own condition`, () => {
    const state = medalState();
    breakCondition(state);
    assert.deepEqual(awardFlightMedals(state), MEDAL_CATALOG.filter(medal => medal.id !== id));
  });
}

test('failed sortie earns no medals', () => {
  const state = medalState();
  state.outcome.success = false;
  assert.deepEqual(awardFlightMedals(state), []);
});

for (const [id, flag, cost, effect, expected] of [
  ['fuel', 'fuelEff', 3, 'fuelFactor', 0.9],
  ['cooling', 'cooling', 4, 'coolingFactor', 1.25],
  ['plating', 'plating', 5, 'maxHull', 125],
  ['nozzle', 'nozzle', 6, 'dropRadiusBonus', 6],
]) {
  test(`${id} refit costs ${cost} credits and applies its performance effect`, () => {
    const progress = { credits: cost + 1, refits: {} };
    const result = applyAircraftRefit(progress, id);
    assert.equal(result.applied, true);
    assert.equal(result.cost, cost);
    assert.equal(progress.credits, 1);
    assert.deepEqual(progress.refits, { [flag]: 1 });
    assert.equal(computeLoadedPerformance(0, progress.refits)[effect], expected);
    const owned = applyAircraftRefit(progress, id);
    assert.deepEqual([owned.applied, owned.reason, owned.cost], [false, 'OWNED', 0]);
    assert.equal(progress.credits, 1);
  });

  test(`${id} refit leaves progress intact if credits are insufficient`, () => {
    const progress = { credits: cost - 1, refits: {} };
    const result = applyAircraftRefit(progress, id);
    assert.deepEqual([result.applied, result.reason, result.cost], [false, 'CREDITS', cost]);
    assert.deepEqual(progress, { credits: cost - 1, refits: {} });
  });
}

test('normal game state uses the supplied seed for weather and randomness', () => {
  const first = createGameState(0);
  const second = createGameState(0);
  assert.equal(first.seed, 0);
  assert.deepEqual(first.weather, second.weather);
  assert.equal(first.rng(), second.rng());
  assert.notEqual(first.weather.phase, createGameState(1).weather.phase);
});

test('same seed and input sequence produce identical positions at every tick', () => {
  function fly(seed) {
    const plane = airborne();
    const state = { plane, t: 0, weather: createMountainWeather(sorties[1], seed) };
    const positions = [];
    for (let tick = 0; tick < 300; tick++) {
      state.t = plane.t;
      const input = { ...neutral, throttleDelta: tick < 60 ? 0.001 : 0,
        pitchGoal: tick < 100 ? 3 : -2, bankGoal: tick < 150 ? 15 : -10 };
      stepAircraft(plane, input, sampleRidgeWind(state), dt);
      positions.push([plane.x, plane.y, plane.z]);
    }
    return positions;
  }
  const positions = fly(19);
  assert.ok(positions.flat().every(Number.isFinite));
  assert.deepEqual(fly(19), positions);
  assert.notDeepEqual(fly(20), positions);
});

for (const [shot, scene] of [['cover', 'flight'], ['board', 'board'], ['scoop', 'flight'], ['result', 'result']]) {
  test(`${shot} shot repeats telemetry source data for seed 19`, () => {
    const { rng, ...first } = prepareShotState(shot, 19);
    const { rng: nextRng, ...second } = prepareShotState(shot, 19);
    assert.equal(first.scene, scene);
    assert.equal(first.frozen, true);
    assert.deepEqual(second, first);
    assert.equal(nextRng(), rng());
  });
}

test('cover shows fuel 84, return 15 and DROP NOW from the real burn formula', () => {
  const state = prepareShotState('cover', 19);
  const { fuel, returnPct, reservePct, advice } = predictReturnFuel(state);
  assert.deepEqual({ fuel, returnPct, reservePct, advice },
    { fuel: 84, returnPct: 15, reservePct: 69, advice: 'DROP NOW' });
  const elapsed = state.mission.timeLimit - state.mission.timeLeft;
  near(state.plane.fuel, 100 - (0.10 + 0.20 * state.plane.throttle) * elapsed);
});

test('PINE 09 and 27 approaches stay low while terrain rises outside the valley', () => {
  assert.ok(sampleTerrainHeight(860, 0) <= 13);
  assert.ok(sampleTerrainHeight(1850, 0) <= 13);
  assert.ok(sampleTerrainHeight(900, 300) >= 20);
});

test('Tarn Isle rises out of scoopable water under both F1 fire zones', () => {
  for (const sortie of sorties.slice(0, 2)) {
    const { x, z } = sortie.zones[0];
    assert.deepEqual([x, z], [380, 96]);
    assert.equal(sampleTerrainHeight(x, z), 42);
    assert.equal(waterKindAt(x, z), null);
    assert.equal(biomeAt(x, z, 42), 'forest');
    assert.equal(biomeAt(375, 100, 42), 'meadow');
    assert.equal(sampleTerrainHeight(x + 100, z), 12);
    assert.equal(waterKindAt(x + 95, z), 'lake');
  }
});

test('cover curtain lands at the F1 ring centre', () => {
  const state = prepareShotState('cover', 19);
  const { plane, mission } = state;
  assert.equal(plane.tankRelease.length, 1);
  const [curtain] = plane.tankRelease;
  const wind = sampleRidgeWind(state);
  const { x0, y0, z0, gx, gz, elapsed } = curtain;
  near(elapsed, 1.2);
  assert.equal(sampleTerrainHeight(plane.x, plane.z), 12);
  assert.equal(waterKindAt(plane.x, plane.z), 'lake');
  near(plane.x, x0 + gx * elapsed);
  near(plane.z, z0 + gz * elapsed);
  const predicted = predictDropPoint({ ...plane, x: x0, y: y0, z: z0 }, wind);
  assert.equal(predicted.inWindow, true);
  const { impacts } = releaseWaterCurtain(plane, wind, curtain.t, false);
  assert.equal(impacts.length, 1);
  const ring = mission.fireZones.find(zone => zone.id === 'F1');
  assert.deepEqual([ring.x, ring.z], [380, 96]);
  near(predicted.x, ring.x);
  near(predicted.z, ring.z);
  assert.deepEqual([impacts[0].x, impacts[0].z], [ring.x, ring.z]);
  const nextDrop = predictDropPoint(plane, wind);
  assert.equal(nextDrop.h, 88);
  near(nextDrop.x, ring.x + gx * elapsed);
  near(nextDrop.z, ring.z + gz * elapsed);
});

test('DROP READY lights only when a new drop is possible and aimed inside the hit radius', () => {
  const state = prepareShotState('cover', 19);
  let lamp;
  const ctx = new Proxy({
    measureText: text => ({ width: text.length * 10 }),
    arc(x, y) {
      if (x === 455 && y === 625) lamp = this.fillStyle;
    },
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const { plane, mission } = state;
  const [curtain] = plane.tankRelease;
  const [zone] = mission.fireZones;
  const aimed = { ...plane, x: curtain.x0, z: curtain.z0, tankRelease: [], water: 0.25 };
  const ground = sampleTerrainHeight(aimed.x, aimed.z);
  for (const [overrides, expected] of [
    [{ tankRelease: [curtain] }, '#465361'],
    [{ tankRelease: [{ ...curtain, elapsed: curtain.t }] }, '#FFD17A'],
    [{ water: 0.249 }, '#465361'],
    [{ stalled: true }, '#465361'],
    [{ grounded: true }, '#465361'],
    [{ V: 43.69 }, '#465361'],
    [{ V: 64.31 }, '#465361'],
    [{ y: ground + 29.99 }, '#465361'],
    [{ y: ground + 90.01 }, '#465361'],
    [{ y: ground + 30, V: 43.7 }, '#FFD17A'],
    [{ y: ground + 90, V: 64.3 }, '#FFD17A'],
  ]) {
    Object.assign(plane, aimed, overrides);
    const { x, z } = predictDropPoint(plane, sampleRidgeWind(state));
    Object.assign(zone, { x, z });
    drawPilotHUD(ctx, state);
    assert.equal(lamp, expected, JSON.stringify(overrides));
  }
  zone.x += 44;
  drawPilotHUD(ctx, state);
  assert.equal(lamp, '#465361');
  plane.refits.nozzle = 1;
  drawPilotHUD(ctx, state);
  assert.equal(lamp, '#FFD17A');
  // A contained ash mark is no longer a target: aiming at it must not light DROP READY.
  Object.assign(zone, { intensity: 0, burning: false, contained: true });
  drawPilotHUD(ctx, state);
  assert.equal(lamp, '#465361');
});

test('a takeoff roll that leaves the runway overruns instead of rolling on', () => {
  const plane = createPlaneState(sorties[0]);
  Object.assign(plane, { x: 1730, z: 0, throttle: 1, V: 60 });
  const events = [];
  for (let tick = 0; tick < 60 && events.at(-1)?.crash == null; tick++) {
    events.push(stepAircraft(plane, neutral, calm, dt));
  }
  assert.deepEqual(events.at(-1).crash, { reason: 'OVERRUN' });
  assert.ok(plane.x > runway.x1);
});

test('Tarn Isle shoreline matches the scoopable water boundary', () => {
  for (const [x, z] of [[470, 96], [471, 96.78], [380, 180.5], [290, 100]]) {
    assert.equal(waterKindAt(x, z), 'lake');
    assert.equal(sampleTerrainHeight(x, z), 12);
  }
  for (const [x, z] of [[455, 96], [380, 120], [380, 96]]) {
    assert.equal(waterKindAt(x, z), null);
    assert.ok(sampleTerrainHeight(x, z) > 12);
  }
});

test('a point ahead at camera height projects to the horizontal centre with pitch offset', () => {
  const camera = createChaseCamera(airborne());
  const ahead = projectWorldPoint(camera, camera.x + 100, camera.y, camera.z);
  const pitchOffset = 830 * Math.tan(7 * Math.PI / 180);
  assert.equal(ahead.visible, true);
  near(ahead.x, 640);
  near(ahead.y, 400 - pitchOffset);
  const axis = projectWorldPoint(camera, camera.x + 100, camera.y - 100 * Math.tan(7 * Math.PI / 180), camera.z);
  assert.equal(axis.visible, true);
  near(axis.x, 640);
  near(axis.y, 400);
});

test('a point behind the camera is invisible', () => {
  const camera = createChaseCamera(airborne());
  assert.equal(projectWorldPoint(camera, camera.x - 100, camera.y, camera.z).visible, false);
});

test('polyline clips crossing segments at the near plane in both directions', () => {
  const camera = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, focal: 830, cx: 640, cy: 400, near: 0.5 };
  const behind = { x: 0, y: 0, z: -1 };
  const ahead = { x: 2, y: 0, z: 3 };
  const nearPoint = { x: 1885, y: 400 };
  const end = { x: 640 + 2 * (830 / 3), y: 400 };
  assert.deepEqual(projectPolyline(camera, [behind, ahead]), [nearPoint, end]);
  assert.deepEqual(projectPolyline(camera, [ahead, behind]), [end, nearPoint]);
  assert.deepEqual(projectPolyline(camera, [behind, { ...behind, z: 0.25 }]), []);
});
