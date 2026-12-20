export function drawNavigationMap(ctx, state) {
  const { plane, mission, t } = state;
  const { lake, pond, ridge, runway, village } = chart;
  const cx = 106, cy = 540, radius = 78;
  const point = (x, z) => [cx + (x - 550) / 22, cy - (z - 720) / 22];
  const position = point(plane.x, plane.z);
  const dx = position[0] - cx, dy = position[1] - cy;
  const scale = Math.min(1, (radius - 10) / Math.hypot(dx, dy));
  const ax = cx + dx * scale, ay = cy + dy * scale;
  const threshold = chart.airfield.thresholdFor(plane.x, plane.z);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = COLORS.navy;
  ctx.fillRect(cx - radius, cy - radius, 2 * radius, 2 * radius);

  const [ridgeX, ridgeY] = point((ridge.x0 + ridge.x1) / 2, ridge.z);
  ellipse(ctx, ridgeX, ridgeY, (ridge.x1 - ridge.x0) / 44, ridge.sigma / 22, COLORS.pine);
  for (const { cx: x, cz: z, rx, rz } of [lake, pond]) {
    ellipse(ctx, ...point(x, z), rx / 22, rz / 22, COLORS.teal);
  }

  const [runwayX, runwayY] = point(runway.x0, runway.z);
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(runwayX, runwayY - 2, runway.length / 22, 4);
  ellipse(ctx, ...point(village.x, village.z), 3, 3, '#FFD17A');

  ctx.strokeStyle = COLORS.spray;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(...point(threshold.x, threshold.z));
  ctx.stroke();
  ctx.setLineDash([]);

  for (const [i, zone] of mission.fireZones.entries()) {
    const size = zone.burning ? 4 + Math.sin(7 * t + i) : 2.5;
    ellipse(ctx, ...point(zone.x, zone.z), size, size, zone.burning ? COLORS.orange : '#8C817A');
  }

  ctx.fillStyle = COLORS.cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('N', cx - 47, cy - radius + 19);
  ctx.strokeStyle = COLORS.cream;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 1.5, 0, 2 * Math.PI);
  ctx.stroke();

  ctx.translate(ax, ay);
  ctx.rotate(plane.psi * Math.PI / 180);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 4);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

import { COLORS } from '../art/landscape.js';
import { createAshcrownRange } from '../world/ashcrown.js';
import { createPineRunway } from '../world/airfield.js';

const chart = { ...createAshcrownRange(), airfield: createPineRunway() };

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fill();
}
