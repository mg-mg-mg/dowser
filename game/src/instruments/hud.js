export function drawPilotHUD(ctx, state) {
  const { plane, mission } = state;
  const wind = sampleRidgeWind(state);
  const perf = computeLoadedPerformance(plane.water, plane.refits);
  const reserve = predictReturnFuel(state);
  const { cream, teal, orange, crimson } = COLORS;
  const gold = '#FFD17A';
  const speed = Math.round(plane.V * 1.94384);
  const heading = wrap(Math.round(plane.psi));
  const windAngle = Math.atan2(wind.wx, wind.wz);
  const advisory = mission.landingAdvisory;
  const target = (!advisory && nearest(plane, mission.fireZones.filter(zone => zone.burning)))
    || runway.thresholdFor(plane.x, plane.z);
  const bearing = Math.atan2(target.x - plane.x, target.z - plane.z) * 180 / Math.PI;

  ctx.save();
  ctx.textBaseline = 'middle';
  for (const [x, label, value] of [
    [20, 'ALT', `${String(Math.round(plane.y)).padStart(3, '0')} m`],
    [490, 'HDG', `${String(heading).padStart(3, '0')}°`],
    [960, 'SPD', `${speed} kt`],
  ]) {
    panel(ctx, x, 10, 300, 72);
    text(ctx, label, x + 16, 46, 24);
    text(ctx, value, x + 283, 48, 60, cream, 'right', true, 213);
  }

  panel(ctx, 400, 88, 480, 28);
  for (let tick = Math.ceil((heading - 57) / 10) * 10; tick <= heading + 57; tick += 10) {
    const x = 640 + (tick - heading) * 4;
    ctx.fillStyle = cream;
    ctx.fillRect(x - 0.5, 90, 1, tick % 30 === 0 ? 6 : 9);
    const degrees = wrap(tick);
    if (tick % 30 === 0 && x > 419 && x < 852) {
      text(ctx, ['N', 'E', 'S', 'W'][degrees / 90] ?? String(degrees), x, 106, 18, cream, 'center');
    }
  }
  const marker = 640 + Math.max(-55, Math.min(55, wrap(bearing - heading + 180) - 180)) * 4;
  arrow(ctx, marker, 93, Math.PI, gold, 5);
  arrow(ctx, 863, 102, windAngle - plane.psi * Math.PI / 180, teal, 9);

  panel(ctx, 320, 122, 640, 44);
  // shortcut: infer drops from tank level, track the active load if scoop accounting grows.
  const drops = Math.min(mission.stats.drops, Math.floor((1 - plane.water) * 2 + 1e-6));
  text(ctx, `SORTIE ${mission.def.index + 1}/6 · ${mission.def.name.toUpperCase()} · DROP ${drops}/2`,
    640, 145, 28, cream, 'center', true, 612);
  if (advisory) {
    panel(ctx, 320, 172, 640, 39, gold);
    const glide = advisory.onGlide ? 'GLIDE OK' : advisory.glideSlopeDeg < 1.5 ? 'GLIDE LOW' : 'GLIDE HIGH';
    text(ctx, `LANDING · ${advisory.threshold.name} · ${(advisory.distance / 1000).toFixed(1)} km · ${advisory.recommendedKt} kt · ${glide}`,
      640, 192, 26, gold, 'center', true, 612);
  }

  panel(ctx, 16, 128, 282, 232);
  text(ctx, 'OBJECTIVES', 30, 151, 22, cream, 'left', true);
  ctx.fillStyle = '#425668';
  ctx.fillRect(30, 170, 254, 1);
  for (const [i, objective] of mission.objectives.slice(0, 4).entries()) {
    const y = 191 + i * 32;
    const color = objective.done ? teal : cream;
    text(ctx, `${objective.done ? '☑' : '☐'} ${objective.label}`, 30, y, 24, color, 'left', false, 194);
    text(ctx, `+${objective.reward}`, 284, y, 24, color, 'right');
  }
  const seconds = Math.max(0, Math.ceil(mission.timeLeft));
  text(ctx, `TIME ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    30, 332, 34, mission.timeLeft < 30 ? crimson : cream, 'left', true);

  panel(ctx, 982, 128, 282, 272);
  const hull = Math.round(100 * plane.hull / (plane.maxHull ?? perf.maxHull));
  const water = Math.round(100 * plane.water);
  const temp = Math.round(plane.temp);
  const bars = [
    [`WATER ${water}%`, plane.water, teal],
    [`FUEL ${reserve.fuel}%`, plane.fuel / 100, gold],
    [`HULL ${hull}%`, hull / 100, cream],
    [`TEMP ${temp}°C`, (plane.temp - 20) / 120, plane.temp > 105 ? crimson : orange],
  ];
  for (const [i, [label, fraction, color]] of bars.entries()) {
    const y = 152 + i * 36;
    text(ctx, label, 996, y, 22);
    ctx.fillStyle = '#384553';
    ctx.fillRect(1139, y - 8, 111, 16);
    ctx.fillStyle = color;
    ctx.fillRect(1139, y - 8, 111 * Math.max(0, Math.min(1, fraction)), 16);
  }
  text(ctx, `WIND ${Math.round(Math.hypot(wind.wx, wind.wz) * 1.94384)} kt`, 996, 303, 22);
  arrow(ctx, 1150, 303, windAngle, teal, 9);
  text(ctx, `STALL ${Math.round(perf.stallKt)} kt`, 996, 337, 22, plane.stallWarn || plane.stalled ? '#FF8074' : cream);
  text(ctx, `V/S ${plane.w >= 0 ? '+' : ''}${plane.w.toFixed(1)} m/s`, 996, 371, 22);

  panel(ctx, 16, 366, 282, 92);
  text(ctx, 'CINDER HOLLOW TOWER', 29, 385, 20, cream, 'left', true, 256);
  const radio = state.message || mission.message || mission.def.radio[Math.floor(state.t / 5) % mission.def.radio.length];
  radioLines(ctx, radio);

  panel(ctx, 986, 412, 278, 174);
  text(ctx, `FUEL ${reserve.fuel}% · RETURN ${reserve.returnPct}%`, 1125, 464, 34, cream, 'center', true, 252);
  const adviceColor = reserve.advice === 'LOW FUEL' ? crimson : advisory ? teal : orange;
  text(ctx, `${reserve.advice} — RESERVE ${reserve.reservePct}%`, 1125, 532, 24, adviceColor, 'center', true, 252);

  warningRow(ctx, state, wind, perf, reserve);

  panel(ctx, 0, 772, 1280, 28);
  text(ctx, 'W/S THROTTLE · ↑↓ PITCH · ←→ BANK · SPACE DROP · G GEAR · B BRAKE · MOUSE STEER · P PAUSE',
    16, 787, 18, cream, 'left', false, 925);
  text(ctx, '6 SORTIES · 4 REFITS · 6 MEDALS', 1264, 787, 20, cream, 'right');

  if (typeof state.caption === 'string' && state.caption) {
    const y = advisory ? 259 : 224;
    panel(ctx, 300, y - 44, 680, 88);
    text(ctx, state.caption, 640, y, 76, cream, 'center', true, 644);
  }
  ctx.restore();
}

import { COLORS } from '../art/landscape.js';
import { predictDropPoint } from '../fire/drop.js';
import { scoopLakeWater } from '../fire/scoop.js';
import { HUD_BUTTONS } from '../flight/controls.js';
import { computeLoadedPerformance } from '../flight/waterLoad.js';
import { sampleRidgeWind } from '../flight/wind.js';
import { predictReturnFuel } from '../missions/reserve.js';
import { createPineRunway } from '../world/airfield.js';

const runway = createPineRunway();

function warningRow(ctx, { plane, mission }, wind, perf, reserve) {
  const { cream, teal, orange, crimson } = COLORS;
  const impact = predictDropPoint(plane, wind);
  const insideZone = (x, z) => mission.fireZones.some(zone =>
    Math.hypot(x - zone.x, z - zone.z) <= 40 + perf.dropRadiusBonus);
  const predictionInside = impact.inWindow && insideZone(impact.x, impact.z);
  const curtainImpactInside = plane.tankRelease?.some(({ elapsed, t, impactX, impactZ }) =>
    elapsed < t && insideZone(impactX, impactZ));
  const ready = predictionInside || curtainImpactInside;
  const scooping = plane.scooping || scoopLakeWater({ ...plane }, { pitchGoal: 0 }, 0).filling;
  panel(ctx, 300, 594, 440, 40);
  const lamps = [
    ['GEAR', plane.gear === 1 && !plane.grounded, cream],
    ['STALL', plane.stallWarn || plane.stalled, crimson],
    ['HOT', plane.temp > 105, orange],
    ['SCOOP', scooping, teal],
    ['DROP READY', ready, '#FFD17A'],
    ['LOW FUEL', reserve.advice === 'LOW FUEL', orange],
  ];
  for (const [i, [label, lit, color]] of lamps.entries()) {
    const x = 304 + (i % 3) * 146, y = 596 + 20 * Math.floor(i / 3) + 9;
    ctx.fillStyle = lit ? color : '#465361';
    ctx.beginPath();
    ctx.arc(x + 5, y, 5, 0, 2 * Math.PI);
    ctx.fill();
    text(ctx, label, x + 15, y, 18, lit ? cream : '#B5C1CA', 'left', false, 126);
  }
  for (const { id, label, x, y, w, h } of HUD_BUTTONS) {
    const active = { drop: ready, gear: plane.gear === 1, scoop: scooping }[id];
    panel(ctx, x, y, w, h, active ? teal : cream);
    text(ctx, label, x + w / 2, y + h / 2, 16, cream, 'center', true);
  }
}

function nearest(origin, zones) {
  let best, distance = Infinity;
  for (const zone of zones) {
    const candidate = Math.hypot(zone.x - origin.x, zone.z - origin.z);
    if (candidate < distance) {
      best = zone;
      distance = candidate;
    }
  }
  return best;
}

function wrap(degrees) {
  return ((degrees % 360) + 360) % 360;
}

function panel(ctx, x, y, w, h, border = COLORS.cream) {
  ctx.fillStyle = 'rgba(16, 29, 43, 0.91)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function text(ctx, label, x, y, size, color = COLORS.cream, align = 'left', bold = false, maxWidth = 1280) {
  ctx.textAlign = align;
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(label, x, y, maxWidth);
}

function radioLines(ctx, message) {
  ctx.font = '20px system-ui, sans-serif';
  const words = message.trim().split(/\s+/);
  let first = words.shift();
  while (words.length && ctx.measureText(`${first} ${words[0]}`).width <= 256) first += ` ${words.shift()}`;
  text(ctx, first, 29, 413, 20, COLORS.cream, 'left', false, 256);
  let second = words.join(' ');
  if (ctx.measureText(second).width > 256) {
    while (words.length > 1 && ctx.measureText(words.join(' ') + '…').width > 256) words.pop();
    second = words.join(' ') + '…';
  }
  if (second) text(ctx, second, 29, 437, 20, COLORS.cream, 'left', false, 256);
}

function arrow(ctx, x, y, angle, color, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.58, size * 0.72);
  ctx.lineTo(0, size * 0.35);
  ctx.lineTo(-size * 0.58, size * 0.72);
  ctx.fill();
  ctx.restore();
}
