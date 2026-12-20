export function drawWaterCurtain(ctx, camera, plane, state) {
  if (!plane) return;
  const active = plane.tankRelease ?? [];
  const time = state?.t ?? plane.t ?? 0;
  const tick = state?.tick ?? time * 60;
  const history = splashHistory.get(plane) ?? [];
  let count = 0;
  ctx.save();
  for (const entry of history) {
    if (active.includes(entry.curtain)) continue;
    const age = time - entry.at;
    if (age >= 0 && age < 0.8) splash(ctx, camera, entry.curtain, age);
    if (age < 0.8) history[count++] = entry;
  }
  history.length = count;
  for (const curtain of active) {
    if (!(curtain.t > 0) || !Number.isFinite(curtain.elapsed)) continue;
    const elapsed = Math.max(0, Math.min(curtain.t, curtain.elapsed));
    if (curtain.elapsed >= curtain.t) splash(ctx, camera, curtain, curtain.elapsed - curtain.t);
    else {
      drawFall(ctx, camera, curtain, elapsed, tick);
      history.push({ curtain, at: time + curtain.t - elapsed });
    }
  }
  if (history.length) splashHistory.set(plane, history);
  else splashHistory.delete(plane);
  if (Number.isFinite(plane.x) && Number.isFinite(plane.y) && Number.isFinite(plane.z)) {
    const yaw = (plane.psi ?? 0) * Math.PI / 180;
    if (active.length) {
      const at = (r, y, f) => ({ x: plane.x + r * Math.cos(yaw) + f * Math.sin(yaw),
        y, z: plane.z - r * Math.sin(yaw) + f * Math.cos(yaw) });
      paint(ctx, camera, [at(-1, plane.y - 0.8, -0.5), at(1, plane.y - 0.8, -0.5),
        at(5, plane.y - 7.5, -2.8), at(-5, plane.y - 7.5, -2.8)], COLORS.spray, 0.75);
    }
    if (plane.scooping) scoop(ctx, camera, plane, yaw, tick);
  }
  ctx.restore();
}

import { sampleTerrainHeight } from '../world/terrain.js';
import { COLORS } from './landscape.js';
import { projectPolyline, projectWorldPoint } from './projection.js';

const splashHistory = new WeakMap();

function drawFall(ctx, camera, c, elapsed, tick) {
  if (!elapsed || !Number.isFinite(c.x0 + c.y0 + c.z0 + c.gx + c.gz)) return;
  const speed = Math.hypot(c.gx, c.gz) || 1;
  const rx = c.gz / speed, rz = -c.gx / speed;
  const at = (t, side) => ({ x: c.x0 + c.gx * t + rx * side,
    y: c.y0 - 4.905 * t * t, z: c.z0 + c.gz * t + rz * side });
  const width = t => 5 + 17.5 * (t / c.t);
  const band = [], core = [];
  for (let i = 0; i <= 8; i++) {
    const t = elapsed * i / 8;
    band[i] = at(t, -width(t));
    band[17 - i] = at(t, width(t));
    core.push(at(t, Math.sin(i * 0.7) * width(t) * 0.13));
  }
  const center = projectPolyline(camera, core);
  if (center.length < 2) return;
  const start = center[0], end = center[center.length - 1];
  const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
  gradient.addColorStop(0, COLORS.teal);
  gradient.addColorStop(0.5, '#62dedc');
  gradient.addColorStop(0.82, COLORS.spray);
  gradient.addColorStop(1, COLORS.white);
  paint(ctx, camera, band, gradient, 0.75);
  stroke(ctx, center, COLORS.spray, 7, 0.58);
  stroke(ctx, center, COLORS.white, 2.3, 0.9);
  for (let i = 0; i < 34; i++) {
    const k = ((i * 0.618 + tick * 0.012) % 1 + 1) % 1;
    const t = k * elapsed, side = Math.sin(i * 27.1) * width(t);
    const from = at(t, side), to = at(Math.min(elapsed, t + 0.062), side * 1.15);
    to.y -= 0.5 + k * 1.3;
    streak(ctx, camera, from, to, i % 3 ? COLORS.white : COLORS.spray, 0.9 + k * 1.4, 0.55 + k * 0.4);
  }
}

function splash(ctx, camera, curtain, age) {
  const { impactX: x, impactZ: z } = curtain;
  if (age >= 0.8 || !Number.isFinite(x + z)) return;
  const y = sampleTerrainHeight(x, z), opacity = 1 - age / 0.8;
  const ring = [], crown = [];
  for (let i = 0; i <= 24; i++) {
    const a = i * Math.PI / 12, r = 5 + age * 36;
    const px = x + r * Math.cos(a), pz = z + r * Math.sin(a);
    ring.push({ x: px, y: sampleTerrainHeight(px, pz) + 0.7, z: pz });
    if (i % 2 === 0) {
      crown.push(ring[i]);
    } else {
      crown.push({ x: x + (r + 4) * Math.cos(a), z: z + (r + 4) * Math.sin(a),
        y: y + Math.sin(Math.PI * (0.2 + age)) * (5 + i % 5) });
    }
  }
  stroke(ctx, projectPolyline(camera, ring), COLORS.spray, 4, opacity);
  stroke(ctx, projectPolyline(camera, crown), COLORS.white, 2.2, opacity);
}

function scoop(ctx, camera, plane, yaw, tick) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const at = (right, back, y) => ({ x: plane.x + right * cos - back * sin,
    y: 12 + y, z: plane.z - right * sin - back * cos });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const arc = Array.from({ length: 11 }, (_, j) => {
        const k = j / 10;
        return at(side * (7 + k * (6 + i)), 1 + k * (17 + i * 3), Math.sin(k * Math.PI) * (4 + i));
      });
      stroke(ctx, projectPolyline(camera, arc), i % 2 ? COLORS.spray : COLORS.white, 3 - i * 0.38, 0.62 - i * 0.08);
    }
    for (let i = 0; i < 16; i++) {
      const k = ((i * 0.618 + tick * 0.042) % 1 + 1) % 1;
      const right = side * (7 + k * (6 + i % 6));
      const back = 1 + k * (17 + i % 5 * 3), y = Math.sin(k * Math.PI) * (3 + i % 6);
      streak(ctx, camera, at(right, back, y), at(right + side * 1.1, back + 4, y * 0.94),
        COLORS.white, 0.8 + (1 - k) * 1.8, 0.79 * (1 - k));
    }
    for (let i = 0; i < 3; i++) streak(ctx, camera, at(side * (5 + i), 5, 0.12),
      at(side * (12 + i * 3), 46 + i * 17, 0.12), COLORS.spray, 2.3 - i * 0.45, 0.62 - i * 0.14);
  }
}

function paint(ctx, camera, world, color, alpha) {
  const points = projectPolyline(camera, [...world, world[0]]);
  if (points.length < 3) return;
  trace(ctx, points);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fill();
}

function streak(ctx, camera, from, to, color, width, alpha) {
  const a = projectWorldPoint(camera, from.x, from.y, from.z);
  const b = projectWorldPoint(camera, to.x, to.y, to.z);
  if (!a.visible || !b.visible) return;
  stroke(ctx, [a, b], color, width, alpha);
}

function stroke(ctx, points, color, width, alpha) {
  if (points.length < 2) return;
  trace(ctx, points);
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function trace(ctx, points) {
  ctx.beginPath();
  if (!points.length) return;
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
}
