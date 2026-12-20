export function drawVolcanicLake(ctx, camera, state) {
  const { weather, plane } = state ?? {};
  const night = weather?.night ?? state?.mission?.def?.night ?? false;
  const art = landscapeCache();
  ctx.save();
  drawAshcrownSky(ctx, camera, state);
  drawAshcrownPeaks(ctx, camera, night);
  for (const lake of art.lakes) drawLake(ctx, camera, lake, night);
  terrain(ctx, camera, art, night, weather?.fog ?? 0.55);
  drawAirfield(ctx, camera, plane, art, night);
  drawVillage(ctx, camera, art.houses, night, state?.t ?? 0);
  ctx.restore();
}

import { createAshcrownRange } from '../world/ashcrown.js';
import { createPineRunway } from '../world/airfield.js';
import { biomeAt, sampleTerrainHeight } from '../world/terrain.js';
import { projectPolyline, projectWorldPoint } from './projection.js';
import { createTerrainShades, drawAshcrownPeaks, drawAshcrownSky, ellipse, polygon, trace } from './sky.js';

export const COLORS = Object.freeze({
  navy: '#101D2B', teal: '#13BFC0', pine: '#176553', orange: '#FF711C',
  crimson: '#C6382D', cream: '#FFF1C9', skyTop: '#2F7EA6', skyHorizon: '#FFD39A',
  nightTop: '#0B1626', nightHorizon: '#243B5A', spray: '#BFF3EF', white: '#FFFFFF',
});

function terrain(ctx, camera, art, night, fog) {
  const { rows, shades, island, islandFaces, waterLevel } = art;
  const sin = Math.sin(camera.yaw), cos = Math.cos(camera.yaw);
  const sunR = Math.sin(1.05 - camera.yaw), sunF = Math.cos(1.05 - camera.yaw);
  for (let j = 0; j < rows.length; j++) {
    const depth = (j / 26) ** 2 * 2850 + 1;
    const width = 28 + depth * 0.89;
    for (let i = 0; i < rows[j].length; i++) {
      const point = rows[j][i], right = (i / 20 - 1) * width;
      point.x = camera.x + depth * sin + right * cos;
      point.z = camera.z + depth * cos - right * sin;
      point.y = Math.abs(point.x - island.x) < island.rx && Math.abs(point.z - island.z) < island.rz
        ? waterLevel : sampleTerrainHeight(point.x, point.z);
      point.screen = projectWorldPoint(camera, point.x, point.y, point.z);
    }
  }
  for (let j = 25; j >= 0; j--) {
    const haze = Math.min(4, Math.round((j / 25) ** 2 * (2 + 4 * fog)));
    for (let i = 0; i < 40; i++) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
      const p = a.screen, q = b.screen, r = c.screen, s = d.screen;
      const visible = p.visible && q.visible && r.visible && s.visible;
      if (!(p.visible || q.visible || r.visible || s.visible)) continue;
      if (visible && (Math.max(p.x, q.x, r.x, s.x) < -50 || Math.min(p.x, q.x, r.x, s.x) > 1330
        || Math.min(p.y, q.y, r.y, s.y) > 850)) continue;
      const x = (a.x + c.x) / 2, z = (a.z + c.z) / 2, h = (a.y + b.y + c.y + d.y) / 4;
      const onIsland = Math.abs(x - island.x) < island.rx && Math.abs(z - island.z) < island.rz;
      const biome = biomeAt(x, z, h);
      if (h === waterLevel && (biome === 'water' || onIsland)) continue;
      const riseR = (b.y + c.y - a.y - d.y) / Math.hypot(c.x - d.x + b.x - a.x, c.z - d.z + b.z - a.z);
      const riseF = (c.y + d.y - a.y - b.y) / Math.hypot(c.x - b.x + d.x - a.x, c.z - b.z + d.z - a.z);
      const texture = Math.sin(x * 0.035 + z * 0.052) + Math.cos(x * 0.077 - z * 0.023);
      const shade = Math.max(0, Math.min(6, Math.round(3 - 4 * (riseR * sunR + riseF * sunF) + texture * 0.65)));
      const color = shades[night ? 1 : 0][biome][haze][shade];
      if (visible) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.lineTo(r.x, r.y);
        ctx.lineTo(s.x, s.y);
        ctx.fill();
      } else {
        polygon(ctx, camera, [a, b, c, d], color);
      }
      if (biome === 'forest' && j > 5 && j < 23) {
        drawPines(ctx, camera, night, x, z);
      }
    }
  }
  if (!night) polygon(ctx, camera, art.islandShore, '#D3E6C7');
  islandFaces.sort((a, b) => (b.x - a.x) * sin + (b.z - a.z) * cos);
  for (const { points, biome, shade } of islandFaces) {
    polygon(ctx, camera, points, shades[night ? 1 : 0][biome][0][shade]);
  }
  drawPines(ctx, camera, night, island.x + 20, island.z - 71);
  drawPines(ctx, camera, night, island.x + 95, island.z - 21);
  drawPines(ctx, camera, night, island.x - 30, island.z + 54);
}

function drawPines(ctx, camera, night, x, z) {
  const px = Math.floor(x / 25) * 25, pz = Math.floor(z / 25) * 25;
  const y = sampleTerrainHeight(px, pz);
  if (y < 20 || y > 180) return;
  const p = projectWorldPoint(camera, px, y, pz);
  if (!p.visible || p.x < -40 || p.x > 1320 || p.y > 820) return;
  const size = Math.min(48, p.scale * (7 + 3 * Math.cos(px + pz)));
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const bx = p.x + i * size * 0.49, by = p.y + (1 - Math.abs(i)) * size * 0.13;
    ctx.moveTo(bx - size * 0.31, by);
    ctx.lineTo(bx, by - size * (1.2 - Math.abs(i) * 0.25));
    ctx.lineTo(bx + size * 0.34, by);
    ctx.closePath();
  }
  ctx.fillStyle = night ? '#142e32' : '#143f36';
  ctx.fill();
}

function drawLake(ctx, camera, lake, night) {
  const points = projectPolyline(camera, lake.surface);
  if (points.length < 3) return;
  let top = 800, bottom = 0;
  for (const { y } of points) {
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (top >= 800 || bottom <= 0) return;
  polygon(ctx, camera, lake.shore, night ? '#345b62' : '#8fd3c6');
  ctx.save();
  trace(ctx, points);
  ctx.clip();
  const gradient = ctx.createLinearGradient(0, top, 0, Math.max(top + 1, Math.min(634, bottom)));
  gradient.addColorStop(0, night ? '#142f3f' : '#1E9AAE');
  gradient.addColorStop(1, night ? '#195b68' : '#27D2D6');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 800);
  for (const [a, b, glitter] of lake.glints) {
    const [p, q] = projectPolyline(camera, [a, b]);
    if (!q || Math.max(p.x, q.x) < 0 || Math.min(p.x, q.x) > 1280) continue;
    const y = (p.y + q.y) / 2;
    if (y < top || y > 800) continue;
    ctx.globalAlpha = glitter ? (night ? 0.32 : 0.5) : (night ? 0.13 : 0.3);
    ctx.fillStyle = glitter ? COLORS.cream : COLORS.spray;
    ctx.fillRect(Math.min(p.x, q.x), y, Math.abs(q.x - p.x), glitter ? 1.6 : 1);
  }
  ctx.restore();
}

function drawAirfield(ctx, camera, plane, art, night) {
  polygon(ctx, camera, art.runway, night ? '#14212d' : '#283236');
  for (const marking of art.markings) polygon(ctx, camera, marking, night ? '#a59f8e' : COLORS.cream);
  const { x0, y } = art.airfield;
  const glide = Math.atan2((plane?.y ?? y) - y, Math.hypot((plane?.x ?? x0) - x0, plane?.z ?? 0)) * 180 / Math.PI;
  for (const light of art.lights) {
    const p = projectWorldPoint(camera, light.x, light.y, light.z);
    if (!p.visible || p.x < -8 || p.x > 1288 || p.y < 0 || p.y > 800) continue;
    const color = light.kind === 'papi' ? (glide >= light.angle ? COLORS.white : '#ff5144')
      : art.lightColors[light.kind];
    const radius = Math.max(night ? 1.6 : 1.1, Math.min(3.6, p.scale * 0.85));
    ctx.globalAlpha = night ? 0.15 : 0.09;
    ellipse(ctx, p.x, p.y, radius * 3.5, radius * 2.5, color);
    ctx.globalAlpha = night ? 0.35 : 0.22;
    ellipse(ctx, p.x, p.y, radius * 2, radius * 1.5, color);
    ctx.globalAlpha = 1;
    ellipse(ctx, p.x, p.y, radius, radius * 0.8, color);
  }
}

function drawVillage(ctx, camera, houses, night, t) {
  for (const { x, z, y, i } of houses) {
    const p = projectWorldPoint(camera, x, y, z);
    if (!p.visible || p.x < -50 || p.x > 1330 || p.y > 820 || p.y < 0) continue;
    const s = Math.min(9, p.scale), w = (3 + i % 3) * s, h = 4 * s;
    ctx.fillStyle = night ? '#a39884' : COLORS.cream;
    ctx.fillRect(p.x - w, p.y - h, 2 * w, h);
    ctx.beginPath();
    ctx.moveTo(p.x - w * 1.2, p.y - h);
    ctx.lineTo(p.x - w * 0.20, p.y - h * 1.85);
    ctx.lineTo(p.x + w * 1.2, p.y - h);
    ctx.fillStyle = night ? '#633a42' : COLORS.crimson;
    ctx.fill();
    ctx.fillStyle = night ? COLORS.cream : '#735445';
    ctx.fillRect(p.x - s, p.y - h * 0.62, 2 * s, s);
    if (i !== 0 && i !== 23) continue;
    for (let k = 1; k <= 3; k++) {
      ctx.globalAlpha = 0.26 - k * 0.055;
      ellipse(ctx, p.x + k * s * (0.7 + 0.25 * Math.sin(t + i)), p.y - h * (1.8 + k / 2),
        (k + 1) * s, (k + 0.6) * s, COLORS.cream);
    }
    ctx.globalAlpha = 1;
  }
}

function landscapeCache() {
  if (landscapeCache.data) return landscapeCache.data;
  const world = createAshcrownRange(), runway = createPineRunway();
  const { island } = world;
  const rings = [0.45, 0.65, 0.86, 1].map(radius => Array.from({ length: 32 }, (_, i) => {
    const a = i * Math.PI / 16;
    const x = island.x + radius * island.rx * Math.cos(a);
    const z = island.z + radius * island.rz * Math.sin(a);
    return { x, z, y: sampleTerrainHeight(x, z) };
  }));
  const islandShore = rings.at(-1).map(({ x, z }) => ({
    x: island.x + (x - island.x) * 1.025, z: island.z + (z - island.z) * 1.025, y: world.waterLevel,
  }));
  const islandFaces = [{ points: rings[0], x: island.x, z: island.z, biome: 'meadow', shade: 3 }];
  for (let ring = 1; ring < rings.length; ring++) {
    const inner = rings[ring - 1], outer = rings[ring];
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const x = (inner[i].x + outer[j].x) / 2, z = (inner[i].z + outer[j].z) / 2;
      const biome = ring === rings.length - 1 ? 'sand' : biomeAt(x, z, sampleTerrainHeight(x, z));
      const shade = Math.round(3 + 2 * Math.cos(i * Math.PI / 16 - 1.05));
      islandFaces.push({ points: [inner[i], inner[j], outer[j], outer[i]], x, z, biome, shade });
    }
  }
  const { x0, x1, halfWidth, y } = runway;
  const rect = (a, b, lo, hi) => [{ x: a, y, z: lo }, { x: b, y, z: lo }, { x: b, y, z: hi }, { x: a, y, z: hi }];
  const markings = [-1, 1].map(side => rect(x0 + 3, x1 - 3, side * 20, side * 21));
  for (const x of [x0 + 7, x1 - 18]) {
    for (const z of [-16, -11, -6, 4, 9, 14]) markings.push(rect(x, x + 11, z, z + 2));
  }
  for (let x = x0 + 28; x < x1 - 28; x += 40) markings.push(rect(x, x + 11, -0.7, 0.7));
  const shades = createTerrainShades();
  shades[0].meadow = shades[0].meadow.map(row => row.map(color => color.replace(
    /(\d+),(\d+),(\d+)/, (_, r, g, b) => `${Number(r) + 6},${Number(g) + 9},${Number(b) + 2}`,
  )));
  return landscapeCache.data = {
    rows: Array.from({ length: 27 }, () => Array.from({ length: 41 }, () => ({}))),
    shades, island, islandFaces, islandShore, waterLevel: world.waterLevel,
    runway: rect(x0, x1, -halfWidth, halfWidth), markings, airfield: runway,
    lightColors: { red: '#ff5144', green: '#63f69e', cream: COLORS.cream, white: COLORS.white },
    lights: [...runway.runwayLights(), ...runway.papiLights().map((light, i) => ({ ...light, kind: 'papi', angle: 2.5 + i / 3 }))],
    houses: Array.from({ length: 40 }, (_, i) => {
      const a = i * 2.399, r = 11 + 11.8 * Math.sqrt(i);
      const x = world.village.x + r * Math.cos(a), z = world.village.z + r * Math.sin(a);
      return { i, x, z, y: sampleTerrainHeight(x, z) };
    }),
    lakes: [world.lake, world.pond].map(({ cx, cz, rx, rz }) => {
      const point = (u, v) => ({ x: cx + rx * u, y: world.waterLevel, z: cz + rz * v });
      const edge = r => Array.from({ length: 48 }, (_, i) => point(r * Math.cos(i * Math.PI / 24), r * Math.sin(i * Math.PI / 24)));
      const surface = edge(0.927);
      surface.push(surface[0]); // Close the boundary so near-plane clipping can join both cut edges.
      const glints = Array.from({ length: 74 }, (_, i) => {
        const a = i * 2.399, r = 0.92 * Math.sqrt(i / 74), u = r * Math.cos(a), v = r * Math.sin(a);
        return [point(u - 0.018, v), point(u + 0.015 + 0.009 * (i % 4), v), false];
      });
      for (let i = 0; i < 25; i++) {
        const u = 0.72 + Math.cos(i * 2.4) * (0.02 + i * 0.001), v = 0.2 + i * 0.016;
        glints.push([point(u - 0.022, v), point(u + 0.009 + 0.008 * (i % 5), v), true]);
      }
      return { shore: edge(0.94), surface, glints };
    }),
  };
}
