export function runFirefightingSortie(ctx, state, input, dt) {
  if (!state.frozen) {
    if ((state.scene === 'flight' || state.scene === 'touchdown') && input.pause) {
      state.paused = !state.paused;
    } else if (!state.paused) {
      state.tick++;
      updateScene(state, input, dt);
    }
  }
  switch (state.scene) {
    case 'board': drawIncidentBoard(ctx, state); break;
    case 'briefing': drawSortieBriefing(ctx, state); break;
    case 'result': drawLandingDebrief(ctx, state); break;
    case 'refit':
      drawRefitScreen(ctx, state);
      if (state.message) {
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        text(ctx, state.message, 198, 625, 21, COLORS.navy);
        ctx.restore();
      }
      break;
    case 'flight':
    case 'touchdown':
    case 'crash': drawFlight(ctx, state); break;
  }
}

import { drawActiveFireline } from '../art/fireline.js';
import { drawAircraftShadow, drawGannetBomber } from '../art/gannet.js';
import { COLORS, drawVolcanicLake } from '../art/landscape.js';
import { createChaseCamera } from '../art/projection.js';
import { drawWaterCurtain } from '../art/water.js';
import { judgeWaterImpact } from '../fire/impact.js';
import { scoopBlocker } from '../fire/scoop.js';
import { advanceFireFronts } from '../fire/spread.js';
import { createPlaneState, stepAircraft } from '../flight/aircraft.js';
import { sampleRidgeWind } from '../flight/wind.js';
import { drawFlightGauges } from '../instruments/gauges.js';
import { drawPilotHUD } from '../instruments/hud.js';
import { drawNavigationMap } from '../instruments/navigation.js';
import { awardFlightMedals } from '../missions/medals.js';
import { evaluateObjectives } from '../missions/objectives.js';
import { applyAircraftRefit, REFIT_CATALOG } from '../missions/refit.js';
import { createSixSorties } from '../missions/sorties.js';
import { createPineRunway } from '../world/airfield.js';
import { createAshcrownRange } from '../world/ashcrown.js';
import { sampleTerrainHeight } from '../world/terrain.js';
import { createMountainWeather, updateMountainWeather } from '../world/weather.js';
import { drawIncidentBoard } from './board.js';
import { drawSortieBriefing, text } from './briefing.js';
import { drawLandingDebrief, drawRefitScreen } from './debrief.js';

const runway = createPineRunway();
let savedProgress;

export function createGameState(seed = Date.now() >>> 0) {
  let stored;
  try {
    stored = JSON.parse(savedProgress ?? localStorage.getItem('dowser.progress.v1'));
  } catch {}
  let rngSeed = seed >>> 0;
  const rng = () => {
    rngSeed = (Math.imul(rngSeed, 1664525) + 1013904223) >>> 0;
    return rngSeed / 2 ** 32;
  };
  const progress = {
    credits: Math.max(0, Math.floor(finite(stored?.credits))),
    selected: Math.min(5, Math.max(0, Math.floor(finite(stored?.selected)))),
    refits: { fuelEff: 0, cooling: 0, plating: 0, nozzle: 0 },
    records: Array.from({ length: 6 }, (_, index) => {
      const record = stored?.records?.[index];
      return {
        bestScore: Math.min(1000, Math.max(0, finite(record?.bestScore))),
        bestGrade: ['S', 'A', 'B', 'C', 'F'].includes(record?.bestGrade) ? record.bestGrade : null,
        medals: medalIds(record?.medals),
      };
    }),
    medalsAll: medalIds(stored?.medalsAll),
  };
  for (const flag of Object.keys(progress.refits)) progress.refits[flag] = Number(stored?.refits?.[flag] === 1);
  const state = { tick: 0, seed, rng, scene: 'board', frozen: false, caption: '6 SORTIES', captionTime: 0,
    shot: null, interactive: true, progress };
  startSortie(state, 0);
  return state;
}

export function startSortie(state, index) {
  const def = createSixSorties()[index];
  const fireZones = def.zones.map(zone => ({
    ...zone, burning: zone.intensity > 0.05, hits: 0, misses: 0, contained: false, lastResult: null,
  }));
  const { village: { x, z } } = createAshcrownRange();
  state.mission = {
    def, fireZones, village: { x, z, damage: 0 },
    objectives: def.objectives.map(objective => ({ ...objective, done: false })),
    timeLeft: def.timeLimit, timeLimit: def.timeLimit, streak: 0, bestStreak: 0, recentHits: [],
    stats: { drops: 0, hits: 0, misses: 0, perfects: 0, scoops: 0, pondScoop: false },
    landingAdvisory: null, failed: null, message: null,
  };
  state.plane = createPlaneState(def, state.progress.refits);
  state.plane.fireZones = fireZones;
  state.weather = createMountainWeather(def, state.seed);
  Object.assign(state, { t: 0, paused: false, sceneTime: 0, landing: null, outcome: null, message: null,
    scoopHintTime: 0, caption: null, captionTime: 0 });
}

export function saveProgress(state) {
  try {
    savedProgress = JSON.stringify(state.progress);
    localStorage.setItem('dowser.progress.v1', savedProgress);
    savedProgress = undefined;
  } catch {}
}

export function telemetryOf(state) {
  const { plane = {}, mission, scene, tick, paused, frozen, outcome } = state;
  const { x, y, z, V, psi, theta, phi, w, throttle, gear, water, fuel, hull, temp } = plane;
  const { stats } = mission ?? {};
  return {
    scene, tick: finite(tick), paused: !!paused, frozen: !!frozen,
    sortie: finite((mission?.def?.index ?? -1) + 1), x: finite(x), y: finite(y), z: finite(z),
    agl: finite(y - sampleTerrainHeight(x, z)), speed: finite(V), kt: finite(V * 1.94384),
    heading: finite(psi), pitch: finite(theta), bank: finite(phi), vs: finite(w),
    throttle: finite(throttle), gear: Number(gear === 1), water: finite(water),
    fuel: finite(fuel), hull: finite(hull), temp: finite(temp),
    grounded: !!plane.grounded, stalled: !!plane.stalled, scooping: !!plane.scooping,
    drops: finite(stats?.drops), hits: finite(stats?.hits), misses: finite(stats?.misses),
    fireLeft: mission?.fireZones?.filter(zone => zone.burning).length ?? 0,
    village: finite(mission?.village?.damage), timeLeft: finite(mission?.timeLeft), outcome: outcome ?? null,
  };
}

function finite(value) {
  return Number.isFinite(value) ? value : 0;
}

function medalIds(value) {
  return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : [];
}

function updateScene(state, input, dt) {
  const { progress, mission } = state;
  const index = mission.def.index;
  const direction = Number(!!input.right) - Number(!!input.left);
  switch (state.scene) {
    case 'board':
      if (direction) {
        progress.selected = (progress.selected + direction + 6) % 6;
        saveProgress(state);
      }
      if (input.confirm) {
        startSortie(state, progress.selected);
        state.scene = 'briefing';
      }
      break;
    case 'briefing':
      if (input.confirm) {
        startSortie(state, index);
        state.scene = 'flight';
        state.message = mission.def.radio[0];
      }
      break;
    case 'flight': updateFlight(state, input, dt); break;
    case 'touchdown': updateTouchdown(state, input, dt); break;
    case 'crash':
      state.sceneTime += dt;
      if (state.sceneTime >= 1.2) enterResult(state);
      break;
    case 'result':
      if (input.confirm) {
        if (state.outcome.success) {
          progress.refitSelection = 0;
          state.message = null;
          state.scene = 'refit';
        } else {
          startSortie(state, index);
          state.scene = 'briefing';
        }
      }
      break;
    case 'refit': {
      const count = REFIT_CATALOG.length + 1;
      const selection = progress.refitSelection = ((progress.refitSelection ?? 0) + direction + count) % count;
      if (!input.confirm) break;
      const refit = REFIT_CATALOG[selection];
      if (refit) {
        const { applied, reason } = applyAircraftRefit(progress, refit.id);
        state.message = applied ? `${refit.name} INSTALLED` : `${refit.name} — ${reason}`;
        saveProgress(state);
      } else if (index < 5) {
        progress.selected = index + 1;
        startSortie(state, progress.selected);
        state.scene = 'briefing';
        saveProgress(state);
      } else {
        state.scene = 'board';
        state.caption = '6 SORTIES';
      }
      break;
    }
  }
}

function updateFlight(state, input, dt) {
  const { plane, mission, progress } = state;
  const blocker = input.scoopHint ? scoopBlocker(plane) : null;
  if (state.scoopHintTime > 0 && (state.scoopHintTime -= dt) <= 0) state.message = null;
  let message;
  if (input.gear && !plane.grounded) plane.gear = 1 - plane.gear;
  const { drop, scoop, crash, touchdown } = advancePlane(state, input, dt);
  for (const impact of drop.impacts) {
    let closest, distance = Infinity;
    for (const zone of mission.fireZones) {
      const candidate = Math.hypot(zone.x - impact.x, zone.z - impact.z);
      if (candidate < distance) {
        closest = zone;
        distance = candidate;
      }
    }
    if (!closest) continue;
    const wasContained = closest.contained;
    const wasBurning = closest.intensity > 0.05;
    const { result, e, contained } = judgeWaterImpact(impact, closest, progress.refits);
    closest.lastResult = result;
    closest.contained = contained;
    if (result === 'MISS') {
      mission.stats.misses++;
      closest.misses++;
      mission.streak = 0;
      mission.recentHits = [];
      message = `MISS ${Math.round(e)} m — re-scoop and try again.`;
    } else {
      mission.stats.hits++;
      closest.hits++;
      if (result === 'PERFECT') mission.stats.perfects++;
      if (wasBurning) {
        const recentHits = mission.recentHits ??= [];
        recentHits.push(closest.id);
        if (recentHits.length > 8) recentHits.shift();
        mission.streak = recentHits.length;
        mission.bestStreak = Math.max(mission.bestStreak, mission.streak);
      }
      message = contained && !wasContained ? `Fire line ${closest.id} contained.` : `${result} — ${closest.id}`;
    }
    mission.message = message;
  }
  if (state.captionTime > 0 && (state.captionTime -= dt) <= 0) state.caption = null;
  if (drop.released) {
    mission.stats.drops++;
    message = 'WATER AWAY';
    state.caption = 'WATER AWAY';
    state.captionTime = 2.4;
  }
  if (scoop.filling) {
    mission.stats.scoops++;
    if (scoop.kind === 'pond') mission.stats.pondScoop = true;
  }
  if (scoop.full) {
    message = 'TANK FULL';
    state.caption = 'TANK FULL';
    state.captionTime = 1.4;
  } else if (scoop.earlyBreak) message = `EARLY BREAK — ${Math.round(plane.water * 100)}%`;
  if (message) {
    if (state.scoopHintTime > 0 || input.scoopHint) mission.message = message;
    else state.message = message;
  }
  if (input.scoopHint) {
    state.message = blocker ? `SCOOP: ${blocker}` : 'SCOOP NOW — HOLD 80-105 KT AT 3 M';
    state.scoopHintTime = 3;
  }
  advanceFireFronts(mission, dt);
  mission.timeLeft -= dt;

  const { failed } = evaluateObjectives(state);
  if (failed) {
    state.outcome = failure(failed);
    enterResult(state);
  } else if (crash) {
    state.outcome = failure(crash.reason === 'DITCH' ? 'DITCHED' : crash.reason === 'OVERRUN' ? 'OVERRUN' : `CRASHED — ${crash.reason}`);
    state.scene = 'crash';
    state.sceneTime = 0;
  } else if (touchdown) {
    state.landing = { ...touchdown, fuel: plane.fuel };
    if (touchdown.hard) plane.hull = Math.max(0, plane.hull - 15);
    if (failIfHullDepleted(state)) return;
    state.scene = 'touchdown';
    state.sceneTime = 0;
  }
  const { villageMaxDamage, villageSurviveMax } = mission.def.landing;
  const villageSafe = mission.village.damage <= (villageMaxDamage ?? villageSurviveMax);
  mission.landingAdvisory = mission.objectives.every(({ id, done }) =>
    id === 'land' || done || (id === 'village' && villageSafe))
    && runway.distanceToRunway(plane.x, plane.z) <= 1200 ? runway.approachReport(plane) : null;
}

function advancePlane(state, input, dt) {
  const events = stepAircraft(state.plane, input, sampleRidgeWind(state), dt);
  state.t = state.plane.t;
  updateMountainWeather(state.weather, dt);
  return events;
}

function updateTouchdown(state, input, dt) {
  state.sceneTime += dt;
  if (state.outcome) {
    if (state.sceneTime >= 1.2) enterResult(state);
    return;
  }
  const { plane, progress, mission } = state;
  advancePlane(state, { ...input, throttleDelta: 0, drop: false }, dt);
  if (failIfHullDepleted(state)) return;
  if (plane.V > 1) {
    if (!runway.isOnRunway(plane.x, plane.z)) {
      state.outcome = failure('OVERRUN');
      enterResult(state);
    }
    return;
  }
  const { failed, allDone, score, grade, credits } = evaluateObjectives(state);
  state.sceneTime = 0;
  if (!allDone) {
    state.outcome = failure(failed || 'LANDING FAILED');
    return;
  }
  const medals = awardFlightMedals(state);
  state.outcome = { success: true, score, grade, credits, medals, failReason: null };
  state.caption = `TOUCHDOWN · ${grade}`;
  state.captionTime = 0;
  const earned = medals.map(({ id }) => id);
  const record = progress.records[mission.def.index];
  if (score > record.bestScore) Object.assign(record, { bestScore: score, bestGrade: grade });
  record.medals = [...new Set([...record.medals, ...earned])];
  progress.medalsAll = [...new Set([...progress.medalsAll, ...earned])];
  progress.credits += credits;
  saveProgress(state);
}

function failure(failReason) {
  return { success: false, failReason, score: 0, grade: 'F', credits: 0, medals: [] };
}

function failIfHullDepleted(state) {
  if (state.plane.hull <= 0 && !state.outcome) {
    state.outcome = failure('HULL FAILURE');
    saveProgress(state);
    enterResult(state);
    return true;
  }
  return false;
}

function enterResult(state) {
  state.scene = 'result';
  state.sceneTime = 0;
  state.captionTime = 0;
  if (!state.outcome?.success) state.caption = null;
}

function drawFlight(ctx, state) {
  const { plane, landing, scene, paused } = state;
  const camera = createChaseCamera(plane);
  if (typeof state.cameraDistance === 'number' || typeof state.cameraHeight === 'number') {
    const yaw = plane.psi * Math.PI / 180;
    const distance = state.cameraDistance ?? 30, height = state.cameraHeight ?? 10;
    camera.x = plane.x - distance * Math.sin(yaw);
    camera.z = plane.z - distance * Math.cos(yaw);
    camera.y = plane.y + height;
  }
  if (typeof state.cameraPitch === 'number') camera.pitch = state.cameraPitch * Math.PI / 180;
  if (typeof state.cameraYawOffset === 'number') camera.yaw += state.cameraYawOffset * Math.PI / 180;
  if (state.cameraFocal) camera.focal = state.cameraFocal;
  drawVolcanicLake(ctx, camera, state);
  drawActiveFireline(ctx, camera, state);
  drawWaterCurtain(ctx, camera, plane, state);
  drawAircraftShadow(ctx, camera, plane);
  drawGannetBomber(ctx, 640, 445, 430, plane, state);
  drawPilotHUD(ctx, state);
  drawFlightGauges(ctx, state);
  drawNavigationMap(ctx, state);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (scene === 'touchdown' && landing) {
    ctx.fillStyle = '#101D2BE8';
    ctx.fillRect(312, 221, 656, 64);
    text(ctx, `TOUCHDOWN · ${Math.round(landing.speedKt)} kt · ${landing.sink.toFixed(1)} m/s`, 640, 253, 36);
  } else if (scene === 'crash') {
    const vignette = ctx.createRadialGradient(640, 400, 185, 640, 400, 730);
    vignette.addColorStop(0, '#C6382D00');
    vignette.addColorStop(1, '#C6382DD9');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#101D2BE8';
    ctx.fillRect(150, 280, 980, 120);
    text(ctx, state.outcome.failReason, 640, 340, 64, COLORS.cream, 930);
  }
  if (paused) {
    ctx.fillStyle = '#101D2BBD';
    ctx.fillRect(0, 0, 1280, 800);
    text(ctx, 'PAUSED', 640, 363, 80);
    text(ctx, 'P — RESUME', 640, 445, 28, COLORS.teal);
  }
  ctx.restore();
}
