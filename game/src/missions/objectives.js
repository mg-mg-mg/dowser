export function evaluateObjectives(state) {
  const mission = state?.mission;
  const plane = state?.plane;
  const objectives = mission?.objectives ?? [];
  const rules = mission?.def?.landing;
  const villageLimit = rules?.villageMaxDamage ?? rules?.villageSurviveMax;
  const damage = mission?.village?.damage;
  let failed = mission?.failed || null;
  if (!failed && mission) {
    if ((mission.timeLeft ?? Infinity) <= 0) failed = 'OUT OF TIME';
    else if (damage > villageLimit) failed = 'VILLAGE LOST';
    if (failed) mission.failed = failed;
  }

  const stoppedOnRunway = plane?.grounded === true && (plane.V ?? Infinity) <= 1
    && checkpoints.runway.isOnRunway(plane.x, plane.z ?? Infinity);
  const fuel = plane?.fuel ?? 0;
  let land;
  let otherDone = true;
  let earned = 0;
  let maxReward = 0;
  for (const objective of objectives) {
    maxReward += objective?.reward ?? 0;
    if (objective?.id === 'land') {
      land = objective;
      continue;
    }
    if (objective?.id === 'streak') {
      objective.done = streakSatisfied(mission);
    } else if (objective && !objective.done) {
      const met = objective.id === 'village'
        ? stoppedOnRunway && state.landing && Number.isFinite(damage) && damage <= villageLimit
        : conditionMet(objective.id, mission, plane);
      if (met) objective.done = true;
    }
    if (objective?.done) earned += objective.reward ?? 0;
    else otherDone = false;
  }
  if (land && !land.done && !failed && stoppedOnRunway && otherDone && fuel >= (rules?.minFuelPct ?? 0)) {
    land.done = true;
  }
  if (land?.done) earned += land.reward ?? 0;

  const allDone = !failed && otherDone && land?.done === true;
  let score = 0;
  let grade = failed ? 'F' : null;
  if (allDone) {
    const timeLimit = mission.timeLimit ?? mission.def?.timeLimit;
    const timeRatio = timeLimit > 0 ? (mission.timeLeft ?? 0) / timeLimit : 0;
    const base = maxReward > 0 ? 700 * earned / maxReward : 0;
    const quality = 200 * (state.landing?.L ?? 0);
    score = Math.min(1000, Math.round(base + quality + 50 * clampUnit(fuel / 100) + 50 * clampUnit(timeRatio)));
    grade = score >= 930 ? 'S' : score >= 850 ? 'A' : score >= 750 ? 'B' : 'C';
    mission.score = score;
    mission.grade = grade;
  }
  return { allDone, earned, maxReward, failed, score, grade, credits: Math.floor(score / 100) };
}

import { createPineRunway } from '../world/airfield.js';
import { createAshcrownRange } from '../world/ashcrown.js';
import { waterKindAt } from '../world/terrain.js';

const checkpoints = { runway: createPineRunway(), saddle: createAshcrownRange().saddle };

export function streakSatisfied(mission) {
  const last3 = Array.isArray(mission?.recentHits) ? mission.recentHits.slice(-3) : [];
  return last3.length === 3 && new Set(last3).size === 3;
}

function conditionMet(id, mission, plane) {
  const zones = mission.fireZones ?? [];
  switch (id) {
    case 'scoop':
      // shortcut: mixed-source scoops need an active lake scoop, use a source-specific fill event when available.
      return plane?.water >= 0.5 && waterKindAt(plane.x, plane.z) === 'lake'
        && (plane.scooping || (mission.stats?.scoops > 0 && !mission.stats.pondScoop));
    case 'pond':
      return mission.stats?.pondScoop === true;
    case 'saddle': {
      const { x, z, passRadius } = checkpoints.saddle;
      return plane?.grounded === false && Math.hypot(plane.x - x, plane.z - z) <= passRadius;
    }
    case 'drop':
    case 'f1':
    case 'f2':
    case 'f3':
    case 'f4a':
    case 'f4b':
    case 'f5': {
      const zoneId = id === 'drop' ? 'f1' : id;
      const zone = zones.find(entry => entry?.id?.toLowerCase() === zoneId);
      return zone?.intensity == null ? zone?.contained === true : zone.intensity <= 0.05;
    }
    default:
      return false;
  }
}

function clampUnit(value) {
  return Math.max(0, Math.min(1, value));
}
