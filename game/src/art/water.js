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
    if (age >= 0 && age < 1) splash(ctx, camera, entry.curtain, age);
    if (age < 1) history[count++] = entry;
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
  for (const curtain of active) {
    if (!(curtain.t > 0) || !Number.isFinite(curtain.elapsed)) continue;
    const elapsed = Math.max(0, Math.min(curtain.t, curtain.elapsed));
    if (curtain.elapsed < curtain.t) ventPlume(ctx, elapsed, curtain.t, tick, curtain.q ?? 0.5);
  }
  if (Number.isFinite(plane.x) && Number.isFinite(plane.y) && Number.isFinite(plane.z)) {
    const yaw = (plane.psi ?? 0) * Math.PI / 180;
    if (plane.scooping || (plane.scoopSpray ?? 0) > 0) scoop(ctx, camera, plane, yaw, tick);
  }
  ctx.restore();
}

// Screen-space water plume under the Gannet sprite (the sprite is a fixed chase-view billboard,
// so the falling water has to leave the drop doors in screen space to stay in the visible band
// between the aircraft belly and the instrument strip).
function ventPlume(ctx, elapsed, t, tick, q) {
  const k = Math.max(0, Math.min(1, elapsed / t));
  const reach = Math.min(1, elapsed / 1.05);
  const alpha = Math.min(1, 1.35 - k * 0.95) * (0.65 + 0.35 * Math.min(1, q / 0.5));
  const top = 498, x0 = 640;
  const length = 34 + 70 * reach;
  const halfTop = 24, halfBottom = halfTop + 16 + 40 * reach;
  const sheet = ctx.createLinearGradient(0, top, 0, top + length);
  sheet.addColorStop(0, '#E4FBF8F2');
  sheet.addColorStop(0.22, '#8FE9E6D9');
  sheet.addColorStop(0.62, '#BFF3EF99');
  sheet.addColorStop(1, '#FFFFFF00');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = sheet;
  ctx.beginPath();
  ctx.moveTo(x0 - halfTop, top);
  ctx.lineTo(x0 + halfTop, top);
  ctx.lineTo(x0 + halfBottom, top + length);
  ctx.lineTo(x0 - halfBottom, top + length);
  ctx.closePath();
  ctx.fill();
  const core = ctx.createLinearGradient(0, top, 0, top + length);
  core.addColorStop(0, '#FFFFFFF2');
  core.addColorStop(0.5, '#FFFFFFB3');
  core.addColorStop(1, '#FFFFFF00');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(x0 - halfTop * 0.45, top);
  ctx.lineTo(x0 + halfTop * 0.45, top);
  ctx.lineTo(x0 + halfBottom * 0.42, top + length);
  ctx.lineTo(x0 - halfBottom * 0.42, top + length);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 32; i++) {
    const u = ((i * 0.618 + tick * 0.019) % 1 + 1) % 1;
    const yy = top + u * length;
    const half = halfTop + (halfBottom - halfTop) * u;
    const xx = x0 + Math.sin(i * 12.7) * half * 0.94;
    ctx.strokeStyle = i % 3 ? COLORS.white : COLORS.spray;
    ctx.globalAlpha = alpha * 0.85 * (1 - u * 0.45);
    ctx.lineWidth = 1.5 + (i % 3) * 1.1;
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.lineTo(xx + (xx - x0) * 0.06, yy + 9 + (i % 5) * 2.5);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.6) / 6.6;
    const yy = top + u * length;
    const half = halfTop + (halfBottom - halfTop) * u;
    const radius = 16 + 20 * u + 4 * Math.sin(tick * 0.05 + i * 1.7);
    const cx = x0 + Math.sin(i * 2.3 + tick * 0.035) * half * 0.72;
    const puff = ctx.createRadialGradient(cx, yy, 0, cx, yy, radius);
    puff.addColorStop(0, '#FFFFFFC4');
    puff.addColorStop(0.5, '#BFF3EF66');
    puff.addColorStop(1, '#BFF3EF00');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(cx, yy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = alpha * 0.9;
  ctx.fillStyle = COLORS.white;
  for (let i = 0; i < 10; i++) {
    const u = ((i * 0.37 + tick * 0.011) % 1 + 1) % 1;
    const half = halfTop + (halfBottom - halfTop) * u;
    ctx.beginPath();
    ctx.arc(x0 + Math.sin(i * 5.1) * half * 1.05, top + u * length, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  sprayBurst(ctx, x0, top + 4, Math.min(64, 40 + 22 * reach), 0.5 * alpha);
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
  const width = t => 7 + 23 * (t / c.t);
  const band = [], inner = [], core = [];
  for (let i = 0; i <= 8; i++) {
    const t = elapsed * i / 8;
    band[i] = at(t, -width(t));
    band[17 - i] = at(t, width(t));
    inner[i] = at(t, -width(t) * 0.46);
    inner[17 - i] = at(t, width(t) * 0.46);
    core.push(at(t, Math.sin(i * 0.7) * width(t) * 0.13));
  }
  const center = projectPolyline(camera, core);
  if (center.length < 2) return;
  // Billowing mist along the column, largest toward the falling head.
  for (let i = 6; i >= 0; i--) {
    const k = i / 6;
    const t = elapsed * (0.2 + 0.8 * k);
    const side = Math.sin(i * 2.1 + tick * 0.03) * width(t) * 0.55;
    const p = at(t, side);
    const q = projectWorldPoint(camera, p.x, p.y - 2, p.z);
    if (!q.visible || q.x < -160 || q.x > 1440 || q.y < -120 || q.y > 860) continue;
    sprayBurst(ctx, q.x, q.y, Math.min(150, q.scale * (10 + 15 * k)), 0.22 + 0.18 * k);
  }
  const start = center[0], end = center[center.length - 1];
  const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
  gradient.addColorStop(0, COLORS.teal);
  gradient.addColorStop(0.42, '#62dedc');
  gradient.addColorStop(0.8, COLORS.spray);
  gradient.addColorStop(1, COLORS.white);
  paint(ctx, camera, band, gradient, 0.82);
  paint(ctx, camera, inner, COLORS.white, 0.46);
  stroke(ctx, center, COLORS.spray, 9, 0.6);
  stroke(ctx, center, COLORS.white, 3.4, 0.95);
  // Bright spray head where the water leads the column.
  const h = at(elapsed, 0);
  const hp = projectWorldPoint(camera, h.x, h.y, h.z);
  if (hp.visible) sprayBurst(ctx, hp.x, hp.y, Math.min(130, hp.scale * 17), 0.78);
  for (let i = 0; i < 56; i++) {
    const k = ((i * 0.618 + tick * 0.012) % 1 + 1) % 1;
    const t = k * elapsed, side = Math.sin(i * 27.1) * width(t) * 1.05;
    const from = at(t, side), to = at(Math.min(elapsed, t + 0.07), side * 1.15);
    to.y -= 0.7 + k * 1.8;
    streak(ctx, camera, from, to, i % 3 ? COLORS.white : COLORS.spray, 1.2 + k * 2, 0.55 + k * 0.4);
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 1.37 + tick * 0.02;
    const r = width(elapsed) * (0.55 + 0.5 * Math.abs(Math.sin(i * 2.3)));
    const p = at(elapsed, Math.cos(a) * r);
    p.y += Math.sin(a) * 5 - 1.5;
    const q = projectWorldPoint(camera, p.x, p.y, p.z);
    if (!q.visible) continue;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = i % 2 ? COLORS.white : COLORS.spray;
    ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(1.2, Math.min(4.5, q.scale * 0.9)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function splash(ctx, camera, curtain, age) {
  const { impactX: x, impactZ: z } = curtain;
  if (age >= 1 || !Number.isFinite(x + z)) return;
  const y = sampleTerrainHeight(x, z), opacity = 1 - age;
  const ring = [], crown = [];
  for (let i = 0; i <= 24; i++) {
    const a = i * Math.PI / 12, r = 5 + age * 42;
    const px = x + r * Math.cos(a), pz = z + r * Math.sin(a);
    ring.push({ x: px, y: sampleTerrainHeight(px, pz) + 0.7, z: pz });
    if (i % 2 === 0) {
      crown.push(ring[i]);
    } else {
      crown.push({ x: x + (r + 5) * Math.cos(a), z: z + (r + 5) * Math.sin(a),
        y: y + Math.sin(Math.PI * (0.2 + age)) * (6 + i % 5) });
    }
  }
  const mist = projectWorldPoint(camera, x, y + 4 + age * 12, z);
  if (mist.visible) sprayBurst(ctx, mist.x, mist.y, Math.min(150, mist.scale * (17 + age * 34)), 0.72 * opacity);
  stroke(ctx, projectPolyline(camera, ring), COLORS.spray, 4.4, opacity);
  stroke(ctx, projectPolyline(camera, crown), COLORS.white, 2.6, opacity);
}

function sprayBurst(ctx, x, y, size, alpha) {
  if (!(size > 0)) return;
  const burst = ctx.createRadialGradient(x, y, 0, x, y, size);
  burst.addColorStop(0, '#FFFFFFD9');
  burst.addColorStop(0.45, '#BFF3EF8C');
  burst.addColorStop(1, '#BFF3EF00');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = burst;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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
