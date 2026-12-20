export function drawActiveFireline(ctx, camera, state) {
  const zones = state?.mission?.fireZones ?? state?.plane?.fireZones;
  if (!zones?.length) return;
  const { plane, weather } = state;
  const t = state.t ?? plane?.t ?? 0;
  const tick = state.tick ?? t * 60;
  const radius = state.progress?.refits?.nozzle ? 46 : 40;
  const wind = state.wind ?? state.windSample ?? (plane && sampleRidgeWind({
    plane, t, weather: { wx0: 0, wz0: 0, gust: 0, phase: 0, ...weather },
  }));
  const aim = plane && predictDropPoint({ theta: 0, ...plane }, wind);
  const wx = weather?.wx0 ?? 0, wz = weather?.wz0 ?? 0;
  const driftTime = Math.min(4, 30 / (Math.hypot(wx, wz) || 1));
  let embers = 40;
  ctx.save();
  for (const zone of zones) {
    if (!Number.isFinite(zone?.x) || !Number.isFinite(zone.z)) continue;
    const { x, z, intensity = 0.5 } = zone;
    if (zone.contained || zone.burning === false || intensity <= 0.05) {
      groundRing(ctx, camera, x, z, 16, '#463d36', 0);
      continue;
    }
    const r = zone.r ?? 45;
    smoke(ctx, camera, x - r * 0.65, z + r * 0.73, tick, wx * driftTime, wz * driftTime);
    if (intensity > 0.65) {
      ctx.shadowColor = '#ff711c';
      ctx.shadowBlur = 20;
      groundRing(ctx, camera, x, z, r * 0.86, 'rgba(255,113,28,0.18)', 0);
      ctx.shadowBlur = 0;
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * (0.13 + i * 0.081);
      const fx = x + r * Math.cos(a), fz = z + r * 0.84 * Math.sin(a);
      const y = sampleTerrainHeight(fx, fz);
      const flicker = Math.sin(tick * 0.28 + i * 2.39);
      const h = 4 + (5 + 1.8 * flicker) * (0.55 + intensity);
      const p = projectWorldPoint(camera, fx, y + 0.4, fz);
      const tip = projectWorldPoint(camera, fx + flicker * 1.5, y + h, fz + 1);
      if (!p.visible || !tip.visible || p.x < -100 || p.x > 1380 || p.y > 850) continue;
      const w = Math.min(18, p.scale * (1.8 + 0.55 * (i % 3)));
      flame(ctx, p, tip, w, COLORS.orange);
      flame(ctx, p, { x: (p.x + tip.x) / 2, y: p.y * 0.4 + tip.y * 0.6 }, w * 0.52, '#ffeb87');
      if (embers <= 0) continue;
      for (let j = 0; j < 2 && embers > 0; j++, embers--) {
        const k = ((tick * 0.015 + i * 0.37 + j * 0.47) % 1 + 1) % 1;
        const e = projectWorldPoint(camera, fx + k * (wx + 2 * j), y + h * 0.72 + 24 * k, fz + wz * k);
        if (!e.visible) continue;
        ctx.globalAlpha = 1 - k * 0.88;
        ctx.fillStyle = j === 0 ? COLORS.cream : COLORS.orange;
        ctx.fillRect(e.x, e.y, Math.min(1.5, e.scale * 0.45 + 0.5), Math.min(3.5, e.scale * 0.66 + 0.8));
      }
      ctx.globalAlpha = 1;
    }
    const ready = aim?.inWindow && Math.hypot(aim.x - x, aim.z - z) <= radius;
    const pulse = ready ? 1 + Math.sin(tick * 0.11) : 0;
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ff8c28';
    ctx.shadowBlur = 9 + 4 * pulse;
    groundRing(ctx, camera, x, z, radius, ready ? '#ffdd86' : '#ffb44e', 6 + pulse);
    ctx.shadowBlur = 0;
  }
  if (aim?.inWindow && Number.isFinite(aim.x) && Number.isFinite(aim.z)) {
    ctx.setLineDash([4, 3]);
    groundRing(ctx, camera, aim.x, aim.z, 8, COLORS.cream, 2);
  }
  ctx.restore();
}

import { predictDropPoint } from '../fire/drop.js';
import { sampleRidgeWind } from '../flight/wind.js';
import { sampleTerrainHeight } from '../world/terrain.js';
import { COLORS } from './landscape.js';
import { projectPolyline, projectWorldPoint } from './projection.js';

function smoke(ctx, camera, x, z, tick, dx, dz) {
  const h = sampleTerrainHeight(x, z);
  for (let i = 9; i >= 0; i--) {
    const k = i / 9, sway = Math.sin(tick * 0.021 + i * 0.75);
    const p = projectWorldPoint(camera, x + k * (dx + sway * 2), h + 7 + 93 * k, z + k * dz);
    if (!p.visible || p.x < -130 || p.x > 1410 || p.y > 800 || p.y < -80) continue;
    const size = Math.min(90, p.scale * (15 + k * 15));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(sway * 0.17);
    ctx.scale(1, 0.77);
    const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
    haze.addColorStop(0, i > 4 ? '#9c989a' : '#534c50');
    haze.addColorStop(0.42, i > 4 ? '#aca2a088' : '#62575599');
    haze.addColorStop(1, '#74696a00');
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.16 - 0.06 * k;
    ctx.fillStyle = haze;
    ctx.fill();
    ctx.restore();
  }
}

function flame(ctx, base, tip, w, color) {
  ctx.beginPath();
  ctx.moveTo(base.x - w, base.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(base.x + w * 0.75, base.y);
  ctx.fillStyle = color;
  ctx.fill();
}

function groundRing(ctx, camera, x, z, radius, color, width) {
  const ring = Array.from({ length: 21 }, (_, i) => {
    const a = i * Math.PI / 10;
    const px = x + Math.cos(a) * radius, pz = z + Math.sin(a) * radius;
    return { x: px, y: sampleTerrainHeight(px, pz) + 0.5, z: pz };
  });
  const points = projectPolyline(camera, ring);
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  if (width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}
