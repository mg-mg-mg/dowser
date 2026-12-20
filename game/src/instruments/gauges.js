export function drawFlightGauges(ctx, state) {
  const { plane } = state;
  const { navy, cream, crimson, teal } = COLORS;
  const stallKt = computeLoadedPerformance(plane.water, plane.refits).stallKt;
  const heading = ((Math.round(plane.psi) % 360) + 360) % 360;
  const dials = [
    ['ASI', plane.V * 1.94384, 0, 160, '', [[0, stallKt, cream], [stallKt, 160, crimson]]],
    ['ATTITUDE'],
    ['ALT', plane.y, 0, 400, ' m'],
    ['HDG'],
    ['V/S', plane.w, -10, 10, '', [], 1],
    ['FUEL', plane.fuel, 0, 100, '%', [[0, 12, crimson]]],
    ['WATER', plane.water * 100, 0, 100, '%', [[0, 100, teal]]],
    ['TEMP', plane.temp, 20, 140, '°C', [[105, 140, crimson]]],
  ];

  ctx.save();
  ctx.fillStyle = navy;
  ctx.fillRect(0, 634, 1280, 134);
  ctx.fillStyle = cream;
  ctx.fillRect(0, 634, 1280, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [i, [label, value, min, max, unit, arcs, decimals]] of dials.entries()) {
    ctx.save();
    ctx.translate(86 + 156 * i, 696);
    const face = ctx.createRadialGradient(0, 0, 7, 0, 0, 48);
    face.addColorStop(0, '#0C1724');
    face.addColorStop(0.72, '#0C1724');
    face.addColorStop(1, '#21606B');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, 49, 0, 2 * Math.PI);
    ctx.fill();
    if (label === 'ATTITUDE') drawArtificialHorizon(ctx, 0, 0, 46, plane.theta, plane.phi);
    else if (label === 'HDG') compass(ctx, heading, plane.psi);
    else needleDial(ctx, value, min, max, unit, arcs, decimals);

    ctx.strokeStyle = '#D2AE6B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = cream;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(label, 0, 60);
    ctx.restore();
  }
  ctx.restore();
}

import { COLORS } from '../art/landscape.js';
import { computeLoadedPerformance } from '../flight/waterLoad.js';
import { drawArtificialHorizon } from './attitude.js';

function needleDial(ctx, value, min, max, unit, arcs = [], decimals = 0) {
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.lineWidth = 3;
  for (const [lo, hi, color] of [[min, max, '#447281'], ...arcs]) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 41, start + (lo - min) / (max - min) * sweep,
      start + (hi - min) / (max - min) * sweep);
    ctx.stroke();
  }
  ctx.strokeStyle = COLORS.cream;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = start + sweep * i / 8, x = Math.cos(a), y = Math.sin(a);
    const inner = i % 2 === 0 ? 30 : 34;
    ctx.moveTo(inner * x, inner * y);
    ctx.lineTo(38 * x, 38 * y);
  }
  ctx.stroke();

  const fraction = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = start + sweep * fraction, x = Math.cos(a), y = Math.sin(a);
  ctx.strokeStyle = COLORS.white;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-7 * x, -7 * y);
  ctx.lineTo(35 * x, 35 * y);
  ctx.stroke();
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, 2 * Math.PI);
  ctx.fill();
  readout(ctx, value.toFixed(decimals) + unit, 30);
}

function compass(ctx, heading, psi) {
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 18px system-ui, sans-serif';
  for (const [i, letter] of ['N', 'E', 'S', 'W'].entries()) {
    const a = (90 * i - psi) * Math.PI / 180;
    ctx.fillText(letter, 32 * Math.sin(a), -32 * Math.cos(a));
  }
  ctx.fillStyle = '#FFD17A';
  ctx.beginPath();
  ctx.moveTo(-4, -45);
  ctx.lineTo(4, -45);
  ctx.lineTo(0, -38);
  ctx.fill();
  readout(ctx, String(heading).padStart(3, '0') + '°', 1);
}

function readout(ctx, value, y) {
  ctx.fillStyle = '#0C1724';
  ctx.fillRect(-28, y - 11, 56, 22);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(value, 0, y, 54);
}
