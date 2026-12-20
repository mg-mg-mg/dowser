export function drawAshcrownSky(ctx, camera, state) {
  const weather = state?.weather;
  const night = weather?.night ?? state?.mission?.def?.night ?? false;
  const cache = skyCache;
  const horizon = camera.cy + Math.tan(camera.pitch) * camera.focal;
  if (cache.ctx !== ctx || cache.night !== night || cache.horizon !== horizon) {
    cache.ctx = ctx;
    cache.night = night;
    cache.horizon = horizon;
    cache.sky = ctx.createLinearGradient(0, 0, 0, Math.max(200, horizon + 100));
    cache.sky.addColorStop(0, night ? COLORS.nightTop : COLORS.skyTop);
    cache.sky.addColorStop(1, night ? COLORS.nightHorizon : COLORS.skyHorizon);
  }
  ctx.fillStyle = cache.sky;
  ctx.fillRect(0, 0, 1280, 800);
  const sunX = 640 + Math.sin(1.05 - camera.yaw) * 540;
  for (const [size, alpha] of [[104, 0.05], [65, 0.1], [29, 0.82]]) {
    ctx.globalAlpha = alpha;
    ellipse(ctx, sunX, horizon - 125, size, size, COLORS.cream);
  }
  ctx.globalAlpha = 1;
  drawClouds(ctx, camera, state?.t ?? 0, weather?.cloud ?? 0.45);
}

import { COLORS } from './landscape.js';
import { projectPolyline, projectWorldPoint } from './projection.js';

const skyCache = {};

export function drawAshcrownPeaks(ctx, camera, night) {
  const peaks = skyCache.peaks ??= createAshcrownPeaks();
  for (const peak of peaks) {
    polygon(ctx, camera, peak.body, night ? '#283c51' : '#627f86', 10);
    polygon(ctx, camera, peak.shade, night ? '#1e3146' : '#4e6973', 10);
    polygon(ctx, camera, peak.snow, night ? '#667483' : '#eadcbe', 10);
    polygon(ctx, camera, peak.light, night ? '#929a9e' : COLORS.cream, 10);
  }
}

function createAshcrownPeaks() {
  return Array.from({ length: 17 }, (_, i) => {
    const a = i * 0.37, d = 4400 + 380 * Math.cos(i * 1.7), h = 370 + 310 * (1 + Math.sin(i * 2.42)) / 2;
    const p = (offset, y) => ({ x: d * Math.sin(a) + offset * Math.cos(a), y, z: d * Math.cos(a) - offset * Math.sin(a) });
    const tip = p(-130, h), saddle = p(260, h * 0.67);
    return {
      body: [p(-1250, 0), p(-610, h * 0.53), tip, saddle, p(540, h * 0.34), p(1250, 0)],
      shade: [tip, saddle, p(540, h * 0.34), p(1250, 0), p(135, 30), p(85, h * 0.44)],
      snow: [p(-520, h * 0.61), tip, saddle, p(388, h * 0.52), p(156, h * 0.62), p(106, h * 0.48), p(-96, h * 0.68)],
      light: [p(-520, h * 0.61), tip, p(-11, h * 0.79), p(106, h * 0.48), p(-96, h * 0.68)],
    };
  });
}

export function createTerrainShades() {
  const rgb = { water: [16, 113, 121], shore: [155, 160, 111], sand: [178, 154, 110], meadow: [94, 130, 69],
    forest: [44, 94, 66], rock: [139, 112, 93], snow: [246, 229, 199], village: [141, 138, 99] };
  return [false, true].map(night => Object.fromEntries(Object.entries(rgb).map(([key, base]) => [
    key, Array.from({ length: 5 }, (_, haze) => Array.from({ length: 7 }, (_, light) => {
      const far = night ? [36, 59, 90] : [177, 169, 146];
      const shift = [-13, -2, 8];
      const rgb = base.map((v, i) => Math.round((v * (0.72 + light * 0.09) + shift[i] * (1 - light / 3))
        * (night ? 0.47 : 1) * (1 - haze * 0.13) + far[i] * haze * 0.13));
      return `rgb(${rgb.join(',')})`;
    })),
  ])));
}

function drawClouds(ctx, camera, t, amount) {
  for (let i = 0; i < Math.round(amount * 15); i++) {
    const yaw = i * 2.399, d = 2700 + i * 160;
    const p = projectWorldPoint(camera, Math.sin(yaw) * d + t * 3, 630 + i % 3 * 150, Math.cos(yaw) * d);
    if (!p.visible || p.x < -180 || p.x > 1460 || p.y < -80 || p.y > 420) continue;
    for (let k = 0; k < 5; k++) {
      ctx.globalAlpha = 0.09 + k * 0.026;
      ellipse(ctx, p.x + (k - 2) * 37, p.y + Math.cos(k * 1.3) * 8, 58 + k * 11, 6 + k * 3, COLORS.cream);
    }
  }
  ctx.globalAlpha = 1;
}

export function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fill();
}

export function polygon(ctx, camera, points, color, near) {
  const screen = projectPolyline(camera, [...points, points[0]], near);
  if (screen.length < 3) return;
  trace(ctx, screen);
  ctx.fillStyle = color;
  ctx.fill();
}

export function trace(ctx, screen) {
  ctx.beginPath();
  ctx.moveTo(screen[0].x, screen[0].y);
  for (let i = 1; i < screen.length; i++) ctx.lineTo(screen[i].x, screen[i].y);
  ctx.closePath();
}
